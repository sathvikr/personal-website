import test from 'node:test';
import assert from 'node:assert/strict';
import { orbitPosition } from '../server/level-game/camera.mjs';

test('looking upward cannot put the third-person camera below the city ground', () => {
  for (const distance of [3.5,6.3,10]) {
    const camera = orbitPosition({x:0,y:1.42,z:0},0,-.35,distance);
    assert.ok(camera.y >= .3, `Camera at ${camera.y} for distance ${distance}`);
  }
});

test('camera orbit follows the player and rotates to either side', () => {
  assert.deepEqual(orbitPosition({x:4,y:3,z:7},0,0,6), {x:4,y:3,z:13});
  const right=orbitPosition({x:4,y:3,z:7},Math.PI/2,0,6);
  assert.ok(Math.abs(right.x-10)<.0001 && Math.abs(right.z-7)<.0001);
});
