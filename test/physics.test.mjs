import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, stepPlayer } from '../server/level-game/physics.mjs';

const input = (extra={}) => ({x:0,z:0,jump:false,sprint:false,...extra});
const run = (player, command, boxes=[], frames=60) => { for(let i=0;i<frames;i++) stepPlayer(player,command,boxes,1/60); };

test('walking has consistent speed and normalized diagonal movement', () => {
  const straight=createPlayer({x:0,y:0,z:0}), diagonal=createPlayer({x:0,y:0,z:0});
  run(straight,input({z:-1})); run(diagonal,input({x:1,z:-1}));
  assert.ok(straight.z < -5 && straight.z > -9);
  assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z)-Math.abs(straight.z)) < .01);
  assert.equal(straight.y,0);
});

test('running is faster and releasing movement stops the player', () => {
  const walk=createPlayer({x:0,y:0,z:0}), runPlayer=createPlayer({x:0,y:0,z:0});
  run(walk,input({z:-1})); run(runPlayer,input({z:-1,sprint:true}));
  assert.ok(Math.abs(runPlayer.z)>Math.abs(walk.z)*1.4);
  const position=walk.z; run(walk,input()); assert.equal(walk.z,position);
});

test('solid walls stop movement while allowing sliding along the edge', () => {
  const p=createPlayer({x:0,y:0,z:0});
  const wall={minX:2,maxX:4,minY:0,maxY:8,minZ:-20,maxZ:20};
  run(p,input({x:1,z:-.4}),[wall]);
  assert.ok(p.x<=1.66); assert.ok(p.z < -1);
});

test('jump rises, lands, and holding jump does not cause automatic bouncing', () => {
  const p=createPlayer({x:0,y:0,z:0});
  stepPlayer(p,input({jump:true}),[],1/60);
  assert.ok(p.y>0); assert.equal(p.grounded,false);
  run(p,input({jump:true}),[],180);
  assert.equal(p.y,0); assert.equal(p.grounded,true);
  stepPlayer(p,input(),[],1/60);
  stepPlayer(p,input({jump:true}),[],1/60);
  assert.ok(p.y>0);
});

test('falling onto a solid surface lands on top, and small steps can be walked over', () => {
  const platform={minX:-2,maxX:2,minY:0,maxY:1,minZ:-2,maxZ:2};
  const p=createPlayer({x:0,y:4,z:0});
  run(p,input(),[platform],120);
  assert.equal(p.y,1); assert.equal(p.grounded,true);
  const step={minX:1,maxX:2,minY:0,maxY:.2,minZ:-2,maxZ:2};
  const q=createPlayer({x:0,y:0,z:0});
  run(q,input({x:1}),[step],12);
  assert.ok(q.x>1); assert.equal(q.y,.2);
});
