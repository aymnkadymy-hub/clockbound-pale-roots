// Attack audit (owner, 2026-10-15: "monsters and bosses often cancel their attack; a change of phase gives the player
// a free hand; the boss's immunity ends before its change does"). It plays the fights, keeping the Shard alive so every
// boss goes through every form, and records tick by tick:
//   - every attack an actor began (a wind-up or a tell) and how it ended: its blow, or a cancel with its cause (its own
//     phase change, a change of form, a perfect-block deflect, a chant, a stun, a blow of the Shard); a feint of the
//     Shattered Vessel counts as a cancel, since the player sees a tell and no blow; and every attack frozen mid-way by a
//     change of form;
//   - every change of form of a boss: the wait from the crossing blow, the change, how long nothing could hurt it, the
//     time to its next attack, and the Shard's blows that landed in the second after it stood again;
//   - health lost while a change is drawn (the renderer's own conditions: the pillar and the cocoon while the ladder's
//     change runs, a boss's own change state, an enemy's glow while its form changes).
//   node web/tools/attack_audit.js [bosses|enemies|all] [--seeds N] [--guard] [--json out.json]
//   (--guard: the Vessel meets a Shard whose journey leaned on its guard)
import { writeFileSync } from 'node:fs';
import { fight, mixed } from './boss_bench.js';
import { DEFLECT, TRANSFORM_SECONDS } from '../game/boss_ladder.js';
import { abilitiesBefore } from '../game/project.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { CradleScene } from '../game/scene_cradle.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { LibraryScene } from '../game/scene_library.js';
import { RiverScene } from '../game/scene_river.js';
import { Rng } from '../../engine/core/rng.js';

/** The states in which each boss gathers a blow, and the states its blow may follow. */
export const START = {
  bellknight: { slam_windup: ['slam'], leap_windup: ['leap'] },
  valerian: { slash_windup: ['slash'], lunge_windup: ['lunge'] },
  motherweaver: { spin_wind: ['recover'], bite_wind: ['bite'], lunge_wind: ['lunge'], web_wind: ['recover'], descend: ['linger'], brood_wind: ['brood_recover'] },
  clockmaker: { sweep_wind: ['sweep'], gears_wind: ['recover'], pull_wind: ['pull', 'recover'], stop_wind: ['recover'] },
};
/** A boss's states that land a blow (mid-attack). */
export const STRIKE = { bellknight: ['slam', 'leap'], valerian: ['slash', 'lunge'], motherweaver: ['bite', 'lunge'], clockmaker: ['sweep', 'pull'] };
const OWN = new Set(['scream', 'tear', 'shatter']);
/** What the renderer draws as a change: the ladder's pillar and cocoon, a boss's own change, the glow of an enemy's. */
export const drawnChanging = (a) => (a.form?.transforming ?? 0) > 0 || OWN.has(a.state) || OWN.has(a.mode) || (a.form?.change ?? 0) > 0;

