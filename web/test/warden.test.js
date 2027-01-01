// The Pendulum Warden: plates ring while the pendulum swings, part when it rests; the chant stuns.
import { test } from 'node:test';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { tunedHealth } from '../game/difficulty.js';
import { Checks } from './harness.js';

const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.frames(3); };
const waitPendulum = (w, s, phase, max = 120) => { for (let i = 0; i < max; i++) { if (w.pendulum === phase) return true; s.frames(1); } return w.pendulum === phase; };

test('Pendulum Warden', () => {
  const c = new Checks('Pendulum Warden');
  const check = (ok, d) => c.check(ok, d);
  const s = new ClockworksStoryScene();
  const wardens = s.enemies.filter((e) => e.type === 'warden');
  check(wardens.length === 1 && s.husk && s.husk.healthMax === tunedHealth('husk', 6), 'The story clockworks keeps the original husk and adds a warden in the Keeper\'s court');
  for (const e of s.enemies) if (e.type !== 'warden') e.aiEnabled = false;
  const w = wardens[0], p = s.player; // the Keeper's court (the Observatory is the Clockmaker's alone)
  const floorY = 650 - 26; // the Shard standing on the court
  // patrol stays on its platform
  const y0 = w.y; let minX = w.x, maxX = w.x;
  for (let i = 0; i < 60 * 12; i++) { s.frames(1); minX = Math.min(minX, w.x); maxX = Math.max(maxX, w.x); }
  check(Math.abs(w.y - y0) < 2 && minX >= w.patrolLeft - 1 && maxX <= w.patrolRight + 1 && maxX - minX > 200, 'It patrols its stretch of the court without falling');
  // the pendulum alternates swing and rest
  check(waitPendulum(w, s, 'rest') && waitPendulum(w, s, 'swing') && waitPendulum(w, s, 'rest'), 'The pendulum swings, rests, swings');
  // parry while swinging, wound while resting
  w.aiEnabled = false; settle(s, w.x - 70, floorY, 1);
  waitPendulum(w, s, 'swing');
  const parries = []; w.on('parried', () => parries.push(1));
  const hp = w.health;
  check(w.receiveHit(1, [p.x, p.y]) === false && w.health === hp && parries.length === 1, 'A blow during the swing rings off the plates');
  waitPendulum(w, s, 'rest');
  check(w.vulnerable && w.receiveHit(1, [p.x, p.y]) === true && w.health === hp - 1, 'A blow during the rest wounds it');
  // the chant cracks the eye and stuns
  waitPendulum(w, s, 'swing');
  check(w.receiveHit(1, [p.x, p.y], 'chant') === true && w.state === 'stun' && w.health === hp - 2, 'The chant hurts even mid-swing and stuns');
  check(w.vulnerable && w.receiveHit(1, [p.x, p.y]) === true && w.health === hp - 3, 'While stunned the blade lands');
  for (let i = 0; i < Math.round(2.0 / s.dt) + 2; i++) s.frames(1);
  check(w.state === 'patrol', 'The stun ends after two seconds');
  // the spade: wind up, then one blow in reach
  w.aiEnabled = true; settle(s, w.x + 50, floorY, -1); p.invulnerabilityRemaining = 0;
  let wound = false; for (let i = 0; i < 60 && !wound; i++) { s.frames(1); wound = w.state === 'wind'; }
  check(wound && w.facing === 1, 'Close by, it winds up facing the Shard');
  const php = p.health; for (let i = 0; i < 60; i++) s.frames(1);
  check(p.health === php - 1, 'The blow costs one health');
  // the Observatory is the Clockmaker's: no warden in his arena, and his death alone opens the relay (owner's report:
  // with a warden standing beside it, E at the relay did nothing after the Clockmaker fell)
  const g = new ClockworksStoryScene(); for (const e of g.enemies) e.aiEnabled = false;
  const B = g.boss;
  check(!g.enemies.some((e) => e.type === 'warden' && e.x > B.arenaLeft - 50 && e.x < B.arenaRight), 'No warden fights beside the Clockmaker');
  check(g.gateBlocked(), 'The relay waits while the Clockmaker lives');
  B.health = 0; B.state = 'dead';
  check(!g.gateBlocked() && g.enemies.some((e) => e.type === 'warden' && e.health > 0), 'With the warden still standing in the court, his death alone opens the relay');
  g.restoreAtAnchor(); g.frames(2);
  check(g.enemies.every((e) => e.health === e.healthMax), 'R restores every enemy of the story clockworks');
  c.finish();
});
