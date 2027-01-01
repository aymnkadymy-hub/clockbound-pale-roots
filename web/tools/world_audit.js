// World art audit: what in each region's look is broken, measured, with evidence frames.
// Geometry and rendering facts only (no taste): floating platforms, decor skinned as wall,
// squashed rims, overlapping solids, backgrounds shared between regions, how much of the
// first screen is plain wall, repeated text at a region's start, unmarked boss arenas.
//   node web/tools/world_audit.js [ids...]
// Writes web/out/world_audit/<region>_<n>.png (red frames mark each finding) and summary.json.
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { t } from '../game/strings.js';
import { planTerrain } from '../render/world/terrain.js';
import { createHash } from 'node:crypto';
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
const out = root + 'web/out/world_audit/';
const VW = 1152, VH = 648;
const ids = process.argv.slice(2).filter((a) => SCENES[a]);
mkdirSync(out, { recursive: true });

const rectOf = (d) => ({ name: d.name, l: d.x - d.w / 2, r: d.x + d.w / 2, t: d.y - d.h / 2, b: d.y + d.h / 2, d });
const xOverlap = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l);
const yOverlap = (a, b) => Math.min(a.b, b.b) - Math.max(a.t, b.t);
const walkable = (d) => d.ashRim !== false && !d.hidden && !d.glass;
const hrefs = (html) => [...html.matchAll(/assets\/clockworks\/([a-z_]+)\.png/g)].map((m) => m[1]);

