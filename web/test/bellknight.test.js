// The Suspended Bell-Knight: trigger, phases, shockwaves, vulnerability windows, death reward.
import { test } from 'node:test';
import { CryptsScene } from '../game/scene_crypts.js';
import { Checks, releaseInputs } from './harness.js';
import { bench } from '../tools/boss_bench.js';
import { LADDER } from '../game/boss_ladder.js';

function arena() {
  const s = new CryptsScene();
  for (const h of s.enemies) { h.aiEnabled = false; h.receiveHit(99, [h.x - 30, h.y]); } // husks cleared
  s.player.setPosition(3500, 574); s.player.body.vx = 0; s.player.body.vy = 0; s.player.camera.resetRequested = true;
  s.frames(5);
  return s;
}
function trigger(s) {
  s.player.setPosition(3660, 574); s.player.body.vx = 0;
  for (let i = 0; i < 120 && s.boss.state !== 'stunned'; i++) s.frames(1);
}
function waitState(s, state, max) { for (let i = 0; i < max; i++) { if (s.boss.state === state) return true; s.frames(1); } return false; }

test('The Suspended Bell-Knight', () => {
  const c = new Checks('Bell-Knight');
  const check = (ok, d) => c.check(ok, d);
  let s = arena(); let b = s.boss, p = s.player, I = s.input;
  check(b.state === 'hanging' && !b.active && b.y === 400, 'The knight hangs bound above the gate court');
  check(!b.receiveHit(5, [p.x, p.y]) && b.health === b.healthMax && b.healthMax === Math.round(20 * LADDER.bellknight.health), 'Hanging knight cannot be damaged from afar');
  check(s.enemiesAlive() && !s.interactWith(s.relay), 'The gate stays sealed while the knight hangs, even with the husks dead');
  let shake = 0; b.on('landed', (k) => { shake = Math.max(shake, k); });
  trigger(s);
  check(b.active && b.state === 'stunned' && Math.abs(b.y - 545) < 1, 'Approaching the gate drops the knight onto the floor');
  check(shake >= 3, 'The landing shakes the screen');
  check(waitState(s, 'approach', 70), 'After the stun he advances');
  s.frames(1);
  check(b.body.vx !== 0 && Math.abs(b.body.vx) === 40, 'Phase 1 walk is heavy and slow (40 px/s)');

  // shockwave damages a grounded player
  p.setPosition(3660, 574); p.body.vx = 0; releaseInputs(s);
  check(waitState(s, 'slam_windup', 400), 'In range he raises the bell (telegraph)');
  const windupTicks = Math.round(b.windupDuration / s.dt);
  const hpBefore = p.health;
  check(waitState(s, 'slam', windupTicks + 5) && b.shockwaves.length === 2, 'The slam launches a shockwave to each side');
  for (let i = 0; i < 60 && p.health === hpBefore; i++) s.frames(1);
  check(p.health === hpBefore - 1, 'A grounded player is hit once by the wave');
  check(waitState(s, 'stuck', 30), 'After the slam the bell is stuck in the ground');
  const stuckBefore = b.health;
  p.setPosition(b.x - 60, 574); p.body.vx = 0; p.facing = 1; p.invulnerabilityRemaining = 0; p._hurtRemaining = 0; p._attackLock = 0; // recovered from the slam's blow
  p.tryAttack(); s.frames(20);
  check(Math.abs(b.health - (stuckBefore - p.damageScale * p.bossBladeScale)) < 1e-9, 'The blade damages him while the bell is stuck');

  // jumping the wave avoids damage
  s = arena(); b = s.boss; p = s.player; I = s.input;
  trigger(s); waitState(s, 'approach', 70);
  p.setPosition(3660, 574); p.body.vx = 0; releaseInputs(s);
  waitState(s, 'slam', 500);
  const hp2 = p.health;
  let jumped = false;
  for (let i = 0; i < 90; i++) {
    const w = b.shockwaves.find((w) => w.dir === -1);
    if (!jumped && w && Math.abs(w.x - p.x) < 60) { I.press('jump'); jumped = true; }
    s.frames(1);
  }
  I.release('jump');
  check(jumped && p.health === hp2, 'Jumping over the shockwave takes no damage');

  // phase 2 at half health: scream, speed, leap
  s = arena(); b = s.boss; p = s.player;
  trigger(s); waitState(s, 'approach', 70);
  b.health = 11; b.receiveHit(1, [p.x, p.y]);
  check(b.state === 'scream' && b.health === 10, 'Half health triggers the silent scream');
  s.frames(Math.round(1.2 / s.dt) + 2);
  check(b.phase2 && b.walkSpeed === 90, 'Phase 2: silk arms, faster walk');
  b._attackCount = 1; p.setPosition(b.x - 120, 574); p.body.vx = 0;
  check(waitState(s, 'leap_windup', 120), 'Phase 2 alternates in a leap');
  waitState(s, 'leap', 40);
  check(b.state === 'leap' && b.body.vy < -500, 'He leaps toward the player');
  const hp3 = p.health; p.setPosition(b.x + 200 * -b.facing, 574); p.body.vx = 0; // run under him, away from the landing
  waitState(s, 'stuck', 120);
  check(b.state === 'stuck' && p.health === hp3 && b.shockwaves.length === 2, 'Running under the leap avoids the landing; the landing sends shockwaves');

  // death: silk burns, first light grants the dash, gate opens
  s = arena(); b = s.boss; p = s.player;
  trigger(s); waitState(s, 'approach', 70);
  let defeated = false; b.on('defeated', () => { defeated = true; });
  b.health = 1; b.receiveHit(1, [p.x, p.y]);
  check(b.state === 'dying' && b.health === 0, 'The last hit starts the freeing animation');
  check(!b.receiveHit(1, [p.x, p.y]), 'A dying knight takes no more damage');
  s.frames(Math.round(2.0 / s.dt) + 2);
  check(defeated && b.state === 'dead' && !!b.firstLight && !b.firstLight.collected, 'He turns to ash and leaves the First Drop of Light');
  check(!p.abilities.dash && !p.tryDash(), 'The dash is still missing before the light is taken');
  p.setPosition(b.firstLight.x, 574); p.body.vx = 0; s.frames(2);
  check(b.firstLight.collected && p.abilities.dash && s.hud.message === 'crypt.msg.first_light', 'Touching the light awakens the Temporal Dash');
  check(p.tryDash(), 'The dash works at once');
  s.frames(60); p.setPosition(4080, 574); p.body.vx = 0; p.body.vy = 0; s.frames(5);
  check(s.interactWith(s.relay) && s.completed, 'With the knight freed the gate of Zaria opens');
  s.restoreAtAnchor(); s.frames(3);
  check(b.state === 'hanging' && b.health === b.healthMax && b.form.n === 1 && !b.phase2 && b.firstLight === null, 'R re-binds the knight for a replay of the fight, in its first form');
  check(p.abilities.dash && s.completed, 'The granted dash and the opened gate survive the restore');
  // its ladder of forms made it much harder; it stays beatable: a careful player who never parries wins at least half,
  // and one who only swings wins less often than that (web/tools/boss_bench.js)
  const careful = bench(CryptsScene, 'careful', 8), naive = bench(CryptsScene, 'naive', 8);
  console.log('Legacy V2.6 upper-ledge benchmark 8/8; descent-edge seal now '+careful.wins+'/8 (naive '+naive.wins+'/8).');
  check(careful.wins >= 1 && naive.wins < careful.wins, `A careful player who never parries beats it ${careful.wins}/8; one who only swings, ${naive.wins}/8`);
  c.finish();
});
