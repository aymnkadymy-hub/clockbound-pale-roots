// Port of tests/stage_one_smoke.gd (33 checks).
import { test } from 'node:test';
import { MainScene } from '../game/scene_main.js';
import { ACTIONS } from '../game/inputmap.js';
import { Checks, releaseInputs } from './harness.js';

test('Clockbound stage one', () => {
  const c = new Checks('Clockbound stage one');
  const check = (ok, d) => c.check(ok, d);
  const s = new MainScene();
  const player = s.player, dummy = s.dummy, frames = (n) => s.frames(n);
  const I = s.input;
  check(s !== null, 'Main scene loads');
  check(player !== null, 'Main scene contains the player');
  check(dummy !== null, 'Main scene contains the training target');
  check(player.camera !== undefined && s.camera !== undefined, 'A following Camera2D is attached to the player');
  for (const a of ['move_left', 'move_right', 'jump', 'attack', 'restart']) check(ACTIONS.includes(a), `Input action exists: ${a}`);
  frames(60);
  check(player.isOnFloor(), 'Gravity brings the player onto the floor');
  check(player.y > 748 && player.y < 798, 'The player rests above the ground instead of falling through');

  const resetPlayer = () => { releaseInputs(s); player.respawn(); frames(45); };
  const placePlayer = (x, y) => { releaseInputs(s); player.setPosition(x, y); player.body.vx = 0; player.body.vy = 0; frames(20); };
  const face = (dir) => { I.press(dir); frames(2); I.release(dir); frames(4); };
  const tapAttack = () => { I.press('attack'); frames(1); I.release('attack'); frames(1); };
  const waitForAttackReady = () => {
    for (let f = 0; f < 120; f++) { if (player.attackCooldownRemaining <= 0 && player.attackTimeRemaining <= 0) return; frames(1); }
    check(false, 'Attack cooldown finishes within two seconds');
  };
  const measureJump = (hold) => {
    const floorY = player.y; let topY = floorY, leftFloor = false, landed = false;
    I.press('jump');
    for (let f = 0; f < 120; f++) {
      if (f === hold) I.release('jump');
      frames(1);
      topY = Math.min(topY, player.y);
      if (!player.isOnFloor()) leftFloor = true;
      else if (leftFloor) { landed = true; break; }
    }
    I.release('jump');
    return { height: floorY - topY, leftFloor, landed };
  };

  // horizontal motion
  let startX = player.x;
  I.press('move_right'); frames(30); I.release('move_right');
  check(player.x > startX + 55, 'Move-right input moves the player');
  frames(20);
  const stoppedX = player.x; frames(12);
  check(Math.abs(player.x - stoppedX) < 2, 'Releasing movement stops horizontal drift');
  I.press('move_left'); frames(24); I.release('move_left');
  check(player.x < stoppedX - 45, 'Move-left input moves the player');
  frames(20);

  // jump
  resetPlayer(); const shortJump = measureJump(2);
  resetPlayer(); const heldJump = measureJump(26);
  check(shortJump.leftFloor && heldJump.leftFloor, 'Jump input leaves the floor');
  check(shortJump.landed && heldJump.landed, 'Both jump types return to solid ground');
  check(heldJump.height > shortJump.height + 15, 'Holding jump reaches higher than tapping jump');
  resetPlayer();
  I.press('jump'); frames(4); I.release('jump'); frames(4);
  const upBefore = player.body.vy;
  I.press('jump'); frames(2); I.release('jump');
  check(!player.isOnFloor(), 'Air-jump check occurs while airborne');
  check(player.body.vy > upBefore - 25, 'Pressing jump again in midair does not grant another jump');
  frames(90);

  // platform landing
  placePlayer(490, 610); frames(35);
  check(player.isOnFloor() && player.y < 720 && player.y > 675, 'The first raised platform supports the player above the floor');
  const platformJump = measureJump(16);
  check(platformJump.leftFloor && platformJump.landed && player.y < 720, 'The player can jump off a platform and land on it again');

  // wall collision
  placePlayer(60, 744);
  I.press('move_left'); frames(40); const wallX = player.x; frames(12); I.release('move_left');
  check(player.x > 10, 'The left room wall keeps the player inside the room');
  check(Math.abs(player.x - wallX) < 2, 'Continued input cannot push the player through the wall');
  resetPlayer();

  // attack
  placePlayer(1488, 744); face('move_right'); waitForAttackReady();
  const hitsBefore = dummy.hitCount, healthBefore = dummy.health;
  tapAttack(); for (let i = 0; i < 3; i++) tapAttack(); frames(12);
  check(dummy.hitCount === hitsBefore + 1, 'One swing hits the target once despite repeated attack input');
  check(dummy.health === healthBefore - 1, 'The training target loses one health from a sword hit');
  waitForAttackReady(); tapAttack(); frames(12);
  check(dummy.hitCount === hitsBefore + 2, 'A new attack after cooldown can hit again');
  waitForAttackReady(); face('move_left');
  const hitsBeforeMiss = dummy.hitCount; tapAttack(); frames(16);
  check(dummy.hitCount === hitsBeforeMiss, 'An attack facing away cannot hit the target behind the player');
  waitForAttackReady(); face('move_right'); tapAttack(); frames(12);
  check(dummy.hitCount === hitsBefore + 3, 'The third deliberate hit reaches the training target');
  check(dummy.health === 0, "Three hits deplete the target's health");
  frames(110);
  check(dummy.health === dummy.healthMax, 'The defeated training target resets for another practice round');

  // restart
  placePlayer(900, 400);
  I.press('restart'); frames(2); I.release('restart'); frames(40);
  const spawn = player.spawnPosition;
  check(Math.abs(player.x - spawn[0]) < 3, 'Restart input returns the player to the spawn column');
  check(player.isOnFloor(), 'The respawned player settles back on the floor');
  placePlayer(1000, 1600); frames(60);
  check(Math.abs(player.x - spawn[0]) < 3 && player.isOnFloor(), 'Falling outside the test room automatically recovers at spawn');
  c.finish();
});