/** Render the scene's current frame with red boxes (world rects) and labels, as PNG. */
function evidence(scene, name, marks, lang = 'en') {
  const gr = new GameRenderer(new MiniDocument(), scene, { assetBase: '', lang });
  gr.render();
  const cx = scene.camera.x - VW / 2, cy = scene.camera.y - VH / 2;
  const overlay = marks.map((m) => {
    const x = m.l - cx, y = m.t - cy, w = m.r - m.l, h = m.b - m.t;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="none" stroke="#ff3b30" stroke-width="3" stroke-dasharray="8 4"/>`
      + `<rect x="${(x + 2).toFixed(1)}" y="${(y - 20).toFixed(1)}" width="${(m.label.length * 7.4 + 10).toFixed(1)}" height="18" fill="#ff3b30"/>`
      + `<text x="${(x + 7).toFixed(1)}" y="${(y - 6).toFixed(1)}" font-family="DejaVu Sans, sans-serif" font-size="12" fill="#fff">${m.label}</text>`;
  }).join('');
  const svg = gr.toString().replace(/<\/svg>\s*$/, `<g id="audit">${overlay}</g></svg>`);
  const tmp = `${root}.world_audit_${name}.svg`;
  writeFileSync(tmp, svg);
  try { execFileSync('rsvg-convert', ['-w', String(VW), '-h', String(VH), tmp, '-o', `${out}${name}.png`]); } finally { rmSync(tmp, { force: true }); }
  return `${name}.png`;
}

/** Put the camera on a world point by standing the Shard there (ghost: no physics response matters for a still frame). */
function lookAt(scene, x, y, frames = 8) {
  for (const e of scene.enemies) e.aiEnabled = false;
  if (scene.boss) scene.boss.active = false;
  scene.player.setPosition(x, y); scene.player.body.vx = 0; scene.player.body.vy = 0;
  scene.player.camera.resetRequested = true; scene.frames(frames);
}

const summary = {};
const signatures = {};
for (const id of ids.length ? ids : Object.keys(SCENES)) {
  const Ctor = SCENES[id], s = new Ctor(), data = s.data;
  const rects = data.terrain.map(rectOf);
  const findings = [];
  const add = (kind, text, rect) => findings.push({ kind, text, rect });
  const limitBottom = data.camera?.limitBottom ?? 1100;

  // 1. pieces that would float must be held by something the renderer draws (planTerrain is the one decider)
  const plan = planTerrain(data, data.theme ?? 'clockworks');
  const held = new Set(plan.supports.map((q) => q.piece));
  for (const p of plan.pieces.filter((q) => !q.hidden && ['platform', 'ground', 'shelf', 'ceiling', 'loft', 'trellis', 'slab', 'awning', 'planter', 'crate'].includes(q.role))) {
    if (p.role === 'ground' && p.b >= limitBottom - 40) continue;
    const a = rects.find((q) => q.name === p.name);
    const under = rects.filter((o) => o !== a && !o.d.hidden && !o.d.glass && !o.d.thin && xOverlap(a, o) > Math.min(40, (a.r - a.l) * 0.3) && o.t >= a.b - 2).sort((m, n) => m.t - n.t)[0];
    const resting = under && under.t - a.b <= 6;
    if (!resting && !held.has(p.name)) add('floating', `"${p.name}" (${p.role}) floats with nothing drawn holding it`, a);
  }
  // 2. decor must be drawn as itself, never as a plain block of wall
  for (const p of plan.pieces.filter((q) => q.role === 'wall')) add('decor_as_wall', `"${p.name}" has no drawing of its own and falls back to a plain wall`, rects.find((q) => q.name === p.name));
  // 3. pictures: the world is drawn from shapes, not from shared bitmaps
  // 4. overlapping solids: two skins drawn over each other
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (a.d.hidden || b.d.hidden || a.d.glass || b.d.glass) continue;
    const ox = xOverlap(a, b), oy = yOverlap(a, b);
    if (ox > 4 && oy > 4) add('overlap', `"${a.name}" and "${b.name}" overlap by ${Math.round(ox)}x${Math.round(oy)} px`, { l: Math.max(a.l, b.l), r: Math.min(a.r, b.r), t: Math.max(a.t, b.t), b: Math.min(a.b, b.b) });
  }
  // 5. art signature of the static world layers
  const gr = new GameRenderer(new MiniDocument(), s, { assetBase: '' });
  const staticHtml = [...gr.r.layers.values()].filter((L) => !L.screen).map((L) => L.g.innerHTML ?? '').join('');
  const used = hrefs(staticHtml);
  if (used.length) add('bitmaps', `the world still draws ${used.length} bitmap images`, null);
  const backHash = createHash('sha1').update([...gr.r.layers.entries()].filter(([n]) => n.startsWith('back-')).map(([, L]) => L.g.innerHTML ?? '').join('')).digest('hex').slice(0, 12);
  const counts = {}; for (const h of used) counts[h] = (counts[h] ?? 0) + 1;
  signatures[id] = backHash;
  // 6. composition at the spawn: how much of the screen is solid fill, where the floor line sits
  lookAt(s, data.player.x, data.player.y, 3);
  const view = { l: s.camera.x - VW / 2, r: s.camera.x + VW / 2, t: s.camera.y - VH / 2, b: s.camera.y + VH / 2 };
  let fill = 0; for (const a of rects) { const ox = xOverlap(a, view), oy = yOverlap(a, view); if (ox > 0 && oy > 0) fill += ox * oy; }
  const floorY = s.player.y + 26 - view.t;
  // 7. text at the start: the region name repeated by the sign, the title card and the first message
  const name = t('en', data.signs?.[0]?.text ?? '').toLowerCase().replace(/[^a-z ]/g, '').trim();
  const card = (data.overlayTitle ?? []).map((k) => t('en', k)).join(' ').toLowerCase();
  const intro = t('en', data.messages?.intro ?? '').toLowerCase();
  const sameName = (txt) => name && name.split(' ').filter((w) => w.length > 3).every((w) => txt.includes(w));
  const repeats = [name ? 1 : 0, sameName(card) ? 1 : 0, sameName(intro) ? 1 : 0].reduce((p, q) => p + q, 0);
  if (repeats >= 2) add('text_repeat', `the region name is shown ${repeats} times on the first screen (sign, title card, message)`, null);
  // 8. boss arena edges: anything drawn at the walls of the arena?
  if (data.boss) {
    const marks = /data-arena=/.test(gr.r.layers.get('architecture')?.g.innerHTML ?? '') ? 1 : 0;
    if (!marks) add('arena_unmarked', `the boss arena (${data.boss.arenaLeft} to ${data.boss.arenaRight}) has nothing drawn at its edges`, { l: data.boss.arenaLeft, r: data.boss.arenaRight, t: data.boss.floorTop - 300, b: data.boss.floorTop });
  }

  // evidence frames: the first screen, then up to five geometric findings
  const frames = [];
  const s0 = new Ctor(); lookAt(s0, data.player.x, data.player.y, 140);
  frames.push(evidence(s0, `${id}_0_start`, findings.filter((f) => f.rect && f.rect.r > view.l && f.rect.l < view.r && f.rect.b > view.t && f.rect.t < view.b).map((f) => ({ ...f.rect, label: f.kind }))));
  let n = 1;
  for (const f of findings.filter((q) => q.rect && ['floating', 'decor_as_wall', 'overlap', 'arena_unmarked'].includes(q.kind)).slice(0, 5)) {
    const sc = new Ctor(); const cx = (f.rect.l + f.rect.r) / 2, top = f.rect.t;
    lookAt(sc, cx, Math.max(top - 60, (data.camera?.limitTop ?? -500) + 340), 6);
    frames.push(evidence(sc, `${id}_${n++}_${f.kind}`, [{ ...f.rect, label: f.kind }]));
  }
  summary[id] = { findings: findings.map(({ kind, text }) => ({ kind, text })), images: counts, fill: +(fill / (VW * VH)).toFixed(2), floorLine: +(floorY / VH).toFixed(2), frames };
  const byKind = {}; for (const f of findings) byKind[f.kind] = (byKind[f.kind] ?? 0) + 1;
  console.log(`=== ${id}: ${findings.length} findings ${JSON.stringify(byKind)} | first screen ${Math.round(fill / (VW * VH) * 100)}% solid, floor line at ${Math.round(floorY / VH * 100)}% | bitmaps: ${used.length} | backdrop ${backHash}`);
  for (const f of findings) console.log(`  ${f.kind.padEnd(15)} ${f.text}`);
}
// 9. regions that share the same background art
const groups = {}; for (const [id, sig] of Object.entries(signatures)) (groups[sig] ??= []).push(id);
for (const [sig, list] of Object.entries(groups)) if (list.length > 1) console.log(`SHARED ART: ${list.join(', ')} draw the same backdrop (${sig})`);
if (Object.values(groups).every((l) => l.length === 1)) console.log(`every region draws its own backdrop (${Object.keys(signatures).length} distinct)`);
summary._sharedArt = Object.values(groups).filter((l) => l.length > 1);
writeFileSync(out + 'summary.json', JSON.stringify(summary, null, 1));
console.log(`evidence frames in web/out/world_audit/`);
