import test from 'node:test';
import assert from 'node:assert/strict';
import { COMBOS, createProgress, registerHit, getComboStatus, learnCombo, selectCombo, createCombat } from '../server/level-game/combat.mjs';
import { findHitTarget } from '../server/level-game/hit-detection.mjs';

const pole = { id: 'power-pole', name: 'Power Pole', kind: 'pole' };
const practiced = (hits = 0, poleHits = 0) => createProgress({ version: 1, hits, poleHits });
const dragonRush = () => {
  const progress = practiced(45);
  for (const id of ['double-strike', 'rising-strike', 'dragon-rush']) learnCombo(progress, id);
  return progress;
};

test('new and malformed saves cannot grant locked combos or nonfinite progress', () => {
  const fresh = createProgress();
  assert.deepEqual(fresh, { version: 1, hits: 0, poleHits: 0, unlocked: ['basic-punch'], selectedCombo: 'basic-punch', selectedPoleCombo: null });
  const bad = createProgress({ version: 1, hits: Infinity, poleHits: -9, unlocked: ['dragon-rush', 'unknown'], selectedCombo: 'dragon-rush' });
  assert.deepEqual(bad, fresh);
  assert.deepEqual(createProgress({ version: 200, hits: 100, unlocked: ['dragon-rush'] }), fresh);
  assert.equal(createProgress({ version: 1, hits: 7.8, poleHits: 100 }).poleHits, 7);
});

test('scrolls require both practice and prerequisites, and learning equips the selected combo', () => {
  const p = practiced(7);
  assert.equal(learnCombo(p, 'double-strike'), false);
  assert.equal(getComboStatus(p, 'double-strike').remainingHits, 1);
  registerHit(p, 'punch');
  assert.equal(getComboStatus(p, 'double-strike').available, true);
  assert.equal(learnCombo(p, 'double-strike'), true);
  assert.equal(p.selectedCombo, 'double-strike');
  assert.equal(learnCombo(p, 'double-strike'), false);
  p.hits = 45;
  assert.equal(learnCombo(p, 'dragon-rush'), false);
  assert.equal(getComboStatus(p, 'dragon-rush').requiresLabel, 'Rising Strike');
  assert.equal(learnCombo(p, 'rising-strike'), true);
  assert.equal(learnCombo(p, 'dragon-rush'), true);
  assert.equal(selectCombo(p, 'basic-punch'), true);
  assert.equal(selectCombo(p, 'pole-flurry'), false);
});

test('pole scroll practice counts pole hits and survives a save round trip', () => {
  const p = practiced(20, 11);
  registerHit(p, 'punch');
  assert.equal(learnCombo(p, 'pole-flurry'), false);
  registerHit(p, 'pole');
  assert.equal(p.hits, 22);
  assert.equal(p.poleHits, 12);
  assert.equal(learnCombo(p, 'pole-flurry'), true);
  assert.equal(p.selectedPoleCombo, 'pole-flurry');
  assert.deepEqual(createProgress(JSON.parse(JSON.stringify(p))), p);
  const before = p.hits;
  assert.equal(registerHit(p, 'unknown'), false);
  assert.equal(p.hits, before);
});

test('one click emits one timed strike even after a long frame, and idle does not repeat it', () => {
  const c = createCombat({ progress: createProgress() });
  assert.equal(c.click(0), true);
  assert.equal(c.tick(.1).strikes.length, 0);
  const hit = c.tick(5);
  assert.equal(hit.strikes.length, 1);
  assert.equal(hit.strikes[0].kind, 'punch');
  assert.equal(hit.strikes[0].stage, 1);
  assert.equal(hit.attack, null);
  assert.equal(c.tick(6).strikes.length, 0);
});

test('contact lands at the authored impact pose, after the windup and before recovery', () => {
  const c = createCombat({ gadgets: [pole] });
  c.click(0);
  // Fast clips still deliver one strike at the authored 45% contact pose.
  assert.equal(c.tick(.107).strikes.length, 0);
  const jab = c.tick(.109);
  assert.equal(jab.strikes.length, 1);
  assert.ok(Math.abs(jab.attack.progress - .45) < .01);
  assert.equal(c.tick(.23).strikes.length, 0);
  c.tick(.25);
  c.toggleGadget();
  c.click(1);
  assert.equal(c.tick(1.143).strikes.length, 0);
  const sweep = c.tick(1.145);
  assert.equal(sweep.strikes.length, 1);
  assert.ok(Math.abs(sweep.attack.progress - .45) < .01);
});

test('a recovered basic attack accepts the next click without an extra quarter-second dead period', () => {
  const c = createCombat();
  c.click(0);
  c.tick(.24);
  assert.equal(c.click(.26), false);
  assert.equal(c.click(.27), true);
});

