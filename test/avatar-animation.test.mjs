import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createAttackPose, sampleAttackPose, ATTACK_POSE_FIELDS } from '../server/level-game/attack-motion.mjs';
import { createCombat, createProgress, learnCombo } from '../server/level-game/combat.mjs';

// The production import is an authenticated route. Resolve that one import to the
// installed same-version renderer so the actual rig can be tested without a GPU.
const avatarPath = new URL('../server/level-game/avatar.mjs', import.meta.url);
const source = (await readFile(avatarPath, 'utf8'))
  .replace("'./three.module.js'", JSON.stringify(import.meta.resolve('three')))
  .replace(/'\.\/(attack-motion|sasuke|costume)\.mjs'/g, (_, name) => JSON.stringify(new URL(`../server/level-game/${name}.mjs`, import.meta.url).href));
const { createAvatar } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const point = (avatar, name) => avatar.group.getObjectByName(name).getWorldPosition(new THREE.Vector3());
function settle(avatar, kind, stage) {
  for (let i = 0; i < 90; i++) avatar.update({time: i / 60, attack: {id: 1, kind, stage, progress: 0}});
}

test('attack clips return to the same guard and remain finite throughout their arcs', () => {
  for (const kind of ['punch', 'kunai']) for (let stage = 1; stage <= (kind === 'kunai' ? 3 : 4); stage++) {
    const guard = sampleAttackPose(kind, stage, NaN);
    const end = sampleAttackPose(kind, stage, 1);
    for (const field of ATTACK_POSE_FIELDS) {
      const delta = end[field] - guard[field];
      assert.ok(Math.abs(delta) < 1e-8, `${kind} ${stage} ${field} returns to guard`);
    }
    const pose = createAttackPose();
    for (let frame = 0; frame <= 120; frame++) {
      sampleAttackPose(kind, stage, frame / 120, pose);
      assert.ok(Object.values(pose).every(Number.isFinite));
    }
  }
});

test('support boots stay planted and kicking boots clear the floor throughout all clips', () => {
  for (const kind of ['punch', 'kunai']) for (let stage = 1; stage <= (kind === 'kunai' ? 3 : 4); stage++) {
    const avatar = createAvatar();
    if (kind === 'kunai') avatar.setGadget(kind);
    settle(avatar, kind, stage);
    const feet = ['Left foot', 'Right foot'].map(name => avatar.group.getObjectByName(name));
    const anchors = feet.map(foot => foot.getWorldPosition(new THREE.Vector3()));
    for (let frame = 0; frame <= 60; frame++) {
      avatar.update({time: 1.5 + frame / 60, attack: {id: 1, kind, stage, progress: frame / 60}});
      avatar.group.updateMatrixWorld(true);
      for (let index = 0; index < feet.length; index++) {
        const kicking = kind === 'punch' && ((stage === 3 && index === 0) || (stage === 4 && index === 1));
        const soleY = new THREE.Box3().setFromObject(feet[index]).min.y;
        if (!kicking) {
          assert.ok(feet[index].getWorldPosition(new THREE.Vector3()).distanceTo(anchors[index]) < .004, `${kind} ${stage}: planted ankle at ${frame / 60}`);
          assert.ok(Math.abs(soleY) < .004, `${kind} ${stage}: flat sole`);
        } else assert.ok(soleY > -.006, `stage ${stage}: kicking boot stays above ground at ${frame / 60}`);
      }
      avatar.group.traverse(part => assert.ok(part.matrixWorld.elements.every(Number.isFinite)));
    }
  }
});

test('contact poses drive alternating fists forward while the other hand guards', () => {
  for (let stage = 1; stage <= 2; stage++) {
    const avatar = createAvatar();
    settle(avatar, 'punch', stage);
    avatar.update({time: 1.5, attack: {id: 1, kind: 'punch', stage, progress: .45}});
    avatar.group.updateMatrixWorld(true);
    const activeName = stage === 1 || stage === 3 ? 'Left fist' : 'Right fist';
    const guardName = activeName === 'Left fist' ? 'Right fist' : 'Left fist';
    const active = point(avatar, activeName), guard = point(avatar, guardName);
    assert.ok(active.z < -.44, `stage ${stage}: fist reaches the target`);
    assert.ok(Math.abs(active.x) < .14, `stage ${stage}: aim stays forward during the torso turn`);
    assert.ok(active.z < guard.z - .14, `stage ${stage}: nonstriking hand stays back`);
    assert.ok(guard.y > .73, `stage ${stage}: nonstriking hand guards the face`);
  }
});

