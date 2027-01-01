// Boss bench: scripted players fight a boss with one life, many times over fixed seeds.
//   naive:  closes in and keeps swinging; never guards; hops now and then (against any boss)
//   expert: a careful player who has learned the Shattered Vessel (written for it alone). It sees the
//           boss 0.18 s late (a quick human reaction) and always faces it. It guards through what it
//           sees coming, and parries a flare long enough to time (0.24 s or more) by the flare's
//           learned length, with a spread of +-0.09 s. It backsteps when it sees the boss raise its
//           guard to break ours, or leap at it (where the clock parry is off, it raises its guard afresh at that moment
//           instead, for a perfect block). It guards after a swing that missed, punishes a
//           stagger or a recovery it sees, breaks the boss's guard when it hides behind it, jumps over
//           waves, and chants from afar. When the boss glows before a volley (its ladder of forms, from the
//           third form), it guards facing it: a guard stops what flies at the Shard from the front.
//   careful: one rule learned for any boss, no parries: it sees the boss 0.16 to 0.26 s late, steps out of reach while it
//           gathers a blow or glows, jumps what rolls along the floor at it, steps aside from what falls on it, and
//           strikes only between the boss's blows (a lower bound: it knows no boss's own trick).
//   average: the same plan, played the way most people play it: it sees the boss 0.25 s late, its
//           parries spread +-0.13 s, and at each moment that calls for care it takes it 60% of the
//           time; otherwise it turns and runs from a blow, swings plainly at a guard, or forgets to
//           guard after a miss.
// Keys are held the way a player holds them: a held key is pressed once, a tap is a fresh press.
// Prints, per boss and bot: wins, average fight time, health left (wins), boss health left (losses),
// timeouts, and clock parries per fight.
//   node web/tools/boss_bench.js [fights]
// (with web/game/boss_ladder.js switched off, LADDER_SWITCH.on = false, it measures the bosses as they were)
import { MirrorScene } from '../game/scene_mirror.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { Rng } from '../../engine/core/rng.js';
import { abilitiesBefore } from '../game/project.js';
import { BURST } from '../game/boss_ladder.js';

const KEYS = ['move_left', 'move_right', 'jump', 'attack', 'temporal_dash', 'slide', 'guard', 'chant', 'down', 'walk', 'rewind'];
const LONG_FLARE = 0.24;
/** How long into a stagger (as it sees it) a careful player keeps swinging: the Vessel's stagger is 0.9 s, seen 0.18 s late. */
const STAGGER_SAFE = 0.45;
const EXPERT = { see: 0.18, spread: 0.09, care: 1 }, AVERAGE = { see: 0.25, spread: 0.13, care: 0.6 };
const ATTACKS = new Set(['combo2', 'combo3', 'dashstrike', 'punish', 'riposte', 'guardbreak', 'pogo', 'chant', 'chant_charged', 'wallvault', 'rising', 'feint', 'dashcounter', 'antiair']); // the last two: its answers to a learned habit

function naive(c) {
  const { p, r, want, tap, adx, dir, toward, st, dt } = c;
  st.cooldown = Math.max(0, st.cooldown - dt);
  if (adx > 50) want.add(toward); else p.facing = dir;
  if (adx < 75 && st.cooldown <= 0) { tap.add('attack'); st.cooldown = 0.2; }
  if (r.randf() < 0.02 && p.isOnFloor()) tap.add('jump');
}