/** Watch one boss fight; fills `log`. */
function watchBoss(log, immortal) {
  let scene = null, ctx = null;
  const cancel = (b, cause, what) => { const k = `${b.type}: ${what} <- ${cause}`; log.cancels[k] = (log.cancels[k] ?? 0) + 1; };
  return {
    instrument(s) {
      scene = s; const b = s.boss; log.fights++;
      const wrap = (name, label) => { const fn = b[name]?.bind(b); if (!fn) return; b[name] = (...a) => { const was = ctx; ctx = typeof label === 'function' ? label(...a) : label; try { return fn(...a); } finally { ctx = was; } }; };
      wrap('receiveHit', (d, src, kind) => 'a blow' + (kind ? ' (' + kind + ')' : ''));
      wrap('cutThread', 'the chant cuts the thread');
      const D = DEFLECT[b.type]; if (D) { const open = D.__open ?? D.open; D.__open = open; D.open = (bb) => { const was = ctx; ctx = 'a perfect-block deflect'; try { open(bb); } finally { ctx = was; } }; }
      if (b.type === 'vessel') {
        // a plan with a tell: how many blows it plans (attack and chant taps), how many it throws ('attacked', 'chant');
        // dropped before the last one, its attack was cut short; a feint plans none and counts as a cancel
        const planned = (steps) => steps.reduce((n, q) => n + (q.tap ?? []).filter((k) => k === 'attack' || k === 'chant').length, 0);
        const end = (cause) => { const w = b._watch; if (w && w.tell && b.health > 0 && (w.name === 'feint' ? w.thrown === 0 : w.thrown < w.planned)) cancel(b, w.name === 'feint' && w.planned === 0 ? 'a feint (a tell, then no blow)' : cause, w.name + (w.thrown ? ` (cut after ${w.thrown} of ${w.planned})` : '')); b._watch = null; };
        b.on('attacked', () => { if (b._watch) b._watch.thrown++; });
        b.on('chant', () => { if (b._watch) b._watch.thrown++; });
        const start = b._start.bind(b);
        b._start = (name, steps) => {
          end('its own choice');
          const r = start(name, steps); b._watch = { name, planned: planned(steps), thrown: 0, tell: steps.some((q) => q.tell) }; if (b._watch.tell) log.started[b.type] = (log.started[b.type] ?? 0) + 1; return r;
        };
        const abort = b._abort.bind(b);
        b._abort = () => { if (b._plan) end(ctx ?? ((b.form?.transforming ?? 0) > 0 || (b.form?.pending ?? 0) > 0 ? 'the ladder\'s change' : 'its own choice')); return abort(); };
      } else {
        const set = b._setState.bind(b);
        b._setState = (next, dur) => {
          const prev = b.state, starts = START[b.type] ?? {};
          set(next, dur);
          if (prev === b.state) return;
          if (starts[b.state]) log.started[b.type] = (log.started[b.type] ?? 0) + 1;
          if (starts[prev] && !starts[prev].includes(b.state) && b.state !== 'dying' && b.health > 0) cancel(b, OWN.has(b.state) ? 'its own phase change (' + b.state + ')' : ctx ?? 'its own choice (' + b.state + ')', prev);
          if ((STRIKE[b.type] ?? []).includes(prev) && OWN.has(b.state)) cancel(b, 'its own phase change (' + b.state + ')', prev + ' (a blow in the air)');
        };
      }
      b._audit = { n: b.form?.n ?? 1, transforming: 0, hp: b.health, immuneT: 0, changes: [] };
    },
    onTick(s) {
      const b = s.boss, A = b._audit, f = b.form, t = s.tickCount * s.dt, p = s.player;
      const shardLost = Math.max(0, (A.shp ?? p.health) - p.health); // read before the refill below
      if (immortal && p.health > 0) p.health = p.healthMax;
      A.shp = p.health;
      const lost = A.hp - b.health; A.hp = b.health;
      // a change already drawn before this tick's blows (the blow that crosses a line is fair: the change follows it)
      if (lost > 0 && A.drawn) { log.hurtWhileChanging[b.type] = (log.hurtWhileChanging[b.type] ?? 0) + lost; (log.hurtDetail[b.type] ??= []).push({ t, state: b.state ?? b.mode, transforming: f?.transforming ?? 0, pending: f?.pending ?? 0, n: f?.n }); }
      A.drawn = drawnChanging(b);
      if (b.formImmune?.()) A.immuneT += s.dt;
      if (!f) return;
      if (f.n !== A.n) { A.changes.push({ n: f.n, cross: t, begin: null, formed: null, immuneUntil: null, own: (f.ownWait ?? 0) > 0 || OWN.has(b.state) || OWN.has(b.mode) || !!b._phaseDue, nextAttack: null, hitsAfter: 0, freeHits: 0, shardHurt: 0 }); A.n = f.n; }
      const c = A.changes[A.changes.length - 1];
      if (f.transforming > 0 && A.transforming === 0 && c) {
        c.begin = t;
        const mid = (START[b.type] ?? {})[b.state] || (STRIKE[b.type] ?? []).includes(b.state) || (b.type === 'vessel' && b._plan);
        if (mid) { const k = `${b.type}: frozen mid-attack (${b.type === 'vessel' ? b._plan?.name ?? b.state : b.state}) <- the ladder's change`; log.cancels[k] = (log.cancels[k] ?? 0) + 1; }
      }
      if (f.transforming === 0 && A.transforming > 0 && c) c.formed = t;
      if (c && (OWN.has(b.state) || OWN.has(b.mode))) c.ownEnd = t; // the last tick its own change ran
      A.transforming = f.transforming;
      if (c && shardLost > 0 && t - c.cross <= (c.immuneUntil != null ? c.immuneUntil - c.cross : 0) + 1.5) c.shardHurt += shardLost; // what the change and its rise cost the Shard
      if (c) {
        const immune = b.formImmune?.() ?? false;
        if (immune) c.immuneUntil = t;
        const settled = c.immuneUntil != null && !immune && t > c.immuneUntil ? c.immuneUntil : null;
        if (settled != null) {
          const attacking = (START[b.type] ?? {})[b.state] || (b.type === 'vessel' && b.tell > 0);
          if (attacking && c.nextAttack == null) c.nextAttack = t - settled;
          if (t - settled <= 1.0 && lost > 0) { c.hitsAfter++; if (!attacking && !((STRIKE[b.type] ?? []).includes(b.state)) && !(b.type === 'vessel' && b._plan)) c.freeHits++; }
        }
      }
    },
    finish(result) { const b = scene.boss; log.changes.push(...b._audit.changes.map((c) => ({ ...c, type: b.type }))); (log.time[b.type] ??= []).push(result.time); (log.immune[b.type] ??= []).push(b._audit.immuneT); },
  };
}

