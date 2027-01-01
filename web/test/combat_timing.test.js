// Port of tests/combat_timing_smoke.gd (36 checks).
import { test } from 'node:test';
import { MainScene } from '../game/scene_main.js';
import { Solid } from '../../engine/core/physics.js';
import { Checks, releaseInputs } from './harness.js';

const approx = (a, b) => Math.abs(a - b) < 1e-5;

test('Clockbound combat timing', () => {
  const c = new Checks('Clockbound combat timing');
  const check = (ok, d) => c.check(ok, d);
  const s = new MainScene();
  const player = s.player, dummy = s.dummy, enemy = s.husk, visual = s.visual, I = s.input;
  const frames = (n) => s.frames(n);
  enemy.aiEnabled = false;
  const contacts = [];
  player.on('attack_connected', (target) => contacts.push({ target, time: player.attackElapsed, phase: player.attackPhase }));
  frames(50);
  const arrange = (distance = 62, direction = 1) => {
    releaseInputs(s); player.respawn(); player.setPosition(1488, 774); player.body.vx = 0; player.body.vy = 0; player.facing = direction;
    dummy.resetTarget(); dummy.setPosition(player.x + distance * direction, player.y - 8);
    enemy.aiEnabled = false; contacts.length = 0; s.effects.clearAll(); frames(5);
  };
  const enemyArrangement = (hp = 6) => {
    arrange(90); enemy.resetEnemy(); enemy.aiEnabled = false; enemy.health = hp;
    enemy.setPosition(1960, 770); player.setPosition(1900, 774); player.body.vx = 0; player.body.vy = 0; player.facing = 1; frames(3);
  };
  const shake = () => Math.hypot(player.camera.offsetX, player.camera.offsetY);

  // phases and geometry
  for (const direction of [-1, 1]) {
    arrange(62, direction);
    check(player.tryAttack(), `Attack starts facing ${direction}`);
    frames(1);
    check(dummy.health === 3 && contacts.length === 0, `No damage during windup, direction ${direction}`);
    let synced = true;
    for (let f = 0; f < 24; f++) {
      frames(1);
      if (player.animationState === 'attack') {
        const pose = player.getAttackPose();
        synced = synced && approx(visual.weaponAngle, pose.angle) && approx(visual.weaponWrist[0], pose.wrist[0]) && approx(visual.weaponWrist[1], pose.wrist[1]);
      }
    }
    check(synced, `Rendered weapon uses physics pose throughout all phases, direction ${direction}`);
    check(dummy.health === 2 && contacts.length === 1, `Swept sword damages once, direction ${direction}`);
    if (contacts.length) check(contacts[0].time >= 0.05 && contacts[0].time <= 0.20, `Contact belongs to active interval, direction ${direction}`);
  }
  arrange(90); player.tryAttack();
  for (let f = 0; f < 30; f++) { frames(1); if (player.attackPhase === 'recovery') { dummy.setPosition(player.x + 44, dummy.y); break; } }
  frames(15);
  check(dummy.health === 3, 'Moving a target into the returning blade causes no recovery damage');
  arrange(82); player.tryAttack(); frames(25);
  check(dummy.health === 3, 'Target outside visible blade reach is missed (old rectangle would hit)');

  // facing and interruption
  arrange(90); player.tryAttack(); I.press('move_left');
  let locked = true, sawRecovery = false;
  for (let f = 0; f < 25; f++) {
    frames(1);
    if (player.animationState === 'attack') { locked = locked && player.facing === 1 && visual._face === 1; sawRecovery = sawRecovery || player.attackPhase === 'recovery'; }
  }
  check(locked && sawRecovery, 'Opposite movement cannot flip the weapon during windup, swing or recovery');
  check(player.facing === -1, 'Facing follows held movement again when animation finishes');
  releaseInputs(s);
  arrange(50); player.tryAttack(); player.receiveDamage(1, [player.x - 20, player.y]); frames(25);
  check(dummy.health === 3 && contacts.length === 0, 'Damage during windup cancels the pending hit');
  arrange(50); player.tryAttack(); player.respawn(); frames(25);
  check(dummy.health === 3 && player.attackPhase === 'idle', 'Respawn clears pending attack phases');

  // occlusion
  arrange(60);
  const wall = s.world.addSolid(new Solid(player.x + 30, player.y, 4, 140));
  frames(2); player.tryAttack(); frames(25);
  check(dummy.health === 3, 'Blade cannot damage through a solid intervening wall');
  s.world.removeSolid(wall); frames(2);

  // recoil and shake
  enemyArrangement(); player.cameraShakeEnabled = true; player.tryAttack();
  let shook = false;
  for (let f = 0; f < 25; f++) { frames(1); shook = shook || shake() > 0.01; }
  check(enemy.health === 5 && !shook, 'Ordinary sword hits damage without camera shake');
  player.receiveDamage(1, [player.x - 20, player.y]); frames(1);
  check(shake() < 1e-9, 'Ordinary incoming damage does not shake the camera');
  for (const side of [-1, 1]) {
    enemy.resetEnemy(); enemy.aiEnabled = false;
    enemy.receiveHit(1, [enemy.x - side * 40, enemy.y]);
    const clockBefore = enemy._visualClock; frames(2);
    check(enemy._recoilOffset * side > 0, `Enemy visibly recoils away from impact, side ${side}`);
    check(approx(clockBefore, enemy._visualClock) && enemy._hurtRemaining < 0.20, 'Impact holds cloth animation briefly without freezing hurt timer');
    frames(30);
    check(Math.abs(enemy._recoilOffset) < 0.02, 'Visual recoil settles without drift');
  }
  enemyArrangement(1); player.tryAttack(); shook = false;
  for (let f = 0; f < 25; f++) { frames(1); shook = shook || shake() > 0.01; }
  check(enemy.health === 0 && shook, 'Enemy finishing blow produces a short camera impulse');
  check(shake() < 1e-9, 'Finishing impulse decays back to zero');
  enemyArrangement(1); player.cameraShakeEnabled = false; player.tryAttack(); shook = false;
  for (let f = 0; f < 25; f++) { frames(1); shook = shook || shake() > 0.001; }
  check(enemy.health === 0 && !shook, 'Disabled camera shake stays off even for a finishing blow');
  enemyArrangement(1); player.cameraShakeEnabled = true; player.tryAttack();
  for (let f = 0; f < 25; f++) { frames(1); if (player._cameraShake > 0) { player.cameraShakeEnabled = false; break; } }
  check(player._cameraShake === 0 && shake() < 1e-9, 'Disabling shake live clears an in-progress impulse immediately');
  player.cameraShakeEnabled = true;

  // animation motion
  player.respawn(); frames(35);
  const idleBob = visual._bob; frames(14);
  check(Math.abs(visual._bob - idleBob) > 0.05, 'Idle breathing changes the rendered body pose over time');
  let phase = visual._gaitPhase; I.press('move_right'); frames(15);
  check(visual._gaitPhase > phase + 0.5 && visual._capeLift > 2, 'Movement advances stride and trailing cape');
  I.release('move_right'); frames(30); phase = visual._gaitPhase; frames(8);
  check(approx(phase, visual._gaitPhase), 'Foot stride stops advancing while standing');
  I.press('jump'); frames(10);
  check(visual._airBlend < 0 && visual._capeLift > 3, 'Jump folds the legs and lifts the cape');
  I.release('jump');
  let extended = false, landed = false;
  for (let f = 0; f < 100; f++) { frames(1); extended = extended || (player.animationState === 'fall' && visual._airBlend > 0); landed = landed || visual._landingRemaining > 0; }
  check(extended, 'Falling progressively extends the airborne legs');
  check(landed, 'Landing triggers the short visual compression');

  // low tick rate
  const original = s.dt; s.dt = 1 / 20; arrange(62); player.tryAttack(); frames(10);
  check(dummy.health === 2 && contacts.length === 1, 'Swept damage registers exactly once at 20 physics ticks per second');
  s.dt = original;
  releaseInputs(s);
  c.finish();
});
