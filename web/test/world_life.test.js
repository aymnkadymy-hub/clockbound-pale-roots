// Life in the rebuilt world: ambient particles that never rebuild their markup per frame,
// light shafts in every region, floor props that keep clear of checkpoints, characters,
// enemies and arenas, thin ice that cracks before it breaks, arenas that wake with their fight,
// and lamps that hang from the ceiling above them.
import { test } from 'node:test';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { planTerrain } from '../render/world/terrain.js';
import { AMBIENT, propSpots, propKeepouts } from '../render/world/life.js';
import { CradleScene } from '../game/scene_cradle.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { LibraryScene } from '../game/scene_library.js';
import { RiverScene } from '../game/scene_river.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { Checks } from './harness.js';

const REGIONS = { cradle: CradleScene, crypts: CryptsScene, metropolis: MetropolisScene, theatre: TheatreScene, garden: GardenScene, library: LibraryScene, river: RiverScene, story: ClockworksStoryScene, mirror: MirrorScene };
const node = (gr, layer, id) => gr.r.layers.get(layer).dynamic.find((d) => d.node.attrs?.id === id || d.node.getAttribute?.('id') === id);

test('Life in the world', () => {
  const c = new Checks('World life');
  const check = (ok, d) => c.check(ok, d);
  for (const [id, Ctor] of Object.entries(REGIONS)) {
    const s = new Ctor(), d = s.data, theme = d.theme ?? 'clockworks';
    for (const e of s.enemies) e.aiEnabled = false;
    const gr = new GameRenderer(new MiniDocument(), s, { assetBase: '' });
    check(!!AMBIENT[theme], `${id}: the region has its own ambient life (${AMBIENT[theme]?.kind})`);
    // the particles are drawn once and only move: same markup, a new transform each frame
    gr.render(); const amb = node(gr, 'dust', 'ambient'), html0 = amb.lastHtml, tr0 = amb.node.getAttribute('transform');
    s.frames(20); gr.render();
    check(amb.lastHtml === html0 && amb.node.getAttribute('transform') !== tr0, `${id}: the ambient life moves without rebuilding its drawing`);
    // light shafts
    const shafts = (gr.r.layers.get('back-light').g.innerHTML.match(/<path /g) ?? []).length;
    check(shafts >= 2, `${id}: light falls through the air (${shafts} shafts)`);
    // floor props keep clear
    const plan = planTerrain(d, theme), spots = propSpots(plan, d), keep = propKeepouts(d), arena = d.boss ? [d.boss.arenaLeft, d.boss.arenaRight] : null;
    const crowded = spots.filter(({ x, y }) => keep.some(([kx, ky]) => Math.abs(kx - x) < 120 && Math.abs((ky ?? y) - y) < 140) || (arena && x > arena[0] - 40 && x < arena[1] + 40));
    const onTop = spots.every(({ x, y, piece }) => { const p = plan.pieces.find((q) => q.name === piece); return p && x > p.l && x < p.r && y === p.t; });
    check(!crowded.length && onTop, `${id}: ${spots.length} floor props stand on floors, clear of checkpoints, characters, enemies and the arena`);
    // hanging lamps: nothing between the lamp and the ceiling it hangs from
    const solids = plan.pieces.filter((p) => !p.hidden && !['offstage', 'glass', 'ice', 'water'].includes(p.role));
    const crossed = (d.architecture ?? []).filter((a) => a.kind === 5).filter((a) => { const ceil = solids.filter((p) => a.x > p.l + 2 && a.x < p.r - 2 && p.b <= a.y - 150).reduce((m, p) => Math.max(m, p.b), -900); return solids.some((p) => a.x > p.l + 2 && a.x < p.r - 2 && p.b > ceil + 2 && p.t < a.y - 120); });
    check(!crossed.length, `${id}: every hanging lamp hangs from the ceiling above it${crossed.map((a) => ', crossed: ' + a.name).join('')}`);
  }
  // thin ice cracks from under the Shard before it gives way
  const r = new RiverScene(); for (const e of r.enemies) e.aiEnabled = false;
  const gr = new GameRenderer(new MiniDocument(), r, { assetBase: '' }), ice = node(gr, 'terrain', 'ice-IceA'), slab = r.solid('IceA');
  r.input.releaseAll(); r.player.setPosition(700, 674); r.player.body.vx = 0; r.player.body.vy = 0; r.frames(3); gr.render();
  const calm = ice.lastHtml;
  r.frames(12); gr.render(); const early = ice.lastHtml;
  r.frames(18); gr.render(); const late = ice.lastHtml;
  check(slab.enabled && early !== calm && late !== early && (late.match(/stroke="#ffffff"/g) ?? []).length >= 1, 'Thin ice shows cracks that grow while the Shard stands on it');
  r.frames(20); gr.render();
  check(!slab.enabled, 'Then it gives way');
  // the arena wakes with its fight and settles after it
  const k = new CryptsScene(); for (const e of k.enemies) e.aiEnabled = false;
  const gk = new GameRenderer(new MiniDocument(), k, { assetBase: '' }), glow = node(gk, 'architecture', 'arena-glow');
  gk.render();
  check(Number(glow.node.getAttribute('opacity')) === 0, 'Before the fight the arena is dark');
  k.player.setPosition(3700, 574); k.player.camera.resetRequested = true;
  for (let i = 0; i < 120; i++) { k.frames(1); gk.render(); }
  check(k.boss.active && Number(glow.node.getAttribute('opacity')) > 0.8, 'When the Bell-Knight wakes, his bell glows');
  k.boss.health = 0; k.boss.state = 'dead';
  for (let i = 0; i < 200; i++) gk.render();
  check(Number(glow.node.getAttribute('opacity')) === 0, 'After the fight the glow settles');
  c.finish();
});
