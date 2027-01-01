// Every monster in every state it actually reaches, captured from the live simulation (not
// from hand-picked poses), drawn at 2x with the ink filter and tiled for review.
//   node web/tools/enemy_states.js [outDir]
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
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
import { CradleScene } from '../game/scene_cradle.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
// usage: node web/tools/enemy_states.js [outDir] [--only scene1,scene2]
const argv = process.argv.slice(2), onlyAt = argv.indexOf('--only');
const ONLY = onlyAt >= 0 ? argv[onlyAt + 1].split(',') : null; // optional: only these scene names
if (onlyAt >= 0) argv.splice(onlyAt, 2);
const out = (argv[0] ?? root + 'web/out/sheets/') + '/';
mkdirSync(out, { recursive: true });
const INK = `<filter id="ink" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="rough"/><feMorphology in="rough" operator="dilate" radius="0.9" result="fat"/><feFlood flood-color="#07090d" flood-opacity="0.85" result="inkcol"/><feComposite in="inkcol" in2="fat" operator="in" result="outline"/><feMerge><feMergeNode in="outline"/><feMergeNode in="rough"/></feMerge></filter>`;

const tiles = [];
function capture(label, html, size = 160) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 2}" height="${size * 2}" viewBox="${-size / 2} ${-size * 0.72} ${size} ${size}"><defs>${INK}</defs><rect x="${-size}" y="${-size}" width="${size * 2}" height="${size * 2}" fill="#2a3340"/><g filter="url(#ink)">${html}</g></svg>`;
  const p = out + 'st_' + tiles.length + '.svg'; writeFileSync(p, svg);
  execFileSync('rsvg-convert', ['-o', p.replace('.svg', '.png'), p]); rmSync(p);
  tiles.push([label, p.replace('.svg', '.png')]);
}
/** Run the scene with the player placed near the enemy; capture the first frame of every new state. */
function states(sceneName, scene, enemy, playerAt, maxTicks = 420, extra = () => {}) {
  if (ONLY && !ONLY.includes(sceneName)) return new Set();
  const r = new GameRenderer(new MiniDocument(), scene, { assetBase: '' });
  const seen = new Set();
  const isBoss = enemy.groups?.has('boss'); const snap = (why) => { const fr = isBoss ? r.bossFrame() : r.enemyFrame(enemy); if (fr.html) capture(`${sceneName} ${enemy.type} ${why}`, fr.html, isBoss ? 260 : 160); };
  scene.player.setPosition(playerAt[0], playerAt[1]); scene.player.invulnerabilityRemaining = 99; scene.frames(2);
  for (let i = 0; i < maxTicks; i++) {
    scene.frames(1); extra(i);
    const st = enemy.state + (enemy.pendulum ? '/' + enemy.pendulum : '') + (enemy.phase2 ? '/p2' : '');
    if (!seen.has(st)) { seen.add(st); snap(st); }
  }
  return seen;
}

