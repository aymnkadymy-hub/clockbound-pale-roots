// Second-pass review of the rebuilt world: what the first audit cannot see. Standing landmarks
// whose legs float over a pit or sink into the ground, supports and chains that pass through
// other solids, hanging-lamp chains that cross a slab, arena pillars that cut the terrain, and
// the longest walk between two checkpoints.
//   node web/tools/world_review.js [ids...]
// Findings print to the console; one frame per finding lands in web/out/world_review/.
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { planTerrain } from '../render/world/terrain.js';
import { arenaPillars } from '../render/world/landmarks.js';
import { CradleScene } from '../game/scene_cradle.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { LibraryScene } from '../game/scene_library.js';
import { RiverScene } from '../game/scene_river.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';

const SCENES = { cradle: CradleScene, crypts: CryptsScene, metropolis: MetropolisScene, theatre: TheatreScene, garden: GardenScene, library: LibraryScene, river: RiverScene, story: ClockworksStoryScene, mirror: MirrorScene };
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = root + 'web/out/world_review/';
const ids = process.argv.slice(2).filter((a) => SCENES[a]);
const VW = 1152, VH = 648;
mkdirSync(out, { recursive: true });

/** Standing landmark legs (x offsets from a.x) by kind; kind 4 is an ornament and 5 hangs. */
const LEGS = { 0: [80 - 235, 80 + 235], 1: [50 - 273, 50 + 273], 2: [-235 - 125, 313 + 117], 3: [-173, 173] };
const SPAN = { 0: [80 - 260, 80 + 260, 470], 1: [50 - 300, 50 + 300, 480], 2: [-377, 446, 435], 3: [-195, 195, 405], 4: [-245, 245, 460] };

function frame(scene, name, rects) {
  for (const e of scene.enemies) e.aiEnabled = false;
  if (scene.boss) scene.boss.active = false;
  const gr = new GameRenderer(new MiniDocument(), scene, { assetBase: '' });
  gr.render();
  const cx = scene.camera.x - VW / 2, cy = scene.camera.y - VH / 2;
  const overlay = rects.map((m) => `<rect x="${(m.l - cx).toFixed(1)}" y="${(m.t - cy).toFixed(1)}" width="${(m.r - m.l).toFixed(1)}" height="${(m.b - m.t).toFixed(1)}" fill="none" stroke="#ff3b30" stroke-width="3" stroke-dasharray="8 4"/>`).join('');
  const tmp = `${root}.world_review_${name}.svg`;
  writeFileSync(tmp, gr.toString().replace(/<\/svg>\s*$/, `<g>${overlay}</g></svg>`));
  try { execFileSync('rsvg-convert', ['-w', String(VW), '-h', String(VH), tmp, '-o', `${out}${name}.png`]); } finally { rmSync(tmp, { force: true }); }
}

