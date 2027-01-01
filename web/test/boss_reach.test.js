// Edge-sniper check for every boss (the owner reported standing at the map edge facing the
// Last Clockmaker: his attacks did not reach and he could be killed from afar). For each
// boss: wake it, put the Shard at each arena edge, just outside it, and at the region's far
// ends, then stand still (no guard) and chant whenever ready, plain, charged and from a jump,
// for 90 seconds. Inside the arena the boss must reach the Shard; anywhere else the boss must
// lose nothing. Either way, no spot lets the Shard wear a boss down untouched.
import { test } from 'node:test';
import { CryptsScene } from '../game/scene_crypts.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { Checks } from './harness.js';

const BOSSES = [['the Bell-Knight', CryptsScene], ['Valerian', TheatreScene], ['the Mother Weaver', GardenScene], ['the Last Clockmaker', ClockworksStoryScene], ['the Shattered Vessel', MirrorScene]];

/** The top of the highest walkable floor under x (or null). */
function floorAt(scene, x) {
  const under = scene.world.solids.filter((s) => s.enabled && s.data && s.data.ashRim !== false && x >= s.cx - s.hw + 2 && x <= s.cx + s.hw - 2);
  if (!under.length) return null;
  return Math.min(...under.map((s) => s.cy - s.hh));
}

function standoff(Ctor, x) {
  const s = new Ctor(), p = s.player, I = s.input, b = s.boss;
  for (const e of s.enemies) e.aiEnabled = false;
  Object.assign(p.abilities, { dash: true, chant: true });
  // wake the boss from just inside its trigger line
  const tx = b.triggerX + 30, ty = floorAt(s, tx);
  I.releaseAll(); p.setPosition(tx, ty - 26); p.body.vx = 0; p.body.vy = 0;
  for (let i = 0; i < 180 && !b.active; i++) s.frames(1);
  if (!b.active) return { woke: false };
  // A forced teleport outside the seal is a diagnostic only. Exercise the
  // original out-of-arena damage rule without the new physical containment;
  // real escape prevention is independently covered in arena_seal.test.js.
  if(x<b.arenaLeft-8||x>b.arenaRight+8){s.arenaSeal.open();s.arenaSeal.tryClose=()=>false;}
  // then stand at the spot under test
  const fy = floorAt(s, x);
  p.setPosition(x, fy - 26); p.body.vx = 0; p.body.vy = 0; p.invulnerabilityRemaining = 0; s.frames(2);
  const hp0 = p.health, boss0 = b.health;
  let plan = null, mode = 0, took = false;
  for (let i = 0; i < 90 * 60; i++) {
    if (!plan && p.chantCooldownRemaining <= 0 && p.isOnFloor()) { p.facing = Math.sign(b.x - p.x) || 1; plan = { kind: mode++ % 3, t: 0 }; }
    if (plan) {
      const t = plan.t++;
      if (plan.kind === 0) { if (t === 0) I.press('chant'); else { I.release('chant'); plan = null; } }
      else if (plan.kind === 1) { if (t === 0) I.press('chant'); else if (t >= 36) { I.release('chant'); plan = null; } }
      else { if (t === 0) I.press('jump'); else if (t === 12) I.press('chant'); else if (t === 13) I.release('chant'); else if (t >= 20) { I.release('jump'); plan = null; } }
    }
    s.frames(1);
    if (p.health < hp0) { took = true; break; }
  }
  I.releaseAll();
  return { woke: true, took, lost: boss0 - b.health, inArena: x >= b.arenaLeft - 8 && x <= b.arenaRight + 8, y: fy };
}

test('No boss can be worn down from a spot its attacks miss', () => {
  const c = new Checks('Boss reach');
  const check = (ok, d) => c.check(ok, d);
  for (const [name, Ctor] of BOSSES) {
    const probe = new Ctor(), b = probe.boss, width = probe.data.width;
    const span = b.arenaRight - b.arenaLeft;
    // just outside each wall: the nearest floor beyond it (a step, a ledge, a doorway), searching outward
    const outside = (x0, dir) => { for (let x = x0; Math.abs(x - x0) <= 400; x += dir * 20) if (x > 20 && x < width - 20 && floorAt(probe, x) !== null) return x; return null; };
    const xs = [...new Set([b.arenaLeft + 6, b.arenaRight - 6, outside(b.arenaLeft - 40, -1), outside(b.arenaRight + 40, 1), 40, width - 40, b.x - 80, b.x + 80, b.arenaLeft + span * 0.25, b.arenaLeft + span * 0.5, b.arenaLeft + span * 0.75].filter((x) => x !== null).map(Math.round))].filter((x) => x > 20 && x < width - 20 && floorAt(probe, x) !== null);
    for (const x of xs) {
      const r = standoff(Ctor, x);
      if (!r.woke) { check(false, `${name} wakes when the Shard crosses its trigger line`); break; }
      if (r.inArena) check(r.took, `${name}: standing still at x=${x} in the arena, the Shard is reached within 90 s (boss lost ${r.lost})`);
      else check(r.lost === 0, `${name}: from x=${x} (outside the arena, floor ${r.y}) the boss loses nothing (lost ${r.lost}, Shard hit: ${r.took})`);
    }
  }
  c.finish();
});