function careful(c) {
  const { s, b, p, r, want, tap, adx, dir, toward, st, dt } = c, away = dir > 0 ? 'move_left' : 'move_right';
  st.cooldown = Math.max(0, st.cooldown - dt);
  st.delay ??= 0.16 + r.randf() * 0.1; st.lead ??= 0.2 + r.randf() * 0.1; // this player's reaction and jump timing
  if (b.form?.burst > 0 && adx < (b.form.cfg?.burst ?? BURST.radius) + 30) { want.add(away); return; } // the light gathering before a change's burst: step clear of it
  const q = b.pose?.() ?? {};
  st.seen.push({ tell: /_wind(up)?$/.test(b.state ?? '') || q.tell > 0 || b.tell > 0 || b.attackPhase === 'windup', flare: b.form?.flare > 0, air: b.body ? !b.body.onFloor && b.active && b.health > 0 && b.state !== 'hanging' : false });
  while (st.seen.length > Math.round(st.delay / dt) + 1) st.seen.shift();
  const o = st.seen[0];
  // what rolls along the floor at it: jumped about 0.25 s before it arrives, judged by how fast it comes
  const rolling = [...(b.shockwaves ?? []).map((w) => ({ x: w.x, v: w.dir * w.speed * (b.form?.haste ?? 1) })), ...s.projectiles.filter((w) => w.kind === 'wave').map((w) => ({ x: w.x, v: w.vx }))]
    .find((w) => Math.abs(w.x - p.x) - 22 < Math.max(90, Math.abs(w.v) * st.lead) && Math.sign(w.v) === Math.sign(p.x - w.x));
  if (rolling) { want.add('jump'); want.add(rolling.v > 0 ? 'move_left' : 'move_right'); return; } // a full jump, over it toward where it comes from
  const falling = s.projectiles.find((w) => w.owner === b && w.vy > 0 && Math.abs(w.x - p.x) < 34 && w.y < p.y);
  if (falling) { want.add(falling.x > p.x ? 'move_left' : 'move_right'); return; }
  if (o.tell || o.flare || (o.air && adx < 170)) { if (adx < 210) want.add(away); return; } // out of reach of a blow, a glow or a landing
  if (b.health > 0 && b.vulnerable !== false) { if (adx > 58) want.add(toward); else { if(c.inputOnly&&p.facing!==dir){want.add(toward);return;} if(!c.inputOnly)p.facing=dir; if (st.cooldown <= 0) { tap.add('attack'); st.cooldown = 0.25; } } return; }
  if (adx > 170) want.add(toward); else if (adx < 120) want.add(away);
}

