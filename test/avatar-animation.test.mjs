import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createAttackPose, sampleAttackPose, ATTACK_POSE_FIELDS } from '../server/level-game/attack-motion.mjs';

// The production import is an authenticated route. Resolve that one import to the
// installed same-version renderer so the actual rig can be tested without a GPU.
const avatarPath = new URL('../server/level-game/avatar.mjs', import.meta.url);
const source = (await readFile(avatarPath, 'utf8'))
  .replace("'./three.module.js'", JSON.stringify(import.meta.resolve('three')))
  .replace("'./attack-motion.mjs'", JSON.stringify(new URL('../server/level-game/attack-motion.mjs', import.meta.url).href));
const { createAvatar } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const point = (avatar, name) => avatar.group.getObjectByName(name).getWorldPosition(new THREE.Vector3());
function settle(avatar, kind, stage) {
  for (let i = 0; i < 90; i++) avatar.update({time: i / 60, attack: {id: 1, kind, stage, progress: 0}});
}

test('attack clips return to the same guard and remain finite throughout their arcs', () => {
  for (const kind of ['punch', 'pole']) for (let stage = 1; stage <= (kind === 'pole' ? 3 : 4); stage++) {
    const guard = sampleAttackPose(kind, stage, NaN);
    const end = sampleAttackPose(kind, stage, 1);
    for (const field of ATTACK_POSE_FIELDS) {
      const delta = end[field] - guard[field];
      assert.ok(Math.abs(field.endsWith('StaffZ') || field === 'staffZ' ? Math.sin(delta / 2) : delta) < 1e-8, `${kind} ${stage} ${field} returns to guard`);
    }
    const pose = createAttackPose();
    for (let frame = 0; frame <= 120; frame++) {
      sampleAttackPose(kind, stage, frame / 120, pose);
      assert.ok(Object.values(pose).every(Number.isFinite));
    }
  }
});

test('planted boot soles stay on the floor through every grounded fighting clip', () => {
  for (const kind of ['punch', 'pole']) for (let stage = 1; stage <= (kind === 'pole' ? 3 : 4); stage++) {
    const avatar = createAvatar();
    if (kind === 'pole') avatar.setGadget('power-pole');
    settle(avatar, kind, stage);
    const feet = ['Left foot', 'Right foot'].map(name => avatar.group.getObjectByName(name));
    const anchors = feet.map(foot => foot.getWorldPosition(new THREE.Vector3()));
    for (let frame = 0; frame <= 60; frame++) {
      avatar.update({time: 1.5 + frame / 60, attack: {id: 1, kind, stage, progress: frame / 60}});
      avatar.group.updateMatrixWorld(true);
      for (let index = 0; index < feet.length; index++) {
        assert.ok(feet[index].getWorldPosition(new THREE.Vector3()).distanceTo(anchors[index]) < .004, `${kind} ${stage}: planted ankle`);
        assert.ok(Math.abs(new THREE.Box3().setFromObject(feet[index]).min.y) < .004, `${kind} ${stage}: flat sole`);
      }
      avatar.group.traverse(part => assert.ok(part.matrixWorld.elements.every(Number.isFinite)));
    }
  }
});

test('contact poses drive alternating fists forward while the other hand guards', () => {
  for (let stage = 1; stage <= 4; stage++) {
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

test('staff contact points stay in front of the avatar instead of sweeping off to its side', () => {
  for (let stage = 1; stage <= 3; stage++) {
    const avatar = createAvatar(); avatar.setGadget('power-pole');
    settle(avatar, 'pole', stage);
    avatar.update({time: 1.5, attack: {id: 1, kind: 'pole', stage, progress: .45}});
    avatar.group.updateMatrixWorld(true);
    const tip = new THREE.Vector3(0, .835, 0).applyMatrix4(avatar.group.getObjectByName('Power Pole').matrixWorld);
    assert.ok(tip.z < -.77 && tip.z > -1.05, `stage ${stage}: staff reaches forward`);
    assert.ok(Math.abs(tip.x) < .19, `stage ${stage}: contact stays in the aiming cone`);
  }
});
