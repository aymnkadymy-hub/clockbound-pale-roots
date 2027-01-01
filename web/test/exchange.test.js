// Who wins the exchange (owner, 2026-10-15: "when I attack, my attack cancels theirs; make it the opposite; more phases
// and more health for every monster; the Shard quicker in its moves and combos but half as hard-hitting"). In the story
// regions a blow never stops an enemy's attack, an enemy's blow cuts the Shard's swing short and holds the next, the
// clock parry is gone, the Shard is quicker and hits for half, every enemy has stronger forms, and a perfect block of a
// boss's blow is what staggers it. The Godot parity scene keeps the original Shard and husk.
import { test } from 'node:test';
import { CryptsScene } from '../game/scene_crypts.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MainScene } from '../game/scene_main.js';
import { HERO_TUNING, tunedHealth } from '../game/difficulty.js';
import { ENEMY_FORMS } from '../game/enemy_forms.js';
import { wake, keepAlive } from '../tools/ladder_drive.js';
import { Checks } from './harness.js';

const quiet = (s) => { for (const e of s.enemies) e.aiEnabled = false; if (s.boss) s.boss.active = false; return s; };
const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.frames(2); };

test('Who wins the exchange', () => {
  const c = new Checks('Who wins the exchange');
  const check = (ok, d) => c.check(ok, d);

  // the parity Shard and husk are the Godot ones
  const g = new MainScene();
  check(g.player.damageScale === 1 && g.player.swingTime === 1 && g.player.moveSpeed === 280 && !g.husk.superArmor, 'The Godot parity scene keeps the original Shard (full blade, 280 px/s) and an unarmored husk');

  // the story Shard
  const s = new CryptsScene(), p = s.player;
  check(p.damageScale === HERO_TUNING.damage && p.swingTime === HERO_TUNING.swingTime && Math.abs(p.moveSpeed - 280 * HERO_TUNING.move) < 1e-9 && p.feel.parry === false,
    `The story Shard runs at ${Math.round(p.moveSpeed)} px/s, swings in ${HERO_TUNING.swingTime} of the time, hits for ${HERO_TUNING.damage}, and has no clock parry`);

  // a husk winding up is struck: it does not flinch, and its blow comes
  const a = quiet(new CryptsScene()), ap = a.player, h = a.enemies.find((e) => e.type === 'husk');
  h.aiEnabled = true; settle(a, h.x - 50, h.y, 1); h.facing = -1; h._setState('windup', 0.6);
  const before = h.health; ap.tryAttack(); a.frames(6);
  check(h.health < before && h.state === 'windup' && h.superArmor, `A blow lands on a husk mid-wind-up (${before} to ${h.health}) and its wind-up goes on`);
  let struck = false; for (let i = 0; i < 60 && !struck; i++) { a.frames(1); struck = h.state === 'strike' || ap.health < 5; }
  check(struck, 'And its blow comes down');
  // a husk chasing is struck: no flinch, no skid
  const b = quiet(new CryptsScene()), bp = b.player, bh = b.enemies.find((e) => e.type === 'husk');
  bh.aiEnabled = true; settle(b, bh.x - 90, bh.y, 1); for (let i = 0; i < 30 && bh.state !== 'chase'; i++) b.frames(1);
  bp.setPosition(bh.x - 40, bh.y); bp.facing = 1; const hb = bh.health, states = new Set();
  bp.tryAttack(); for (let i = 0; i < 8; i++) { b.frames(1); states.add(bh.state); }
  check(bh.health < hb && !states.has('hurt') && bh._hurtRemaining === 0, `A husk struck while it closes in neither flinches nor skids (${[...states].join(', ')})`);

  // the enemy's blow cuts the Shard's swing short, and holds the next
  const d = quiet(new CryptsScene()), dp = d.player;
  settle(d, 1000, 774, 1); dp.tryAttack(); d.frames(1);
  const swinging = dp.attackPhase !== 'idle';
  dp.receiveDamage(1, [dp.x + 20, dp.y]);
  check(swinging && dp.attackPhase === 'idle' && dp._attackLock > 0, 'A blow on the Shard cuts its swing short');
  dp._hurtRemaining = 0; dp.attackCooldownRemaining = 0; dp._attackVisualRemaining = 0;
  check(!dp.tryAttack(), 'And for a moment it cannot swing again');
  d.frames(Math.ceil(dp.hitAttackLock / d.dt) + 1);
  check(dp.tryAttack(), `Then it can (after ${dp.hitAttackLock} s)`);

  // stronger forms for the regular enemies
  const f = quiet(new CryptsScene()), fh = f.enemies.find((e) => e.type === 'husk');
  check(fh.form && fh.form.max === 3 && fh.healthMax === tunedHealth('husk', 3), `A husk has ${fh.form.max} forms and ${fh.healthMax} health`);
  fh.health = Math.floor(fh.healthMax * ENEMY_FORMS.lines[0]) + 0.5; fh.receiveHit(0.5, [fh.x - 30, fh.y]);
  const hp = fh.health;
  check(fh.form.n === 2 && fh.form.change > 0 && fh.receiveHit(0.5, [fh.x - 30, fh.y]) === false && fh.health === hp, 'Below two thirds it changes into its second form, and nothing hurts it while it does');
  f.frames(Math.ceil(ENEMY_FORMS.change / f.dt) + 2);
  check(fh.form.change === 0 && fh.receiveHit(0.5, [fh.x - 30, fh.y]) === true, 'Then it can be hurt again');
  fh.resetEnemy();
  check(fh.form.n === 1 && fh.health === fh.healthMax, 'R brings it back in its first form');
  const m = new ClockworksStoryScene();
  check(m.enemies.filter((e) => e.type === 'mite').every((e) => !e.form), 'A mite, which bursts at one blow, has no forms');

  // a perfect block of the Vessel's blow staggers it
  const v = new MirrorScene(), vb = v.boss, vp = v.player; wake(v);
  let deflected = 0; vb.on('deflected', () => deflected++);
  vp.setPosition(vb.x - 60, vb.floorTop - 26); vp.body.vx = 0; vp.facing = 1; v.input.releaseAll(); v.input.press('guard'); v.frames(2);
  vb.attackPhase = 'active'; vp._guardHeld = 0.05; vp.invulnerabilityRemaining = 0; // its blade lands on a guard raised in the last instant
  const hpV = vp.health, blocked = vp.receiveDamage(1, [vb.x, vb.y]) === false;
  check(blocked && vp.health === hpV && deflected === 0 && vb.mode !== 'stagger', 'A perfect block of the Vessel\'s blow: no stagger yet, the blow it blocked runs its course (owner, 2026-10-15: nothing they begin is cut short)');
  vb.attackPhase = 'idle'; vb._attackVisualRemaining = 0;
  let rest = null; for (let i = 0; i < 240 && !deflected; i++) { v.frames(1); vp.health = vp.healthMax; if (rest === null && !vb.attacking) rest = i; }
  check(deflected === 1 && vb.mode === 'stagger' && !vb.attacking, `Then, its sequence run, it staggers: the guard, not the blade, makes the opening (after ${Math.round((rest ?? 0) * v.dt * 100) / 100} s)`);
  const w = new MirrorScene(), wb = w.boss, wp = w.player; wake(w);
  let wd = 0; wb.on('deflected', () => wd++);
  wp.setPosition(wb.x - 60, wb.floorTop - 26); wp.body.vx = 0; wp.facing = 1; w.input.releaseAll(); w.input.press('guard'); w.frames(2);
  wb.attackPhase = 'active'; wp._guardHeld = 0.5; wp.invulnerabilityRemaining = 0;
  wp.receiveDamage(1, [wb.x, wb.y]);
  check(wd === 0 && wb.mode !== 'stagger', 'A guard held long blocks the blow but opens nothing');
  c.finish();
});