test('kunai cuts cross the target in opposite diagonals before the forward thrust in both views', () => {
  const progress = createProgress({version: 2, hits: 12, weaponHits: 12});
  assert.ok(learnCombo(progress, 'kunai-flurry'));
  const combat = createCombat({gadgets: createAvatar().gadgets, progress});
  combat.toggleGadget();
  for (let click = 0; click < 3; click++) combat.click(click * .05);
  const { strikes } = combat.tick(2);
  assert.deepEqual(strikes.map(s => s.move), ['cut', 'reverse-cut', 'thrust']);
  for (const {stage, reach, strikeHeight} of strikes) {
    const avatar = createAvatar();
    assert.equal(avatar.setGadget('kunai'), 'kunai');
    settle(avatar, 'kunai', stage);
    const blade = avatar.group.getObjectByName('Kunai');
    const fpBlade = avatar.firstPersonGroup.getObjectByName('First person Kunai');
    assert.equal(blade.parent.name, 'Right fist');
    assert.ok(fpBlade.visible);
    const tipY = new THREE.Box3().setFromObject(blade.clone()).max.y;
    const tip = part => part.localToWorld(new THREE.Vector3(0, tipY, 0));
    function sample(t) {
      avatar.update({time: 1.5 + t * .25, attack: {id: 1, kind: 'kunai', stage, progress: t}});
      return [tip(blade), tip(fpBlade)];
    }
    const windup = sample(.22), contact = sample(.45);
    const guard = point(avatar, 'Left fist');
    assert.ok(guard.y > .73 && guard.z > -.40, `stage ${stage}: free hand guards the face`);
    assert.ok(Math.abs(contact[0].z + reach) < .03, `stage ${stage}: reach matches the blade tip`);
    assert.ok(Math.abs(contact[0].y - strikeHeight) < .03, `stage ${stage}: impact matches the blade height`);
    assert.ok(Math.abs(contact[1].y) < .06, `stage ${stage}: blade meets the crosshair`);
    const grip = fpBlade.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.abs(grip.x - contact[1].x) > .14 && contact[1].y - grip.y > .09,
      `stage ${stage}: first-person fist clears the diagonal blade`);
    const finish = sample(.68);
    for (const view of [0, 1]) {
      assert.ok(Math.abs(contact[view].x) < .06, `stage ${stage}: contact stays on aim`);
      if (stage === 3) {
        assert.ok(contact[view].z < windup[view].z - .25, 'thrust extends straight ahead');
      } else {
        const start = stage === 1 ? windup[view] : finish[view];
        const end = stage === 1 ? finish[view] : windup[view];
        for (const axis of ['x', 'y']) {
          assert.ok(start[axis] > contact[view][axis] + .08 && end[axis] < contact[view][axis] - .08,
            `stage ${stage} view ${view}: diagonal cut traverses ${axis}`);
        }
      }
    }
  }
});

test('the kunai keeps its reach while moving or airborne', () => {
  const conditions = [{}, {speed: 3}, {speed: 3, grounded: false}];
  for (const stage of [1, 2, 3]) {
    const contacts = conditions.map(condition => {
      const avatar = createAvatar();
      avatar.setGadget('kunai');
      const attack = {id: 1, kind: 'kunai', stage, progress: .45};
      for (let n = 0; n < 60; n++) {
        avatar.update({time: n / 60, ...condition, attack});
      }
      return avatar.group.getObjectByName('Kunai').localToWorld(new THREE.Vector3(0, .56, 0));
    });
    for (const moving of contacts.slice(1)) {
      assert.ok(moving.distanceTo(contacts[0]) < .02, `stage ${stage}: locomotion preserves weapon contact`);
    }
  }
});

test('both kunai cuts carry wrist velocity through contact', () => {
  for (const stage of [1, 2]) {
    const [before, impact, after] = [.449, .45, .451].map(t => sampleAttackPose('kunai', stage, t));
    for (const field of ['rightX', 'rightY', 'fpRX', 'fpRY']) {
      const entering = impact[field] - before[field], leaving = after[field] - impact[field];
      assert.ok(Math.abs(entering) > .0001 && Math.abs(leaving / entering - 1) < .05,
        `stage ${stage}: ${field} carries through the cut`);
    }
  }
});

test('cut streaks follow the real blade tip in both views and clear on cancel', () => {
  const avatar = createAvatar();
  avatar.group.position.set(8,.14,5);
  avatar.group.rotation.y = .65;
  avatar.setGadget('kunai');
  settle(avatar,'kunai',1);
  for (let i = 0; i <= 12; i++) {
    avatar.update({time: 1.5 + i / 120, attack: {id: 1, kind:'kunai', stage: 1, progress: .25 + i / 60}});
  }
  for (const [root, name] of [[avatar.group, 'Kunai'], [avatar.firstPersonGroup, 'First person Kunai']]) {
    const strip = root.getObjectByName('Blade trail');
    const tip = root.getObjectByName(name).localToWorld(new THREE.Vector3(0,.56,0));
    const head = new THREE.Vector3().fromBufferAttribute(strip.geometry.getAttribute('position'), 0);
    assert.ok(strip.visible && strip.geometry.drawRange.count > 0);
    assert.ok(head.distanceTo(root.worldToLocal(tip)) < 1e-6);
  }
  avatar.update({time: 1.61});
  for (const root of [avatar.group, avatar.firstPersonGroup]) assert.equal(root.getObjectByName('Blade trail').visible, false);
});

