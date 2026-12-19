import test from 'node:test';
import assert from 'node:assert/strict';
import { findHitTarget } from '../server/level-game/hit-detection.mjs';

const attack = {x:0,y:0,z:0,yaw:0,reach:2};
const dummy = (extra={}) => ({id:'practice',name:'Practice',x:0,y:0,z:-2,radius:0.4,height:1.65,...extra});
const wall = (extra={}) => ({minX:-1,maxX:1,minY:0,maxY:3,minZ:-1.1,maxZ:-0.9,...extra});

test('reach includes the target radius and the exact outer boundary', () => {
  const atBoundary=dummy({z:-2.4});
  assert.equal(findHitTarget(attack,[atBoundary],[]),atBoundary);
  assert.equal(findHitTarget(attack,[dummy({z:-2.401})],[]),null);
});

test('the facing cone rejects targets beside and behind the player', () => {
  assert.equal(findHitTarget(attack,[dummy({x:1.5,z:0})],[]),null);
  assert.equal(findHitTarget(attack,[dummy({z:1})],[]),null);
  const ahead=dummy({x:0.65,z:-1.5});
  assert.equal(findHitTarget(attack,[ahead],[]),ahead);
});

test('yaw rotates forward using the same negative sine and cosine as movement', () => {
  const left=dummy({x:-1.5,z:0});
  assert.equal(findHitTarget({...attack,yaw:Math.PI/2},[left],[]),left);
  assert.equal(findHitTarget({...attack,yaw:-Math.PI/2},[left],[]),null);
});

test('child-height strikes must overlap the target vertical bounds', () => {
  const normal=dummy();
  assert.equal(findHitTarget(attack,[normal],[]),normal);
  assert.equal(findHitTarget({...attack,y:1},[normal],[]),null);
  assert.equal(findHitTarget(attack,[dummy({y:0.9})],[]),null);
  const raised=dummy({y:2});
  assert.equal(findHitTarget({...attack,y:2},[raised],[]),raised);
});

test('an explicit strike height supports shorter and taller avatar proportions', () => {
  const low=dummy({height:0.6});
  assert.equal(findHitTarget(attack,[low],[]),null);
  assert.equal(findHitTarget({...attack,strikeHeight:0.45},[low],[]),low);
  assert.equal(findHitTarget({...attack,strikeHeight:2},[dummy()],[]),null);
});

test('a single strike selects only the nearest hittable target regardless of array order', () => {
  const far=dummy({id:'far',z:-2}),near=dummy({id:'near',z:-1});
  assert.equal(findHitTarget(attack,[far,near],[]),near);
  assert.equal(findHitTarget(attack,[near,far],[]),near);
});

test('solid walls block punches including thin and diagonal intersections', () => {
  const target=dummy();
  assert.equal(findHitTarget(attack,[target],[wall()]),null);
  assert.equal(findHitTarget(attack,[target],[wall({minZ:-1.00001,maxZ:-1})]),null);
  const diagonal=dummy({x:1,z:-2});
  assert.equal(findHitTarget(attack,[diagonal],[wall({minX:0.3,maxX:0.7})]),null);
});

test('geometry below the strike and walls beyond the target do not block it', () => {
  const target=dummy();
  assert.equal(findHitTarget(attack,[target],[wall({maxY:0.8})]),target);
  assert.equal(findHitTarget(attack,[target],[wall({minZ:-4,maxZ:-3})]),target);
  assert.equal(findHitTarget(attack,[target],[wall({minX:2,maxX:3})]),target);
});

test('a target own collider is ignored while another solid dummy still blocks the strike', () => {
  const own=wall({minZ:-2.4,maxZ:-1.6,minX:-0.4,maxX:0.4,maxY:1.65});
  const target=dummy({collider:own});
  assert.equal(findHitTarget(attack,[target],[own]),target);
  assert.equal(findHitTarget(attack,[target],[own,wall()]),null);
});

test('starting inside solid geometry cannot punch through it', () => {
  assert.equal(findHitTarget(attack,[dummy()],[wall({minZ:-1,maxZ:0.2})]),null);
});

test('empty targets and invalid strike coordinates safely miss', () => {
  assert.equal(findHitTarget(attack,[],[]),null);
  assert.equal(findHitTarget({...attack,x:NaN},[dummy()],[]),null);
  assert.equal(findHitTarget({...attack,reach:-1},[dummy()],[]),null);
});
