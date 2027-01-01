// Visual inspection: frames along every story region (one every `step` px) and at the boss
// moments, rasterised headlessly and tiled into contact sheets so a reviewer can scan arenas,
// backgrounds and monsters at a glance.
//   node web/tools/contact_sheet.js [outDir] [step]      (needs rsvg-convert and python3 + PIL)
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { LibraryScene } from '../game/scene_library.js';
import { GardenScene } from '../game/scene_garden.js';
import { RiverScene } from '../game/scene_river.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { CradleScene } from '../game/scene_cradle.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = (process.argv[2] ?? root + 'web/out/sheets/') + '/';
const step = Number(process.argv[3] ?? 800);
const only = process.argv.slice(4);
mkdirSync(out, { recursive: true });
const SCENES = { cradle: CradleScene, crypts: CryptsScene, metropolis: MetropolisScene, theatre: TheatreScene, library: LibraryScene, clockworks: ClockworksStoryScene, garden: GardenScene, river: RiverScene, mirror: MirrorScene };

/** Rasterise one frame of `scene` with the camera centred at (cx, cy). */
function frame(name, scene, cx, cy, lang = 'en') {
  const doc = new MiniDocument();
  const r = new GameRenderer(doc, scene, { assetBase: '', lang });
  scene.camera.center = () => [cx, cy];
  r.render();
  const svgPath = root + `_sheet_${name}.svg`; // at the repo root so librsvg finds assets/
  writeFileSync(svgPath, r.toString());
  execFileSync('rsvg-convert', ['-w', '576', '-o', out + name + '.png', svgPath]);
  rmSync(svgPath);
  return out + name + '.png';
}

const floorUnder = (data, x) => data.terrain.filter((t) => t.ashRim !== false && !t.hidden && x >= t.x - t.w / 2 && x <= t.x + t.w / 2).sort((a, b) => (a.y - a.h / 2) - (b.y - b.h / 2))[0];
const tiles = [];
for (const [id, Ctor] of Object.entries(SCENES)) {
  if (only.length && !only.includes(id)) continue;
  const width = new Ctor().data.camera.limitRight;
  for (let x = 576; x < width; x += step) {
    const s = new Ctor(); for (const e of s.enemies) e.aiEnabled = false; if (s.boss) s.boss.active = false;
    const f = floorUnder(s.data, x) ?? floorUnder(s.data, x - 200);
    if (f) s.player.setPosition(Math.min(Math.max(x, f.x - f.w / 2 + 20), f.x + f.w / 2 - 20), f.y - f.h / 2 - 26);
    s.frames(400); // signs settle, title card gone
    const cy = f ? Math.min(Math.max(f.y - f.h / 2 - 120, s.data.camera.limitTop + 324), s.data.camera.limitBottom - 324) : 500;
    tiles.push([`${id} x=${x}`, frame(`${id}_${x}`, s, Math.min(x, width - 576), cy)]);
  }
}
// boss and enemy moments
if (!only.length) {
  const s = new CryptsScene(); for (const e of s.enemies) e.aiEnabled = false; s.player.setPosition(3700, 574); s.frames(2); for (let i = 0; i < 400 && s.boss.state !== 'slam_windup'; i++) s.frames(1); s.frames(10);
  tiles.push(['crypts bell-knight windup', frame('crypts_boss', s, s.boss.x - 100, 420)]);
  const t = new TheatreScene(); t.player.setPosition(560, 674); t.frames(12); t.player.setPosition(1500, 674); t.frames(70);
  tiles.push(['theatre valerian playing', frame('theatre_boss', t, 1500, 420)]);
  t.boss.health = 13; t.player.setPosition(1690, 634); t.frames(3); t.boss.receiveHit(1, [t.player.x, t.player.y]); t.frames(90); t.player.setPosition(900, 674); for (let i = 0; i < 200 && !(t.boss.y > 660 && t.boss.x < 1500); i++) t.frames(1); t.frames(20);
  tiles.push(['theatre valerian phase 2', frame('theatre_boss2', t, t.boss.x, 480)]);
  const m = new MetropolisScene(); m.player.setPosition(1800, 624); m.frames(5); m.input.press('move_right'); m.frames(40); m.input.release('move_right'); m.frames(30);
  tiles.push(['metropolis hounds woken', frame('metro_hounds', m, 2100, 450)]);
  const c = new ClockworksStoryScene(); c.player.setPosition(3700, 624); c.frames(60);
  tiles.push(['clockworks keeper court', frame('story_court', c, 3600, 450)]);
}
// compose with PIL: 3 per row, labels
const py = `
from PIL import Image, ImageDraw
tiles = ${JSON.stringify(tiles)}
W, H, COLS = 576, 324, 3
rows = (len(tiles) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * W, rows * (H + 18)), (20, 24, 30))
d = ImageDraw.Draw(sheet)
for i, (label, path) in enumerate(tiles):
    im = Image.open(path).convert('RGB').resize((W, H))
    x, y = (i % COLS) * W, (i // COLS) * (H + 18)
    sheet.paste(im, (x, y + 18)); d.text((x + 4, y + 3), label, fill=(200, 210, 220))
sheet.save('${out}sheet_all.png')
print('sheet', sheet.size, len(tiles), 'tiles')
`;
writeFileSync(out + 'compose.py', py);
execFileSync('python3', ['-I', out + 'compose.py'], { stdio: 'inherit' });
