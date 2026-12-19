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

test('a child can walk through low clearance that blocks the default player', () => {
  const overhang={minX:2,maxX:4,minY:1.5,maxY:2,minZ:-2,maxZ:2};
  const adult=createPlayer({x:0,y:0,z:0});
  const child=createPlayer({x:0,y:0,z:0,height:1.3,radius:.25});
  run(adult,input({x:1}),[overhang]);
  run(child,input({x:1}),[overhang]);
  assert.ok(Math.abs(adult.x-1.64)<.0001);
  assert.ok(child.x>6.9);
  assert.equal(child.y,0);
});

test('a child jump stops at the ceiling above its own head', () => {
  const ceiling={minX:-2,maxX:2,minY:1.5,maxY:2,minZ:-2,maxZ:2};
  const child=createPlayer({x:0,y:0,z:0,height:1.3,radius:.25});
  run(child,input({jump:true}),[ceiling],3);
  assert.ok(child.y>0);
  assert.ok(child.y<=.200001);
  assert.ok(child.vy<=0);
});

test('each player stops at walls according to its own collision radius', () => {
  const wall={minX:2,maxX:4,minY:0,maxY:8,minZ:-20,maxZ:20};
  const child=createPlayer({x:0,y:0,z:0,height:1.3,radius:.25});
  const adult=createPlayer({x:0,y:0,z:0});
  run(child,input({x:1}),[wall]);
  run(adult,input({x:1}),[wall]);
  assert.ok(Math.abs(child.x-1.75)<.0001);
  assert.ok(Math.abs(adult.x-1.64)<.0001);
});

test('a smaller collision radius fits through a narrow passage', () => {
  const walls=[
    {minX:-2,maxX:-.3,minY:0,maxY:3,minZ:-10,maxZ:-2},
    {minX:.3,maxX:2,minY:0,maxY:3,minZ:-10,maxZ:-2},
  ];
  const child=createPlayer({x:0,y:0,z:0,height:1.3,radius:.25});
  const adult=createPlayer({x:0,y:0,z:0});
  run(child,input({z:-1}),walls);
  run(adult,input({z:-1}),walls);
  assert.ok(child.z<-6.9);
  assert.ok(Math.abs(adult.z+1.64)<.0001);
});

test('invalid collision dimensions fall back to the default body size', () => {
  for(const value of [0,-1,NaN,Infinity,'1.3',null]) {
    const player=createPlayer({height:value,radius:value});
    assert.equal(player.height,1.8);
    assert.equal(player.radius,.36);
  }
  const child=createPlayer({height:1.3,radius:.25});
  assert.equal(child.height,1.3);
  assert.equal(child.radius,.25);
});