test('child-sized attacks hit nearby straw but cannot land across empty space', () => {
  const c = createCombat({gadgets: [pole]});
  const dummy = {x: 0, y: 0, z: -.85, radius: .31, height: 1.65};
  c.click(0);
  const punch = {...c.tick(.2).strikes[0], x: 0, y: 0, z: 0, yaw: 0};
  assert.equal(findHitTarget(punch, [dummy]), dummy);
  assert.equal(findHitTarget(punch, [{...dummy, z: -1.5}]), null);
  c.tick(1); c.toggleGadget(); c.click(1);
  const poleStrike = {...c.tick(1.3).strikes[0], x: 0, y: 0, z: 0, yaw: 0};
  assert.ok(findHitTarget(poleStrike, [{...dummy, z: -1.1}]));
  assert.equal(findHitTarget(poleStrike, [{...dummy, z: -2.5}]), null);
});

test('a two-stage learned combo accepts exactly two rapid clicks and each stage strikes once', () => {
  const p = practiced(8);
  learnCombo(p, 'double-strike');
  const c = createCombat({ progress: p });
  assert.equal(c.click(0), true);
  assert.equal(c.click(.05), true);
  assert.equal(c.click(.06), false);
  const result = c.tick(2);
  assert.deepEqual(result.strikes.map(s => s.stage), [1, 2]);
  assert.equal(new Set(result.strikes.map(s => s.id)).size, 2);
  assert.equal(c.tick(3).strikes.length, 0);
});

test('four rapid presses queue the entire learned combo without an extra loop', () => {
  const c = createCombat({ progress: dragonRush() });
  for (const time of [0, .01, .02, .03]) assert.equal(c.click(time), true);
  assert.equal(c.click(.04), false);
  const result = c.tick(2);
  assert.deepEqual(result.strikes.map(s => s.stage), [1, 2, 3, 4]);
  assert.deepEqual(result.strikes.map(s => s.move), ['jab', 'cross', 'front-kick', 'roundhouse']);
  assert.deepEqual(result.strikes.map(s => s.chained), [false, true, true, true]);
  assert.equal(new Set(result.strikes.map(s => s.id)).size, 4);
  assert.equal(result.attack, null);
  assert.equal(c.tick(3).strikes.length, 0);
});

test('queued attacks link after contact and before the previous full recovery', () => {
  const c = createCombat({ progress: dragonRush() });
  c.click(0); c.click(.01); c.click(.02); c.click(.03);
  assert.equal(c.tick(.107).strikes.length, 0);
  const contact = c.tick(.109);
  assert.equal(contact.strikes[0].stage, 1);
  assert.equal(contact.attack.stage, 1);
  assert.equal(c.tick(.162).attack.stage, 1);
  const linked = c.tick(.164);
  assert.equal(linked.attack.stage, 2);
  assert.equal(linked.attack.chained, true);
  assert.equal(linked.strikes.length, 0);
  assert.ok(linked.attack.progress < .01);
  assert.equal(c.tick(.341).attack.stage, 3);
  assert.equal(c.tick(.573).attack.stage, 4);
});

test('late buffered input starts the next attack immediately without backdating its strike', () => {
  const c = createCombat({ progress: dragonRush() });
  c.click(0);
  assert.equal(c.tick(.19).strikes.length, 1);
  assert.equal(c.click(.20), true);
  assert.equal(c.attack.stage, 2);
  assert.equal(c.attack.progress, 0);
  assert.equal(c.tick(.20).strikes.length, 0);
  assert.equal(c.click(.21), true);
  assert.equal(c.click(.22), true);
  const rest = c.tick(2);
  assert.deepEqual(rest.strikes.map(s => s.stage), [2, 3, 4]);
});

test('kick strikes use their own contact range and still earn unarmed practice', () => {
  const progress = dragonRush();
  const saved = JSON.stringify(progress);
  const c = createCombat({ progress });
  for (const time of [0, .01, .02, .03]) c.click(time);
  const kicks = c.tick(2).strikes.filter(strike => strike.stage >= 3);
  assert.equal(kicks.length, 2);
  const target = { x: 0, y: 0, z: -.99, radius: .31, height: 1.65 };
  for (const strike of kicks) {
    assert.equal(strike.kind, 'punch');
    assert.ok(strike.strikeHeight >= .6 && strike.strikeHeight <= 1);
    assert.equal(findHitTarget({ ...strike, x: 0, y: 0, z: 0, yaw: 0 }, [target]), target);
    assert.equal(findHitTarget({ ...strike, x: 0, y: 0, z: 0, yaw: 0 }, [{ ...target, z: -1.2 }]), null);
    registerHit(progress, strike.kind);
  }
  const lowTarget = { ...target, height: .75 };
  assert.equal(findHitTarget({ ...kicks[1], x: 0, y: 0, z: 0, yaw: 0 }, [lowTarget]), lowTarget);
  assert.equal(progress.hits, 47);
  assert.equal(progress.poleHits, 0);
  assert.deepEqual(createProgress(JSON.parse(saved)), dragonRush());
  assert.deepEqual(createProgress(JSON.parse(JSON.stringify(progress))), progress);
});

