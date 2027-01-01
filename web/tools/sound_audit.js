// Sound audit: simulate each story region with the Shard walking its route and count every
// presentation effect the director would turn into a sound, per kind and per second. Flags
// kinds that fire continuously (anything but footsteps above 1.2 per second over 10 s).
//   node web/tools/sound_audit.js [crypts|metropolis|theatre|story]
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { LibraryScene } from '../game/scene_library.js';
import { GardenScene } from '../game/scene_garden.js';
import { RiverScene } from '../game/scene_river.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { CradleScene } from '../game/scene_cradle.js';
import { EFFECT_SOUNDS } from '../audio/synth.js';

const SCENES = { cradle: CradleScene, crypts: CryptsScene, metropolis: MetropolisScene, theatre: TheatreScene, library: LibraryScene, story: ClockworksStoryScene, garden: GardenScene, river: RiverScene, mirror: MirrorScene };
const ids = process.argv.slice(2).filter((a) => SCENES[a]);

for (const id of ids.length ? ids : Object.keys(SCENES)) {
  const s = new SCENES[id]();
  const counts = new Map(), windows = []; // per 10-second window: Map kind -> count
  let current = new Map();
  const bump = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  s.events.on('effect', (kind, at) => {
    const d = Math.abs(at[0] - s.player.x);
    if (d > 900) return; // the director attenuates far sounds to near silence
    bump(counts, kind); bump(current, kind);
  });
  s.events.on('organ', () => { bump(counts, 'organ'); bump(current, 'organ'); });
  // walk the route: teleport along the platforms every 4 seconds, standing still in between
  const floors = s.data.terrain.filter((t) => t.ashRim !== false && !t.hidden).sort((a, b) => a.x - b.x);
  const seconds = 60;
  for (let sec = 0; sec < seconds; sec++) {
    if (sec % 4 === 0) { const f = floors[Math.floor(sec / 4) % floors.length]; s.player.setPosition(f.x, f.y - f.h / 2 - 26); s.player.invulnerabilityRemaining = 99; }
    s.frames(60);
    if (sec % 10 === 9) { windows.push(current); current = new Map(); }
  }
  const perSec = [...counts.entries()].map(([k, n]) => [k, n / seconds]).sort((a, b) => b[1] - a[1]);
  console.log(`\n=== ${id}: ${[...counts.values()].reduce((a, b) => a + b, 0)} sounds in ${seconds} s`);
  for (const [k, r] of perSec.slice(0, 12)) console.log(`  ${k.padEnd(14)} ${r.toFixed(2)}/s ${EFFECT_SOUNDS[k] ? '(' + EFFECT_SOUNDS[k] + ')' : k === 'organ' ? '(organ)' : '(silent)'}`);
  for (const [i, w] of windows.entries()) for (const [k, n] of w) if (k !== 'step' && n / 10 > 1.2) console.log(`  WARNING ${k} fires ${(n / 10).toFixed(1)}/s during seconds ${i * 10}-${i * 10 + 10}`);
}