function reader(c, cfg) {
  const { s, b, p, r, want, tap, adx, dir, toward, st, t, dt } = c, away = dir > 0 ? 'move_left' : 'move_right';
  st.cooldown = Math.max(0, st.cooldown - dt);
  // what it sees: the boss as it was cfg.see seconds ago
  st.seen.push({ plan: b._plan, name: b._plan?.name, tell: b.tell, tellTotal: b._tellTotal, striking: b.attackPhase !== 'idle', dashing: b.isDashing(), guarding: b.isGuarding, air: !b.isOnFloor(), x: b.x, y: b.y,
    open: b.mode === 'stagger' || (b.mode === 'fight' && b._recover > 0 && !b._plan) || b._hurtRemaining > 0, stagger: b.mode === 'stagger', flare: b.form?.flare ?? 0 });
  while (st.seen.length > Math.round(cfg.see / dt) + 1) st.seen.shift();
  const o = st.seen[0];
  if (b.tell > 0 && b._plan && b._plan !== st.livePlan) { st.livePlan = b._plan; st.tellStart = t; } // a flare's start, for the learned timing
  // its own swing: one that did not land is followed by a guard (the Vessel punishes misses)
  if (p.attackPhase !== 'idle' && !st.swing) st.swing = { hp: b.health };
  else if (p.attackPhase === 'idle' && st.swing) { if (b.health === st.swing.hp && b.mode !== 'stagger' && r.randf() < cfg.care) st.guardUntil = t + 0.5; st.swing = null; }
  const face = () => { if(c.inputOnly&&p.facing!==dir)st.turn=true;else if(!c.inputOnly)p.facing=dir; };
  if (b.form?.burst > 0 && adx < (b.form.cfg?.burst ?? BURST.radius) + 30) { want.add(away); return; } // the gather before a change's burst, seen at once (it lasts long enough): step clear
  const wave = s.projectiles.find((q) => q.kind === 'wave' && Math.abs(q.x - p.x) < 140 && Math.sign(q.vx || 0) === Math.sign(p.x - q.x));
  if (wave && p.isOnFloor()) { tap.add('jump'); want.add(toward); return; }
  if (o.flare > 0 && adx < 220) { face(); want.add('guard'); return; } // the glow before a volley: guard, facing it
  // a new sequence seen: parry its flare if it can be timed
  if (o.plan && o.plan !== st.plan) { st.plan = o.plan; st.careful = r.randf() < cfg.care; st.parryAt = o.tell > 0 && o.tellTotal >= LONG_FLARE && adx < 110 ? st.tellStart + Math.max(cfg.see + 0.02, o.tellTotal - 0.08) + r.randfRange(-cfg.spread, cfg.spread) : -1; }
  const threat = (o.plan && ATTACKS.has(o.name)) || o.striking || o.dashing || st.parryAt > 0;
  if (threat && adx < 170) {
    face();
    // at the flare's learned end: with the clock parry (feel.parry) a light swing parries it; without it (the story Shard)
    // the guard is let go for one frame and raised again, fresh, for a perfect block as the blow lands
    if (st.parryAt > 0 && t >= st.parryAt) { st.parryAt = -1; if (p.feel?.parry) tap.add('attack'); return; }
    if (!st.careful) { want.add(away); return; } // it turns and runs, its back to the blow
    want.add('guard');
    const leaping = o.air && o.y < p.y - 30 && Math.abs(o.x - p.x) < 100;
    if (((o.name === 'guardbreak' && o.guarding) || leaping) && p.isGuarding && p.dashCooldownRemaining <= 0) tap.add('temporal_dash'); // a backstep
    return;
  }
  // a careful player knows how long a stagger lasts: it stops swinging before it ends and raises its guard for what follows
  if (o.stagger && !st.wasStagger) st.staggerSeen = t; st.wasStagger = o.stagger;
  if (o.open && b.health > 0 && o.stagger && st.careful && t - st.staggerSeen > STAGGER_SAFE) { face(); want.add('guard'); return; }
  if (o.open && b.health > 0) {
    if (adx > 50) want.add(toward); else face();
    // a stagger is a long opening: swing on; a recovery is short, and where its blows cannot be interrupted (super armor)
    // a careful player takes one blow and raises the guard again (st.careful: an average player is greedy as often as not)
    if (adx < 62 && st.cooldown <= 0) { if (o.guarding && st.careful) want.add('guard'); tap.add('attack'); st.cooldown = o.stagger || !b.superArmor || !st.careful ? 0.18 : 0.6; if (!o.stagger && b.superArmor && st.careful) st.guardUntil = t + 0.45; }
    return;
  }
  if (o.guarding && adx < 80 && st.cooldown <= 0) { face(); if (st.careful) want.add('guard'); tap.add('attack'); st.cooldown = st.careful ? 0.5 : 0.18; return; } // break its guard (S+J), or a plain swing at it
  if (t < st.guardUntil && adx < 170) { face(); want.add('guard'); return; }
  // keep a spacing at the edge of its reach, facing it; chant from afar
  if (adx > 150) want.add(toward); else { face(); if (adx < 100) want.add('guard'); }
  if (adx > 300 && p.chantCooldownRemaining <= 0 && st.cooldown <= 0) { face(); tap.add('chant'); st.cooldown = 0.6; }
}

/** A fighter of every move the Shard has (the audit's question, 2026-10-15: do the special blows still cut an attack
 *  short somewhere?): it closes in and cycles a light blow, a guard break (S+J), a slide strike (Z then J), a jump into
 *  a down-thrust (S+J in the air), a chant and a held chant. Exported for web/tools/attack_audit.js. */
