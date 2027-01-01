// Combat dynamics on top of the feel mechanics: the time-slip dash, the finisher's knockback,
// bouncing the down-thrust off boss hazards, cutting silk out of the air, the umbrella that
// fails from above, hounds dazed by walls, moths stopped by stone.
import { test } from 'node:test';
import { Solid } from '../../engine/core/physics.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { SWING } from '../game/player.js';
import { Checks } from './harness.js';

const quiet = (s) => { for (const e of s.enemies) { e.aiEnabled = false; e.findPlayer = () => null; } if (s.boss) s.boss.active = false; return s; };
const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.player.attackCooldownRemaining = 0; s.player._attackVisualRemaining = 0; s.player.comboIndex = 0; s.player.dashCooldownRemaining = 0; s.frames(3); };
const tap = (s, action) => { s.input.press(action); s.frames(1); s.input.release(action); };

test('Combat dynamics', () => {
  const c = new Checks('Combat dynamics');
  const check = (ok, d) => c.check(ok, d);

  // --- time-slip: dashing through a husk's landing blow refreshes the dash
  const s = quiet(new CryptsScene()); const p = s.player, husk = s.enemies.find((e) => e.type === 'husk');
  p.abilities.dash = true; husk.aiEnabled = true; husk._setState('strike', 0.4); husk._swingConnected = true;
  settle(s, husk.x - 70, 770, 1); const slips = []; p.on('slipped', (o) => slips.push(o));
  p.tryDash(); for (let i = 0; i < 12; i++) s.frames(1);
  check(slips[0] === husk && !p.isDashing() && p.dashCooldownRemaining <= p.slipRefresh + 0.001, 'Slipping through the strike leaves the dash ready again');
  check(p.tryDash(), 'A second dash follows at once');
  const s2 = quiet(new CryptsScene()); const p2 = s2.player, h2 = s2.enemies.find((e) => e.type === 'husk'); p2.abilities.dash = true;
  settle(s2, h2.x - 70, 770, 1); p2.tryDash(); for (let i = 0; i < 12; i++) s2.frames(1);
  check(p2.dashCooldownRemaining > p2.dashCooldown - 0.25, 'Dashing past a husk that is not striking refreshes nothing');

  // --- the finisher sends a ground enemy skidding
  const k = quiet(new CryptsScene()); const kp = k.player, kh = k.enemies.find((e) => e.type === 'husk');
  settle(k, kh.x - 44, 770, 1); const hx = kh.x; kp.comboIndex = 2; tap(k, 'attack'); k.frames(24);
  // super armor (story regions, owner 2026-10-15): the heavy blow no longer sends a husk skidding out of its attack
  check(kp.swingVariant === SWING.FINISHER && Math.abs(kh.x - hx) < 5 && kh.superArmor, `The heavy blow lands but no longer pushes the husk (${(kh.x - hx).toFixed(0)} px): it fights through blows`);
  const l = quiet(new CryptsScene()); const lh = l.enemies.find((e) => e.type === 'husk');
  settle(l, lh.x - 44, 770, 1); const lx = lh.x; tap(l, 'attack'); l.frames(24);
  check(lh.x - lx < 25, 'A light blow only nudges it');

  // --- down-thrust bounces off an erupting silk spear in the theatre
  const t = new TheatreScene(); for (const e of t.enemies) e.aiEnabled = false; const tp = t.player, b = t.boss;
  settle(t, 560, 674, 1); for (let i = 0; i < 10 && b.state !== 'playing'; i++) t.frames(1);
  let spear = null; for (let i = 0; i < 240 && !spear; i++) { t.frames(1); spear = b.spears.find((sp) => b.spearHeight(sp) >= 72); }
  check(!!spear, 'A spear erupts during the symphony');
  tp.invulnerabilityRemaining = 9; tp.setPosition(spear.x, b.floorTop - 72 - 46); tp.body.vy = 60; t.frames(1); t.input.press('down'); tap(t, 'attack');
  let bounced = false; for (let i = 0; i < 10; i++) { t.frames(1); if (tp.body.vy < -300) { bounced = true; break; } }
  check(bounced, 'The down-thrust on the spear launches the Shard upward');

  // --- cutting a silk ball out of the air
  const m = quiet(new MetropolisScene()); const mp = m.player;
  settle(m, 2900, 714, 1);
  m.projectiles.push({ kind: 'silk', x: mp.x + 60, y: mp.y - 8, vx: -220, vy: 0, gravity: 0, life: 3, radius: 9, owner: { silkSeconds: 4 } });
  tap(m, 'attack'); m.frames(12);
  check(m.projectiles.length === 0 && mp.silkRemaining === 0 && (m.stats.silkCut ?? 0) === 1, 'The blade cuts the silk ball before it binds');
  const m2 = quiet(new MetropolisScene()); const mp2 = m2.player; settle(m2, 2900, 714, 1);
  m2.projectiles.push({ kind: 'silk', x: mp2.x + 60, y: mp2.y - 8, vx: -220, vy: 0, gravity: 0, life: 3, radius: 9, owner: { silkSeconds: 4 } });
  m2.frames(30);
  check(mp2.silkRemaining > 0, 'Uncut, the ball binds the Shard');

  // --- the aristocrat's umbrella does not cover his hat
  const a = quiet(new MetropolisScene()); const ar = a.enemies.find((e) => e.type === 'aristocrat'); ar.facing = 1; ar._attackFacing = 1;
  check(ar.receiveHit(1, [ar.x + 20, ar.y]) === false && ar.health === ar.healthMax, 'A frontal blow is parried');
  check(ar.receiveHit(1, [ar.x + 10, ar.y - 80]) === true && ar.health === ar.healthMax - 2, 'A blow from above lands, and like one from behind counts double');

  // --- a hound that charges into a wall is dazed
  const d = new MetropolisScene(); const hound = d.enemies.find((e) => e.type === 'hound'); for (const e of d.enemies) if (e !== hound) e.aiEnabled = false;
  d.world.addSolid(new Solid(hound.x + 120, hound.y, 20, 120));
  d.player.setPosition(hound.x - 300, 624); d.frames(2); d.noise(hound.x + 90, hound.y, 1); d.frames(30);
  const dazed = []; hound.on('stunned', () => dazed.push(1));
  for (let i = 0; i < 90 && !dazed.length; i++) { d.frames(1); d.noise(hound.x + 90, hound.y, 1); }
  check(dazed.length === 1 && hound.state === 'listen' && hound._stateRemaining > 1.0, 'The charge ends in the wall and the hound stands dazed');

  // --- the moth's dive stops at stone
  const w = quiet(new CryptsScene()); const moth = w.enemies.find((e) => e.type === 'moth');
  moth.aiEnabled = true; moth.findPlayer = () => ({ x: moth.home[0], y: moth.home[1] + 160, health: 5, receiveDamage() { return false; } });
  let through = false, dove = false;
  for (let i = 0; i < 120; i++) { w.frames(1); if (moth.state === 'dive') dove = true; if (moth.y > 611 - 9 && Math.abs(moth.x - 1760) < 100 && moth.y < 647 + 9) through = true; }
  check(dove && !through && moth.y <= 611 - 8, 'Diving at a Shard behind the alcove slab, the moth stops at the stone instead of passing through');
  c.finish();
});
