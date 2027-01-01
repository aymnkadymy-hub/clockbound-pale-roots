// The Shattered Vessel (the Shard's new look) and the two upper routes added to the most
// corridor-like regions. The look must cover every state the game emits, keep its blade to the
// real reach of the hit capsule, cost less to draw than the earlier design, and carry its two
// lights; every character's edge catches the region's light. The routes must be reachable and
// worth taking: over the garden's worm beds and vines, and above the aristocrat, whose umbrella
// does not stop a blow from above.
import { test } from 'node:test';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { heroParts3, PALETTE3, BLADE_REACH3 } from '../../svg/src/hero3.js';
import { heroParts2 } from '../../svg/src/hero2.js';
import { biomeOf } from '../render/world/biomes.js';
import { solveReachability } from '../../engine/solver.js';
import { GardenScene } from '../game/scene_garden.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { Checks } from './harness.js';

const PARTS = ['cape', 'legBack', 'legFront', 'torso', 'hood', 'mask', 'arm', 'sweep', 'weapon'];
const count = (s) => (s.match(/<(path|rect|circle|ellipse|line|polyline|polygon)\b/g) ?? []).length;
const tap = (s, a) => { s.input.press(a); s.frames(1); s.input.release(a); };

test('The Shattered Vessel and the upper routes', () => {
  const c = new Checks('Vessel and routes');
  const check = (ok, d) => c.check(ok, d);
  // every state the player emits, and every swing
  const poses = ['idle', 'run', 'jump', 'fall', 'wallslide', 'glide', 'dash', 'slide', 'crouch', 'crawl', 'guard', 'hurt', 'dead'].map((state) => ({ state, stride: 0.6, speedRatio: 0.8, lift: 8, clock: 1.3, airborne: ['jump', 'fall', 'wallslide', 'glide'].includes(state) }))
    .concat([0, 1, 2, 3, 4, 5, 6, 7].map((variant) => ({ state: 'attack', weaponAngle: -0.4 + variant * 0.2, wrist: [12, -12], sweep: true, variant })));
  let complete = true, budget = true, nan = false;
  for (const p of poses) {
    const v = heroParts3(p), o = heroParts2(p), html = PARTS.map((k) => v[k]).join('');
    complete &&= PARTS.every((k) => typeof v[k] === 'string') && v.mask.length > 0 && v.weapon.includes('id="weapon"');
    nan ||= /NaN|undefined/.test(html);
    budget &&= count(html) <= count(PARTS.map((k) => o[k]).join(''));
  }
  check(complete && !nan, `Every state and swing draws all nine parts with no broken numbers (${poses.length} poses)`);
  check(budget, 'In every pose the new look costs no more to draw than the earlier design');
  // the blade ends where the hit capsule ends (wrist + 21 along the angle, half-length 15, radius 4)
  const s = new CryptsScene(), pl = s.player, reach = 21 + (pl.attackShapeHeight * 0.5 - pl.attackShapeRadius) + pl.attackShapeRadius;
  const w = heroParts3({ state: 'idle' }).weapon, xs = [...w.matchAll(/points="([^"]+)"/g)].flatMap((m) => m[1].trim().split(/\s+/).map((q) => Number(q.split(',')[0])));
  check(BLADE_REACH3 === reach && Math.max(...xs) <= reach + 0.5 && Math.max(...xs) >= reach - 1, `The drawn blade reaches ${Math.max(...xs)} px, the swing hits to ${reach} px`);
  // the two lights: the crack in the head and the crack over the heart
  const idle = heroParts3({ state: 'idle' });
  check(idle.mask.includes(PALETTE3.GLOW) && idle.torso.includes(PALETTE3.GLOW) && idle.mask.includes(PALETTE3.HALO), 'The head and the heart each carry a crack of light');
  // the look in the game: the default rig, and the earlier ones on request
  const look = (rig) => { const g = new GameRenderer(new MiniDocument(), new CryptsScene(), { assetBase: '', rig }); g.render(); return g.r.layers.get('actors').dynamic.find((d) => d.node.getAttribute('id') === 'player').lastHtml; };
  check(look('vessel').includes(PALETTE3.COPPER) && look('obsidian').includes('#d8a85c') && !look('obsidian').includes(PALETTE3.COPPER), 'The Shattered Vessel and the obsidian design are still drawn on request (the Vessel is now the final boss)');
  // every character's edge catches the region's light
  for (const [Ctor, theme] of [[CryptsScene, 'crypts'], [GardenScene, 'garden'], [MetropolisScene, 'metropolis']]) {
    const g = new GameRenderer(new MiniDocument(), new Ctor(), { assetBase: '' });
    check(g.toString().includes(`flood-color="${biomeOf(theme).rim}"`), `In the ${theme} the characters' rim light takes the region's light colour`);
  }

  // --- the garden's upper route: planters, the trellis tops and the hanging baskets
  const route = ['PlanterA', 'PlanterB', 'TrellisA', 'BasketA', 'BasketB', 'TrellisB'];
  const r = solveReachability(() => new GardenScene(), { dash: false, names: [...route, 'Threshold', 'BedA', 'BedB', 'Terrace'] });
  check(route.every((n) => r.reachable.has(n)), `The upper route is reachable without the dash (${route.filter((n) => !r.reachable.has(n)).join(',') || 'all'})`);
  const g = new GardenScene(); for (const e of g.enemies) e.aiEnabled = false; if (g.boss) g.boss.active = false;
  const vine = g.enemies.find((e) => e.type === 'vine'), worm = g.enemies.find((e) => e.type === 'worm');
  vine.aiEnabled = true; worm.aiEnabled = true;
  g.input.releaseAll(); g.player.setPosition(vine.x, 462); g.player.body.vx = 0; g.player.body.vy = 0; g.frames(120);
  check(g.player.isOnFloor() && g.player.body.floorSolid?.name === 'TrellisA' && vine.state === 'hang' && worm.state === 'lurk' && g.player.health === 5, 'On the trellis the Shard passes above the vine and out of the worm\'s reach');

  // --- the metropolis awnings: above the aristocrat, who cannot parry a blow from above
  const m = new MetropolisScene(); for (const e of m.enemies) e.aiEnabled = false;
  const a = m.enemies.find((e) => e.type === 'aristocrat'), awn = ['AwningA', 'AwningB'].map((n) => m.solid(n));
  const under = awn.every((q) => q.cy + q.hh < a.body.cy - a.body.hh - 50 && q.cy + q.hh < 800 - 130);
  check(under && awn.every((q) => q.cx - q.hw >= a.patrolLeft - 30 && q.cx + q.hw <= a.patrolRight + 30), 'The awnings span the aristocrat\'s patrol, clear of its body and its hat');
  a.setPosition(925, 758); a.facing = -1; const hp = a.health;
  let parried = false; a.on('parried', () => { parried = true; });
  m.input.releaseAll(); m.player.setPosition(925, 614); m.player.body.vx = 0; m.player.body.vy = 60; m.frames(1); // stepping off the awning
  for (let i = 0; i < 30 && m.player.y < 664; i++) m.frames(1); // falling toward the hat
  m.input.press('down'); tap(m, 'attack');
  for (let i = 0; i < 40 && a.health === hp; i++) m.frames(1);
  m.input.releaseAll();
  check(a.health < hp && !parried, 'Dropping from the awning, the down-thrust lands on the aristocrat\'s hat: no umbrella stops it');
  c.finish();
});