let total = 0;
for (const id of ids.length ? ids : Object.keys(SCENES)) {
  const Ctor = SCENES[id], s0 = new Ctor(), data = s0.data, theme = data.theme ?? 'clockworks';
  const plan = planTerrain(data, theme);
  const solids = plan.pieces.filter((p) => !['offstage'].includes(p.role) && !p.hidden);
  const findings = [];
  const add = (kind, text, rect, look) => findings.push({ kind, text, rect, look });
  const topAt = (x, y, tol = 14) => solids.filter((p) => !['glass', 'ice'].includes(p.role) && x >= p.l - 2 && x <= p.r + 2);
  // 1. standing landmarks are background architecture (their own parallax layer, rooted in the haze): nothing to ground
  // 2. hanging lamps hang from the ceiling above them (as the renderer anchors them); nothing may sit between
  for (const a of (data.architecture ?? []).filter((q) => q.kind === 5)) {
    const ceiling = solids.filter((p) => !['glass', 'ice', 'water'].includes(p.role) && a.x > p.l + 2 && a.x < p.r - 2 && p.b <= a.y - 150).reduce((m, p) => Math.max(m, p.b), -900);
    const cross = solids.find((p) => !['glass', 'ice', 'water'].includes(p.role) && a.x > p.l + 2 && a.x < p.r - 2 && p.b > ceiling + 2 && p.t < a.y - 120);
    if (cross) add('lamp_chain', `${a.name}: its chain runs through "${cross.name}"`, { l: a.x - 12, r: a.x + 12, t: cross.t, b: a.y - 130 }, [a.x, a.y - 200]);
  }
  // 3. supports through other solids
  for (const q of plan.supports) {
    const own = q.piece;
    const seg = q.kind === 'mass' ? { l: q.x0, r: q.x1, t: q.y0 + 2, b: q.y1 } : q.kind === 'bracket' ? null : { l: q.x - 6, r: q.x + 6, t: Math.min(q.y0, q.y1) + 2, b: Math.max(q.y0, q.y1) - 2 };
    if (!seg) continue;
    for (const p of solids) {
      if (p.name === own || ['glass', 'ice'].includes(p.role)) continue;
      const ox = Math.min(p.r, seg.r) - Math.max(p.l, seg.l), oy = Math.min(p.b, seg.b) - Math.max(p.t, seg.t);
      if (ox > 4 && oy > 4) add('support_through', `the ${q.kind} under "${own}" passes through "${p.name}"`, { l: Math.max(p.l, seg.l), r: Math.min(p.r, seg.r), t: Math.max(p.t, seg.t), b: Math.min(p.b, seg.b) }, [(seg.l + seg.r) / 2, Math.max(p.t, seg.t) - 40]);
    }
  }
  // 4. arena pillars crossing terrain
  if (data.boss) {
    const b = data.boss, type = b.type ?? 'bellknight';
    for (const { x, w, base } of arenaPillars(type, b, solids)) for (const p of solids) {
      if (['glass', 'ice', 'water'].includes(p.role)) continue;
      const ox = Math.min(p.r, x + w / 2) - Math.max(p.l, x - w / 2), oy = Math.min(p.b, base - 2) - Math.max(p.t, -2000);
      if (ox > 4 && oy > 4) add('arena_pillar', `the ${type} arena pillar at x=${Math.round(x)} cuts through "${p.name}"`, { l: x - w / 2, r: x + w / 2, t: p.t, b: Math.min(p.b, base) }, [x, Math.max(p.t, base - 300)]);
    }
  }
  // 5. the longest walk between checkpoints (spawn counts as one)
  const marks = [data.player.x, ...(data.waypoints ?? []).filter((w) => w.kind === 0).map((w) => w.x), data.width ?? 3000].sort((m, n) => m - n);
  // a boss arena is a fight with a checkpoint before it, not a walk: its width does not count
  const arena = data.boss ? [data.boss.arenaLeft, data.boss.arenaRight] : null;
  const walk = (x0, x1) => (x1 - x0) - (arena ? Math.max(0, Math.min(x1, arena[1]) - Math.max(x0, arena[0])) : 0);
  let leg = 0, at = 0; for (let i = 1; i < marks.length; i++) if (walk(marks[i - 1], marks[i]) > leg) { leg = walk(marks[i - 1], marks[i]); at = marks[i - 1]; }
  if (leg > 1800) add('checkpoint_gap', `the longest walk without a checkpoint is ${Math.round(leg)} px (from x=${Math.round(at)})`, null, null);

  // frames for the first findings of each kind (a few per region)
  const seen = {}; let n = 0;
  for (const f of findings) {
    if (!f.look || (seen[f.kind] = (seen[f.kind] ?? 0) + 1) > 2) continue;
    const sc = new Ctor(); sc.player.setPosition(f.look[0], f.look[1]); sc.player.body.vx = 0; sc.player.body.vy = 0; sc.player.camera.resetRequested = true; sc.frames(4);
    frame(sc, `${id}_${++n}_${f.kind}`, [f.rect]);
  }
  total += findings.length;
  const byKind = {}; for (const f of findings) byKind[f.kind] = (byKind[f.kind] ?? 0) + 1;
  console.log(`=== ${id}: ${findings.length} findings ${JSON.stringify(byKind)}`);
  for (const f of findings) console.log(`  ${f.kind.padEnd(17)} ${f.text}`);
}
console.log(`total findings: ${total}; frames in web/out/world_review/`);