test('kick contacts extend a real boot while both hands keep guarding', () => {
  for (const stage of [3, 4]) {
    const avatar = createAvatar(); settle(avatar, 'punch', stage);
    avatar.update({time: 1.5, attack: {id: 1, kind: 'punch', stage, progress: .45}});
    avatar.group.updateMatrixWorld(true);
    const foot = avatar.group.getObjectByName(stage === 3 ? 'Left foot' : 'Right foot');
    const bounds = new THREE.Box3().setFromObject(foot);
    assert.ok(bounds.min.z < (stage === 3 ? -.70 : -.76), `stage ${stage}: boot reaches target`);
    assert.ok(bounds.max.y > .73 && bounds.min.y > .49, `stage ${stage}: kick reaches the body`);
    for (const name of ['Left fist', 'Right fist']) {
      const fist = point(avatar, name);
      assert.ok(fist.y > .78 && fist.z > -.40, `stage ${stage}: ${name} keeps guarding`);
    }
    avatar.firstPersonGroup.updateMatrixWorld(true);
    const leg = avatar.firstPersonGroup.getObjectByName(stage === 3 ? 'First person left kick' : 'First person right kick');
    assert.ok(leg.visible, 'first-person kick is a visible articulated leg');
    assert.equal(leg.position.y, -.46, 'upper leg stays anchored below camera frame');
    const fpBoot = leg.getObjectByName(stage === 3 ? 'Left foot' : 'Right foot');
    const fpBounds = new THREE.Box3().setFromObject(fpBoot);
    assert.ok(fpBounds.min.z < -.82, 'the first-person boot extends forward');
  }
});

for (const kind of ['punch', 'kunai']) test(`early ${kind} links inherit the exact preceding pose without a guard snap`, () => {
  const avatar = createAvatar();
  if (kind === 'kunai') avatar.setGadget(kind);
  settle(avatar, kind, 1);
  let time = 1.5;
  for (let stage = 1; stage < (kind === 'kunai' ? 3 : 4); stage++) {
    for (let frame = 0; frame <= 34; frame++) {
      avatar.update({time, attack: {id: stage, kind, stage, progress: frame / 50, chained: stage > 1}});
      time += 1 / 120;
    }
    // Keep time unchanged at the boundary to isolate pose continuity from idle breathing.
    time -= 1 / 120;
    avatar.group.updateMatrixWorld(true); avatar.firstPersonGroup.updateMatrixWorld(true);
    const before = [];
    for (const rig of [avatar.group, avatar.firstPersonGroup]) rig.traverse(part => before.push([...part.matrixWorld.elements]));
    avatar.update({time, attack: {id: stage + 1, kind, stage: stage + 1, progress: 0, chained: true}});
    avatar.group.updateMatrixWorld(true); avatar.firstPersonGroup.updateMatrixWorld(true);
    let index = 0;
    for (const rig of [avatar.group, avatar.firstPersonGroup]) rig.traverse(part => {
      const previous = before[index++];
      for (let i = 0; i < 16; i++) assert.ok(Math.abs(part.matrixWorld.elements[i] - previous[i]) < 1e-8, `stage ${stage}: ${part.name} continuous transform`);
    });
    time += 1 / 120;
  }
});


test('moving and airborne kicks keep full extension without pinning the airborne support foot', () => {
  for (const stage of [3, 4]) for (const condition of [{speed: 3, grounded: true}, {speed: 3, grounded: false, verticalVelocity: 2}]) {
    const avatar = createAvatar();
    for (let i = 0; i < 90; i++) avatar.update({time: i / 60, ...condition, attack: {id: 1, kind: 'punch', stage, progress: 0}});
    avatar.update({time: 1.5, ...condition, attack: {id: 1, kind: 'punch', stage, progress: .45}});
    avatar.group.updateMatrixWorld(true);
    const active = avatar.group.getObjectByName(stage === 3 ? 'Left foot' : 'Right foot');
    const support = avatar.group.getObjectByName(stage === 3 ? 'Right foot' : 'Left foot');
    const boot = new THREE.Box3().setFromObject(active);
    assert.ok(boot.min.z < (stage === 3 ? -.70 : -.76), `stage ${stage}: moving/airborne boot retains reach`);
    assert.ok(boot.max.y > .73, `stage ${stage}: moving/airborne boot retains height`);
    if (!condition.grounded) {
      const plantedLocation = new THREE.Vector3(stage === 3 ? .15285 : -.15285, .0729624, stage === 3 ? .0797496 : -.0930412);
      assert.ok(support.getWorldPosition(new THREE.Vector3()).distanceTo(plantedLocation) > .05, 'airborne support foot follows the jump pose');
    }
    avatar.group.traverse(part => assert.ok(part.matrixWorld.elements.every(Number.isFinite)));
  }
});
