import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import { scryptSync } from 'node:crypto';
import test from 'node:test';
import { createWebsiteServer } from '../server/website.mjs';

const password = 'fixture-password';
const salt = '0123456789abcdef0123456789abcdef';
const passwordHash = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
const dashboardHtml = '<!doctype html><title>Private fixture</title><p>PRIVATE_TEST_MARKER</p>';
const openServer = async (t, options = {}) => {
  const server = createWebsiteServer({ passwordHash, dashboardHtml, secureCookies: true, ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = (value = password, headers = {}) => fetch(`${base}/level/login`, {
    method: 'POST', redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
    body: new URLSearchParams({ password: value }),
  });
  return { base, login, server };
};

test('anonymous visitors see a password form but no private content or cacheable response', async t => {
  const { base } = await openServer(t);
  for (const route of ['/level', '/level/']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    const body = await response.text();
    assert.match(body, /type="password"/);
    assert.doesNotMatch(body, /PRIVATE_TEST_MARKER|fixture-password/);
  }
});

test('wrong passwords cannot open the dashboard; correct login creates a private session', async t => {
  const { base, login } = await openServer(t);
  const wrong = await login('incorrect');
  assert.equal(wrong.status, 303);
  assert.equal(wrong.headers.get('location'), '/level?error=1');
  assert.equal(wrong.headers.get('set-cookie'), null);
  const accepted = await login();
  assert.equal(accepted.status, 303);
  assert.equal(accepted.headers.get('location'), '/level');
  const cookie = accepted.headers.get('set-cookie');
  for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/level']) assert.ok(cookie.includes(attribute));
  const response = await fetch(base + '/level', { headers: { cookie: cookie.split(';')[0] } });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /PRIVATE_TEST_MARKER/);
});

test('logout revokes a session and expiration removes access', async t => {
  let time = 100000;
  const { base, login } = await openServer(t, { now: () => time });
  const first = (await login()).headers.get('set-cookie').split(';')[0];
  const logout = await fetch(base + '/level/logout', { method: 'POST', headers: { cookie: first }, redirect: 'manual' });
  assert.equal(logout.status, 303);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.doesNotMatch(await (await fetch(base + '/level', { headers: { cookie: first } })).text(), /PRIVATE_TEST_MARKER/);
  const second = (await login()).headers.get('set-cookie').split(';')[0];
  time += 9 * 60 * 60 * 1000;
  assert.doesNotMatch(await (await fetch(base + '/level', { headers: { cookie: second } })).text(), /PRIVATE_TEST_MARKER/);
});

test('repeated password failures are throttled and recover after the window', async t => {
  let time = 100000;
  const { login } = await openServer(t, { now: () => time });
  for (let i = 0; i < 5; i++) assert.equal((await login('incorrect')).status, 303);
  const limited = await login();
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  time += 16 * 60 * 1000;
  assert.equal((await login()).status, 303);
});

test('cross-origin mutations and oversized password submissions are rejected', async t => {
  const { base, login } = await openServer(t);
  assert.equal((await login(password, { origin: 'https://unrelated.example' })).status, 403);
  assert.equal((await login(password, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await login('x'.repeat(9000))).status, 413);
  const normal = await login(password, { origin: base });
  assert.equal(normal.status, 303);
});

test('missing or invalid configuration fails closed while public pages continue to work', async t => {
  for (const options of [{ passwordHash: '' }, { passwordHash: 'invalid' }, { dashboardHtml: '' }]) {
    const { base, login } = await openServer(t, options);
    assert.equal((await fetch(base + '/level')).status, 503);
    assert.equal((await login()).status, 503);
    const home = await fetch(base + '/');
    assert.equal(home.status, 200);
    assert.match(await home.text(), /Sathvik/);
  }
});

test('private templates and application source are not public static files', async t => {
  const { base } = await openServer(t);
  for (const route of ['/server/level-views/dashboard.html', '/server/level-views/login.html', '/server/website.mjs', '/package.json', '/test/level.test.mjs', '/docs/superpowers/plans/2026-12-19-private-level.md', '/level.html', '/.env', '/files/%2e%2e%2fserver/website.mjs']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 404, route);
    assert.doesNotMatch(await response.text(), /PRIVATE_TEST_MARKER|scrypt|CURRENT_KI/);
  }
  for (const route of ['/', '/books.html', '/notes.html', '/contact.html', '/styles.css', '/files/out-20260616-152519/summary.txt', '/img/mday.png', '/img/novelgames.png', '/img/escher-relativity.jpg']) {
    assert.equal((await fetch(base + route)).status, 200, route);
  }
});


test('concurrent submissions cannot exceed the password attempt limit', async t => {
  const { base, server } = await openServer(t);
  const body = 'password=incorrect';
  const requests = [];
  let arrived = 0;
  const allHeadersReceived = new Promise(resolve => {
    server.on('request', () => { if (++arrived === 9) resolve(); });
  });
  const responses = Array.from({ length: 9 }, () => new Promise((resolve, reject) => {
    const request = httpRequest(base + '/level/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'content-length': Buffer.byteLength(body) },
    }, response => { response.resume(); resolve(response.statusCode); });
    request.on('error', reject);
    request.flushHeaders();
    requests.push(request);
  }));
  await allHeadersReceived;
  for (const request of requests) request.end(body);
  const statuses = await Promise.all(responses);
  assert.equal(statuses.filter(status => status === 303).length, 5);
  assert.equal(statuses.filter(status => status === 429).length, 4);
});

test('game scripts and rendering library require a valid session', async t => {
  const { base, login } = await openServer(t);
  const scripts = ['physics.mjs', 'combat.mjs', 'combat-world.mjs', 'attack-motion.mjs', 'hit-detection.mjs', 'game-ui.mjs', 'art.mjs', 'sasuke.mjs', 'costume.mjs'];
  for (const name of scripts) assert.equal((await fetch(base + '/level/assets/' + name)).status, 401, name);
  const cookie = (await login()).headers.get('set-cookie').split(';')[0];
  for (const name of scripts) {
    const module = await fetch(base + '/level/assets/' + name, { headers: { cookie } });
    assert.equal(module.status, 200, name);
    assert.match(module.headers.get('content-type'), /javascript/);
    assert.match(module.headers.get('cache-control'), /no-store/);
  }
  const library = await fetch(base + '/level/assets/three.module.js', { headers: { cookie } });
  assert.equal(library.status, 200);
  assert.equal((await fetch(base + '/level/assets/unknown.js', { headers: { cookie } })).status, 404);
  const page = await fetch(base + '/level', {headers:{cookie}});
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
});

test('production default opens the playable game without the old dashboard configuration', async t => {
  const { base, login } = await openServer(t, { dashboardHtml: undefined });
  const cookie = (await login()).headers.get('set-cookie').split(';')[0];
  const page = await fetch(base + '/level', { headers: { cookie } });
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /<canvas[^>]+id="world"/);
  assert.match(html, /Kid Sasuke/);
  assert.match(html, /F · equip Kunai/);
  assert.doesNotMatch(html, /Power Pole|Dragon Rush/);
  assert.match(html, /src="\/level\/assets\/game.mjs"/);
  for (const name of ['game.mjs','world.mjs','avatar.mjs','camera.mjs','three.core.js']) {
    assert.equal((await fetch(base + '/level/assets/' + name, {headers:{cookie}})).status, 200, name);
  }
});