test('combo windows expire and locked combos cannot become longer attack chains', () => {
  const p = practiced(8);
  learnCombo(p, 'double-strike');
  const c = createCombat({ progress: p });
  c.click(0); c.tick(.4);
  assert.equal(c.click(1.1), true);
  assert.equal(c.attack.stage, 1);
  const fresh = createCombat({ progress: createProgress() });
  fresh.click(0);
  assert.equal(fresh.click(.05), false);
  assert.deepEqual(fresh.tick(1).strikes.map(s => s.stage), [1]);
});

test('a deliberate follow-up inside the combo window advances instead of restarting', () => {
  const p = practiced(8);
  learnCombo(p, 'double-strike');
  const c = createCombat({ progress: p });
  c.click(0);
  assert.equal(c.tick(.35).strikes[0].stage, 1);
  assert.equal(c.click(.55), true);
  assert.equal(c.attack.stage, 2);
  assert.equal(c.tick(1).strikes[0].stage, 2);
});

test('an equipped learned pole combo chains exactly its three stages', () => {
  const p = practiced(12, 12);
  learnCombo(p, 'pole-flurry');
  const c = createCombat({ gadgets: [pole], progress: p });
  c.toggleGadget(); c.click(0); c.click(.1);
  const first = c.tick(.25);
  assert.equal(first.attack.stage, 2);
  assert.equal(c.click(.26), true);
  const rest = c.tick(2);
  assert.deepEqual([...first.strikes, ...rest.strikes].map(s => s.stage), [1, 2, 3]);
  assert.ok([...first.strikes, ...rest.strikes].every(s => s.kind === 'pole' && s.comboId === 'pole-flurry'));
  assert.equal(rest.attack, null);
});

test('a finisher cooldown cannot be bypassed by equipment switching or cancelled attacks', () => {
  const c = createCombat({ gadgets: [pole], progress: createProgress() });
  c.click(0);
  assert.equal(c.toggleGadget(), false);
  c.tick(.24);
  assert.equal(c.toggleGadget(), true);
  assert.equal(c.click(.26), false);
  assert.equal(c.click(.27), true);
  c.cancel();
  assert.equal(c.click(.28), false);
  assert.equal(c.tick(2).strikes.length, 0);
  assert.equal(c.click(2), true);
});

test('combo finishers recover before another chain can begin', () => {
  const c = createCombat({ progress: dragonRush() });
  for (const time of [0, .01, .02, .03]) c.click(time);
  const complete = c.tick(.98);
  assert.equal(complete.attack, null);
  assert.equal(complete.strikes.length, 4);
  assert.equal(c.click(1.02), false);
  assert.equal(c.click(1.03), true);
  assert.equal(c.attack.stage, 1);
  assert.equal(c.attack.chained, false);
});

test('cancel clears every queued continuation and retains the active attack recovery', () => {
  const c = createCombat({ progress: dragonRush(), gadgets: [pole] });
  for (const time of [0, .01, .02, .03]) c.click(time);
  c.tick(.17);
  c.cancel();
  assert.equal(c.toggleGadget(), true);
  assert.equal(c.click(.18), false);
  assert.deepEqual(c.tick(1), { attack: null, strikes: [] });
  c.click(1);
  const next = c.tick(2);
  assert.deepEqual(next.strikes.map(s => [s.kind, s.stage]), [['pole', 1]]);
});

test('F-style equipment toggling uses generic gadget IDs and switches attack kind', () => {
  const second = { id: 'other-avatar-staff', name: 'Other staff', kind: 'pole' };
  const c = createCombat({ gadgets: [pole, second], progress: createProgress() });
  assert.equal(c.equipped, null);
  assert.equal(c.selectedGadgetId, pole.id);
  assert.equal(c.selectGadget(second.id), true);
  assert.equal(c.toggleGadget(), true);
  assert.equal(c.equipped.id, second.id);
  assert.equal(c.selectGadget('missing'), false);
  c.click(0);
  const attack = c.tick(.2).attack;
  assert.equal(attack.kind, 'pole');
  assert.ok(attack.reach > .6);
  c.tick(1);
  assert.equal(c.toggleGadget(), true);
  assert.equal(c.equipped, null);
  assert.equal(createCombat().toggleGadget(), false);
});

test('nonfinite and backwards input clocks never poison animation or duplicate strikes', () => {
  const c = createCombat({ progress: createProgress() });
  c.click(2);
  assert.equal(c.click(NaN), false);
  assert.equal(c.tick(Infinity).strikes.length, 0);
  assert.ok(Number.isFinite(c.attack.progress));
  assert.equal(c.tick(1).attack.progress, 0);
  assert.equal(c.tick(3).strikes.length, 1);
  assert.equal(c.tick(2).strikes.length, 0);
  assert.ok(COMBOS.every(combo => Number.isInteger(combo.steps) && combo.steps > 0));
});
