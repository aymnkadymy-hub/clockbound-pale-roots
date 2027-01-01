import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateScene, assertValid } from '../validate.js';
import { solveReachability } from '../solver.js';
import { CLOCKWORKS } from '../../web/game/data/clockworks.js';
import { TEST_ROOM } from '../../web/game/data/test_room.js';
import { ClockworksScene } from '../../web/game/scene_clockworks.js';

test('the shipped scenes validate without blocking issues', () => {
  for (const scene of [CLOCKWORKS, TEST_ROOM]) {
    const rest = assertValid(scene);
    assert.ok(rest.every((i) => i.severity !== 'error' && i.severity !== 'fatal'));
  }
});

test('planted faults are flagged with the right severity', () => {
  const broken = structuredClone(CLOCKWORKS);
  broken.terrain[1].name = 'Entrance';           // duplicate
  broken.player = { x: 390, y: 900 };             // inside the Entrance block
  broken.husk.patrolLeft = 5000;                  // inverted patrol
  const issues = validateScene(broken);
  const codes = issues.map((i) => i.code);
  assert.ok(codes.includes('duplicate_name') && codes.includes('player_in_solid') && codes.includes('bad_patrol'));
  assert.throws(() => assertValid(broken), /not playable/);
  assert.deepEqual(validateScene({}).map((i) => i.severity), ['fatal']);
});

test('the solver proves the region loop with and without the dash', () => {
  const r = solveReachability(() => new ClockworksScene());
  const has = (a, b) => r.links.find((l) => l.from === a && l.to === b);
  const main = ['Entrance', 'PilgrimStep', 'BrokenSpan', 'PendulumAtrium', 'DashLanding', 'KeeperCourt', 'ObservatoryStepA', 'ObservatoryStepB', 'ObservatoryStepC', 'Observatory'];
  for (let i = 0; i < main.length - 1; i++) {
    assert.ok(has(main[i], main[i + 1]), `${main[i]} -> ${main[i + 1]}`);
    assert.ok(has(main[i + 1], main[i]), `${main[i + 1]} -> ${main[i]}`);
  }
  assert.equal(has('PendulumAtrium', 'DashLanding').dash, true, 'the 180 px gap needs the dash');
  assert.ok(r.reachable.has('Observatory') && r.reachable.has('Reliquary'));
  assert.deepEqual(r.unreachable, [], 'every main/optional platform is reachable from the spawn');
});
