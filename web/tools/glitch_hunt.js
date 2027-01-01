// Random-play glitch hunt. Drives the Shard with random inputs through every region from every
// checkpoint and the spawn (several seeds each), with every ability on, and reports what a
// player could hit: a body embedded in a solid, a fall out of the world, a long spell stuck
// low under something, a position outside the region, and (at the end of each run) a trap:
// a place from which no manoeuvre (run and jump either way, with the dash, with the slide)
// reaches a walkable floor again.
//   node web/tools/glitch_hunt.js [ids...] [--seeds N] [--seconds S]
import { abilitiesBefore } from '../game/project.js';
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
const args = process.argv.slice(2);
const flag = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? Number(args[i + 1]) : dflt; };
const ids = args.filter((a) => SCENES[a]);
const SEEDS = flag('--seeds', 6), SECONDS = flag('--seconds', 40);

const rng = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const MOVES = ['move_left', 'move_right'], ACTS = ['jump', 'attack', 'temporal_dash', 'slide', 'guard', 'chant', 'down', 'walk', 'interact'];

const overlapsSolid = (pb, sol) => Math.abs(pb.cx - sol.cx) < pb.hw + sol.hw - 2 && Math.abs(pb.cy - sol.cy) < pb.hh + sol.hh - 2;
const onWalkable = (s) => { const f = s.player.body.floorSolid; return !!(f && s.player.isOnFloor() && f.data?.ashRim !== false && !f.thin); };

/** From the current state, does any scripted manoeuvre put the Shard back on a walkable floor (or kill it, which respawns)? */
function canEscape(s) {
  const p = s.player, I = s.input, at = [p.x, p.y], hp = p.health;
  const plans = [['move_right', 'jump'], ['move_left', 'jump'], ['move_right', 'jump', 'temporal_dash'], ['move_left', 'jump', 'temporal_dash'], ['move_right', 'slide'], ['move_left', 'slide'], ['jump'], ['move_right'], ['move_left']];
  for (const plan of plans) {
    I.releaseAll(); p.setPosition(at[0], at[1]); p.body.vx = 0; p.body.vy = 0; p.health = Math.max(1, hp); p.invulnerabilityRemaining = 99;
    for (const k of plan) if (k !== 'jump' && k !== 'temporal_dash' && k !== 'slide') I.press(k);
    for (let i = 0; i < 300; i++) {
      if (plan.includes('jump') && i % 36 === 0) { I.press('jump'); } else if (plan.includes('jump') && i % 36 === 14) I.release('jump');
      if (plan.includes('temporal_dash') && i % 40 === 20) { I.press('temporal_dash'); } else if (plan.includes('temporal_dash') && i % 40 === 22) I.release('temporal_dash');
      if (plan.includes('slide') && i % 50 === 0) { I.press('slide'); } else if (plan.includes('slide') && i % 50 === 2) I.release('slide');
      s.frames(1);
      if (p.health <= 0) { I.releaseAll(); return true; }
      if (i > 2 && onWalkable(s) && (Math.abs(p.x - at[0]) > 40 || Math.abs(p.y - at[1]) > 20)) { I.releaseAll(); return true; }
    }
  }
  I.releaseAll();
  return onWalkable(s);
}

function run(id, Ctor, startName, startAt, seed) {
  const s = new Ctor(), p = s.player, I = s.input, r = rng(seed + 17);
  Object.assign(p.abilities, { dash: true, chant: true, glide: true }, abilitiesBefore(s.data.id)); // and what the story gave before the region (the glass step from the river on)
  p.setPosition(startAt[0], startAt[1]); p.body.vx = 0; p.body.vy = 0; s.frames(2);
  const issues = [], seen = new Set();
  const add = (kind, text) => { const key = kind + text.replace(/\(.*?\)/g, ''); if (seen.has(key)) return; seen.add(key); issues.push(`${kind.padEnd(10)} ${id}/${startName} seed ${seed}: ${text}`); };
  const held = new Map(); let lowStuck = 0, deaths = 0, lastX = p.x, idle = 0;
  for (let i = 0; i < SECONDS * 60; i++) {
    for (const [a, until] of held) if (i >= until) { I.release(a); held.delete(a); }
    if (r() < 0.06) { const a = MOVES[r() < 0.5 ? 0 : 1]; for (const m of MOVES) if (held.has(m)) { I.release(m); held.delete(m); } I.press(a); held.set(a, i + 20 + Math.floor(r() * 120)); }
    if (r() < 0.12) { const a = ACTS[Math.floor(r() * ACTS.length)]; if (!held.has(a)) { I.press(a); held.set(a, i + 2 + Math.floor(r() * (a === 'jump' || a === 'guard' || a === 'slide' ? 40 : 6))); } }
    s.frames(1);
    if (p.health <= 0) { deaths++; I.releaseAll(); held.clear(); s.frames(60); s.restoreAtAnchor(); s.frames(2); continue; }
    const pb = p.body;
    for (const sol of s.world.solidsFor(1)) if (overlapsSolid(pb, sol)) add('embedded', `the Shard is inside "${sol.name}" at (${Math.round(p.x)},${Math.round(p.y)}) on frame ${i}`);
    if (p.y > (s.data.camera?.limitBottom ?? 1100) + 400) { add('fell', `the Shard fell out of the world at (${Math.round(p.x)},${Math.round(p.y)}) without dying`); break; }
    if (p.x < -40 || p.x > (s.data.width ?? 99999) + 40) add('outside', `the Shard left the region at (${Math.round(p.x)},${Math.round(p.y)})`);
    if (p.y < (s.data.camera?.limitTop ?? -1e9) - 60) add('above', `the Shard rose above the region's top at (${Math.round(p.x)},${Math.round(p.y)})`);
    if (p.isLow && !I.isPressed('slide') && p._standBlocked() && Math.abs(p.x - lastX) < 0.5) lowStuck++; else lowStuck = 0;
    if (lowStuck === 240) add('stucklow', `four seconds unable to stand, not moving, at (${Math.round(p.x)},${Math.round(p.y)})`);
    idle = Math.abs(p.x - lastX) < 0.2 && pb.onFloor ? idle + 1 : 0; lastX = p.x;
  }
  I.releaseAll();
  if (p.health > 0 && !canEscape(s)) add('trapped', `no manoeuvre leads back to a walkable floor from (${Math.round(p.x)},${Math.round(p.y)})`);
  return { issues, deaths };
}

let total = 0;
for (const id of ids.length ? ids : Object.keys(SCENES)) {
  const Ctor = SCENES[id], probe = new Ctor();
  const starts = [['spawn', [probe.player.x, probe.player.y]], ...(probe.data.waypoints ?? []).filter((w) => w.kind === 0).map((w) => [w.name, [w.x, w.y - 26]])];
  const found = [];
  let deaths = 0;
  for (const [name, at] of starts) for (let seed = 1; seed <= SEEDS; seed++) { const out = run(id, Ctor, name, at, seed); found.push(...out.issues); deaths += out.deaths; }
  const unique = [...new Set(found)];
  total += unique.length;
  console.log(`=== ${id}: ${unique.length} findings over ${starts.length * SEEDS} runs (${deaths} deaths)`);
  for (const f of unique) console.log('  ' + f);
}
console.log(`total findings: ${total}`);
