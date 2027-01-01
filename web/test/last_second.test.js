// The Last Second as a power (2026-10-15): Q takes the Shard back to where it stood one second ago, once every five
// seconds, never through a wall or a closed door; only the Shard goes back. Checked here on the real story scenes: the
// rewind itself, its cooldown, its refusals, what it undoes, what it leaves as it was, and where it never exists.
import { test } from 'node:test';
import { MirrorScene } from '../game/scene_mirror.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MainScene } from '../game/scene_main.js';
import { LAST_SECOND } from '../game/last_second.js';
import { keyToActions } from '../game/inputmap.js';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { Solid, LAYER } from '../../engine/core/physics.js';
import { Checks } from './harness.js';

const tap = (s, a) => { s.input.press(a); s.frames(1); s.input.release(a); };
/** The Still Mirror's long floor with the last second given, the Vessel asleep for good, the Shard standing at x. */
function ready(x = 1600) {
  const s = new MirrorScene(); for (const e of s.enemies) e.aiEnabled = false;
  s.boss.triggerX = 1e9; s.player.abilities.lastSecond = true;
  s.player.setPosition(x, s.boss.floorTop - 26); s.input.releaseAll(); for (let i = 0; i < 40 && !s.player.isOnFloor(); i++) s.frames(1);
  return s;
}

test('The last second', () => {
  const c = new Checks('The last second');
  const check = (ok, d) => c.check(ok, d);

  check(keyToActions('KeyQ').includes('rewind') && !keyToActions('KeyQ').includes('restart'), 'Q is the last second, and only that');

  // one second back
  const s = ready(), p = s.player, ls = p.lastSecond, x0 = p.x;
  s.input.press('move_right'); s.frames(Math.round(1.5 / s.dt)); s.input.release('move_right');
  const ran = p.x - x0, before = p.x, hp = p.health;
  check(ls.ready() && Math.abs(ls.ghost().x - (before - 1.0 * Math.abs(p.body.vx || p.moveSpeed))) < 80, `After a run the after-image waits about a second behind (${Math.round(before - ls.ghost().x)} px)`);
  const target = ls.ghost().x;
  tap(s, 'rewind');
  check(Math.abs(p.x - target) < 1 && p.x < before - 150, `Q: back to where it stood a second ago (${Math.round(before)} to ${Math.round(p.x)}, after running ${Math.round(ran)} px)`);
  check(p.health === hp && p.body.vx === 0 && p.invulnerabilityRemaining > 0, 'Its health is as it was, it stands still, and for a moment nothing can hurt it');
  check(!ls.ready() && ls.uses === 1, 'Then the power rests');
  const again = p.x; tap(s, 'rewind');
  check(p.x === again, 'A second Q at once does nothing');
  s.frames(Math.round(LAST_SECOND.cooldown / s.dt) + 2);
  check(ls.ready(), `After ${LAST_SECOND.cooldown} s it is ready again`);

  // never through a wall: a wall raised behind the Shard after it passed
  const w = ready(), wp = w.player;
  w.input.press('move_right'); w.frames(Math.round(1.2 / w.dt)); w.input.release('move_right'); w.frames(2);
  const wall = new Solid(wp.x - 60, wp.y - 20, 20, 300, { layer: LAYER.WORLD, name: 'TestDoor' }); w.world.addSolid(wall);
  const at = wp.x; tap(w, 'rewind');
  check(wp.lastSecond.uses === 0 && wp.x > wall.cx + 10 && Math.abs(wp.x - at) < 8, `A door shut behind it: it cannot go back through it, and the power is not spent on a step (moved ${Math.round(wp.x - at)} px, its own braking)`);

  // what it leaves as it was: an enemy's health, the world
  const e = ready(), b = e.boss;
  e.input.press('move_right'); e.frames(70); e.input.release('move_right');
  b.health -= 3; const bh = b.health, bx = b.body.cx; tap(e, 'rewind');
  check(b.health === bh && b.body.cx === bx, 'Only the Shard goes back: the Vessel keeps its wound and its place');

  // a swing is undone with the second
  const a = ready(), ap = a.player;
  a.input.press('move_right'); a.frames(70); a.input.release('move_right'); ap.tryAttack(); a.frames(1);
  tap(a, 'rewind');
  check(ap.attackPhase === 'idle' && ap.dashTimeRemaining === 0, 'A swing in progress is undone with it');

  // not before the gift, not in the parity scene, not on the Vessel
  const twin = () => { const q = new CryptsScene(); q.player.setPosition(600, 774); q.input.press('move_right'); q.frames(40); q.input.release('move_right'); q.frames(40); return q; };
  const n = twin(), quiet = twin(); tap(n, 'rewind'); quiet.frames(1);
  check(n.player.x === quiet.player.x && n.player.lastSecond.trail.length === 0 && n.player.lastSecond.uses === 0, 'Before the Last Clockmaker gives it, Q does nothing and nothing is recorded');
  const g = new MainScene();
  check(g.player.lastSecond === undefined, 'The Godot parity scene has no last second');
  const m = new MirrorScene();
  check(m.player.lastSecond && !m.boss.lastSecond, 'In the mirror the Shard has it, the Shattered Vessel does not');

  // a respawn starts the second afresh
  const r = ready(); r.input.press('move_right'); r.frames(70); r.input.release('move_right'); r.player.respawn();
  check(r.player.lastSecond.trail.length === 0, 'A respawn is not a second it can go back to');

  // drawn: the after-image and the medallion
  const d = ready(); d.input.press('move_right'); d.frames(70); d.input.release('move_right');
  const gr = new GameRenderer(new MiniDocument(), d, { assetBase: '' }); gr.render();
  const ghost = gr.r.layers.get('actors').dynamic.find((q) => q.node.getAttribute('id') === 'rewind-ghost');
  check(ghost && ghost.node.getAttribute('display') !== 'none' && ghost.lastHtml.includes('rewind-gold'), 'While it is ready, a golden after-image shows where Q would take it');
  check(gr.r.layers.get('hud').dynamic.find((q) => q.node.getAttribute('id') === 'hud-panels').lastHtml.includes('r="6.5"'), 'And the HUD shows its medallion');
  c.finish();
});
