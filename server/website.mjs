import { createServer } from 'node:http';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import serveHandler from 'serve-handler';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const derive = promisify(scrypt);
const gameAssets = new Map([
  ...['game.mjs', 'world.mjs', 'avatar.mjs', 'sasuke.mjs', 'costume.mjs', 'art.mjs', 'attack-motion.mjs', 'physics.mjs', 'camera.mjs', 'combat.mjs', 'combat-world.mjs', 'hit-detection.mjs', 'game-ui.mjs'].map(name => ['/level/assets/' + name, path.join(root, 'server/level-game', name)]),
  ...['three.module.js', 'three.core.js'].map(name => ['/level/assets/' + name, path.join(root, 'node_modules/three/build', name)]),
]);
const sessionLifetime = 8 * 60 * 60 * 1000;
const retryWindow = 15 * 60 * 1000;
const publicPages = new Set(['/', '/index.html', '/books.html', '/notes.html', '/contact.html', '/styles.css']);

const readForm = request => new Promise((resolve, reject) => {
  let body = '';
  let size = 0;
  request.on('data', chunk => {
    size += chunk.length;
    if (size > 8192) {
      reject(Object.assign(new Error('Request too large'), { status: 413 }));
      return;
    }
    body += chunk.toString('utf8');
  });
  request.on('end', () => resolve(new URLSearchParams(body)));
  request.on('error', reject);
});

const sessionId = request => {
  const value = String(request.headers.cookie || '').split(';').map(value => value.trim()).find(value => value.startsWith('level_session='));
  return value?.slice('level_session='.length) || '';
};

const sameOrigin = request => {
  if (request.headers['sec-fetch-site'] === 'cross-site') return false;
  if (!request.headers.origin) return true;
  try { return new URL(request.headers.origin).host === request.headers.host; } catch { return false; }
};

export const createWebsiteServer = ({
  passwordHash = process.env.LEVEL_PASSWORD_HASH || '',
  dashboardHtml = readFileSync(path.join(root, 'server/level-views/game.html'), 'utf8'),
  secureCookies = true,
  now = Date.now,
} = {}) => {
  const configured = /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(passwordHash) && Boolean(dashboardHtml);
  const [salt, expectedHex] = passwordHash.split(':');
  const sessions = new Map();
  // A conservative service-wide limit also applies behind reverse proxies.
  // Never trust a client-supplied forwarding header to reset password attempts.
  let attempts = { count: 0, until: 0 };
  const loginHtml = readFileSync(path.join(root, 'server/level-views/login.html'), 'utf8');
  const cookie = (id, maxAge) => `level_session=${id}; Path=/level; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secureCookies ? '; Secure' : ''}`;

  return createServer(async (request, response) => {
    const send = (status, body, type = 'text/plain; charset=utf-8') => {
      response.writeHead(status, { 'Content-Type': type });
      response.end(request.method === 'HEAD' ? undefined : body);
    };
    const redirect = location => {
      response.writeHead(303, { Location: location });
      response.end();
    };
    response.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      const url = new URL(request.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      if (pathname === '/health') return send(200, '{"ok":true}', 'application/json');
      if (pathname === '/level' || pathname.startsWith('/level/')) {
        response.setHeader('Cache-Control', 'private, no-store, max-age=0');
        response.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
        response.setHeader('Referrer-Policy', 'same-origin');
        response.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
        if (!configured) return send(503, 'This private page is temporarily unavailable.');
        for (const [id, expires] of sessions) if (expires <= now()) sessions.delete(id);
        if (gameAssets.has(pathname) && (request.method === 'GET' || request.method === 'HEAD')) {
          if (!sessions.has(sessionId(request))) return send(401, 'Authentication required');
          return send(200, await readFile(gameAssets.get(pathname)), 'text/javascript; charset=utf-8');
        }
        if (request.method === 'POST') {
          if (!sameOrigin(request)) return send(403, 'Request not allowed.');
          if (pathname === '/level/logout') {
            sessions.delete(sessionId(request));
            response.setHeader('Set-Cookie', cookie('', 0));
            return redirect('/level');
          }
          if (pathname === '/level/login') {
            if (attempts.until <= now()) attempts = { count: 0, until: now() + retryWindow };
            if (attempts.count >= 5) {
              response.setHeader('Retry-After', String(Math.max(1, Math.ceil((attempts.until - now()) / 1000))));
              return send(429, 'Too many attempts. Please try again in 15 minutes.');
            }
            if (!String(request.headers['content-type'] || '').startsWith('application/x-www-form-urlencoded')) return send(415, 'Submit the password form.');
            attempts.count += 1;
            const form = await readForm(request);
            const password = form.get('password');
            if (typeof password !== 'string' || password.length > 1024) return send(400, 'Invalid password.');
            const actual = await derive(password, salt, 64);
            if (!timingSafeEqual(actual, Buffer.from(expectedHex, 'hex'))) return redirect('/level?error=1');
            attempts.count = 0;
            if (sessions.size >= 128) sessions.delete(sessions.keys().next().value);
            const id = randomBytes(32).toString('hex');
            sessions.set(id, now() + sessionLifetime);
            response.setHeader('Set-Cookie', cookie(id, sessionLifetime / 1000));
            return redirect('/level');
          }
        }
        if ((request.method === 'GET' || request.method === 'HEAD') && (pathname === '/level' || pathname === '/level/')) {
          const html = sessions.has(sessionId(request))
            ? dashboardHtml
            : loginHtml.replace('{{ERROR}}', url.searchParams.has('error') ? 'That password did not match. Please try again.' : '');
          return send(200, html, 'text/html; charset=utf-8');
        }
        return send(404, 'Not found');
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') return send(405, 'Method not allowed');
      const isPublicFile = (pathname.startsWith('/files/') || pathname.startsWith('/img/')) && !pathname.split('/').some(segment => segment.startsWith('.')) && !pathname.includes('\\');
      if (!publicPages.has(pathname) && !isPublicFile) return send(404, 'Not found');
      if (pathname === '/') request.url = '/index.html' + url.search;
      return await serveHandler(request, response, {
        public: root,
        cleanUrls: false,
        trailingSlash: false,
        directoryListing: false,
        headers: [{ source: '**/*.html', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }, { source: '**/*.css', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }],
      });
    } catch (error) {
      if (response.headersSent) return response.destroy();
      if (error instanceof URIError) return send(400, 'Invalid URL');
      send(error.status || 500, error.status === 413 ? 'Request too large' : 'Unable to complete the request.');
    }
  });
};
