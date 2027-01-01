// Map audit: hunts the kind of errors that look plausible in level data but break play.
// Static geometry (overlaps, slip gaps, floating landmarks, signs inside walls, camera
// limits), then simulation with the real engine (does every actor stand where it spawns,
// does a patrol walk off its platform, where does each edge lead: a landing or the kill
// plane), then reachability (solver) for every platform, checkpoint, relay and enemy.
//   node web/tools/map_audit.js [crypts|metropolis|theatre|clockworks|main]   (default: all)
//   node web/tools/map_audit.js --json out.json
import { validateScene } from '../../engine/validate.js';
import { solveReachability } from '../../engine/solver.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { ClockworksScene, ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MainScene } from '../game/scene_main.js';
import { LibraryScene } from '../game/scene_library.js';
import { GardenScene } from '../game/scene_garden.js';
import { RiverScene } from '../game/scene_river.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { CradleScene } from '../game/scene_cradle.js';
import { t, CLOCKWORKS_SIGN_KEYS } from '../game/strings.js';

const SCENES = { cradle: CradleScene, crypts: CryptsScene, metropolis: MetropolisScene, theatre: TheatreScene, clockworks: ClockworksScene, story: ClockworksStoryScene, library: LibraryScene, main: MainScene, garden: GardenScene, river: RiverScene, mirror: MirrorScene };
const PLAYER_HW = 14, PLAYER_HH = 26;

const rect = (t) => ({ name: t.name, left: t.x - t.w / 2, right: t.x + t.w / 2, top: t.y - t.h / 2, bottom: t.y + t.h / 2, w: t.w, h: t.h, walkable: t.ashRim !== false && !t.hidden, hidden: !!t.hidden, boundary: /Boundary|Wall$/.test(t.name) && t.ashRim === false });
const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) > 0 && Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) > 0;
const textBox = (s, lines) => { const longest = Math.max(...lines.map((l) => l.length)); return { left: s.x, right: s.x + longest * s.size * 0.52, top: s.y + 4, bottom: s.y + 16 + lines.length * (s.size + 4) }; };

/** Walk the player off an edge and report where it ends: {landed:name} | {died:true} | {stuck:true}. */
function walkOff(make, platform, side, walk) {
  const s = make();
  const p = s.player; for (const e of s.enemies) e.aiEnabled = false; if (s.boss) s.boss.active = false;
  const x = side > 0 ? platform.right - 24 : platform.left + 24;
  p.respawn(); p.setPosition(x, platform.top - PLAYER_HH); p.body.vx = 0; p.body.vy = 0; s.frames(4);
  if (!p.isOnFloor()) return { stuck: true, note: 'not on the floor at the edge' };
  s.input.press(side > 0 ? 'move_right' : 'move_left'); if (walk) s.input.press('walk');
  let left = false;
  for (let i = 0; i < 360; i++) {
    s.frames(1);
    const floor = p.body.floorSolid?.name;
    if (!p.isOnFloor() || (floor && floor !== platform.name)) left = true; // off the platform (killY respawns silently)
    if (left && p.x === p.spawnPosition[0] && p.y === p.spawnPosition[1]) return { died: true };
    if (left && p.isOnFloor()) return { landed: floor ?? '?', y: Math.round(p.y + PLAYER_HH) };
    if (!left && i > 240) return { blocked: true }; // walked into a wall instead of off an edge
  }
  return { falling: true };
}

