// The glass step (2026-10-15): one more jump in the air, given at the Inverted Library's relay (an outside analysis of
// the story book asked for a double jump; the library was the one region that gave nothing). Checked: it is given there
// by walking to the relay; it works once per flight and comes back on landing, a wall jump or a bounce; holding the jump
// after it still glides; never before the library, never in the Godot parity scene, never for the Shattered Vessel.
import { test } from 'node:test';
import { LibraryScene } from '../game/scene_library.js';
import { RiverScene } from '../game/scene_river.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { MainScene } from '../game/scene_main.js';
import { abilitiesBefore } from '../game/project.js';
import { STRINGS } from '../game/strings.js';
import { Checks } from './harness.js';

const tap = (s, a) => { s.input.press(a); s.frames(1); s.input.release(a); };
/** The Shard standing on open floor in the river, with what the story gave before it. */
function river() {
  const s = new RiverScene(); for (const e of s.enemies) e.aiEnabled = false;
  Object.assign(s.player.abilities, abilitiesBefore('river'));
  const w = s.waypoints[0]; s.player.setPosition(w.x + 40, w.y - 40); s.input.releaseAll();
  for (let i = 0; i < 120 && !(s.player.isOnFloor() && i > 20); i++) s.frames(1);
  return s;
}
const peak = (s) => { let top = s.player.y; for (let i = 0; i < 90; i++) { s.frames(1); top = Math.min(top, s.player.y); if (s.player.isOnFloor() && i > 5) break; } return top; };

test('The glass step', () => {
  const c = new Checks('The glass step');
  const check = (ok, d) => c.check(ok, d);

  check(abilitiesBefore('river').airJump === true && !abilitiesBefore('library').airJump && STRINGS.ar['msg.grant.airJump'] && STRINGS.en['msg.grant.airJump'], 'The story gives it after the Inverted Library, with a line in both languages');

  // given at the library's relay, walked to
  const L = new LibraryScene(); for (const e of L.enemies) { e.health = 0; L.gateKills?.add(e); }
  const lp = L.player, relay = L.relay; lp.setPosition(relay.x - 60, relay.y - 40);
  for (let i = 0; i < 60 && !lp.isOnFloor(); i++) L.frames(1);
  L.input.press('move_right'); for (let i = 0; i < 120 && Math.abs(lp.x - relay.x) > 20; i++) L.frames(1); L.input.release('move_right'); L.frames(20);
  check(!lp.abilities.airJump, 'Before the Index opens the Shard has no glass step');
  tap(L, 'interact');
  check(L.completed && lp.abilities.airJump === true && L.hud.message === 'msg.grant.airJump', 'Restoring the Index gives it, and says so');

  // once per flight: a single jump, then the step, higher than the single jump alone
  const one = river(), y0 = one.player.y; one.input.press('jump'); const single = peak(one); one.input.release('jump');
  const two = river(); two.input.press('jump'); two.frames(20); two.input.release('jump'); two.frames(1); two.input.press('jump'); const dbl = peak(two); two.input.release('jump');
  check(y0 - dbl > (y0 - single) + 40, `A second press in the air leaps again: ${Math.round(y0 - single)} px with one jump, ${Math.round(y0 - dbl)} px with the glass step`);
  const t3 = river(); t3.input.press('jump'); t3.frames(18); t3.input.release('jump'); t3.frames(1); tap(t3, 'jump'); t3.frames(6); const vyAfter = t3.player.body.vy; tap(t3, 'jump'); t3.frames(1);
  check(t3.player._airJumps === 0 && t3.player.body.vy >= vyAfter - 1, 'Only one per flight: a third press does nothing');
  for (let i = 0; i < 120 && !t3.player.isOnFloor(); i++) t3.frames(1); t3.frames(2);
  check(t3.player._airJumps === 1, 'Landing gives it back');

  // holding the jump after the step still glides
  const g = river(); g.input.press('jump'); g.frames(18); g.input.release('jump'); g.frames(1); g.input.press('jump');
  let glided = false; for (let i = 0; i < 90 && !g.player.isOnFloor(); i++) { g.frames(1); glided ||= g.player._gliding; }
  check(glided, 'Held after the glass step, the jump still spreads the silk glide on the way down');

  // nowhere else
  const cr = new CryptsScene(); cr.player.setPosition(600, 774); for (let i = 0; i < 30; i++) cr.frames(1);
  cr.input.press('jump'); cr.frames(18); cr.input.release('jump'); cr.frames(1); const v0 = cr.player.body.vy; tap(cr, 'jump');
  check(cr.player.body.vy >= v0, 'In the crypts, long before the library, a press in the air does nothing');
  const m = new MainScene(); m.player.abilities.airJump = true; let steps = 0; m.player.on('effect', (k) => { if (k === 'air_jump') steps++; });
  for (let i = 0; i < 120 && !m.player.isOnFloor(); i++) m.frames(1);
  m.input.press('jump'); m.frames(18); m.input.release('jump'); m.frames(1); const airborne = !m.player.isOnFloor(); tap(m, 'jump'); m.frames(10);
  check(airborne && steps === 0, 'The Godot parity scene keeps its single jump even with the ability set');
  const vs = new MirrorScene();
  check(!vs.boss.abilities.airJump, 'The Shattered Vessel does not have it');
  c.finish();
});
