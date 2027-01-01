// The Last Clockmaker: both phases, every attack and its counter, the stopped time, the end.
import { test } from 'node:test';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { Checks } from './harness.js';
import { LADDER } from '../game/boss_ladder.js';

const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.player.attackCooldownRemaining = 0; s.player._attackVisualRemaining = 0; s.player.dashCooldownRemaining = 0; s.player._slideCooldown = 0; if (s.player.isLow) s.player._setHeight(52); s.frames(3); };
const waitState = (b, s, state, max) => { for (let i = 0; i < max; i++) { if (b.state === state) return true; s.frames(1); } return b.state === state; };
const fresh = () => { const s = new ClockworksStoryScene(); for (const e of s.enemies) e.aiEnabled = false; s.player.abilities.dash = true; s.player.abilities.chant = true; return s; };
const trigger = (s) => { settle(s, 5330, 324, 1); for (let i = 0; i < 10 && s.boss.state === 'fused'; i++) s.frames(1); };

test('The Last Clockmaker', () => {
  const c = new Checks('The Last Clockmaker');
  const check = (ok, d) => c.check(ok, d);
  const s = fresh(); const b = s.boss, p = s.player;
  check(b && b.type === 'clockmaker' && b.state === 'fused' && !b.active && b.healthMax === Math.round(30 * LADDER.clockmaker.health), 'The story clockworks ends with the Clockmaker fused into the observatory clock');
  check(b.receiveHit(1, [5400, 300]) === false, 'Before he wakes nothing hurts him');
  trigger(s);
  check(b.active && b.state === 'intro', 'Crossing into the Observatory wakes him');
  check(s.hud.message === 'clock.msg.boss_intro', 'The HUD names the fight');
  for (let i = 0; i < 100 && b.state === 'intro'; i++) s.frames(1);
  check(b.state === 'sweep_wind', 'His first move is the pendulum sweep');
  // closed: the blade rings off; the chant hurts; the guard break cracks him
  check(b.receiveHit(1, [p.x, p.y]) === false && b.health === b.healthMax, 'Closed, a blade blow rings off his plates');
  check(b.receiveHit(1, [p.x, p.y], 'chant') === true && b.health === b.healthMax && b.open > 0, 'The chant jams the escapement open for a moment, and hurts nothing by itself');
  b.open = 0;
  check(b.receiveHit(1, [p.x, p.y], 'guardbreak') === true && b.cracked > 0 && b.vulnerable, 'The guard break cracks him open');
  check(b.receiveHit(1, [p.x, p.y]) === true && b.health === b.healthMax - 1, 'While cracked, the blade lands');
  b.cracked = 0;
  // the sweep: a standing Shard is hit; a sliding one passes under
  check(waitState(b, s, 'sweep', 60) && b.sweep, 'The blade sweeps along the floor');
  const hp = p.health; settle(s, b.sweep.x + (b.sweep.dir > 0 ? 120 : -120), 324, -b.sweep.dir); p.invulnerabilityRemaining = 0;
  let hit = false; for (let i = 0; i < 30 && b.state === 'sweep'; i++) { s.frames(1); if (p.health < hp) { hit = true; break; } }
  check(hit, 'A standing Shard is swept');
  const s2 = fresh(); const b2 = s2.boss, p2 = s2.player; trigger(s2); for (let i = 0; i < 100 && b2.state === 'intro'; i++) s2.frames(1);
  waitState(b2, s2, 'sweep', 60);
  settle(s2, b2.sweep.x + b2.sweep.dir * 330, 324, b2.sweep.dir); p2.invulnerabilityRemaining = 0; s2.input.press(b2.sweep.dir > 0 ? 'move_right' : 'move_left'); s2.frames(1); s2.input.press('slide'); // the telegraph gave time: slide as it comes
  let safe = true; for (let i = 0; i < 40 && b2.state === 'sweep'; i++) { s2.frames(1); if (p2.health < 5) safe = false; }
  check(safe, 'A sliding Shard passes under the blade');
  // gears: fall on the lanes; a raised guard stops one
  const g = fresh(); const gb = g.boss, gp = g.player; trigger(g); for (let i = 0; i < 100 && gb.state === 'intro'; i++) g.frames(1);
  gb._step = 1; gb._setState('choose'); g.frames(1);
  check(gb.state === 'gears_wind' && gb.lanes.length === 3, 'The gears telegraph three lanes around the Shard');
  settle(g, gb.lanes[0], 324, 1); g.input.press('guard'); g.frames(3); gp.invulnerabilityRemaining = 0;
  let gears = 0; for (let i = 0; i < 120; i++) { g.frames(1); gears = Math.max(gears, g.projectiles.filter((q) => q.kind === 'gear').length); }
  check(gears === 3 && gp.health === 5 && gp.blocks >= 1, 'Three gears fall; the guard stops the one on the Shard');
  // the tick opens the chest for a second
  const t = fresh(); const tb = t.boss, tp = t.player; trigger(t); for (let i = 0; i < 100 && tb.state === 'intro'; i++) t.frames(1);
  const ticks = []; tb.on('tick', () => ticks.push(t.tickCount));
  for (let i = 0; i < 60 * 4; i++) t.frames(1);
  check(ticks.length >= 1 && tb.tickEvery === 3.2, 'The escapement ticks every 3.2 seconds');
  tb._tickClock = tb.tickEvery; t.frames(1);
  check(tb.open > 0 && tb.vulnerable && tb.receiveHit(1, [tp.x, tp.y]) === true, 'On the tick the chest is open and a blow lands');
  // phase 2 at half health; the pull, broken by a slide or the chant; stopped time
  const h = fresh(); const hb = h.boss, hp2 = h.player; trigger(h); for (let i = 0; i < 100 && hb.state === 'intro'; i++) h.frames(1);
  hb.health = 16; hb.open = 1; const wasIn = hb.state; hb.receiveHit(1, [hp2.x, hp2.y]); h.frames(1);
  const seen = [wasIn]; for (let i = 0; i < 360 && hb.state !== 'tear'; i++) { if (seen.at(-1) !== hb.state) seen.push(hb.state); h.frames(1); }
  check(hb.state === 'tear' && !['sweep_wind', 'sweep', 'pull_wind', 'pull', 'gears_wind', 'stop_wind'].includes(seen.at(-1)), `At half health the face shatters (tear), once the blow in hand has run (${seen.join(' > ')} > tear)`);
  for (let i = 0; i < 120 && hb.state === 'tear'; i++) h.frames(1);
  check(hb.phase2 && hb.state === 'pull_wind', 'Phase 2 opens with the silk pull');
  settle(h, 5400, 324, 1); for (let i = 0; i < 60 && hb.state === 'pull_wind'; i++) h.frames(1);
  check(hb.state === 'pull' && hb.pull && hb.pull.holding, 'The thread takes hold of the Shard');
  const x0 = hp2.x; h.frames(6);
  check(hp2.x > x0 + 20, 'It drags the Shard toward him');
  h.input.press('move_left'); h.frames(1); h.input.press('slide'); h.frames(2);
  check(!hb.pull && hb.state === 'recover', 'A slide breaks the grip');
  const k = fresh(); const kb = k.boss, kp = k.player; trigger(k); for (let i = 0; i < 100 && kb.state === 'intro'; i++) k.frames(1);
  kb.health = 15; kb.phase2 = true; kb._step = 0; kb._setState('pull_wind', 0.01); settle(k, 5400, 324, 1); k.frames(2);
  check(kb.state === 'pull', 'Pulled again');
  kp.chantCooldownRemaining = 0; kp.tryChant(); k.frames(2);
  check(!kb.pull && kb.state === 'recover', 'The chant cuts the thread');
  // stopped time: mites freeze, the Shard moves, the boss is open
  const z = fresh(); const zb = z.boss, zp = z.player; trigger(z); for (let i = 0; i < 100 && zb.state === 'intro'; i++) z.frames(1);
  const mite = z.enemies.find((e) => e.type === 'mite'); mite.aiEnabled = true; mite.state = 'chase'; mite.setPosition(5300, 343); mite.body.vx = 100;
  zb.phase2 = true; zb._setState('stop_wind', 0.01); settle(z, 5450, 324, 1); z.frames(2);
  check(z.timeStop > 0, 'He stops time');
  const mx = mite.x; z.input.press('move_right'); z.frames(20);
  check(Math.abs(mite.x - mx) < 0.01 && zp.x > 5460, 'The mite stands frozen while the Shard runs');
  check(zb.vulnerable && zb.receiveHit(1, [zp.x, zp.y]) === true, 'And every blow lands while time stands still');
  for (let i = 0; i < 120 && z.timeStop > 0; i++) z.frames(1);
  check(z.timeStop === 0, 'Time resumes');
  // the end: the relay waits for him, then opens
  const e = fresh(); const eb = e.boss; trigger(e); for (let i = 0; i < 100 && eb.state === 'intro'; i++) e.frames(1);
  for (const en of e.enemies) if (en.type === 'warden') { en.pendulum = 'rest'; en.receiveHit(9, [en.x - 30, en.y]); } else en.receiveHit(9, [en.x - 30, en.y], 'chant');
  // the doorway is no refuge: a Shard that keeps its distance gets a volley wherever it stands
  const far = fresh(); const fb = far.boss; trigger(far); for (let i = 0; i < 100 && fb.state === 'intro'; i++) far.frames(1);
  settle(far, 5205, 324, 1); for (let i = 0; i < 60 * 6 && fb.state !== 'gears_wind'; i++) far.frames(1);
  check(fb.state === 'gears_wind' && fb.lanes.some((x) => Math.abs(x - 5230) < 40), 'From the doorway the gears still come down on the Shard');
  check(fb.arenaLeft <= 5205 && fb.arenaRight >= 6085, 'And the pendulum sweeps the whole Observatory floor');
  check(e.gateBlocked(), 'With every other thing dead the relay still waits for the Clockmaker');
  eb.health = 1; eb.open = 2; eb.receiveHit(1, [5400, 300]); e.frames(Math.round(2.5 / e.dt) + 2);
  check(eb.state === 'dead' && !e.gateBlocked() && e.hud.message === 'clock.msg.boss_dead', 'He lets go of the clock and the relay can be lit');
  settle(e, 5660, 324, 1); e.frames(3);
  check(e.interactWith(e.relay) && e.completed && e.hud.message === 'clock.msg.complete', 'The Observatory turns again: the prototype ends');
  // the owner's report (2026-10-15): he alone is killed, the rest of the region still lives
  const o = fresh(); const ob = o.boss, op = o.player; trigger(o); for (let i = 0; i < 100 && ob.state === 'intro'; i++) o.frames(1);
  check(!o.enemies.some((en) => en.type === 'warden' && en.x > ob.arenaLeft - 50 && en.x < ob.arenaRight), 'No warden fights beside him');
  ob.open = 2; ob.receiveHit(ob.health, [5400, 300]); o.frames(Math.round(2.5 / o.dt) + 2);
  check(ob.state === 'dead' && o.enemies.some((en) => en.health > 0) && !o.gateBlocked(), 'Only he dies, the rest of the region lives, and the relay opens');
  // his gift: a light on the floor between the door and the relay, taken by walking to the relay
  check(ob.reward && !ob.reward.collected && ob.reward.x > ob.arenaLeft && ob.reward.x < o.relay.x && Math.abs(ob.reward.y - (ob.floorTop - 24)) < 1, 'He leaves a light on the floor between the door and the relay');
  settle(o, 5300, 324, 1); o.input.press('move_right'); for (let i = 0; i < 90 && !ob.reward.collected; i++) o.frames(1); o.input.release('move_right');
  check(ob.reward.collected && op.abilities.lastSecond && op.healthMax === 6 && op.health === 6 && o.hud.message === 'clock.msg.last_second', 'Walking into it, the Shard takes the last second: one more blow (6 health)');
  // a death or R on the way to the relay does not bring him back
  o.restoreAtAnchor(); o.frames(2);
  check(ob.state === 'dead' && !o.gateBlocked() && op.healthMax === 6 && op.health === 6, 'A death or R before the relay keeps him beaten and the gift kept');
  settle(o, o.relay.x, 324, 1); o.frames(3); o.input.press('interact'); o.frames(1); o.input.release('interact'); o.frames(1);
  check(o.completed && o.hud.message === 'clock.msg.complete', 'E at the relay ends the region');
  o.restoreAtAnchor(); o.frames(2);
  check(ob.state === 'fused' && ob.health === ob.healthMax && ob.form.n === 1 && o.completed, 'Once the relay is lit, R replays the fight and the gate stays open');
  // the pit at his door is closed: the last step runs to the Observatory wall
  const door = fresh(); settle(door, 5150, 399, 1); door.frames(30);
  check(door.player.isOnFloor() && Math.abs(door.player.y - 399) < 2, 'The step before the Observatory runs to its wall: no pit at his door');
  c.finish();
});