export function mixed(c) {
  const { p, want, tap, adx, dir, toward, st, dt } = c;
  st.cooldown = Math.max(0, (st.cooldown ?? 0) - dt); st.move ??= 0;
  if (st.hold > 0) { st.hold -= dt; want.add('chant'); return; } // a chant held to its charge, released when this runs out
  if (st.slideStrike > 0) { st.slideStrike -= dt; want.add(toward); if (st.slideStrike <= 0) tap.add('attack'); return; }
  if (st.pogo > 0) { st.pogo -= dt; want.add(toward); if (st.pogo <= 0 && !p.isOnFloor()) { want.add('down'); tap.add('attack'); } return; }
  if (adx > 60) want.add(toward); else p.facing = dir;
  if (adx < 90 && st.cooldown <= 0) {
    const m = st.move++ % 6;
    if (m === 0) tap.add('attack');
    else if (m === 1) { want.add('guard'); tap.add('attack'); }
    else if (m === 2) { want.add(toward); tap.add('slide'); st.slideStrike = 0.1; }
    else if (m === 3 && p.isOnFloor()) { tap.add('jump'); st.pogo = 0.28; }
    else if (m === 4) tap.add('chant');
    else st.hold = 0.62;
    st.cooldown = 0.4;
  }
}

/** A slide spammer: it slides through the boss whenever the boss gathers or swings a blow (each slide starts a
 *  0.22 s dodge, and a slide may follow the last at once), and strikes once when it lands in reach. It measures
 *  whether chained dodges alone carry a fight under super armor (the analysis of 2026-10-15 asked). */
function slider(c) {
  const { b, p, want, tap, adx, dir, toward, st, dt } = c;
  st.cooldown = Math.max(0, st.cooldown - dt);
  const q = b.pose?.() ?? {}, gathering = /_wind(up)?$/.test(b.state ?? '') || q.tell > 0 || b.tell > 0 || b.attackPhase === 'windup' || b.attackPhase === 'active';
  const sliding = p._slideRemaining > 0;
  if (!sliding && p._slideCooldown <= 0 && p.isOnFloor() && adx < 150 && gathering) { p.facing = dir; want.add(toward); tap.add('slide'); return; }
  if (sliding) { want.add(toward); return; }
  if (adx > 58) want.add(toward); else { p.facing = dir; if (st.cooldown <= 0) { tap.add('attack'); st.cooldown = 0.25; } }
}

/** One fight: returns { win, time, hp, bossLeft, parries, timeout? } (and the scene itself with { keep: true }, so a
 *  test can play on from a real win). */
export function fight(Ctor, bot, seed, maxSeconds = 240, opts = {}) {
  const s = new Ctor(), b = s.boss, p = s.player, I = s.input, r = new Rng(seed * 7919 + 13);
  for (const e of s.enemies) { e.aiEnabled = false; e.health = 0; if (e.body) { e.body.enabled = false; e.body.layer = 0; } } // the arena only
  if (b.rng) b.rng = new Rng(seed * 104729 + 1);
  if(!opts.storyOnly)Object.assign(p.abilities, { dash: true, chant: true, glide: true });
  // the Shard arrives as the story brings it: before the Still Mirror the Last Clockmaker has given the last second
  const story = abilitiesBefore(s.data.id); Object.assign(p.abilities, story); if (story.lastSecond) { p.healthMax = Math.max(p.healthMax, 6); p.health = p.healthMax; } // all the story gave before this region (the glass step too)
  if (opts.habits) s.stats.habits = { ...opts.habits }; // the journey the Shattered Vessel learns from (web/game/habits.js); none by default
  p.setPosition(b.triggerX + 40, b.floorTop - 26); p.body.vx = 0; p.body.vy = 0; p.camera.resetRequested = true;
  opts.instrument?.(s); // a tool can watch the fight from its first tick (web/tools/attack_audit.js)
  let wake = 0; while (!b.active && wake++ < 120) s.frames(1);
  let parries = 0; p.on('parried', () => parries++);
  const st = { cooldown: 0, seen: [], plan: null, livePlan: null, tellStart: 0, parryAt: -1, guardUntil: 0, swing: null, careful: true };
  const dt = s.dt, ticks = Math.round(maxSeconds / dt), cfg = { expert: EXPERT, average: AVERAGE }[bot], play = bot === 'naive' ? naive : bot === 'careful' ? careful : bot === 'slider' ? slider : bot === 'mixed' ? mixed : (c) => reader(c, cfg);
  I.releaseAll();
  let t = 0;
  for (let i = 0; i < ticks; i++) {
    const dx = b.x - p.x, dir = Math.sign(dx) || 1, want = new Set(), tap = new Set();
    play({ s, b, p, r, want, tap, adx: Math.abs(dx), dir, toward: dir > 0 ? 'move_right' : 'move_left', st, t, dt, inputOnly:!!opts.inputOnly });
    if(st.turn){want.clear();tap.clear();want.add(dir>0?'move_right':'move_left');st.turn=false;}
    // { rewind: true }: the last second as an escape, used whenever a blow of the boss is about to land within reach
    if (opts.rewind && p.lastSecond?.ready() && (b.attackPhase === 'active' || /^(strike|slam|slash|bite|lunge|sweep)$/.test(b.state ?? '')) && Math.abs(dx) < 90 && p.invulnerabilityRemaining <= 0) tap.add('rewind');
    for (const k of KEYS) {
      if (tap.has(k) && I.isPressed(k)) I.release(k); // a tap on a held key: let go and press again
      if (want.has(k) || tap.has(k)) I.press(k); else I.release(k);
    }
    s.frames(1); t += dt; opts.onTick?.(s, t);
    if (p.health <= 0) return { win: false, time: t, hp: 0, bossLeft: b.health / b.healthMax, parries, ...(opts.keep ? { scene: s } : {}) };
    if (b.health <= 0) { I.releaseAll(); return { win: true, time: t, hp: p.health, bossLeft: 0, parries, ...(opts.keep ? { scene: s } : {}) }; }
  }
  return { win: false, time: t, hp: p.health, bossLeft: b.health / b.healthMax, parries, timeout: true, ...(opts.keep ? { scene: s } : {}) };
}