// crypts: husk and moth, the Bell-Knight
{
  const s = new CryptsScene(); const husk = s.enemies.find((e) => e.type === 'husk');
  states('crypts', s, husk, [husk.x - 90, 770], 300);
  husk.receiveHit(1, [husk.x - 30, husk.y]); s.frames(1); capture('crypts husk hurt', new GameRenderer(new MiniDocument(), s, { assetBase: '' }).enemyFrame(husk).html);
  husk.receiveHit(9, [husk.x - 30, husk.y]); s.frames(20); capture('crypts husk dead', new GameRenderer(new MiniDocument(), s, { assetBase: '' }).enemyFrame(husk).html);
  const m = new CryptsScene(); const moth = m.enemies.find((e) => e.type === 'moth'); for (const e of m.enemies) if (e !== moth) e.aiEnabled = false;
  states('crypts', m, moth, [1760, 585], 240);
  const b = new CryptsScene(); for (const e of b.enemies) e.aiEnabled = false;
  states('crypts', b, b.boss, [3700, 574], 900, (i) => { if (i === 500) { b.boss.health = Math.min(b.boss.health, 9); b.boss.receiveHit(1, [b.player.x, b.player.y]); } if (i % 90 === 0) b.player.setPosition(b.boss.x - 160, 574); });
}
// metropolis: aristocrat, hound, weaver
{
  const s = new MetropolisScene(); const ar = s.enemies.find((e) => e.type === 'aristocrat'); for (const e of s.enemies) if (e !== ar) e.aiEnabled = false;
  states('metro', s, ar, [ar.x - 60, 758], 300, (i) => { if (i === 120) { s.player.setPosition(ar.x + 50, 758); s.player.facing = -1; s.player.tryAttack(); } if (i === 200) { s.player.setPosition(ar.x - 50, 758); s.player.facing = 1; s.player.tryAttack(); } });
  const h = new MetropolisScene(); const hound = h.enemies.find((e) => e.type === 'hound'); for (const e of h.enemies) if (e !== hound) e.aiEnabled = false;
  states('metro', h, hound, [hound.x - 160, 624], 300, (i) => { if (i === 5) h.noise(hound.x - 100, 650, 1); if (i === 150) hound.receiveHit(1, [hound.x - 30, hound.y]); });
  const w = new MetropolisScene(); const weaver = w.enemies.find((e) => e.type === 'weaver'); for (const e of w.enemies) if (e !== weaver) e.aiEnabled = false;
  states('metro', w, weaver, [weaver.x - 40, 714], 300, (i) => { if (i === 100) weaver.receiveHit(1, [weaver.x - 30, weaver.y]); });
}
// theatre: valerian both phases
{
  const t = new TheatreScene(); for (const e of t.enemies) e.aiEnabled = false;
  states('theatre', t, t.boss, [560, 674], 160, (i) => { if (i === 20) t.player.setPosition(1690, 634); });
  t.boss.health = 13; t.player.setPosition(1690, 634); t.frames(3); t.boss.receiveHit(1, [t.player.x, t.player.y]);
  states('theatre', t, t.boss, [1690, 634], 700, (i) => { if (i === 100) t.player.setPosition(900, 674); if (i === 400) t.player.setPosition(t.boss.x - 50, 674); if (i === 600) { t.boss.health = 1; t.boss.receiveHit(1, [t.player.x, t.player.y]); } });
}
// cradle: the ash carapace
{
  const c = new CradleScene(); const car = c.enemies.find((e) => e.type === 'carapace'); for (const e of c.enemies) if (e !== car) e.aiEnabled = false;
  states('cradle', c, car, [car.x - 120, 774], 360, (i) => { if (i === 150) car.receiveHit(1, [c.player.x, c.player.y]); if (i === 200) car.receiveHit(1, [car.x - 60, car.y], 'guardbreak'); if (i === 260) { car.cracked = 5; car.receiveHit(9, [car.x - 60, car.y]); } });
}
// library: gargoyle and wraith
{
  const g = new LibraryScene(); const gar = g.enemies.find((e) => e.type === 'gargoyle' && e.facing === -1); for (const e of g.enemies) if (e !== gar) e.aiEnabled = false;
  states('library', g, gar, [1250, 598], 300, (i) => { if (i === 200) gar.receiveHit(1, [g.player.x, g.player.y]); if (i === 260) gar.receiveHit(9, [g.player.x, g.player.y], 'chant'); });
  const w = new LibraryScene(); const wr = w.enemies.find((e) => e.type === 'wraith'); for (const e of w.enemies) if (e !== wr) e.aiEnabled = false;
  states('library', w, wr, [wr.x - 120, 134], 360, (i) => { if (i === 200) wr.receiveHit(1, [w.player.x, w.player.y], 'chant'); if (i === 300) { wr.exposed = 5; wr.receiveHit(9, [w.player.x, w.player.y]); } });
}
// clockworks story: mites, the Clockmaker
{
  const m = new ClockworksStoryScene(); const mite = m.enemies.find((e) => e.type === 'mite'); for (const e of m.enemies) if (e !== mite) e.aiEnabled = false; if (m.boss) m.boss.active = false;
  states('story', m, mite, [mite.x - 120, 418], 180, (i) => { if (i === 150) mite.receiveHit(1, [mite.x - 10, mite.y]); });
  const k = new ClockworksStoryScene(); for (const e of k.enemies) e.aiEnabled = false;
  states('story', k, k.boss, [5400, 324], 1400, (i) => { if (i === 700) { k.boss.health = Math.min(k.boss.health, 15); k.boss.open = 1; k.boss.receiveHit(1, [k.player.x, k.player.y]); } if (i % 120 === 0) k.player.setPosition(5400, 324); if (i === 1300) { k.boss.health = 1; k.boss.open = 1; k.boss.receiveHit(1, [k.player.x, k.player.y]); } });
  const n = new MetropolisScene(); const nurse = n.enemies.find((e) => e.type === 'nurse'); for (const e of n.enemies) if (e !== nurse) e.aiEnabled = false;
  states('metro', n, nurse, [nurse.x - 150, 620], 240, (i) => { if (i === 120) { const h = n.enemies.find((e) => e.type === 'hound'); h.health = 2; } if (i === 200) nurse.receiveHit(9, [nurse.x - 30, nurse.y]); });
}
// garden: worm, vine, the Mother Weaver
{
  const g = new GardenScene(); const worm = g.enemies.find((e) => e.type === 'worm'); for (const e of g.enemies) if (e !== worm) e.aiEnabled = false; if (g.boss) g.boss.active = false;
  states('garden', g, worm, [1000, 674], 240, (i) => { if (i === 120) worm.receiveHit(9, [worm.x - 20, worm.y]); });
  const v = new GardenScene(); const vine = v.enemies.find((e) => e.type === 'vine'); for (const e of v.enemies) if (e !== vine) e.aiEnabled = false; if (v.boss) v.boss.active = false;
  states('garden', v, vine, [vine.x, 674], 200, (i) => { if (i === 160) vine.receiveHit(9, [vine.x - 20, vine.y]); });
  const m = new GardenScene(); for (const e of m.enemies) e.aiEnabled = false;
  states('garden', m, m.boss, [2700, 574], 1500, (i) => { if (i % 90 === 0) m.player.setPosition(2700, 574); if (i === 800) { m.boss.health = Math.min(m.boss.health, 12); m.boss.body.cy = m.boss.lowY; m.boss.receiveHit(1, [m.player.x, m.player.y]); } if (i === 1400) { m.boss.health = 1; m.boss.receiveHit(1, [m.player.x, m.player.y]); } });
}
// river: frost husk, pike
{
  const r1 = new RiverScene(); const fh = r1.enemies.find((e) => e.type === 'frosthusk'); for (const e of r1.enemies) if (e !== fh) e.aiEnabled = false;
  states('river', r1, fh, [fh.x - 90, 594], 420, (i) => { if (i === 60) fh.receiveHit(1, [fh.x - 20, fh.y]); if (i === 380) fh.receiveHit(9, [fh.x - 20, fh.y]); });
  const r2 = new RiverScene(); const pk = r2.enemies.find((e) => e.type === 'pike'); for (const e of r2.enemies) if (e !== pk) e.aiEnabled = false;
  states('river', r2, pk, [700, 662], 200, (i) => { if (i === 150) pk.receiveHit(9, [pk.x - 20, pk.y]); });
}
// clockworks story: warden
{
  const c = new ClockworksStoryScene(); const w = c.enemies.find((e) => e.type === 'warden'); for (const e of c.enemies) if (e !== w) e.aiEnabled = false;
  states('story', c, w, [w.x - 60, 610], 420, (i) => { if (i === 300) w.receiveHit(1, [c.player.x, c.player.y], 'chant'); if (i === 400) { w.pendulum = 'rest'; w.receiveHit(9, [c.player.x, c.player.y]); } });
}
const py = `
from PIL import Image, ImageDraw
tiles = ${JSON.stringify(tiles)}
S, COLS = 320, 6
rows = (len(tiles) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * S, rows * (S + 18)), (20, 24, 30))
d = ImageDraw.Draw(sheet)
for i, (label, path) in enumerate(tiles):
    im = Image.open(path).convert('RGB').resize((S, S))
    x, y = (i % COLS) * S, (i // COLS) * (S + 18)
    sheet.paste(im, (x, y + 18)); d.text((x + 4, y + 3), label, fill=(200, 210, 220))
sheet.save('${out}sheet_enemies.png')
print('enemy sheet', sheet.size, len(tiles), 'tiles')
`;
writeFileSync(out + 'compose_enemies.py', py);
execFileSync('python3', ['-I', out + 'compose_enemies.py'], { stdio: 'inherit' });
