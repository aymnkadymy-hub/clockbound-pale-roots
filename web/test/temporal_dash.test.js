// Port of tests/temporal_dash_smoke.gd (50 checks).
import { test } from 'node:test';
import { MainScene } from '../game/scene_main.js';
import { ACTIONS, INPUT_MAP, routeKey } from '../game/inputmap.js';
import { Solid } from '../../engine/core/physics.js';
import { Checks, releaseInputs } from './harness.js';

test('Clockbound Temporal Dash', () => {
  const c = new Checks('Clockbound Temporal Dash');
  const check = (ok, d) => c.check(ok, d);
  const s = new MainScene();
  const player = s.player, dummy = s.dummy, effects = s.effects, I = s.input, frames = (n) => s.frames(n);
  s.husk.aiEnabled = false;
  const marks = [];
  player.on('effect', (kind, at) => { if (kind === 'dash_trail') marks.push([...at]); });
  frames(50);
  const arrange = (x = 200, y = 774, direction = 1) => {
    releaseInputs(s); player.respawn(); player.setPosition(x, y); player.body.vx = 0; player.body.vy = 0; player.facing = direction;
    effects.clearAll(); marks.length = 0; frames(4);
  };
  const barrier = (x, y, w, h) => s.world.addSolid(new Solid(x, y, w, h));

  // key and cooldown
  check(ACTIONS.includes('temporal_dash'), 'Dash has a project Input Map action');
  check(INPUT_MAP.temporal_dash.includes('ShiftLeft'), 'Unused physical Shift key is mapped to Temporal Dash');
  arrange();
  routeKey(I, 'ShiftLeft', true); frames(1);
  check(player.isDashing() && player.body.vx > 700, 'A physical Shift event starts a fast dash');
  routeKey(I, 'ShiftLeft', false);
  check(!player.tryDash(), 'An active dash cannot be restarted');
  frames(12);
  check(!player.isDashing() && player.dashCooldownRemaining > 0, 'Dash ends before its cooldown finishes');
  check(!player.tryDash(), 'Cooldown prevents another dash');
  frames(45);
  check(player.tryDash(), 'Dash becomes available again after cooldown');
  arrange();
  I.press('temporal_dash'); frames(12); const settled = player.x; frames(65);
  check(Math.abs(player.x - settled) < 0.5 && !player.isDashing(), 'Holding Shift beyond cooldown does not auto-repeat');
  I.release('temporal_dash'); frames(1); I.press('temporal_dash'); frames(1);
  check(player.isDashing(), 'Release and press starts a fresh dash');
  releaseInputs(s);

  // directions and distance
  for (const direction of [-1, 1]) {
    arrange(200, 774, direction);
    const start = [player.x, player.y];
    player.tryDash(); frames(12);
    const travel = (player.x - start[0]) * direction;
    check(travel > 110 && travel < 118, `Stationary dash uses facing and travels about 115 pixels, side ${direction}`);
    check(player.isOnFloor() && Math.abs(player.y - start[1]) < 0.5, `Grounded dash preserves floor collision, side ${direction}`);
    check(Math.abs(player.body.vx) < 0.01, 'No uncontrolled speed remains after releasing a dash');
  }
  arrange(); player.body.vx = -100; player.tryDash();
  check(player.dashDirection === -1, 'Coasting motion supplies direction when no movement key is held');
  arrange(); player.tryAttack(); I.press('move_left'); player.tryDash(); frames(2);
  check(player.dashDirection === -1 && player.x < 200, 'Current movement input overrides attack-locked facing for dash direction');
  check(player.facing === 1 && s.visual._face === 1, 'Dashing backward does not reverse an ongoing sword swing');
  I.release('move_left'); I.press('move_right'); frames(2);
  check(player.dashDirection === -1 && player.body.vx < 0, 'A dash commits to its starting direction');
  releaseInputs(s);
  const originalDt = s.dt;
  for (const rate of [20, 120]) {
    s.dt = 1 / rate; arrange(); const start = player.x; player.tryDash();
    for (let f = 0; f < 40; f++) { frames(1); if (!player.isDashing()) break; }
    check(Math.abs((player.x - start) - 114.8) < 1, `Dash distance is stable at ${rate} physics ticks per second`);
  }
  s.dt = originalDt;

  // walls
  s.dt = 1 / 20;
  for (const direction of [-1, 1]) {
    arrange(200, 774, direction);
    const wallX = 200 + direction * 60;
    const wall = barrier(wallX, 740, 1, 180); frames(1);
    player.tryDash(); frames(4);
    check((player.x - wallX) * direction <= -14, `Dash cannot cross a one-pixel wall at 20 Hz, side ${direction}`);
    check(!player.isDashing() && Math.abs(player.body.vx) < 0.01, 'Wall contact cancels the dash without lingering velocity');
    check(!player.tryDash(), 'Wall cancellation does not reset cooldown');
    check(marks.every((m) => (m[0] - wallX) * direction < 0), "Trail marks stay on the player's side of the wall");
    s.world.removeSolid(wall); frames(1);
  }
  s.dt = originalDt;
  arrange(40, 774, -1); player.tryDash(); frames(12);
  check(player.x >= 13.9, 'Dash respects the existing room boundary');

  // air and floor
  arrange(); I.press('jump'); I.press('temporal_dash'); frames(2);
  check(player.isDashing() && !player.isOnFloor() && player.body.vy < 0, 'Jump and dash can start together');
  let beforeY = player.body.vy; frames(3);
  check(player.body.vy > beforeY && player.body.vy < 0, 'Gravity continues during a rising dash');
  I.release('jump'); I.release('temporal_dash'); frames(2);
  beforeY = player.body.vy; I.press('jump'); frames(2); I.release('jump');
  check(player.body.vy > beforeY - 25, 'Dash does not grant an extra midair jump');
  frames(75);
  check(player.isOnFloor(), 'A jump-dash returns to solid ground');
  arrange(); player.setPosition(1000, 752); player.body.vx = 0; player.body.vy = 240; player.tryDash(); frames(14);
  check(player.isOnFloor() && Math.abs(player.y - 774) < 0.5, 'A descending dash collides with the original floor');
  arrange();
  const floor = barrier(200, 690, 400, 2);
  player.setPosition(200, 630); player.body.vx = 0; player.body.vy = 500; frames(1); player.tryDash(); frames(15);
  check(player.isOnFloor() && player.y < 664, 'A descending dash cannot cross a two-pixel platform');
  s.world.removeSolid(floor); frames(1);

  // combat and damage
  arrange(1418, 774); dummy.resetTarget(); const beforeHits = dummy.hitCount;
  check(player.tryAttack() && player.tryDash(), 'Dash can begin during a sword attack');
  frames(25);
  check(dummy.health === 2 && dummy.hitCount === beforeHits + 1, 'A moving dash-slash hits once without increasing damage');
  arrange(); player.tryDash(); frames(2);
  check(player.tryAttack(), 'Sword can begin during an active dash');
  frames(1);
  check(player.isDashing() && player.animationState === 'attack', 'Sword presentation has priority without stopping dash movement');
  arrange(); player.tryDash(); frames(2);
  const accepted = player.receiveDamage(1, [player.x + 30, player.y]);
  check(accepted && player.health === 4, 'Dash does not provide extra invulnerability or alter health');
  check(!player.isDashing() && player.body.vx < 0, 'Accepted damage interrupts dash and preserves knockback');
  check(!player.tryDash(), 'Hurt state cannot restart a dash');
  arrange(); player.tryDash(); player.receiveDamage(99, [player.x, player.y]); frames(1);
  check(!player.isDashing() && !player.tryDash(), 'Death cancels dash and prevents activation');
  I.press('restart'); frames(2); I.release('restart');
  check(player.health === 5 && player.dashCooldownRemaining === 0 && !player.isDashing(), 'R restores health and clears dash state and cooldown');
  check(player.tryDash(), 'Dash is usable after respawning');

  // effects
  arrange(); player.tryDash(); frames(5);
  check(marks.length > 0 && effects.activeCount() > 0, 'Actual dash travel emits visible golden marks');
  check(s.visual.currentState === 'dash', 'Active dash selects its dedicated body pose');
  for (let i = 0; i < 200; i++) { effects.burst([100, 700], 'dash_start', 1); effects.burst([100, 700], 'dash_trail', 1); }
  check(effects.activeCount() <= 160 && effects.rings.length <= 24, 'Repeated dash effects respect particle and ring caps');
  frames(120);
  check(effects.activeCount() === 0 && effects.rings.length === 0, 'Dash effects expire without accumulating');
  releaseInputs(s);
  c.finish();
});
