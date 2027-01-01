// Port of tests/polish_smoke.gd (51 checks).
import { test } from 'node:test';
import { MainScene } from '../game/scene_main.js';
import { Checks, releaseInputs } from './harness.js';

test('Clockbound polish', () => {
  const c = new Checks('Clockbound polish');
  const check = (ok, d) => c.check(ok, d);
  const s = new MainScene();
  const player = s.player, enemy = s.husk, dummy = s.dummy, effects = s.effects, hud = s.hud, visual = s.visual, I = s.input;
  const frames = (n) => s.frames(n);
  check(s !== null, 'Main scene loads');
  check(player && enemy && dummy, 'Main scene contains player, training dummy and woven husk');
  check(effects && hud, 'Effects and health interface are connected');
  check(visual !== null, 'Player has an animated visual child');
  check(enemy.groups.has('enemies') && enemy.groups.has('attack_targets'), 'Woven husk participates in enemy and sword-target groups');
  check(player.healthMax === 5 && enemy.healthMax === 6, 'Player and husk start with their intended health budgets');
  enemy.aiEnabled = false;
  frames(55);

  const checkAnimation = (expected, d) => check(player.animationState === expected && visual.currentState === expected, d);
  const resetPlayer = () => { releaseInputs(s); player.respawn(); frames(45); };
  const restartInput = () => { releaseInputs(s); I.press('restart'); frames(2); I.release('restart'); frames(45); };
  const waitForVulnerability = () => {
    for (let f = 0; f < 150; f++) { if (player.invulnerabilityRemaining <= 0) return; frames(1); }
    check(false, 'Player damage invulnerability expires within 2.5 seconds');
  };
  const waitEnemyState = (expected, max) => { for (let f = 0; f < max; f++) { if (enemy.state === expected) return true; frames(1); } return false; };
  const arrangeEnemy = (enableAi) => {
    releaseInputs(s); enemy.aiEnabled = false; enemy.resetEnemy(); enemy.aiEnabled = false; player.respawn();
    enemy.setPosition(1960, 730); enemy.body.vx = 0; enemy.body.vy = 0;
    player.setPosition(1900, 730); player.body.vx = 0; player.body.vy = 0;
    frames(45); waitForVulnerability(); enemy.aiEnabled = enableAi;
  };

  // animation inputs
  resetPlayer();
  check(player.isOnFloor(), 'Animation checks begin on solid ground');
  checkAnimation('idle', 'Standing still displays idle');
  I.press('move_right'); frames(12);
  checkAnimation('run', 'Actual movement input displays run');
  I.release('move_right'); frames(20);
  checkAnimation('idle', 'Releasing movement returns to idle');
  let sawJump = false, sawFall = false, tracksAir = true;
  I.press('jump');
  for (let f = 0; f < 90; f++) {
    if (f === 22) I.release('jump');
    frames(1);
    const st = player.animationState;
    sawJump = sawJump || st === 'jump'; sawFall = sawFall || st === 'fall';
    if (st === 'jump' || st === 'fall') tracksAir = tracksAir && visual.currentState === st;
  }
  I.release('jump');
  check(sawJump && sawFall, 'A real jump transitions through rising and falling animations');
  check(tracksAir, 'The visual follows both airborne animation states');
  checkAnimation('idle', 'Landing returns to idle');
  I.press('attack'); frames(2); I.release('attack');
  checkAnimation('attack', 'Sword input displays attack');
  frames(30);
  checkAnimation('idle', 'A completed swing returns to idle');

  // player damage
  resetPlayer(); waitForVulnerability();
  let accepted = player.receiveDamage(1, [player.x - 30, player.y]);
  check(accepted && player.health === 4, 'A valid hit removes one player health');
  frames(2);
  checkAnimation('hurt', 'Damage displays hurt');
  check(hud.playerHealthValue === 4, 'HUD follows player damage');
  const duplicate = player.receiveDamage(99, [player.x + 30, player.y]);
  check(!duplicate && player.health === 4, 'Invulnerability rejects a repeated hit without changing health');
  check(player.invulnerabilityRemaining > 0, 'Accepted damage starts a visible invulnerability interval');
  waitForVulnerability();
  const laterHit = player.receiveDamage(1, [player.x - 30, player.y]);
  check(laterHit && player.health === 3, 'Damage becomes possible again after invulnerability expires');

  // death and restart
  resetPlayer(); waitForVulnerability();
  player.receiveDamage(99, [player.x, player.y]); frames(5);
  check(player.health === 0, 'Lethal damage clamps player health to zero');
  checkAnimation('dead', 'Lethal damage displays dead');
  const beforeInput = [player.x, player.y];
  I.press('move_right'); I.press('jump'); I.press('attack'); frames(16); releaseInputs(s);
  check(Math.hypot(player.x - beforeInput[0], player.y - beforeInput[1]) < 2, 'Movement and jump inputs cannot move a dead player');
  check(player.attackTimeRemaining <= 0, 'Attack input cannot start a swing while dead');
  checkAnimation('dead', 'Action inputs do not replace the death animation');
  dummy.receiveHit(1, [dummy.x - 40, dummy.y]); enemy.receiveHit(1, [enemy.x - 40, enemy.y]);
  restartInput();
  check(player.health === 5 && hud.playerHealthValue === 5, 'R restores player health and its HUD value');
  check(dummy.health === dummy.healthMax && enemy.health === 6, 'R also restores both the training dummy and woven husk');
  const spawn = player.spawnPosition;
  check(Math.abs(player.x - spawn[0]) < 3 && player.isOnFloor(), 'R returns the player to the spawn floor');
  checkAnimation('idle', 'R releases the player from the death state');
  enemy.aiEnabled = false;

  // sword, enemy and hud
  arrangeEnemy(false);
  I.press('move_right'); frames(2); I.release('move_right'); frames(6);
  const beforeHealth = enemy.health, beforeHits = enemy.hitCount;
  I.press('attack'); frames(1); I.release('attack'); frames(16);
  check(enemy.health === beforeHealth - 1, 'A real sword swing damages the woven husk');
  check(enemy.hitCount === beforeHits + 1, 'A sustained sword overlap registers only one hit per swing');
  check(hud.enemyHealthValue === enemy.health, 'HUD focuses the nearby husk and tracks its damage');
  check(player.health === 5, 'A nonattacking husk does not deal contact damage');

  // enemy telegraph
  arrangeEnemy(true);
  let telegraphed = waitEnemyState('windup', 120);
  check(telegraphed, 'A nearby player causes the husk to telegraph an attack');
  if (telegraphed) {
    const healthBefore = player.health; frames(15);
    check(enemy.state === 'windup' && player.health === healthBefore, 'The first quarter-second of windup gives warning without damage');
    let sawStrike = false, sawRecover = false;
    for (let f = 0; f < 90; f++) { frames(1); sawStrike = sawStrike || enemy.state === 'strike'; if (enemy.state === 'recover') { sawRecover = true; break; } }
    check(sawStrike && sawRecover, 'Windup progresses into strike and then recovery');
    check(player.health === healthBefore - 1, 'Remaining in front of the strike takes exactly one damage');
    frames(15);
    check(player.health === healthBefore - 1, 'The strike and early recovery cannot apply a second hit');
  }
  enemy.aiEnabled = false;

  // evade behind
  arrangeEnemy(true);
  telegraphed = waitEnemyState('windup', 120);
  check(telegraphed, 'A fresh encounter produces another readable windup');
  if (telegraphed) {
    const healthBefore = player.health;
    player.setPosition(enemy.x + 55, player.y); player.body.vx = 0; player.body.vy = 0;
    const recovered = waitEnemyState('recover', 100);
    check(recovered, 'An evaded swing still completes and enters recovery');
    check(player.health === healthBefore, 'Crossing behind during windup evades the committed attack direction');
  }
  enemy.aiEnabled = false;

  // enemy death and reset
  arrangeEnemy(false);
  accepted = enemy.receiveHit(99, [player.x, player.y]); frames(2);
  check(accepted && enemy.health === 0 && enemy.state === 'dead', 'Lethal sword damage places the husk in its dead state');
  const extraHit = enemy.receiveHit(1, [player.x, player.y]);
  check(!extraHit && enemy.health === 0, 'A dead husk rejects further damage');
  enemy.aiEnabled = true;
  const healthBefore2 = player.health; frames(75);
  check(enemy.state === 'dead' && player.health === healthBefore2, 'A dead husk cannot resume attacks or damage the player');
  restartInput();
  check(enemy.health === 6 && enemy.state !== 'dead', 'R revives a defeated husk for another encounter');
  check(enemy.hitCount === 0, 'R clears the husk encounter hit counter');
  enemy.aiEnabled = false;

  // effects lifetime
  releaseInputs(s); effects.clearAll();
  check(effects.activeCount() === 0, 'Effects can clear every active particle');
  for (let i = 0; i < 400; i++) effects.burst([500 + (i % 20), 650], 'hit', 1);
  const total = effects.activeCount();
  check(total > 0, 'A hit burst creates visible effect particles');
  check(total <= 160, 'Repeated hit bursts respect the total particle cap');
  frames(300);
  check(effects.activeCount() === 0, 'Transient effects expire without accumulating during idle play');
  releaseInputs(s);
  c.finish();
});
