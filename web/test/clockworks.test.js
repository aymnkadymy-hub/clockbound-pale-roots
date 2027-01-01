// Port of tests/clockworks_smoke.gd (64 checks).
import { test } from 'node:test';
import { ClockworksScene } from '../game/scene_clockworks.js';
import { INPUT_MAP, routeKey } from '../game/inputmap.js';
import { PROJECT } from '../game/project.js';
import { Checks, releaseInputs } from './harness.js';

test('Clockworks', () => {
  const c = new Checks('Clockworks');
  const check = (ok, d) => c.check(ok, d);
  check(PROJECT.mainScene === 'clockworks', 'Play opens the new region');
  check(PROJECT.renderer === 'svg', 'Compatibility renderer is retained');
  const s = new ClockworksScene();
  const player = s.player, I = s.input, frames = (n) => s.frames(n);
  s.husk.aiEnabled = false;
  frames(8);
  check(player.isOnFloor() && player.health === 5, 'Spawn has solid ground and original vitality');
  check(s.group('enemies').length === 1 && s.husk.healthMax === 6, 'One original six-hit Woven Husk is retained');
  check(INPUT_MAP.interact.includes('KeyE'), 'E is mapped only for the new interaction');
  check(INPUT_MAP.temporal_dash.includes('ShiftLeft'), 'Temporal Dash keeps Shift');
  check(s.data.terrain.length === 20, 'Editable terrain loads with all expected collision bodies');
  check(player.camera.limitRight === 6100, 'Camera covers the whole region');

  const arrange = (x, y) => { releaseInputs(s); player.respawn(); player.setPosition(x, y); player.body.vx = 0; player.body.vy = 0; frames(5); };
  const bounds = (name) => { const t = s.solid(name); return { x: t.cx - t.hw, y: t.cy - t.hh, w: t.hw * 2, h: t.hh * 2, cx: t.cx, endX: t.cx + t.hw }; };
  const jumpLink = (sourceName, destName, dash = false, launchOverride = NaN) => {
    const source = bounds(sourceName), dest = bounds(destName);
    const direction = Math.sign(dest.cx - source.cx);
    const launch = Number.isNaN(launchOverride) ? (direction > 0 ? source.endX - 18 : source.x + 18) : launchOverride;
    arrange(launch - direction * 64, source.y - 26);
    const action = direction > 0 ? 'move_right' : 'move_left';
    I.press(action);
    for (let i = 0; i < 30; i++) { frames(1); if ((player.x - launch) * direction >= 0) break; }
    I.press('jump');
    let landed = false;
    for (let i = 0; i < 85; i++) {
      if (dash && i === 9) I.press('temporal_dash');
      frames(1);
      if (i > 9 && player.isOnFloor() && Math.abs(player.y - (dest.y - 26)) < 1 && player.x > dest.x - 12 && player.x < dest.endX + 12) { landed = true; break; }
      if (player.y > 1080) break;
    }
    releaseInputs(s);
    check(landed, `Playable jump ${sourceName} -> ${destName}${dash ? ' with Dash' : ''} (landed at (${player.x.toFixed(1)}, ${player.y.toFixed(1)}))`);
  };

  // checkpoints
  const first = s.checkpoints[0], atrium = s.checkpoints[1];
  check(!s.interactWith(atrium) && s.activeCheckpoint === null, 'Distant checkpoint cannot activate');
  arrange(300, 774);
  player.receiveDamage(1, [360, 774]); frames(30);
  routeKey(I, 'KeyE', true); frames(2); routeKey(I, 'KeyE', false);
  check(s.activeCheckpoint === first && first.activated, 'Physical E near first anchor activates it');
  check(player.health === player.healthMax, 'Anchoring restores existing health');
  arrange(1890, 549);
  I.press('interact'); frames(2); I.release('interact');
  check(s.activeCheckpoint === atrium && first.activated && atrium.activated, 'Latest anchor becomes respawn point; both activation states persist');
  check(Math.hypot(player.spawnPosition[0] - 1840, player.spawnPosition[1] - 549) < 1, 'New spawn is placed safely beside the anchor');
  arrange(2830, 549);
  player.receiveDamage(99, [player.x, player.y]); frames(96);
  check(player.health === 5 && Math.hypot(player.x - 1840, player.y - 549) < 2, 'Defeat automatically returns to the latest activated checkpoint');
  arrange(2800, 549);
  I.press('restart'); frames(3); I.release('restart');
  check(Math.hypot(player.x - 1840, player.y - 549) < 2, 'R also returns to the latest anchor');
  arrange(2500, 1080); frames(40);
  check(Math.hypot(player.x - 1840, player.y - 549) < 2, 'Falling out of the region uses the existing respawn system and checkpoint');

  // routes
  const mainPath = ['Entrance', 'PilgrimStep', 'BrokenSpan', 'PendulumAtrium', 'DashLanding', 'KeeperCourt', 'ObservatoryStepA', 'ObservatoryStepB', 'ObservatoryStepC', 'Observatory'];
  for (let i = 0; i < mainPath.length - 1; i++) jumpLink(mainPath[i], mainPath[i + 1], i === 3);
  for (let i = mainPath.length - 1; i > 0; i--) jumpLink(mainPath[i], mainPath[i - 1], i === 4);
  jumpLink('PendulumAtrium', 'MemoryStepA', false, 2090);
  const branch = ['MemoryStepA', 'MemoryStepB', 'MemoryStepC', 'MemoryStepD', 'Reliquary'];
  for (let i = 0; i < branch.length - 1; i++) jumpLink(branch[i], branch[i + 1]);
  for (let i = branch.length - 1; i > 0; i--) jumpLink(branch[i], branch[i - 1]);
  arrange(4190, 124);
  I.press('move_right'); frames(19); I.release('move_right'); frames(55);
  check(player.isOnFloor() && Math.abs(player.y - 549) < 1 && player.x > 4120 && player.x < 4350, 'Optional gallery drops safely back onto the main route, completing a loop');
  jumpLink('CatchGallery', 'CatchExitA', false, 978);
  jumpLink('CatchExitA', 'Entrance');

  // reward and completion
  const bridge = s.solid('MemoryBridge');
  check(!s.memoryFound && !bridge.visible, 'Optional memory and shortcut start undiscovered');
  check(!bridge.enabled, 'Unrestored bridge has no invisible collision');
  arrange(3960, 124);
  I.press('interact'); frames(2); I.release('interact');
  check(s.memoryFound && s.relic.activated, 'E discovers the optional Escapement Memory');
  check(bridge.visible && bridge.enabled, 'Memory restores a visible solid shortcut');
  check(!s.interactWith(s.relic), 'Reward cannot be collected twice');
  s.restoreAtAnchor(); frames(3);
  check(s.memoryFound && bridge.visible, 'Reward and shortcut survive checkpoint restore');
  arrange(2350, 549);
  I.press('move_right'); frames(65); I.release('move_right');
  check(player.x > 2600 && Math.abs(player.y - 549) < 1, 'Restored shortcut is traversable on foot under the upper route');
  arrange(5650, 324);
  check(!s.interactWith(s.relay) && !s.completed, 'Living keeper visibly blocks relay activation');
  s.husk.receiveHit(6, [s.husk.x - 30, s.husk.y]); frames(2);
  check(s.interactWith(s.relay) && s.completed, 'Defeating the original keeper allows region completion');
  s.restoreAtAnchor(); frames(3);
  check(s.completed && s.relay.activated, 'Completed relay remains restored during the session');
  const fresh = new ClockworksScene();
  check(!fresh.memoryFound && !fresh.completed && fresh.activeCheckpoint === null, 'Fresh region starts clean: no unimplemented disk-save promise');

  // combat and boundaries
  arrange(3550, 624);
  s.husk.resetEnemy(); s.husk.aiEnabled = false; s.husk.setPosition(3600, 620); player.facing = 1;
  const original = s.husk.health;
  player.tryAttack(); frames(22);
  check(s.husk.health === original - 1, 'Original sword damages the keeper once in the new arena');
  check(s.effects.activeCount() > 0, 'Connected sword emits the existing hit effects');
  s.husk.aiEnabled = true;
  arrange(3540, 624); s.husk.setPosition(3600, 620); frames(60);
  check(player.health < 5, 'Keeper windup and strike still damage the player');
  check(s.hud.playerHealthValue === player.health, 'Existing HUD tracks player damage in the new region');
  s.husk.aiEnabled = false;
  arrange(25, 774); player.facing = -1; player.tryDash(); frames(12);
  check(player.x >= 13.9, 'Dash respects the west region wall');
  arrange(6075, 324); player.facing = 1; player.tryDash(); frames(12);
  check(player.x <= 6086.1, 'Dash respects the east region wall');

  // depth
  player.camera.smoothing = false;
  arrange(1900, 549); frames(4);
  const before = s.depthPositions.map((p) => [...p]);
  arrange(2800, 549); frames(4);
  const shift = s.depthPositions.map((p, i) => p[0] - before[i][0]);
  check(shift[0] > shift[1] && shift[1] > shift[2] && shift[2] > 0, 'Three background layers move at distinct parallax rates');
  releaseInputs(s);
  c.finish();
});