export function auditBosses({ seeds = 4, immortal = true, habits = null, maxSeconds = 300, rows = null } = {}) {
  const log = { fights: 0, started: {}, cancels: {}, changes: [], hurtWhileChanging: {}, hurtDetail: {}, time: {}, immune: {} };
  rows ??= [[CryptsScene, ['naive', 'careful', 'mixed']], [TheatreScene, ['naive', 'mixed']], [GardenScene, ['naive', 'mixed']], [ClockworksStoryScene, ['naive', 'mixed']], [MirrorScene, ['naive', 'expert', 'mixed']]];
  for (const [Ctor, bots] of rows) for (const bot of bots) for (let seed = 1; seed <= seeds; seed++) {
    const w = watchBoss(log, immortal);
    const r = fight(Ctor, bot, seed, maxSeconds, { instrument: (s) => w.instrument(s), onTick: (s) => w.onTick(s), ...(habits && Ctor === MirrorScene ? { habits } : {}) });
    w.finish(r);
  }
  return log;
}

// ---- the regular enemies: each one alone with a brawler that walks at it and keeps striking (kept alive)
const ATTACK_STATES = new Set(['strike', 'thrust', 'bite', 'lunge', 'spit', 'dive', 'slash', 'lash', 'whip', 'charge', 'slam', 'swing', 'jab', 'erupt', 'burst', 'riposte', 'shoot', 'rise', 'leap']);
const TELLS = new Set(['windup', 'wind', 'aim', 'thrust_wind', 'bite_wind', 'flutter', 'crack', 'quiver', 'screech', 'alert']);
const REGIONS = { cradle: CradleScene, crypts: CryptsScene, metropolis: MetropolisScene, garden: GardenScene, library: LibraryScene, river: RiverScene, clockworks: ClockworksStoryScene };
export function auditEnemies({ seconds = 30, seeds = 2, regions = Object.keys(REGIONS) } = {}) {
  const log = { started: {}, cancels: {}, ownExits: {}, bladeRecoils: {}, frozen: {}, kept: {}, hurtWhileChanging: {}, fought: {} };
  for (const [, Ctor] of Object.entries(REGIONS).filter(([id]) => regions.includes(id))) {
    const count = new Ctor().enemies.length;
    for (let i = 0; i < count; i++) for (let seed = 1; seed <= seeds; seed++) {
      const s = new Ctor(), p = s.player, I = s.input, r = new Rng(seed * 31 + i * 7 + 1), e = s.enemies[i], type = e.type ?? 'husk';
      Object.assign(p.abilities, { dash: true, chant: true, glide: true }, abilitiesBefore(s.data.id));
      if (s.boss) s.boss.active = false;
      for (const o of s.enemies) if (o !== e) { o.aiEnabled = false; o.health = 0; if (o.body) { o.body.enabled = false; o.body.layer = 0; } }
      log.fought[type] = (log.fought[type] ?? 0) + 1;
      let ctx = null;
      const rh = e.receiveHit.bind(e);
      e.receiveHit = (d, src, kind) => { const was = ctx; ctx = 'a blow' + (kind ? ' (' + kind + ')' : ''); try { return rh(d, src, kind); } finally { ctx = was; } };
      if (typeof e.onPlayerBladeHit === 'function') { const recoil = e.onPlayerBladeHit.bind(e); e.onPlayerBladeHit = src => { const was=ctx;ctx='player blade recoil';try{return recoil(src);}finally{ctx=was;} }; }
      if (typeof e._setState === 'function') {
        const set = e._setState.bind(e);
        e._setState = (next, dur) => {
          const prev = e.state; set(next, dur);
          if (prev === e.state) return;
          if (TELLS.has(e.state)) log.started[type] = (log.started[type] ?? 0) + 1;
          if (TELLS.has(prev) && e._changedInTell && ATTACK_STATES.has(e.state)) { const k = `${type}: ${prev} -> ${e.state}, through a change of form`; log.kept[k] = (log.kept[k] ?? 0) + 1; }
          if (!TELLS.has(e.state)) e._changedInTell = false;
          if (TELLS.has(prev) && !ATTACK_STATES.has(e.state) && e.state !== 'dead' && !TELLS.has(e.state)) {
            const stopped = ctx || ['hurt', 'stun', 'stunned'].includes(e.state), k = `${type}: ${prev} -> ${e.state} <- ${ctx ?? (e._changedInTell ? 'its change of form' : 'its own choice')}`;
            const bucket = type==='hound' && e.state==='hurt' && ctx==='player blade recoil' ? log.bladeRecoils : stopped ? log.cancels : log.ownExits;
            bucket[k]=(bucket[k]??0)+1;
          }
        };
      }
      const step = e.step.bind(e); let was = 0, hp = e.health;
      e.step = (dt) => {
        const c = e.form?.change ?? 0;
        if (c > 0 && was === 0 && TELLS.has(e.state)) e._changedInTell = true;
        // frozen: a change running while the enemy stands in a tell or a blow and its state's clock does not move
        const before = [e.state, e._stateRemaining, e.x, e.y]; was = c; const r = step(dt);
        if (c > 0 && (TELLS.has(before[0]) || ATTACK_STATES.has(before[0])) && e.state === before[0] && e._stateRemaining === before[1] && before[1] > 0 && e.x === before[2] && e.y === before[3]) { const k = `${type}: ${before[0]} frozen by its change of form`; log.frozen[k] = (log.frozen[k] ?? 0) + 1; }
        return r;
      };
      p.setPosition(e.x - 110, e.y - 30); s.frames(4);
      let drawn = false; const st = {}, KEYS = ['move_left', 'move_right', 'jump', 'attack', 'temporal_dash', 'slide', 'guard', 'chant', 'down', 'walk'];
      for (let k = 0; k < Math.round(seconds / s.dt) && e.health > 0; k++) {
        // every move the Shard has (boss_bench.js `mixed`): light blows, guard breaks, slide strikes, down-thrusts, chants
        const dx = e.x - p.x, dir = Math.sign(dx) || 1, want = new Set(), tap = new Set();
        mixed({ p, want, tap, adx: Math.abs(dx), dir, toward: dir > 0 ? 'move_right' : 'move_left', st, dt: s.dt, r });
        if (e.y < p.y - 60 && p.isOnFloor() && r.randf() < 0.08) tap.add('jump');
        for (const key of KEYS) { if (tap.has(key) && I.isPressed(key)) I.release(key); if (want.has(key) || tap.has(key)) I.press(key); else I.release(key); }
        s.frames(1);
        if (p.health > 0) p.health = p.healthMax; // kept alive: the audit watches the enemy, not the Shard
        const lost = hp - e.health; hp = e.health;
        if (lost > 0 && drawn) log.hurtWhileChanging[type] = (log.hurtWhileChanging[type] ?? 0) + lost;
        drawn = drawnChanging(e);
      }
    }
  }
  return log;
}