export function auditScene(id, make) {
  const probe = make(), data = probe.data;
  const issues = [];
  const add = (severity, code, message, where) => issues.push({ severity, code, message, where });
  for (const v of validateScene(data)) add(v.severity, 'validate:' + v.code, v.message, v.path);
  const solids = data.terrain.map(rect), walkable = solids.filter((r) => r.walkable);
  const cam = data.camera;
  // --- static geometry
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
    const a = solids[i], b = solids[j];
    if (a.boundary || b.boundary) continue;
    if (overlap(a, b)) {
      const ow = Math.min(a.right, b.right) - Math.max(a.left, b.left), oh = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      add(ow > 40 && oh > 40 ? 'warning' : 'suggestion', 'solid_overlap', `"${a.name}" and "${b.name}" overlap by ${Math.round(ow)}x${Math.round(oh)} px (tops ${a.top} / ${b.top})`);
    }
  }
  for (const a of walkable) for (const b of walkable) {
    if (a === b) continue;
    const gap = b.left - a.right;
    if (gap > 0 && gap <= 2 * PLAYER_HW + 12 && Math.abs(a.top - b.top) <= 120) add('warning', 'slip_gap', `a ${Math.round(gap)} px gap between "${a.name}" (top ${a.top}) and "${b.name}" (top ${b.top}): a walking player can drop into it`);
  }
  for (const a of walkable) {
    for (const b of solids) {
      if (a === b || b.boundary) continue;
      const over = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const gapY = a.top - b.bottom;
      if (over > 30 && gapY >= 8 && gapY < 2 * PLAYER_HH + 4 && a.top - b.top > 170) add('error', 'low_ceiling', `"${b.name}" hangs ${Math.round(gapY)} px above "${a.name}": the player (52 px) cannot pass`);
    }
  }
  if (cam) {
    for (const r of walkable) if (r.top < cam.limitTop || r.left > cam.limitRight || r.right < cam.limitLeft) add('error', 'platform_outside_camera', `"${r.name}" lies outside the camera limits`);
    const lowest = Math.max(...walkable.map((r) => r.top));
    if (cam.limitBottom < lowest + 60) add('warning', 'camera_bottom', `camera limitBottom ${cam.limitBottom} sits above the lowest floor ${lowest} + margin`);
    if (data.width && Math.abs(data.width - cam.limitRight) > 1) add('suggestion', 'width_vs_camera', `data.width ${data.width} differs from camera limitRight ${cam.limitRight} (the route map scales by width)`);
    const extent = Math.max(...solids.filter((r) => !r.boundary).map((r) => r.right));
    if (extent > cam.limitRight + 1) add('warning', 'solid_beyond_camera', `solids reach x=${extent} beyond camera limitRight ${cam.limitRight}`);
  }
  for (const a of data.architecture ?? []) {
    if (a.kind === 5) continue; // hanging lanterns float by design
    const base = solids.find((r) => a.x >= r.left - 60 && a.x <= r.right + 60 && Math.abs(r.top - a.y) <= 6);
    if (!base) add('warning', 'landmark_floating', `landmark "${a.name}" (kind ${a.kind}) base at (${a.x},${a.y}) is not on a platform top`);
  }
  const signList = data.signs ?? data.labels ?? [];
  signList.forEach((s, i) => {
    const key = /^[a-z]+\.[a-z_.]+$/.test(s.text) ? s.text : (data.signs ? CLOCKWORKS_SIGN_KEYS[i] : null);
    const text = key ? t('en', key) : s.text;
    if (key && t('en', key) === key) add('error', 'sign_key_missing', `sign ${i} key "${key}" has no English text`);
    if (key && t('ar', key) === t('en', key)) add('warning', 'sign_untranslated', `sign ${i} key "${key}" has no Arabic text`);
    const box = textBox(s, text.split('\n'));
    for (const r of solids) if (!r.boundary && overlap(box, r)) add(box.top >= r.top - 2 ? 'suggestion' : 'warning', box.top >= r.top - 2 ? 'sign_engraved' : 'sign_in_solid', `sign ${i} ("${text.split('\n')[0].slice(0, 30)}") ${box.top >= r.top - 2 ? 'is engraved into' : 'overlaps'} "${r.name}"`);
    if (cam && (box.right > cam.limitRight || box.left < cam.limitLeft || box.top < cam.limitTop)) add('error', 'sign_outside_camera', `sign ${i} is outside the camera limits`);
    const under = walkable.find((r) => s.x >= r.left - 40 && s.x <= r.right + 40 && r.top >= box.bottom - 10 && r.top - box.bottom < 260);
    if (!under) add('suggestion', 'sign_far_from_floor', `sign ${i} ("${text.split('\n')[0].slice(0, 30)}") has no floor within 260 px below it`);
    signList.forEach((o, j) => { if (j > i && overlap(box, textBox(o, (o.text.includes('.') && !o.text.includes(' ') ? t('en', o.text) : o.text).split('\n')))) add('warning', 'signs_overlap', `signs ${i} and ${j} overlap`); });
  });
  for (const l of data.lights ?? []) if (cam && (l.x < cam.limitLeft - l.rx || l.x > cam.limitRight + l.rx)) add('suggestion', 'light_outside', `light at (${l.x},${l.y}) is outside the camera limits`);
  for (const w of data.waypoints ?? []) {
    if (t('en', 'wp.title.' + w.name) === 'wp.title.' + w.name) add('warning', 'waypoint_title_missing', `waypoint "${w.name}" has no title string (wp.title.${w.name})`);
  }
  for (const [k, v] of Object.entries(data.messages ?? {})) if (t('en', v) === v) add('error', 'message_key_missing', `messages.${k} = "${v}" has no English text`);
  if (data.boss) {
    const b = data.boss, floor = walkable.find((r) => Math.abs(r.top - b.floorTop) <= 1 && (b.arenaLeft ?? b.x) < r.right && (b.arenaRight ?? b.x) > r.left);
    if (!floor) add('error', 'boss_floor', `boss floorTop ${b.floorTop} matches no platform top inside the arena`);
    else for (const x of [b.arenaLeft, b.arenaRight]) if (x !== undefined && !walkable.some((r) => x >= r.left - 1 && x <= r.right + 1)) add('warning', 'boss_arena', `boss arena end x=${x} is over no platform`);
    if (b.lanes) for (const x of b.lanes) if (!walkable.some((r) => x >= r.left && x <= r.right && Math.abs(r.top - b.floorTop) <= 1)) add('error', 'boss_lane', `spear lane x=${x} is not over the stage floor`);
    if (b.daisTop !== undefined && !walkable.some((r) => Math.abs(r.top - b.daisTop) <= 1 && b.x >= r.left && b.x <= r.right)) add('error', 'boss_dais', `boss daisTop ${b.daisTop} matches no platform under x=${b.x}`);
    if (b.triggerX !== undefined && b.triggerX > (b.arenaRight ?? Infinity)) add('error', 'boss_trigger', 'boss triggerX lies beyond the arena');
  }
  if (data.gateRequires) for (const type of data.gateRequires) if (!(data.enemies ?? []).some((e) => e.type === type) && !(data.boss && (data.boss.type ?? 'bellknight') === type)) add('error', 'gate_requires_missing', `gateRequires "${type}" but no such enemy exists`);
  // --- simulation: every actor must stand still where it spawns
  const settle = () => {
    const s = make();
    for (const e of s.enemies) { e.aiEnabled = false; e.findPlayer = () => null; }
    if (s.boss) s.boss.active = false;
    const actors = [['player', s.player], ['dummy', s.dummy], ...s.enemies.map((e, i) => [`enemy ${i} (${e.type})`, e]), ...(s.boss ? [['boss', s.boss]] : [])];
    const before = actors.map(([, a]) => [a.x, a.y]);
    s.frames(90);
    actors.forEach(([name, a], i) => {
      if (a.type === 'moth' || a.type === 'wraith' || a.type === 'gargoyle') return; // hover or perch by design
      const dx = a.x - before[i][0], dy = a.y - before[i][1];
      if (Math.abs(dy) > 3 && !(a.type === 'weaver' && Math.abs(dy) < 1)) add('error', 'spawn_in_air', `${name} drops ${Math.round(dy)} px after spawning at (${before[i][0]},${before[i][1]})`);
      if (Math.abs(dx) > 3 && a.body?.enabled !== false && (a.body?.mask ?? 1)) add('warning', 'spawn_pushed', `${name} is pushed ${Math.round(dx)} px sideways after spawning (inside a wall?)`);
    });
  };
  settle();
  // --- patrols with no player around: nobody may fall off
  {
    const s = make(); if (s.boss) s.boss.active = false;
    for (const e of s.enemies) e.findPlayer = () => null;
    const start = s.enemies.map((e) => [e.x, e.y]);
    s.frames(60 * 25);
    s.enemies.forEach((e, i) => {
      if (e.type === 'moth' || e.type === 'wraith' || e.type === 'gargoyle') return;
      if (e.y - start[i][1] > 5) add('error', 'patrol_falls', `enemy ${i} (${e.type}) falls ${Math.round(e.y - start[i][1])} px while patrolling from (${start[i][0]},${start[i][1]})`);
      if (e.patrolLeft !== undefined) {
        const floor = walkable.find((r) => start[i][0] >= r.left && start[i][0] <= r.right && Math.abs(r.top - (start[i][1] + e.body.hh)) <= 4);
        if (floor && (e.patrolLeft < floor.left + e.body.hw - 1 || e.patrolRight > floor.right - e.body.hw + 1)) add('warning', 'patrol_beyond_platform', `enemy ${i} (${e.type}) patrol [${e.patrolLeft}, ${e.patrolRight}] exceeds "${floor.name}" [${floor.left}, ${floor.right}]`);
        if (e.patrolRight - e.patrolLeft < 120) add('suggestion', 'patrol_short', `enemy ${i} (${e.type}) patrol is only ${e.patrolRight - e.patrolLeft} px wide`);
      }
    });
  }
  // --- edges: where does walking off each platform lead?
  const edges = [];
  for (const r of walkable) {
    if (r.hidden) continue;
    for (const side of [-1, 1]) {
      const edgeX = side > 0 ? r.right : r.left;
      if (cam && (edgeX <= cam.limitLeft + 2 || edgeX >= cam.limitRight - 2)) continue;
      const adjoining = solids.some((o) => o !== r && (side > 0 ? Math.abs(o.left - r.right) <= 2 || (o.left < r.right && o.right > r.right) : Math.abs(o.right - r.left) <= 2 || (o.right > r.left && o.left < r.left)) && o.top <= r.top + 2 && o.bottom > r.top);
      if (adjoining) continue; // a step up or a wall, not a drop
      const run = walkOff(make, r, side, false), walk = walkOff(make, r, side, true);
      edges.push({ platform: r.name, side: side > 0 ? 'right' : 'left', x: edgeX, run, walk });
      if (run.died || walk.died) add('warning', 'death_pit', `walking off the ${side > 0 ? 'right' : 'left'} edge of "${r.name}" (x=${edgeX}) reaches the kill plane (${run.died ? 'run' : ''}${run.died && walk.died ? '+' : ''}${walk.died ? 'walk' : ''})`);
      if (run.falling || walk.falling) add('error', 'edge_endless_fall', `the ${side > 0 ? 'right' : 'left'} edge of "${r.name}" never lands within 6 s`);
    }
  }
  // --- reachability
  const solved = solveReachability(make);
  const hasGlass = data.terrain.some((t) => t.glass);
  const open = hasGlass ? solveReachability(make, { breakGlass: true }) : solved;
  for (const n of solved.unreachable) {
    const r = solids.find((s) => s.name === n); if (!r || r.hidden) continue;
    if (open.reachable.has(n)) add('suggestion', 'behind_glass', `"${n}" is reachable only after the chant breaks the glass`);
    else add(r.walkable ? 'error' : 'suggestion', 'unreachable_platform', `"${n}" cannot be reached from the spawn (top ${r.top})`);
  }
  const platformUnder = (x, y) => walkable.filter((r) => x >= r.left - 14 && x <= r.right + 14 && r.top >= y - 2).sort((a, b) => a.top - b.top)[0];
  for (const w of data.waypoints ?? []) {
    const under = platformUnder(w.x, w.y - 1);
    if (!under) add('error', 'waypoint_no_floor', `waypoint "${w.name}" has no platform under it`);
    else if (!open.reachable.has(under.name)) add('error', 'waypoint_unreachable', `waypoint "${w.name}" stands on "${under.name}", which the solver cannot reach`);
    if (w.kind === 0) {
      const s = make(); s.player.setPosition(w.x - 60, w.y - PLAYER_HH); s.player.body.vx = 0; s.player.body.vy = 0; s.frames(30);
      if (!s.player.isOnFloor() || Math.abs(s.player.y - (w.y - PLAYER_HH)) > 2) add('error', 'checkpoint_spawn', `checkpoint "${w.name}" respawns the player at (${w.x - 60},${w.y - PLAYER_HH}) which is not solid ground`);
    }
  }
  for (const soul of data.souls ?? []) {
    if (!walkable.some((r) => soul.x >= r.left && soul.x <= r.right && Math.abs(r.top - soul.y) <= 1)) add('error', 'soul_floating', `soul "${soul.name}" at (${soul.x},${soul.y}) does not sit on a platform top`);
    for (const k of soul.lines) if (t('en', k) === k || t('ar', k) === t('en', k)) add('error', 'soul_line_missing', `soul "${soul.name}" line ${k} lacks English or Arabic text`);
  }
  (data.enemies ?? []).forEach((e, i) => {
    if (e.type === 'weaver' || e.type === 'moth' || e.type === 'wraith' || e.type === 'gargoyle') return;
    const under = platformUnder(e.x, e.y + 10);
    if (under && !open.reachable.has(under.name)) add('warning', 'enemy_unreachable', `enemy ${i} (${e.type}) stands on "${under.name}", which the solver cannot reach (a gate that needs it would be unwinnable)`);
  });
  // --- gameplay shape
  const tops = walkable.filter((r) => !r.hidden).map((r) => r.top);
  const cps = (data.waypoints ?? []).filter((w) => w.kind === 0).map((w) => w.x).sort((a, b) => a - b);
  const spawnX = data.player.x, goal = (data.waypoints ?? []).find((w) => w.kind === 2);
  const legs = [spawnX, ...cps, ...(goal ? [goal.x] : [])].sort((a, b) => a - b);
  let longest = 0; for (let i = 1; i < legs.length; i++) longest = Math.max(longest, legs[i] - legs[i - 1]);
  const shape = { width: cam ? cam.limitRight - cam.limitLeft : null, platforms: walkable.length, verticalRange: Math.max(...tops) - Math.min(...tops), enemies: (data.enemies ?? []).length + (data.boss ? 1 : 0), checkpoints: cps.length, longestLegWithoutCheckpoint: longest, reachable: solved.reachable.size, links: solved.links.length, dashLinks: solved.links.filter((l) => l.dash).length };
  if (longest > 2000) add('suggestion', 'checkpoint_spacing', `the longest stretch without a checkpoint is ${longest} px`);
  const order = { fatal: 0, error: 1, warning: 2, suggestion: 3, optimization: 4 };
  issues.sort((a, b) => order[a.severity] - order[b.severity]);
  return { id, issues, edges, shape, unreachable: solved.unreachable, links: solved.links.map((l) => `${l.from}->${l.to}${l.dash ? ' (dash)' : ''}`) };
}

const args = process.argv.slice(2);
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
const ids = args.filter((a) => SCENES[a]);
const report = {};
for (const id of ids.length ? ids : ['cradle', 'crypts', 'metropolis', 'theatre', 'garden', 'library', 'river', 'story', 'mirror']) {
  const r = auditScene(id, () => new SCENES[id]());
  report[id] = r;
  console.log(`\n=== ${id}: ${r.issues.length} issues; ${JSON.stringify(r.shape)}`);
  for (const i of r.issues) console.log(`  ${i.severity.toUpperCase().padEnd(10)} ${i.code.padEnd(24)} ${i.message}${i.where ? ' [' + i.where + ']' : ''}`);
  console.log('  edges: ' + r.edges.map((e) => `${e.platform}/${e.side}: run→${e.run.landed ?? (e.run.died ? 'DEATH' : e.run.blocked ? 'wall' : '?')} walk→${e.walk.landed ?? (e.walk.died ? 'DEATH' : e.walk.blocked ? 'wall' : '?')}`).join('; '));
}
if (jsonOut) { const { writeFileSync } = await import('node:fs'); writeFileSync(jsonOut, JSON.stringify(report, null, 1)); console.log('wrote', jsonOut); }
