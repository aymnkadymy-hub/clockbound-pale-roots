// How readable is each character against the world behind it? For the Shard in every region
// and for every enemy at its spawn, render the frame twice, with the actor shown and hidden;
// the pixels that differ are exactly the actor's, and the hidden frame gives what lies behind
// them. web/tools/actor_contrast.py turns the pairs into numbers.
//   node web/tools/actor_contrast.js [outDir] [--rig obsidian|shard|classic]
// Writes <out>/<region>__<actor>_a.png (shown), _b.png (hidden), and manifest.json with each
// actor's markup element count.
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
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
const argv = process.argv.slice(2), rigAt = argv.indexOf('--rig'), rig = rigAt >= 0 ? argv[rigAt + 1] : undefined;
if (rigAt >= 0) argv.splice(rigAt, 2);
const out = (argv[0] ?? root + 'web/out/contrast') + '/';
mkdirSync(out, { recursive: true });
const manifest = [];
const elements = (html) => (html.match(/<(path|rect|circle|ellipse|line|polyline|polygon)\b/g) ?? []).length;

function png(svg, file) {
  const tmp = `${root}.contrast_${Math.random().toString(36).slice(2)}.svg`;
  writeFileSync(tmp, svg);
  try { execFileSync('rsvg-convert', ['-w', '1152', '-h', '648', tmp, '-o', file]); } finally { rmSync(tmp, { force: true }); }
}
/** Render shown/hidden for one dynamic actor node. */
function pair(scene, region, actor, nodeId) {
  const gr = new GameRenderer(new MiniDocument(), scene, { assetBase: '', rig });
  gr.render();
  const d = gr.r.layers.get('actors').dynamic.find((q) => q.node.getAttribute('id') === nodeId);
  const html = d?.lastHtml ?? '';
  png(gr.toString(), `${out}${region}__${actor}_a.png`);
  d.node.setAttribute('display', 'none');
  png(gr.toString(), `${out}${region}__${actor}_b.png`);
  manifest.push({ region, actor, elements: elements(html) });
}

for (const [region, Ctor] of Object.entries(SCENES)) {
  // the Shard on its spawn floor, everything else quiet
  const s = new Ctor(); for (const e of s.enemies) e.aiEnabled = false; if (s.boss) s.boss.active = false;
  s.player.setPosition(s.data.player.x + 120, s.data.player.y); s.player.camera.resetRequested = true; s.frames(60);
  pair(s, region, 'shard', 'player');
  // each enemy at its spawn, the Shard out of the frame
  s.enemies.forEach((e, i) => {
    const t = new Ctor(); for (const q of t.enemies) q.aiEnabled = false; if (t.boss) t.boss.active = false;
    const en = t.enemies[i];
    t.player.setPosition(en.x, en.y - 20); t.player.camera.resetRequested = true; t.frames(3);
    t.player.setPosition(en.x + 4000, -4000); t.frames(1);
    pair(t, region, `${en.type}${i}`, 'enemy' + i);
  });
  // the boss in its own arena, the Shard out of the frame
  if (s.boss) {
    const t = new Ctor(); for (const q of t.enemies) q.aiEnabled = false; t.boss.active = false;
    t.player.setPosition(t.boss.x, t.boss.y - 20); t.player.camera.resetRequested = true; t.frames(3);
    t.player.setPosition(t.boss.x + 4000, -4000); t.frames(1);
    pair(t, region, `boss_${t.boss.type ?? 'bellknight'}`, 'boss');
  }
}
writeFileSync(out + 'manifest.json', JSON.stringify(manifest, null, 1));
console.log(`${manifest.length} actor pairs in ${out}`);