export function report(out) {
  const lines = [];
  if (out.bosses) {
    const L = out.bosses;
    lines.push(`=== bosses: ${L.fights} fights, the Shard kept alive`);
    lines.push('attacks begun: ' + JSON.stringify(L.started));
    for (const [k, v] of Object.entries(L.cancels).sort((a, b) => b[1] - a[1])) lines.push(String(v).padStart(5) + '   ' + k);
    lines.push('health lost while a change is drawn: ' + JSON.stringify(L.hurtWhileChanging));
    for (const [k, d] of Object.entries(L.hurtDetail ?? {})) lines.push(`  ${k}: ` + d.slice(0, 6).map((q) => `${q.state}${q.transforming > 0 ? ' changing' : ''}${q.pending > 0 ? ' pending' : ''} form ${q.n}`).join('; '));
    const by = {};
    for (const c of L.changes) (by[c.type + (c.own ? ' own' : ' ladder')] ??= []).push(c);
    const avg = (xs) => xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length) : NaN, fmt = (v) => Number.isFinite(v) ? v.toFixed(2) : '-';
    lines.push('change of form              n    wait  change  immune  next-attack  hits-in-1s  free-hits  shard-hurt');
    for (const [k, cs] of Object.entries(by).sort()) {
      const wait = avg(cs.filter((c) => c.begin != null).map((c) => c.begin - c.cross)), change = avg(cs.filter((c) => c.formed != null && c.begin != null).map((c) => c.formed - c.begin));
      const immune = avg(cs.filter((c) => c.immuneUntil != null).map((c) => c.immuneUntil - c.cross)), next = avg(cs.filter((c) => c.nextAttack != null).map((c) => c.nextAttack)), hits = avg(cs.map((c) => c.hitsAfter));
      const free = avg(cs.map((c) => c.freeHits ?? 0)), hurt = avg(cs.map((c) => c.shardHurt ?? 0));
      lines.push(k.padEnd(26) + String(cs.length).padStart(3) + fmt(wait).padStart(8) + fmt(change).padStart(8) + fmt(immune).padStart(8) + fmt(next).padStart(13) + fmt(hits).padStart(12) + fmt(free).padStart(11) + fmt(hurt).padStart(12));
    }
    lines.push('fight time (s) and untouchable time (s) per boss: ' + Object.keys(L.time).map((k) => `${k} ${avg(L.time[k]).toFixed(0)}/${avg(L.immune[k]).toFixed(0)}`).join(', '));
  }
  if (out.enemies) {
    const L = out.enemies;
    lines.push(`=== regular enemies, each alone: ${JSON.stringify(L.fought)}`);
    lines.push('attacks begun: ' + JSON.stringify(L.started));
    for (const [k, v] of Object.entries(L.cancels).sort((a, b) => b[1] - a[1])) lines.push(String(v).padStart(5) + '   cancel  ' + k);
    for (const [k, v] of Object.entries(L.bladeRecoils??{})) lines.push(String(v).padStart(5) + '   owner-requested blade recoil  ' + k);
    for (const [k, v] of Object.entries(L.frozen).sort((a, b) => b[1] - a[1])) lines.push(String(v).padStart(5) + '   frozen  ' + k + ' (ticks)');
    for (const [k, v] of Object.entries(L.kept ?? {}).sort((a, b) => b[1] - a[1])) lines.push(String(v).padStart(5) + '   kept    ' + k);
    lines.push('health lost while a change is drawn: ' + JSON.stringify(L.hurtWhileChanging));
    lines.push('(its own exits from a tell, not counted as cancels: ' + Object.entries(L.ownExits).map(([k, v]) => `${k} x${v}`).join('; ') + ')');
  }
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const what = args.find((a) => ['bosses', 'enemies', 'all'].includes(a)) ?? 'all', seeds = Number(flag('--seeds', 4)), json = flag('--json', null);
  const habits = args.includes('--guard') ? { guard: 140, dash: 40, jump: 60, combo: 10, chant: 8, slide: 6, pogo: 4 } : null;
  const out = {};
  if (what !== 'enemies') out.bosses = auditBosses({ seeds, habits });
  if (what !== 'bosses') out.enemies = auditEnemies({ seeds: Math.max(2, Math.round(seeds / 2)) });
  console.log(report(out));
  if (json) writeFileSync(json, JSON.stringify(out, null, 1));
}
