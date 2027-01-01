// The bosses' forms side by side: each story boss woken in its own arena, then drawn in every form of its ladder
// (web/game/boss_ladder.js), in the middle of a change, and in the glow before a volley, cropped around it and tiled
// into one sheet per boss, so the look of each form can be judged at a glance (rsvg-convert and python3 + PIL).
//   node web/tools/boss_forms_sheet.js [outDir]
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { wake, fightDown, landBlow, waitOutChange, keepAlive } from './ladder_drive.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = (process.argv[2] ?? root + 'web/out/forms') + '/';
mkdirSync(out, { recursive: true });
const BOSSES = { bellknight: CryptsScene, valerian: TheatreScene, motherweaver: GardenScene, clockmaker: ClockworksStoryScene, vessel: MirrorScene };
const CROP = 440;

/** The boss fought down to form n (web/tools/ladder_drive.js) and held still; `at` stops in the middle of the change
 *  into form n ('change') or in the glow before a volley ('glow'). Its own phases come with its forms, as in a fight. */
function fought(Ctor, n, at = null) {
  const s = new Ctor(), b = s.boss, p = s.player;
  wake(s);
  if (at === 'change') {
    fightDown(s, n - 1); waitOutChange(s);
    landBlow(s, Math.floor(b.form.cfg.forms[n - 2] * b.healthMax) + 1);
    for (let i = 0; i < 400 && !(b.form.transforming > 0 && b.form.t >= 0.6); i++) { s.frames(1); keepAlive(s); }
  } else {
    fightDown(s, n); waitOutChange(s);
    for (let i = 0; i < 90; i++) { s.frames(1); keepAlive(s); } // back to its moves in the new form
    if (at === 'glow') b.form.flare = 0.2;
  }
  b.step = () => {}; // held: only the drawing moves on
  p.setPosition(b.x - 230 * (b.facing || 1), b.floorTop - 26); p.camera.resetRequested = true; s.frames(2);
  p.setPosition(b.x - 230 * (b.facing || 1), b.floorTop - 26); s.frames(1);
  return s;
}

function shoot(s, file) {
  const gr = new GameRenderer(new MiniDocument(), s, { assetBase: '' });
  gr.render();
  const svg = `${root}.forms_${Math.random().toString(36).slice(2)}.svg`;
  writeFileSync(svg, gr.toString());
  try { execFileSync('rsvg-convert', ['-w', '1152', '-h', '648', svg, '-o', file]); } finally { rmSync(svg, { force: true }); }
  const [cx, cy] = s.camera.center(), b = s.boss;
  return [Math.round(b.x - cx + 576), Math.round(b.y - cy + 324)];
}

const index = [];
for (const [type, Ctor] of Object.entries(BOSSES)) {
  const shots = [];
  const max = new Ctor().boss.form.max;
  for (let n = 1; n <= max; n++) { const s = fought(Ctor, n); shots.push([`form ${n}${s.boss.phase2 ? ' (its own phase 2)' : ''}`, shoot(s, `${out}${type}_form${n}.png`), `${out}${type}_form${n}.png`]); }
  { const s = fought(Ctor, 2, 'change'); shots.push(['changing into form 2', shoot(s, `${out}${type}_change.png`), `${out}${type}_change.png`]); }
  { const s = fought(Ctor, 3, 'glow'); shots.push(['form 3, glow before a volley', shoot(s, `${out}${type}_flare.png`), `${out}${type}_flare.png`]); }
  index.push({ type, shots: shots.map(([label, at, file]) => ({ label, at, file })) });
  console.log(type, shots.map((q) => q[0] + '@' + q[1].join(',')).join('  '));
}
writeFileSync(out + 'index.json', JSON.stringify(index, null, 1));
execFileSync('python3', ['-I', '-c', `
import json, sys
from PIL import Image, ImageDraw
out = sys.argv[1]; C = ${CROP}
for row in json.load(open(out + 'index.json')):
    tiles = []
    for q in row['shots']:
        im = Image.open(q['file']).convert('RGB'); x, y = q['at']
        box = (max(0, min(1152 - C, x - C // 2)), max(0, min(648 - C, y - C // 2 - 30)))
        t = im.crop((box[0], box[1], box[0] + C, box[1] + C)); d = ImageDraw.Draw(t); d.rectangle((0, 0, C, 22), fill=(10, 12, 16)); d.text((8, 5), row['type'] + '  ' + q['label'], fill=(235, 225, 200))
        tiles.append(t)
    cols = 4; rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * C + (cols - 1) * 6, rows * C + (rows - 1) * 6), (30, 30, 34))
    for i, t in enumerate(tiles): sheet.paste(t, ((i % cols) * (C + 6), (i // cols) * (C + 6)))
    sheet.save(out + row['type'] + '_sheet.png')
`, out]);
console.log('sheets in', out);
