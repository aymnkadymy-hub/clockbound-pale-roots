// The Lamp Moth: drifts at its lamp, lifts, dives in a straight line, bites once, returns.
import { test } from 'node:test';
import { CryptsScene } from '../game/scene_crypts.js';
import { tunedHealth } from '../game/difficulty.js';
import { Checks } from './harness.js';

const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.frames(3); };
const waitState = (m, s, state, max) => { for (let i = 0; i < max; i++) { if (m.state === state) return true; s.frames(1); } return m.state === state; };

test('Lamp Moth', () => {
  const c = new Checks('Lamp Moth');
  const check = (ok, d) => c.check(ok, d);
  const s = new CryptsScene();
  for (const e of s.enemies) if (e.type !== 'moth') e.aiEnabled = false;
  s.boss.active = false;
  const moths = s.enemies.filter((e) => e.type === 'moth');
  const m = moths[0], p = s.player;
  check(moths.length === 2 && m.health === tunedHealth('moth', 2) && m.state === 'drift', `Two moths with ${tunedHealth('moth', 2)} hits of life, drifting`);
  // drifting stays at the lamp while the Shard is far
  settle(s, 160, 774);
  let far = 0; for (let i = 0; i < 240; i++) { s.frames(1); far = Math.max(far, Math.hypot(m.x - m.home[0], m.y - m.home[1])); }
  check(m.state === 'drift' && far < 70, `Unprovoked it stays within ${far.toFixed(0)} px of its lamp`);
  // the Shard on the alcove below: lift, dive, bite
  settle(s, 1760, 585);
  check(waitState(m, s, 'aim', 60), 'It lifts (aims) when the Shard stands beneath');
  const hp = p.health;
  check(waitState(m, s, 'dive', 40), 'Then it dives');
  let bit = false; for (let i = 0; i < 60 && !bit; i++) { s.frames(1); bit = p.health < hp; }
  check(bit && p.health === hp - 1, 'A standing Shard is bitten once for one health');
  check(waitState(m, s, 'return', 80) && waitState(m, s, 'drift', 240), 'It returns to the lamp and drifts again');
  // stepping out of the line avoids the bite
  const t2 = new CryptsScene(); for (const e of t2.enemies) if (e.type !== 'moth') e.aiEnabled = false; t2.boss.active = false;
  const m2 = t2.enemies.filter((e) => e.type === 'moth')[0], p2 = t2.player;
  settle(t2, 1760, 585); waitState(m2, t2, 'aim', 60); waitState(m2, t2, 'dive', 40);
  settle(t2, 1680, 585); t2.frames(60);
  check(p2.health === 5, 'Stepping aside during the dive dodges it');
  // blade and chant kill it
  const t3 = new CryptsScene(); for (const e of t3.enemies) e.aiEnabled = false; t3.boss.active = false;
  const m3 = t3.enemies.filter((e) => e.type === 'moth')[0], p3 = t3.player;
  const deaths = []; m3.on('defeated', () => deaths.push(1));
  m3.setPosition(1700, 575); settle(t3, 1662, 585, 1);
  p3.tryAttack(); t3.frames(14);
  check(Math.abs(m3.health - (m3.healthMax - p3.damageScale)) < 1e-9 && m3.state !== 'dead', 'One blade strike takes one blow of its life');
  t3.frames(24); // let the first swing finish
  m3.home = [1700, 575]; m3.setPosition(1700, 575); m3._setState('drift'); m3._clock = 0; p3.attackCooldownRemaining = 0; p3.attackTimeRemaining = 0;
  m3.health = p3.damageScale; // down to its last blow
  check(p3.tryAttack(), 'The blade can swing again'); t3.frames(14);
  check(m3.health === 0 && m3.state === 'dead' && deaths.length === 1 && !m3.body.enabled, 'The last strike kills it');
  m3.resetEnemy(); t3.frames(2);
  check(m3.health === m3.healthMax && m3.state === 'drift' && Math.abs(m3.x - m3.home[0]) < 8 && m3.body.enabled, 'R brings it back to its lamp');
  // the gate does not need the moths
  const g = new CryptsScene(); for (const e of g.enemies) e.aiEnabled = false; g.boss.active = false;
  for (const e of g.enemies) if (e.type === 'husk') e.receiveHit(99, [e.x - 30, e.y]);
  g.boss.active = true; g.boss.state = 'dead'; g.boss.health = 0;
  check(!g.gateBlocked(), 'With husks and knight dead the gate ignores living moths');
  c.finish();
});
