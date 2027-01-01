// The rebuilt world (web/render/world/): each region drawn from its own shapes, nothing left
// floating, decor drawn as itself, every boss arena with its set piece, no repeated title text,
// and a drawing budget. These are the faults the world audit measured before the rebuild.
import { test } from 'node:test';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { planTerrain } from '../render/world/terrain.js';
import { BIOMES } from '../render/world/biomes.js';
import { t } from '../game/strings.js';
import { CradleScene } from '../game/scene_cradle.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { LibraryScene } from '../game/scene_library.js';
import { RiverScene } from '../game/scene_river.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { ClockworksScene, ClockworksStoryScene } from '../game/scene_clockworks.js';
import { Checks } from './harness.js';

const REGIONS = { cradle: CradleScene, crypts: CryptsScene, metropolis: MetropolisScene, theatre: TheatreScene, garden: GardenScene, library: LibraryScene, river: RiverScene, story: ClockworksStoryScene, mirror: MirrorScene };
const HELD_ROLES = ['platform', 'ground', 'shelf', 'ceiling', 'loft', 'trellis', 'slab', 'awning', 'planter', 'crate'];

test('The world is drawn from each region\'s own shapes', () => {
  const c = new Checks('World art');
  const check = (ok, d) => c.check(ok, d);
  const backs = new Map();
  for (const [id, Ctor] of Object.entries(REGIONS)) {
    const s = new Ctor(), d = s.data, theme = d.theme ?? 'clockworks';
    check(!!BIOMES[theme], `${id} has its own look (${theme})`);
    const gr = new GameRenderer(new MiniDocument(), s, { assetBase: '' });
    const world = [...gr.r.layers.values()].filter((L) => !L.screen).map((L) => L.g.innerHTML ?? '').join('');
    check(!/assets\/clockworks\/[a-z_]+\.png/.test(world), `${id} draws no bitmap pictures`);
    const elements = (world.match(/<(path|rect|circle|ellipse|g|image|line)\b/g) ?? []).length;
    check(world.length < 160 * 1024 && elements < 700, `${id} stays within the drawing budget (${Math.round(world.length / 1024)} KB, ${elements} elements)`);
    backs.set(id, [...gr.r.layers.entries()].filter(([n]) => n.startsWith('back-')).map(([, L]) => L.g.innerHTML ?? '').join(''));
    // nothing floats: every piece without a floor under it is held by something drawn
    const plan = planTerrain(d, theme), held = new Set(plan.supports.map((q) => q.piece)), limitBottom = d.camera?.limitBottom ?? 1100;
    const solid = plan.pieces.filter((o) => !['offstage', 'glass', 'ice'].includes(o.role) && !o.hidden);
    const loose = plan.pieces.filter((p) => !p.hidden && HELD_ROLES.includes(p.role) && !(p.role === 'ground' && p.b >= limitBottom - 40)).filter((p) => {
      const under = solid.filter((o) => o !== p && Math.min(p.r, o.r) - Math.max(p.l, o.l) > Math.min(40, (p.r - p.l) * 0.3) && o.t >= p.b - 2).sort((a, b) => a.t - b.t)[0];
      return !(under && under.t - p.b <= 6);
    });
    check(loose.every((p) => held.has(p.name)), `${id}: the plan holds every piece that would float (${loose.length})`);
    const drawn = gr.r.layers.get('supports')?.g.innerHTML ?? '';
    const undrawn = loose.filter((p) => !drawn.includes(`data-support="${p.name}"`));
    check(!undrawn.length, `${id}: and the renderer draws what holds each one${undrawn.map((p) => ', missing: ' + p.name).join('')}`);
    check(!plan.pieces.some((p) => p.role === 'wall'), `${id}: every decor piece has a drawing of its own`);
    if (d.boss) check(new RegExp(`data-arena="${d.boss.type ?? 'bellknight'}"`).test(world), `${id}: the boss arena has its set piece`);
    // the region's name is said once, by the title card
    check(!(d.signs ?? []).length, `${id}: no sign repeats the title card`);
    const words = (d.overlayTitle ?? []).map((k) => t('en', k)).join(' ').toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);
    const intro = t('en', d.messages?.intro ?? '').toLowerCase();
    check(!words.length || !words.every((w) => intro.includes(w)), `${id}: the first message does not repeat the region's name`);
    check(s.player.camera.nodeY === -130, `${id}: the camera frames more world above the Shard`);
  }
  const all = [...backs.values()];
  check(new Set(all).size === all.length, 'No two regions share a backdrop');
  check(new ClockworksScene().player.camera.nodeY === -100, 'The Godot parity map keeps its original camera');
  c.finish();
});
