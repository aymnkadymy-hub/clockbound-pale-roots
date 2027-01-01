// The story regions' enemies, made harder from one table (web/game/difficulty.js; owner, 2026-10-15: "the monsters
// are weak, slow, with little health"): more health, quicker, sooner to notice, shorter openings, and a new move for
// the common ones, each with a visible tell. The Godot parity scenes keep the original numbers.
import { test } from 'node:test';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MainScene } from '../game/scene_main.js';
import { ENEMY_TUNING, MIN_TELL, tunedHealth } from '../game/difficulty.js';
import { Checks } from './harness.js';

const still = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.frames(2); };

test('Enemy moves', () => {
  const c = new Checks('Enemy moves');
  const check = (ok, d) => c.check(ok, d);
  // the parity scene keeps the Godot husk
  const g = new MainScene(), gh = g.husk;
  check(gh.healthMax === 6 && !gh.combo && gh.minWindup === 0.65 && gh.chaseSpeed === 68, 'The Godot parity scene keeps the original husk: 6 health, 68 px/s, no second blow');
  // a story husk: twice the health, quicker, a second blow
  const s = new CryptsScene(); for (const e of s.enemies) e.aiEnabled = false;
  const h = s.enemies.find((e) => e.type === 'husk');
  check(h.tuned && h.healthMax === tunedHealth('husk', 3) && h.chaseSpeed > 68 && h.windupDuration >= MIN_TELL && h.combo, `A crypt husk: ${h.healthMax} health, ${Math.round(h.chaseSpeed)} px/s, a ${h.windupDuration.toFixed(2)} s tell, and a second blow`);
  h.aiEnabled = true; still(s, h.x - 60, h.y, 1); s.player.health = 5;
  const combos = []; h.on('combo', () => combos.push(1));
  let windups = 0, last = h.state; const hp0 = s.player.health;
  for (let i = 0; i < 160; i++) { s.frames(1); if (h.state === 'windup' && last !== 'windup') windups++; last = h.state; s.player.invulnerabilityRemaining = 0; s.input.releaseAll(); s.player.setPosition(h.x - 60, h.y); }
  check(combos.length >= 1 && windups >= 2, `Close in front, it strikes, winds up again (a shorter tell) and strikes again (${windups} wind-ups)`);
  check(s.player.health <= hp0 - 2, 'Both blows land on a Shard that stays');
  // the noble's dash-thrust from mid range
  const m = new MetropolisScene(); for (const e of m.enemies) e.aiEnabled = false;
  const a = m.enemies.find((e) => e.type === 'aristocrat'); a.aiEnabled = true; a.facing = 1; a._wantFacing = 1;
  still(m, a.x + 170, a.y, -1);
  let wound = false, thrust = false, hit = false; const hpA = m.player.health;
  for (let i = 0; i < 90; i++) { m.frames(1); if (a.state === 'thrust_wind') wound = true; if (a.state === 'thrust') thrust = true; if (m.player.health < hpA) { hit = true; break; } }
  check(wound && thrust && hit, 'From mid range a noble draws back (the tell), lunges and strikes');
  // the warden swings twice
  const w = new ClockworksStoryScene(); for (const e of w.enemies) e.aiEnabled = false; if (w.boss) w.boss.active = false;
  const wd = w.enemies.find((e) => e.type === 'warden'); wd.aiEnabled = true;
  const wc = []; wd.on('combo', () => wc.push(1));
  for (let i = 0; i < 200 && !wc.length; i++) { w.frames(1); w.input.releaseAll(); w.player.setPosition(wd.x - 50, 624); w.player.body.vx = 0; w.player.invulnerabilityRemaining = 0; w.player.health = 5; }
  check(wc.length === 1 && wd.state === 'wind', 'A warden swings its spade a second time while the Shard stays in reach, after a new wind-up');
  // every tuned tell stays readable
  const tells = [];
  for (const sc of [new CryptsScene(), new MetropolisScene(), new ClockworksStoryScene()]) for (const e of sc.enemies) for (const f of ['windupDuration', 'windDuration', 'aimDuration', 'flutterTelegraph']) if (typeof e[f] === 'number') tells.push(e[f]);
  check(tells.length > 5 && tells.every((t) => t >= MIN_TELL), `Every tuned tell stays at least ${MIN_TELL} s (${tells.length} measured)`);
  check(Object.entries(ENEMY_TUNING).every(([type,t]) => type==='hound' ? t.health===1 : !t.health || t.health >= 1.5), 'Every original type remains at least half again as tough except the owner-halved Glass Hound');
  c.finish();
});
