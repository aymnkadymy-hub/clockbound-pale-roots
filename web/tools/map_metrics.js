// Map metrics: how much of each region is a single corridor, how tall it is, which of the
// Shard's skills it asks for, and how its enemies are spread.
//   node web/tools/map_metrics.js [ids...]
import { CradleScene } from '../game/scene_cradle.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { LibraryScene } from '../game/scene_library.js';
import { RiverScene } from '../game/scene_river.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { planTerrain } from '../render/world/terrain.js';

const SCENES = { cradle: CradleScene, crypts: CryptsScene, metropolis: MetropolisScene, theatre: TheatreScene, garden: GardenScene, library: LibraryScene, river: RiverScene, story: ClockworksStoryScene, mirror: MirrorScene };
const ids = process.argv.slice(2).filter((a) => SCENES[a]);

export function metrics(data) {
  const plan = planTerrain(data, data.theme ?? 'clockworks'), W = data.width ?? 3000;
  const walk = plan.pieces.filter((p) => !p.hidden && ['ground', 'platform', 'shelf', 'desk', 'water', 'ice', 'loft', 'trellis', 'awning', 'planter', 'crate'].includes(p.role) && (p.role !== 'trellis' || p.d.ashRim !== false)); // a decor trellis is not a floor
  // corridor index: share of the width where there is only one surface to walk on
  let single = 0, total = 0, layers = 0;
  for (let x = 20; x < W - 20; x += 40) {
    const tops = [...new Set(walk.filter((p) => x >= p.l && x <= p.r).map((p) => Math.round(p.t / 40)))];
    if (!tops.length) continue;
    total++; layers += tops.length; if (tops.length === 1) single++;
  }
  const topsAll = walk.map((p) => p.t);
  const ceilings = plan.pieces.filter((p) => ['ceiling', 'slab', 'trellis', 'loft', 'platform', 'shelf'].includes(p.role));
  const crawl = plan.pieces.filter((p) => ['slab', 'ceiling'].includes(p.role)).some((c) => walk.some((g) => Math.min(g.r, c.r) - Math.max(g.l, c.l) > 30 && g.t - c.b > 0 && g.t - c.b < 52));
  const shafts = plan.pieces.filter((p) => p.b - p.t >= 220).some((a) => plan.pieces.some((b) => b !== a && b.b - b.t >= 220 && b.l - a.r > 40 && b.l - a.r < 260 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 180));
  const enemies = (data.enemies ?? []).length + (data.boss ? 1 : 0);
  return {
    corridor: total ? single / total : 1, layers: total ? layers / total : 1, height: Math.max(...topsAll) - Math.min(...topsAll),
    skills: { crawl, wallShaft: shafts, glass: plan.pieces.some((p) => p.role === 'glass'), ice: plan.pieces.some((p) => p.role === 'ice'), slick: plan.pieces.some((p) => p.d.slick), water: plan.pieces.some((p) => p.role === 'water') },
    enemiesPer1000: enemies / (W / 1000), kinds: new Set((data.enemies ?? []).map((e) => e.type)).size, souls: (data.souls ?? []).length,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('region       corridor  layers  height  skills                         enemies/1000px  kinds  souls');
  for (const id of ids.length ? ids : Object.keys(SCENES)) {
    const m = metrics(new SCENES[id]().data);
    const sk = Object.entries(m.skills).filter(([, v]) => v).map(([k]) => k).join(',') || '-';
    console.log(`${id.padEnd(12)} ${(m.corridor * 100).toFixed(0).padStart(6)}%  ${m.layers.toFixed(2).padStart(6)}  ${String(m.height).padStart(6)}  ${sk.padEnd(30)} ${m.enemiesPer1000.toFixed(2).padStart(14)}  ${String(m.kinds).padStart(5)}  ${String(m.souls).padStart(5)}`);
  }
}
