import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World, Solid, Body, LAYER } from '../core/physics.js';
import { capsuleHitsRect, segmentHitsRect, rect } from '../core/geom.js';
import { Rng } from '../core/rng.js';
import { checksum, flatten } from '../core/checksum.js';
import { FixedTimestep } from '../core/timestep.js';

const DT = 1 / 60;

function room() {
  const w = new World();
  w.addSolid(new Solid(1100, 850, 2264, 100, { name: 'Floor' }));      // top at 800
  w.addSolid(new Solid(-32, 400, 64, 1000, { name: 'LeftWall' }));     // right face at 0
  w.addSolid(new Solid(2232, 400, 64, 1000, { name: 'RightWall' }));   // left face at 2200
  w.addSolid(new Solid(490, 749, 260, 48, { name: 'Step01' }));        // top at 725
  return w;
}

test('gravity lands the body on the floor and it rests there', () => {
  const w = room();
  const b = w.addBody(new Body(140, 730, 28, 52));
  for (let i = 0; i < 60; i++) { if (!b.onFloor) b.vy = Math.min(b.vy + 1500 * DT, 900); b.moveAndSlide(w, DT); }
  assert.equal(b.onFloor, true);
  assert.ok(Math.abs(b.cy - 774) < 1e-9, `rests at 774, got ${b.cy}`);
  assert.equal(b.vy, 0);
  b.moveAndSlide(w, DT); // zero velocity, still on floor (rest contact)
  assert.equal(b.onFloor, true);
});

test('walls stop horizontal motion and report a wall normal', () => {
  const w = room();
  const b = w.addBody(new Body(60, 774, 28, 52));
  b.onFloor = true;
  for (let i = 0; i < 40; i++) { b.vx = -280; b.moveAndSlide(w, DT); }
  assert.ok(Math.abs(b.cx - 14) < 1e-9, `stopped at x=14, got ${b.cx}`);
  assert.equal(b.onWall, true); assert.equal(b.wallNormalX, 1); assert.equal(b.vx, 0);
  assert.equal(b.onFloor, true, 'still on the floor while pushing the wall');
});

test('a one-pixel wall blocks a 41 px dash step (20 Hz) and a 2 px platform blocks a fast fall', () => {
  const w = room();
  const wall = w.addSolid(new Solid(260, 740, 1, 180));
  const b = w.addBody(new Body(200, 774, 28, 52));
  b.onFloor = true;
  for (let i = 0; i < 4; i++) { b.vx = 820; b.moveAndSlide(w, 1 / 20); }
  assert.ok(Math.abs(b.cx - 245.5) < 1e-9, `dash stops at the wall, x=${b.cx}`);
  assert.equal(b.onWall, true); assert.equal(b.wallNormalX, -1);
  w.removeSolid(wall);
  const thin = w.addSolid(new Solid(200, 690, 400, 2));
  const c = w.addBody(new Body(200, 630, 28, 52));
  c.vy = 500;
  for (let i = 0; i < 15 && !c.onFloor; i++) { c.vx = 820; c.moveAndSlide(w, DT); c.vy = Math.min(c.vy + 25, 900); }
  assert.equal(c.onFloor, true); assert.ok(c.cy < 664, `lands on the thin platform, y=${c.cy}`);
  w.removeSolid(thin);
});

test('floor snap keeps a walking body attached, but a jump leaves the floor', () => {
  const w = room();
  const b = w.addBody(new Body(600, 699, 28, 52)); // on Step01 (top 725, bottom 725)
  b.onFloor = true; b.moveAndSlide(w, DT); assert.equal(b.onFloor, true);
  b.vy = -560; b.moveAndSlide(w, DT);
  assert.equal(b.onFloor, false); assert.ok(b.cy < 699);
  // walking off the step edge: no floor within 6 px -> airborne
  const c = w.addBody(new Body(615, 699, 28, 52)); c.onFloor = true;
  c.vx = 280; c.moveAndSlide(w, DT); // right edge of Step01 is at 620 -> body (hw 14) still overlaps -> floor
  assert.equal(c.onFloor, true);
  c.cx = 640; c.moveAndSlide(w, DT); // fully past the edge, floor (800) is 75 px below
  assert.equal(c.onFloor, false);
});

test('layers and masks: targets do not block the player, the blade capsule finds them', () => {
  const w = room();
  w.addSolid(new Solid(1550, 761, 40, 56, { layer: LAYER.TARGETS, name: 'Dummy' }));
  const p = w.addBody(new Body(1520, 774, 28, 52));
  p.onFloor = true; p.vx = 280; for (let i = 0; i < 10; i++) p.moveAndSlide(w, DT);
  assert.ok(p.cx > 1550, 'player walks through the dummy');
  const hits = w.capsuleOverlaps(1500, 760, 1530, 760, 4, LAYER.TARGETS);
  assert.equal(hits.length, 1);
  assert.equal(w.capsuleOverlaps(1500, 700, 1530, 700, 4, LAYER.TARGETS).length, 0);
  assert.equal(w.segmentBlocked(1500, 774, 1600, 774, LAYER.WORLD), false);
  assert.equal(w.segmentBlocked(100, 774, 100, 900, LAYER.WORLD), true, 'ray into the floor is blocked');
});

test('geometry helpers', () => {
  assert.equal(segmentHitsRect(0, 0, 10, 10, rect(5, 5, 2, 2)), true);
  assert.equal(segmentHitsRect(0, 0, 10, 0, rect(5, 5, 2, 2)), false);
  assert.equal(capsuleHitsRect(0, 0, 10, 0, 1, rect(12, 0, 2, 2)), true, 'touches at distance 1');
  assert.equal(capsuleHitsRect(0, 0, 10, 0, 1, rect(12.5, 0, 2, 2)), false);
});

test('rng, checksum and timestep are deterministic', () => {
  const a = new Rng(271828), b = new Rng(271828);
  const sa = [], sb = [];
  for (let i = 0; i < 5; i++) { sa.push(a.randfRange(-1, 1)); sb.push(b.randfRange(-1, 1)); }
  assert.deepEqual(sa, sb);
  assert.ok(sa.every((v) => v >= -1 && v <= 1));
  assert.equal(checksum(flatten({ x: 1.23456, y: [true, 'ab'] })), checksum(flatten({ y: [true, 'ab'], x: 1.23456 })));
  assert.notEqual(checksum([1]), checksum([1.001]));
  const ts = new FixedTimestep(1 / 60);
  assert.equal(ts.advance(1 / 30), 2); assert.equal(ts.advance(5), 15); assert.equal(ts.tick, 17);
});
