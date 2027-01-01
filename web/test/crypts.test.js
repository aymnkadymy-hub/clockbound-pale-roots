// The new first area: proven playable by the engine itself, without the dash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CryptsScene } from '../game/scene_crypts.js';
import { CRYPTS } from '../game/data/crypts.js';
import { assertValid } from '../../engine/validate.js';
import { solveReachability, playLink } from '../../engine/solver.js';
import { tunedHealth } from '../game/difficulty.js';
import { Checks } from './harness.js';

test('Crypts of the Pale Roots', () => {
  const c = new Checks('Crypts of the Pale Roots');
  const check = (ok, d) => c.check(ok, d);
  const rest = assertValid(CRYPTS);
  check(rest.every((i) => i.severity !== 'warning'), 'Crypts data validates without warnings: ' + rest.map((i) => i.code).join(','));

  const s = new CryptsScene();
  for (const h of s.enemies) h.aiEnabled = false;
  s.frames(8);
  check(s.player.isOnFloor() && s.player.health === 5, 'Spawn has solid ground');
  const husks = s.enemies.filter((e) => e.type === 'husk');
  check(husks.length === 4 && husks.every((h) => h.healthMax === tunedHealth('husk', 3)), `Four crypt husks (${tunedHealth('husk', 3)} hp each, from 3), one of them down in the ossuary`);
  check(s.enemies.filter((e) => e.type === 'moth').length === 2, 'Two lamp moths circle the lamps of the upper route');
  check(!s.player.abilities.dash && !s.player.tryDash(), 'The dash does not exist yet in the crypts');
  for (const h of husks) {
    const under = s.data.terrain.find((t) => Math.abs(h.x - t.x) <= t.w / 2 && Math.abs((t.y - t.h / 2) - (h.y + 30)) < 1);
    check(!!under, `${h.name} at ${h.x} stands on a platform (${under?.name})`);
  }

  const r = solveReachability(() => new CryptsScene(), { dash: false });
  check(r.unreachable.length === 0, 'Every platform is reachable from the spawn without the dash: unreachable=' + r.unreachable.join(','));
  check(r.links.every((l) => !l.dash), 'No proven link needs the dash');
  const path = r.pathTo('GateCourt');
  check(!!path && path.length >= 4, 'A path to the Gate Court exists: ' + (path ?? []).map((l) => l.from + '>' + l.to).join(' '));
  check(r.links.some((l) => l.from === 'Ossuary' && l.to === 'OssuaryClimb') && r.links.some((l) => l.from === 'OssuaryClimb' && l.to === 'AshFloor'), 'A fall into the ossuary has a proven way back up to the ash floor');
  check(r.links.some((l) => l.from === 'CryptLedge' && l.to === 'LedgeAlcove'), 'The optional alcove above the ledge is reachable');

  // the engine plays the level: follow the proven path in one live session
  const live = new CryptsScene();
  for (const h of live.enemies) h.aiEnabled = false;
  live.frames(8);
  let ok = true;
  for (const link of path) { if (!playLink(live, link)) { ok = false; check(false, `Live playthrough failed at ${link.from} -> ${link.to} (player at ${live.player.x.toFixed(0)},${live.player.y.toFixed(0)})`); break; } }
  check(ok && live.player.x > 3300, 'The engine walks and jumps from the spawn to the Gate Court in one session');

  // gate logic: husks and the Bell-Knight must all be gone
  live.player.setPosition(4080, 574); live.player.body.vx = 0; live.player.body.vy = 0; live.frames(5);
  check(!live.interactWith(live.relay) && !live.completed, 'The gate stays sealed while husks live');
  for (const h of live.enemies) h.receiveHit(99, [h.x - 30, h.y]);
  live.frames(2);
  check(!live.interactWith(live.relay) && live.boss.state === 'drop' || live.boss.active, 'Husks dead, the gate still waits for the hanging knight (who now drops)');
  for (let i = 0; i < 120 && live.boss.state !== 'stunned'; i++) live.frames(1);
  live.boss.health = 1; live.boss.receiveHit(1, [live.player.x, live.player.y]);
  live.frames(Math.round(2.0 / live.dt) + 2);
  check(live.boss.state === 'dead', 'The Bell-Knight is freed');
  live.player.setPosition(4080, 574); live.player.body.vx = 0; live.frames(3);
  check(live.interactWith(live.relay) && live.completed, 'Killing every husk and the knight opens the gate');
  check(live.hud.message === 'crypt.msg.complete', 'Completion message points to the next chapter');
  live.restoreAtAnchor(); live.frames(3);
  check(live.enemies.every((h) => h.health === h.healthMax) && live.boss.state === 'hanging' && live.completed, 'R revives the husks and re-binds the knight but keeps the region completion');
  c.finish();
});