export function bench(Ctor, bot, n = 12, maxSeconds = 240, opts={}) {
  const runs = Array.from({ length: n }, (_, k) => fight(Ctor, bot, k + 1, maxSeconds,opts));
  const wins = runs.filter((q) => q.win), losses = runs.filter((q) => !q.win), avg = (xs, f) => xs.length ? xs.reduce((a, q) => a + f(q), 0) / xs.length : NaN;
  return { n, wins: wins.length, time: avg(wins, (q) => q.time), hp: avg(wins, (q) => q.hp), bossLeft: avg(losses, (q) => q.bossLeft), dealt: avg(runs, (q) => 1 - q.bossLeft), timeouts: runs.filter((q) => q.timeout).length, parries: avg(runs, (q) => q.parries) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = Number(process.argv[2] ?? 12);
  console.log('boss               bot     wins   time(s)  hp left  boss left (losses)  dealt  timeouts  parries/fight');
  // every story boss against a fighter who only swings; the first boss against a careful one who never parries; the
  // final boss against the players written for it
  const ROWS = [['Bell-Knight', CryptsScene, 'naive'], ['Bell-Knight', CryptsScene, 'careful'], ['Valerian', TheatreScene, 'naive'], ['Mother Weaver', GardenScene, 'naive'],
    ['Last Clockmaker', ClockworksStoryScene, 'naive'], ['Shattered Vessel', MirrorScene, 'naive'], ['Shattered Vessel', MirrorScene, 'average'], ['Shattered Vessel', MirrorScene, 'expert']];
  for (const [name, Ctor, bot] of ROWS) {
    const m = bench(Ctor, bot, n), f = (v, w, d = 1) => (isNaN(v) ? '-' : v.toFixed(d)).padStart(w);
    console.log(`${name.padEnd(18)} ${bot.padEnd(7)} ${String(m.wins).padStart(2)}/${m.n}  ${f(m.time, 6, 0)}  ${f(m.hp, 7)}  ${isNaN(m.bossLeft) ? '        -' : (m.bossLeft * 100).toFixed(0).padStart(8) + '%'}           ${(m.dealt * 100).toFixed(0).padStart(3)}%  ${m.timeouts}  ${f(m.parries, 13)}`);
  }
}
