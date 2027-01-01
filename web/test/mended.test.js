// The Mended Shard, the hero drawn from the team's parts sheet: every state draws, the dagger
// keeps to the swing's real reach, it costs no more to draw than the obsidian design, its gold
// cracks are there, and it is the hero the game draws by default.
import { test } from 'node:test';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { heroParts4, RIG4, PALETTE4, BLADE_REACH4 } from '../../svg/src/hero4.js';
import { heroParts2 } from '../../svg/src/hero2.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { Checks } from './harness.js';
import { heroParts5, PALETTE5, BLADE_REACH5, RIG5 } from '../../svg/src/hero5.js';
import { legs } from '../../svg/src/gait.js';

const PARTS = ['cape', 'legBack', 'legFront', 'torso', 'hood', 'mask', 'arm', 'sweep', 'weapon'];
const count = (s) => (s.match(/<(path|rect|circle|ellipse|line|polyline|polygon)\b/g) ?? []).length;

test('The Mended Shard', () => {
  const c = new Checks('Mended Shard');
  const check = (ok, d) => c.check(ok, d);
  const poses = ['idle', 'run', 'jump', 'fall', 'wallslide', 'glide', 'dash', 'slide', 'crouch', 'crawl', 'guard', 'hurt', 'dead'].map((state) => ({ state, stride: 0.6, speedRatio: 0.8, gait: 1.1, lift: 8, clock: 1.3, airborne: ['jump', 'fall', 'wallslide', 'glide'].includes(state) }))
    .concat([0, 1, 2, 3, 4, 5, 6, 7].map((variant) => ({ state: 'attack', weaponAngle: -0.4 + variant * 0.2, wrist: [12, -12], sweep: true, variant })));
  let complete = true, nan = false, budget = true;
  for (const p of poses) {
    const v = heroParts4(p), html = PARTS.map((k) => v[k]).join('');
    complete &&= PARTS.every((k) => typeof v[k] === 'string') && v.mask.length > 0 && v.weapon.includes('id="weapon"');
    nan ||= /NaN|undefined/.test(html);
    budget &&= count(html) <= count(PARTS.map((k) => heroParts2(p)[k]).join(''));
  }
  check(complete && !nan, `Every state and swing draws all nine parts (${poses.length} poses)`);
  check(budget, 'In every pose it costs no more to draw than the obsidian design');
  const s = new CryptsScene(), pl = s.player, reach = 21 + (pl.attackShapeHeight * 0.5 - pl.attackShapeRadius) + pl.attackShapeRadius;
  const xs = [...heroParts4({ state: 'idle' }).weapon.matchAll(/points="([^"]+)"/g)].flatMap((m) => m[1].trim().split(/\s+/).map((q) => Number(q.split(',')[0])));
  check(BLADE_REACH4 === reach && Math.max(...xs) <= reach + 0.5 && Math.max(...xs) >= reach - 1, `The dagger reaches ${Math.max(...xs)} px, the swing hits to ${reach} px`);
  const idle = heroParts4({ state: 'idle' });
  check(idle.mask.includes(PALETTE4.GOLD) && idle.mask.includes(PALETTE4.EYE) && idle.torso.includes(PALETTE4.GLOW) && idle.cape.includes(PALETTE4.GOLD), 'The mask has its eye and its gold cracks; the heart its crack of light; the gold wheel and weight hang at the back');
  const g = new GameRenderer(new MiniDocument(), new CryptsScene(), { assetBase: '' }); g.render();
  const hero = g.r.layers.get('actors').dynamic.find((d) => d.node.getAttribute('id') === 'player').lastHtml;
  // since 2026-10-15 the default is the compact fifth design (svg/src/hero5.js); the fourth stays as rig 'mended'
  check(hero.includes(PALETTE5.MASK) && hero.includes(PALETTE5.SCARF) && hero.includes(PALETTE5.GOLD), 'The game draws the compact Mended Shard by default');
  const m4 = new GameRenderer(new MiniDocument(), new CryptsScene(), { assetBase: '', rig: 'mended' }); m4.render();
  check(m4.r.layers.get('actors').dynamic.find((d) => d.node.getAttribute('id') === 'player').lastHtml.includes(PALETTE4.MASK), 'The fourth design is still there as rig \'mended\'');
  // the fifth design: its blade reaches the hit capsule's end; it stands upright (knees soft, not a squat) and fits its body
  const xs5 = [...heroParts5({ state: 'idle' }).weapon.matchAll(/points="([^"]+)"/g)].flatMap((m) => m[1].trim().split(/\s+/).map((q) => Number(q.split(',')[0])));
  check(BLADE_REACH5 === reach && Math.abs(Math.max(...xs5) - reach) <= 1, `Its blade reaches ${Math.max(...xs5)} px, the swing hits to ${reach} px`);
  // how far a standing knee sits off the hip-foot line, for this rig and for the fourth design's
  const off = (H, K, F) => { const dx = F[0] - H[0], dy = F[1] - H[1]; return Math.abs((K[0] - H[0]) * dy - (K[1] - H[1]) * dx) / Math.hypot(dx, dy); };
  const bend = (rig) => { const L = legs({ state: 'idle' }, rig); return Math.max(off(L.backHip, L.backKnee, L.backFoot), off(L.frontHip, L.frontKnee, L.frontFoot)); };
  const k5 = bend(RIG5), k4 = bend(RIG4);
  check(k5 > 0 && k5 < 5.5 && k5 < 0.6 * k4, `Standing, its knees sit ${k5.toFixed(1)} px off straight (the fourth design's ${k4.toFixed(1)}): upright, not a squat`);
  const ys = [...Object.values(heroParts5({ state: 'idle' })).join('').matchAll(/points="([^"]+)"/g)].flatMap((m) => m[1].trim().split(/\s+/).map((q) => Number(q.split(',')[1])));
  check(Math.min(...ys) >= -38 && Math.max(...ys) <= 27, `It stands ${Math.round(Math.max(...ys) - Math.min(...ys))} px from sole to crest, over a 52 px body`);
  c.finish();
});
