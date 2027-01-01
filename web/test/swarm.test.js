// Tick Mites (a swarm that chains) and the Silk Nurse (support that flees and mends).
import { test } from 'node:test';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { tunedHealth } from '../game/difficulty.js';
import { Checks } from './harness.js';

const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.frames(3); };

test('Mites and the nurse', () => {
  const c = new Checks('Mites and the nurse');
  const check = (ok, d) => c.check(ok, d);
  const s = new ClockworksStoryScene(); if (s.boss) s.boss.active = false;
  const mites = s.enemies.filter((e) => e.type === 'mite'); for (const e of s.enemies) if (e.type !== 'mite') e.aiEnabled = false;
  check(mites.length === 5 && mites.every((m) => m.state === 'sleep' && m.healthMax === 1), 'Five one-hit mites sleep in two clusters');
  const trio = mites.filter((m) => m.y < 500), p = s.player;
  settle(s, 4800, 399, 1); // on the same step, within every mite's sight
  let woke = false; for (let i = 0; i < 60 && !woke; i++) { s.frames(1); woke = trio.every((m) => m.state === 'chase'); }
  check(woke, 'The cluster wakes when the Shard comes near');
  const hp = p.health; let bitten = false; for (let i = 0; i < 180 && !bitten; i++) { s.frames(1); bitten = p.health < hp; }
  check(bitten && trio.some((m) => Math.abs(m.x - p.x) < 40), 'They scuttle to the Shard and bite');
  // one blow bursts a mite, and the burst takes the mite beside it
  const d = new ClockworksStoryScene(); if (d.boss) d.boss.active = false; for (const e of d.enemies) e.aiEnabled = false;
  const pair = d.enemies.filter((e) => e.type === 'mite' && e.y > 500);
  pair[1].setPosition(pair[0].x + 30, pair[0].y);
  pair[0].receiveHit(1, [pair[0].x - 10, pair[0].y]);
  check(pair[0].state === 'dead' && pair[1].state === 'dead', 'A burst mite takes its neighbour with it');
  check(!d.gateBlocked() || d.enemies.some((e) => e.health > 0 && e.type !== 'mite'), 'Mites count toward the relay like any enemy');
  d.restoreAtAnchor(); d.frames(2);
  check(pair.every((m) => m.health === 1 && m.state === 'sleep'), 'R puts the mites back to sleep');

  // the nurse keeps her distance and mends the wounded
  const m = new MetropolisScene(); const nurse = m.enemies.find((e) => e.type === 'nurse'), hound = m.enemies.find((e) => e.type === 'hound' && Math.abs(e.x - nurse.x) < 400);
  for (const e of m.enemies) if (e !== nurse) e.aiEnabled = false;
  check(!!nurse && nurse.healthMax === tunedHealth('nurse', 2) && !!hound, 'A nurse haunts the gallery near the hounds');
  settle(m, nurse.x - 120, 624, 1); const nx = nurse.x; let sawFlee = false; for (let i = 0; i < 30; i++) { m.frames(1); sawFlee = sawFlee || nurse.state === 'flee'; }
  check(sawFlee && nurse.x > nx + 40 && nurse.facing === -1, 'She backs away from the Shard, watching it');
  const H = hound.healthMax; hound.health = H - 2; settle(m, nurse.x - 600, 624, 1); nurse._mend = 0;
  const mended = []; nurse.on('mended', (o) => mended.push(o)); m.frames(5);
  check(mended[0] === hound && hound.health === H - 1, 'From afar she mends the wounded hound with a silk thread');
  m.frames(60 * 3);
  check(hound.health === H, 'Every few seconds another point returns');
  nurse._mend = 0; m.frames(5);
  check(hound.health === H && nurse.mended === 2, 'A whole enemy is left alone');
  nurse.health = 2; nurse.form.n = nurse.form.max; // in its last form: no change left to make it immune
  check(nurse.receiveHit(1, [nurse.x - 20, nurse.y]) === true && nurse.health === 1 && nurse.receiveHit(1, [nurse.x - 20, nurse.y]) === true && nurse.state === 'dead', 'At two health, two blows end her');
  c.finish();
});
