// The feel mechanics: wall slide and jump, ledge mantle, dash jump, combo and finisher,
// rising cut, down-thrust, dash thrust, clock parry, charged chant, hit refresh. The parity
// scenes (test room, original clockworks) must keep the exact Godot behaviour.
import { test } from 'node:test';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { ClockworksStoryScene, ClockworksScene } from '../game/scene_clockworks.js';
import { MainScene } from '../game/scene_main.js';
import { SWING } from '../game/player.js';
import { Checks } from './harness.js';

const quiet = (s) => { for (const e of s.enemies) { e.aiEnabled = false; e.findPlayer = () => null; } if (s.boss) s.boss.active = false; return s; };
const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.player.attackCooldownRemaining = 0; s.player._attackVisualRemaining = 0; s.player.comboIndex = 0; s.frames(3); };
const tap = (s, action) => { s.input.press(action); s.frames(1); s.input.release(action); };

test('Feel mechanics', () => {
  const c = new Checks('Feel mechanics');
  const check = (ok, d) => c.check(ok, d);
  // --- parity scenes have no feel
  check(new MainScene().player.feel === null && new ClockworksScene().player.feel === null, 'The test room and the original clockworks keep the exact Godot player');
  check(new CryptsScene().player.feel && new ClockworksStoryScene().player.feel && new TheatreScene().player.feel, 'The story regions have the feel mechanics');

  // --- wall slide and wall jump against the UpperCrypt wall (its west face at x=2900, top 560)
  const s = quiet(new CryptsScene()); const p = s.player;
  settle(s, 2860, 700, 1); s.input.press('move_right'); // beside the wall face, below its top, pushed into it while falling
  let slid = false, maxFall = 0;
  for (let i = 0; i < 40; i++) { s.frames(1); if (p.isWallSliding) { slid = true; maxFall = Math.max(maxFall, p.body.vy); } }
  check(slid && maxFall <= p.wallSlideSpeed + 0.01, `Pressing into a wall while falling slides at most ${p.wallSlideSpeed} px/s (saw ${maxFall.toFixed(0)})`);
  check(p.animationState === 'wallslide' || p.isOnFloor(), 'The slide has its own animation state');
  const sx = p.x, sy = p.y;
  tap(s, 'jump'); s.frames(6);
  check(p.body.vy < -300 && p.x < sx - 10 && p.facing === -1, 'Jumping off the wall throws the Shard away from it and turns it around');
  s.frames(24);
  check(p.y < sy - 40, 'The wall jump gains height');
  // forgiveness: a jump pressed just after leaving a ledge beside a wall is still a wall jump, and a wall left an instant ago still takes one
  const fz = quiet(new CryptsScene()); const fp = fz.player;
  settle(fz, 2860, 740, 1); fz.input.press('move_right'); fz.frames(12); fz.input.release('move_right'); fz.frames(3); // touching, then let go for three ticks
  tap(fz, 'jump'); fz.frames(5);
  check(fp.body.vx < -100 && fp.body.vy < -300 && fp.facing === -1, 'A wall touched three ticks ago still gives a wall jump');
  const cz = quiet(new CryptsScene()); const cp2 = cz.player;
  settle(cz, 3270, 534, 1); cz.input.press('move_left'); // walk off the UpperCrypt's west edge (x=2900) and press into the wall below... there is none, so use the GateCourt step instead
  settle(cz, 2886, 620, 1); cp2._coyoteRemaining = 0.1; cz.input.press('move_right'); cz.frames(2); tap(cz, 'jump'); cz.frames(5);
  check(cp2.body.vx < -100 && cp2.facing === -1, 'With coyote time still running, a wall beside the Shard wins: the jump goes off the wall');
  // no wall: a midair jump still does nothing (parity rule kept)
  settle(s, 1000, 600, 1); s.frames(5); const vyBefore = p.body.vy; tap(s, 'jump'); s.frames(1);
  check(p.body.vy >= vyBefore - 1 && !p.isOnFloor(), 'Away from walls a midair jump press still grants nothing');

  // --- ledge mantle: jump at the CryptLedge (top 669) from the floor below so the chest meets its edge
  const m = quiet(new CryptsScene()); const mp = m.player;
  settle(m, 1300, 774, 1); m.input.press('move_right'); m.frames(2); m.input.press('jump'); // 50 px short of the ledge's corner (1350): the story Shard accelerates faster
  let mantled = false; for (let i = 0; i < 70; i++) { m.frames(1); if (mp.isOnFloor() && Math.abs(mp.y - (669 - 26)) < 1) { mantled = true; break; } }
  check(mantled, 'A jump that reaches the ledge at chest height mantles onto it');
  // the mantle is not a double jump: a wall with no ledge in reach gives nothing
  mp.feel.wallJump = false; settle(m, 2860, 760, 1); m.input.press('move_right'); m.frames(2); m.input.press('jump'); m.frames(40);
  check(!(mp.isOnFloor() && Math.abs(mp.y - 534) < 1), 'Too tall a wall cannot be mantled'); mp.feel.wallJump = true;

  // --- dash jump keeps the dash momentum through the air
  const d = quiet(new CryptsScene()); const dp = d.player; dp.abilities.dash = true;
  settle(d, 500, 774, 1); d.input.press('move_right'); d.frames(20); const x0 = dp.x;
  dp.tryDash(); d.frames(3); d.input.press('jump');
  let landed = false; for (let i = 0; i < 90 && !landed; i++) { d.frames(1); if (i > 8 && dp.isOnFloor()) landed = true; }
  const dashJumpDistance = dp.x - x0;
  settle(d, 500, 774, 1); d.input.press('move_right'); d.frames(20); const x1 = dp.x; d.input.press('jump');
  landed = false; for (let i = 0; i < 90 && !landed; i++) { d.frames(1); if (i > 8 && dp.isOnFloor()) landed = true; }
  const runJumpDistance = dp.x - x1;
  check(dashJumpDistance > runJumpDistance + 120, `A dash jump carries farther than a running jump (${dashJumpDistance.toFixed(0)} vs ${runJumpDistance.toFixed(0)} px)`);

  // --- three-hit combo: the dummy has 3 hp; light, light, heavy finisher (2 damage)
  const k = quiet(new CryptsScene()); const kp = k.player, dummy = k.dummy;
  settle(k, dummy.x - 40, 774, 1);
  const swings = []; kp.on('attacked', (v) => swings.push(v));
  tap(k, 'attack'); k.frames(4); tap(k, 'attack'); k.frames(14); tap(k, 'attack'); k.frames(40);
  check(swings.length === 3 && swings[2] === SWING.FINISHER, `Three presses chain three swings and the third is the finisher (${swings.join(',')})`);
  check(dummy.hitCount === 3 && Math.abs(dummy.health - (dummy.healthMax - 4 * kp.damageScale)) < 1e-9, `The chain lands all three blows (${4 * kp.damageScale} damage at the story Shard's half strength)`);
  const chainTicks = (() => { const q = quiet(new CryptsScene()); settle(q, q.dummy.x - 40, 774, 1); const t0 = q.tickCount; tap(q, 'attack'); q.frames(4); tap(q, 'attack'); q.frames(14); tap(q, 'attack'); let n = 0; for (let i = 0; i < 120; i++) { q.frames(1); if (q.dummy.hitCount >= 3 || q.dummy.health <= 0) { n = q.tickCount - t0; break; } } return n; })();
  check(chainTicks > 0 && chainTicks < 60, `The full chain resolves in under a second (${chainTicks} ticks)`);
  settle(k, dummy.x - 40, 774, 1); k.dummy.resetTarget(); k.frames(2);
  kp.comboIndex = 2; tap(k, 'attack'); k.frames(30);
  check(Math.abs(dummy.health - (dummy.healthMax - 2 * kp.damageScale)) < 1e-9, 'The finisher alone deals twice a light blow');
  settle(k, dummy.x - 40, 774, 1); k.dummy.resetTarget(); k.frames(2);
  tap(k, 'attack'); k.frames(70); tap(k, 'attack'); k.frames(70);
  check(kp.comboIndex <= 1 && swings.at(-1) <= SWING.LIGHT_B, 'A pause lets the chain lapse: the next press is a light swing again');

  // --- rising cut hits a moth above; down-thrust bounces off it
  const r = quiet(new CryptsScene()); const rp = r.player, moth = r.enemies.find((e) => e.type === 'moth');
  moth.home = [1800, 530]; moth.setPosition(1800, 530); moth._setState('drift'); moth._clock = 0;
  settle(r, 1786, 585, 1); r.input.press('jump'); r.frames(3); tap(r, 'attack');
  let risingHit = false; for (let i = 0; i < 20; i++) { r.frames(1); if (moth.health < moth.healthMax) { risingHit = true; break; } }
  check(rp.swingVariant === SWING.RISING && risingHit, 'Attacking while rising swings upward and reaches a moth overhead');
  const g = quiet(new CryptsScene()); const gp = g.player, moth2 = g.enemies.find((e) => e.type === 'moth');
  moth2.home = [1004, 700]; moth2.setPosition(1004, 700); moth2._setState('drift'); moth2._clock = 0;
  settle(g, 1000, 774, 1); g.input.press('jump'); g.frames(8); g.input.press('down'); tap(g, 'attack');
  let bounced = false; for (let i = 0; i < 20; i++) { g.frames(1); if (gp.body.vy < -300 && moth2.health < moth2.healthMax) { bounced = true; break; } }
  check(gp.swingVariant === SWING.POGO && bounced, 'Down and attack in the air thrusts downward and bounces the Shard off what it strikes');
  check(gp.attackCooldownRemaining === 0 || gp._attackVisualRemaining === 0, 'The bounce readies the blade at once');

  // --- dash thrust reaches an enemy a dash away
  const t = quiet(new CryptsScene()); const tp = t.player, husk = t.enemies.find((e) => e.type === 'husk');
  tp.abilities.dash = true; settle(t, husk.x - 150, 770, 1); tp.tryDash(); t.frames(1); tap(t, 'attack');
  let thrust = false; for (let i = 0; i < 14; i++) { t.frames(1); if (husk.hitCount > 0) { thrust = true; break; } }
  check(tp.swingVariant === SWING.THRUST && thrust, 'Attacking during the dash thrusts the blade along the dash and connects');
  check(tp.dashCooldownRemaining <= 0.18 + 0.001, 'A landed hit refreshes the dash within a fifth of a second');

  // --- clock parry: a swing in the husk's last telegraph instant freezes it and empowers the next hit
  const z = quiet(new CryptsScene()); const zp = z.player, zh = z.enemies.find((e) => e.type === 'husk');
  zh.aiEnabled = true; zh.findPlayer = () => null; settle(z, zh.x - 48, 770, 1); zh.facing = -1; zh._setState('windup', 0.8); zh._stateRemaining = 0.1;
  const parries = []; zp.on('parried', (o) => parries.push(o));
  // in the story regions the clock parry is off (owner, 2026-10-15: their blow cancels the Shard's, never the reverse)
  tap(z, 'attack'); z.frames(2);
  check(parries.length === 0 && zh.state !== 'recover' && zp.empowered === 0, 'A swing in the husk\'s last instant no longer freezes it: the clock parry is off');
  // the mechanic itself is kept behind feel.parry
  z.frames(60); settle(z, zh.x - 48, 770, 1); zp.feel.parry = true; zh.health = zh.healthMax; zh.facing = -1; zh._setState('windup', 0.8); zh._stateRemaining = 0.1; zp.attackCooldownRemaining = 0; zp._attackVisualRemaining = 0; zp._attackLock = 0; zp._hurtRemaining = 0; zp.invulnerabilityRemaining = 1;
  tap(z, 'attack'); z.frames(2);
  check(parries[0] === zh && zh.state === 'recover' && zp.empowered === 1, 'With feel.parry on, the swing freezes the husk mid-wind-up and empowers the blade');
  z.frames(12);
  check(Math.abs(zh.health - (zh.healthMax - 2 * zp.damageScale)) < 1e-9, 'The empowered blow deals twice a light blow');
  check(zp.empowered === 0, 'Empowerment is spent on one blow');
  const n = quiet(new CryptsScene()); const nh = n.enemies.find((e) => e.type === 'husk');
  nh.aiEnabled = true; nh.findPlayer = () => null; settle(n, nh.x - 48, 770, 1); nh.facing = -1; nh._setState('windup', 0.8); nh._stateRemaining = 0.6;
  tap(n, 'attack'); n.frames(2);
  check(nh.state === 'windup' && n.player.empowered === 0, 'Too early a swing is just a swing');
  // the aristocrat: parried in his last instant, his front is open
  const a = quiet(new MetropolisScene()); const ap = a.player, ar = a.enemies.find((e) => e.type === 'aristocrat'); ap.abilities.dash = true;
  ap.feel.parry = true; // the mechanic behind feel.parry (off in the story regions)
  ar.aiEnabled = true; ar.findPlayer = () => null; settle(a, ar.x - 60, 758, 1); ar.facing = -1; ar._setState('windup', 0.5); ar._stateRemaining = 0.1;
  tap(a, 'attack'); a.frames(2);
  check(ar.state === 'hurt' && ap.empowered === 1, 'The aristocrat frozen at the top of his blow');
  a.frames(12);
  check(Math.abs(ar.health - (ar.healthMax - 2 * ap.damageScale)) < 1e-9, 'A frontal empowered blow lands on him for twice a light blow');

  // --- charged chant: held half a second, the wave is wider, longer and harder
  const w = quiet(new TheatreScene()); const wp = w.player; wp.abilities.chant = true;
  settle(w, 800, 674, 1); w.input.press('chant'); w.frames(35); w.input.release('chant'); w.frames(1);
  const wave = w.projectiles.find((q) => q.kind === 'chant');
  check(!!wave && wave.charged > 0 && wave.charged < 0.5 && wave.damage > 1 && wave.damage < 3 && wave.radius > 16 && wave.radius < 20, 'Holding K releases a progressively charged wave');
  wp.chantCooldownRemaining = 0; w.frames(2); tap(w, 'chant'); w.frames(1);
  const quick = w.projectiles.filter((q) => q.kind === 'chant').at(-1);
  check(quick && quick.charged === 0 && quick.damage === 1, 'A tap gives the plain wave');
  c.finish();
});
