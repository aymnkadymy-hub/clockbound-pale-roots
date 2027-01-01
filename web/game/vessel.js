// The Shattered Vessel: the final boss. The Shard's dark twin, built on the Shard's own code
// (Player) and driven by an AI through its own ActionInput, so it has every move the Shard has:
// it runs and jumps, slides down walls and jumps off them, dashes and strikes out of the dash,
// slides under blows (with the slide's dodge frames), guards (a perfect block earns a riposte),
// breaks a guard (S+J), backsteps, chains three blows into a finisher, cuts upward, bounces a
// down-thrust off the Shard, chants a dark wave (charged when it holds), and glides.
//
// Fairness, all measured by web/test/vessel_boss.test.js:
// - every attack sequence opens with a tell: its cracks flare for 0.32 s (phase 1) down to 0.2 s
//   (phase 3), and the last 0.16 s of a tell is a clock-parry window for the Shard; its counters
//   (a riposte after a perfect block, a punish after a whiff) have a 0.16 s tell, all of it a
//   parry window; two have none, on purpose: the rising cut answers a Shard already jumping at it,
//   and the strike out of a wall vault comes after a run to the wall and a leap, which are the warning;
// - it sees the Shard as the Shard was a reaction time ago (0.24 s down to 0.14 s), and steers by
//   that picture too: where it faces, where it runs, and where it aims a leap;
// - after each sequence it recovers (0.35 s down to 0.15 s): the punish window;
// - from phase 2 some blows are held: the cracks flare as long as ever, then it holds the blow 0.3 s before it falls,
//   and steps back after it
//   (a guard raised on the flare's end is no longer a perfect block); they were feints until 2026-10-15, a tell with
//   no blow, and the owner saw cancelled attacks. A swing that misses it or is blocked may be punished with a quick
//   dash strike (never a swing that parried it or that it perfect-blocked: those are answered already);
// - its guard break (phase 2 on, against a held guard) breaks the Shard's guard for 0.6 s, and a
//   blow follows; the answer is to parry the tell, or backstep, slide or jump when it raises its guard;
// - three blows within 1.2 s and it breaks away; it never chases the Shard out of its arena;
// - it learns the Shard (since 2026-10-15, web/game/habits.js): at their first meeting it takes in what the Shard
//   leaned on over the journey (a retry does not teach it more), answers the strongest habit from the start and a
//   second one from its fifth form (a dash met by a raised guard and a blow, jumps by rising cuts, a held guard by
//   held blows (the flare ends, the blow waits a moment, then falls), chants by its own, sliding by down-thrusts, a mashed chain by readier guards and punishes); a Shard
//   with no habit meets it exactly as it was (no answer draws on its dice).
import { Player, SWING } from './player.js';
import { ActionInput } from '../../engine/core/input.js';
import { LAYER } from '../../engine/core/physics.js';
import { Rng } from '../../engine/core/rng.js';
import { HeroAnimator } from './hero_animator.js';
import { readHabits } from './habits.js';

/** Per-phase numbers: tell and reaction times, recovery, anticipation and defence odds, speed. */
export const VESSEL_PHASES = {
  1: { tell: 0.32, react: 0.24, recover: 0.35, guard: 0.35, dodge: 0.15, slide: 0, combo: 2, speed: 1, charged: 0, pogo: 0, wall: 0, glide: 0, feint: 0, punish: 0.3 },
  2: { tell: 0.26, react: 0.19, recover: 0.25, guard: 0.5, dodge: 0.2, slide: 0.2, combo: 3, speed: 1, charged: 0.5, pogo: 0.3, wall: 0.25, glide: 0, feint: 0.2, punish: 0.5 },
  3: { tell: 0.2, react: 0.14, recover: 0.15, guard: 0.55, dodge: 0.25, slide: 0.25, combo: 3, speed: 1.12, charged: 0.7, pogo: 0.35, wall: 0.3, glide: 0.5, feint: 0.3, punish: 0.7 },
};
const PARRY_WINDOW = 0.16;
/** How it answers what it learned: the odds of answering a habit when its moment comes, the extra odds of a feint
 *  against a Shard that leans on its guard (a false tell, then a step back: it costs no health, only the timing of a
 *  perfect block), of a ready guard against a Shard that mashes its chain, the extra odds of punishing it, and the
 *  form from which it answers a second habit. */
export const VESSEL_LEARNS = { answer: 0.4, feint: 0.3, anticipate: 0.45, punish: 0.1, secondFrom: 5, hold: 0.3 };
const KEYS = ['move_left', 'move_right', 'jump', 'attack', 'temporal_dash', 'slide', 'guard', 'chant', 'down', 'walk'];

export class VesselBoss extends Player {
  /** @param {{x:number, y:number, floorTop:number, arenaLeft:number, arenaRight:number, triggerX:number, health?:number, seed?:number}} d */
  constructor(world, d) {
    super(world, d.x, d.y);
    this.type = 'vessel'; this.name = 'ShatteredVessel';
    this.groups = new Set(['attack_targets', 'enemies', 'boss']);
    this.body.layer = LAYER.TARGETS; this.body.name = 'ShatteredVessel';
    this.input = new ActionInput();
    this.feel = { ...this.feel, slip: false }; // its time-slip scan would find itself
    this.abilities = { dash: true, chant: true, glide: true };
    this.healthMax = d.health ?? 60; this.health = this.healthMax;
    this.floorTop = d.floorTop; this.arenaLeft = d.arenaLeft; this.arenaRight = d.arenaRight; this.triggerX = d.triggerX;
    this.spawnX = d.x; this.spawnY = d.y; this.facing = -1;
    this.visual = new HeroAnimator(this);
    this.rng = new Rng(d.seed ?? 4242);
    this.findPlayer = () => null;
    this.active = false; this.phase = 1; this.phase2 = false; this.mode = 'dormant';
    this.tell = 0; this._tellTotal = 0; this._modeRemaining = 0; this._recover = 0;
    this._plan = null; this._held = new Set(); this._taps = [];
    this._seen = []; this._lastSwingSeen = 0; this._hits = []; this._escape = false; this._riposte = false;
    this._stuck = 0; this._lastX = d.x; this._flash = 0; this.moves = {}; // which moves it has used (for tests)
    this._feint = false; this._punish = false; this._swing = null; this._answeredAt = -9;
    // what it has learned of the Shard: the journey's habits (the scene hands them over) and this fight's
    this.journeyHabits = () => ({}); this.learned = []; this._learnKey = ''; this._journey = null;
  }

  /** What the Shard's time-slip and the scene read: 'strike' while a blow lands. */
  get state() { return this.mode === 'dying' || this.mode === 'dead' || this.mode === 'dormant' ? this.mode : this.attackPhase === 'active' ? 'strike' : this.mode; }
  /** In a plan that throws blows, in a swing or in a dash: what it began is never cut short, not by its own shatter
   *  either (a walk, a climb or a wait is no attack, and may give way). */
  get attacking() { return (!!this._plan && this._plan.strikes > 0) || this.attackPhase !== 'idle' || this.isDashing(); }
  get vulnerable() { return this.active && this.health > 0 && this.mode !== 'shatter' && this.mode !== 'dying' && this.mode !== 'dead'; }
  /** The Shard can clock-parry the end of a tell. */
  get parryWindow() { return this.active && this.tell > 0 && this.tell <= PARRY_WINDOW && this.mode === 'fight' && !this._feint; }
  parry() {
    if (!this.parryWindow) return false;
    this._abort(); this.mode = 'stagger'; this._modeRemaining = 0.6; this.tell = 0; this._answeredAt = this._t ?? 0;
    this.emit('effect', 'parry', [this.body.cx, this.body.cy - 20], this.facing); this.emit('parried_by_player');
    return true;
  }

  // --- the Shard's own code, pointed at the Shard -------------------------------------------
  /** Its blade hits the Shard (once per swing), through the Shard's guard, dodge and parry rules. */
  _queryBlade(x, y, angle) {
    const p = this.findPlayer();
    if (!p || p.health <= 0 || this._hitIds.has(p)) return;
    const half = this.attackShapeHeight * 0.5 - this.attackShapeRadius, dx = Math.cos(angle) * half, dy = Math.sin(angle) * half;
    if (!this.world.capsuleOverlaps(x - dx, y - dy, x + dx, y + dy, this.attackShapeRadius, LAYER.PLAYER, 16).some((b) => b.owner === p)) return;
    if (this.world.segmentBlocked(this.body.cx, this.body.cy, p.body.cx, p.body.cy, LAYER.WORLD)) return;
    this._hitIds.add(p);
    const accepted = p.receiveDamage(this.swingDamage + this.empowered, [this.body.cx, this.body.cy], this.swingVariant === SWING.BREAK ? 'guardbreak' : undefined);
    this.emit('effect', accepted ? 'enemy_hit' : 'parry', [(p.body.cx + x) / 2, (p.body.cy + y) / 2], this._attackFacing,{presentation:'vessel-impact-echo'});
    this.empowered = 0;
    if (this.swingVariant === SWING.POGO) { this.body.vy = this.pogoBounce; this.attackCooldownRemaining = 0; this._attackVisualRemaining = 0; this.attackPhase = 'idle'; this._dashJump = false; }
  }
  _tryClockParry() { return false; } // its own scan would find itself; its parries are its perfect blocks
  /** A fall puts it back on its floor; it never heals. */
  respawn() { const b = this.body; b.cx = this.spawnX; b.cy = this.spawnY; b.vx = 0; b.vy = 0; this.dashTimeRemaining = 0; this._abort(); }

  // --- what the Shard's blows and chants do to it -------------------------------------------
  receiveHit(damage, source, kind) {
    if (!this.active || damage <= 0 || this.health <= 0 || this.mode === 'shatter' || this.mode === 'dying' || this.mode === 'dead') return false;
    if (this._dodgeRemaining > 0) { this.emit('effect', 'slip', [this.body.cx, this.body.cy - 10], this.facing); this.emit('dodged'); this.moves.dodge = (this.moves.dodge ?? 0) + 1; return false; }
    const frontal = (source[0] - this.body.cx) * this.facing >= 0, fromAbove = source[1] < this.body.cy - 30;
    if (this.isGuarding && frontal && !fromAbove) {
      if (kind === 'guardbreak') { this._abort(); this.mode = 'stagger'; this._modeRemaining = 0.8; this.emit('effect', 'cracked', [this.body.cx + this.facing * 16, this.body.cy - 10], this.facing); this.emit('guard_broken'); return true; }
      const perfect = this._guardHeld <= this.perfectBlockWindow;
      this.blocks++; this.body.vx = -this.facing * (perfect ? 40 : 140);
      this.emit('effect', perfect ? 'perfectblock' : 'block', [this.body.cx + this.facing * 18, this.body.cy - 8], this.facing);
      if (perfect) { this.perfectBlocks++; this._riposte = true; this._answeredAt = this._t ?? 0; this.moves.perfectBlock = (this.moves.perfectBlock ?? 0) + 1; }
      this.moves.block = (this.moves.block ?? 0) + 1;
      return false;
    }
    this.health = Math.max(0, this.health - damage);
    this._flash = 0.1; this.emit('damaged', this.health);
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy - 10], source[0] <= this.body.cx ? 1 : -1);
    const now = this._t ?? 0;
    this._hits = this._hits.filter((t) => now - t < 1.2); this._hits.push(now);
    if (this._hits.length >= 3) { this._escape = true; this._hits.length = 0; }
    if (this.health === 0) { this._abort(); this.mode = 'dying'; this._modeRemaining = 2.4; this.body.vx = 0; this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy - 20], 0); return true; }
    const due = this.phase === 1 && this.health <= this.healthMax * 2 / 3 ? 2 : this.phase === 2 && this.health <= this.healthMax / 3 ? 3 : 0;
    if (due) { if (!this._phaseDue) { if (this.attacking) { this._phaseDue = due; this._phaseDueT = 0; } else this._shatter(due); } } // it shatters once what it began is done
    else if (this.attackPhase !== 'active' && !(this.superArmor && this._plan)) { this._hurtRemaining = this.phase === 3 ? 0.06 : 0.12; this.body.vx = (source[0] <= this.body.cx ? 1 : -1) * 120; } // super armor: a sequence begun is finished
    return true;
  }
  _shatter(n) {
    this._phaseDue = 0; this._phaseDueT = 0;
    this._abort(); this.phase = n; this.phase2 = true; this.mode = 'shatter'; this._modeRemaining = 1.0;
    this.moveSpeed = 280 * VESSEL_PHASES[n].speed; this.dashCooldown = n === 3 ? 0.5 : 0.65;
    this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy - 30], 0); this.emit('phase', n);
  }

  reset() {
    const b = this.body;
    this._abort(); this.releaseKeys();
    this.health = this.healthMax; this.phase = 1; this.phase2 = false; this.active = false; this.mode = 'dormant'; this.tell = 0; this._recover = 0;
    this.moveSpeed = 280; this.dashCooldown = 0.65; this._hits.length = 0; this._escape = false; this._riposte = false; this._seen.length = 0;
    this._punish = false; this._swing = null; this._answeredAt = -9; this._feint = false; this._view = null; this._phaseDue = 0; this._phaseDueT = 0;
    this.learned = []; this._learnKey = ''; // what it took in at the first meeting (_journey) stays
    b.enabled = true; b.layer = LAYER.TARGETS; b.cx = this.spawnX; b.cy = this.spawnY; b.vx = 0; b.vy = 0;
    this.facing = -1; this.dashTimeRemaining = 0; this.attackPhase = 'idle'; this._attackVisualRemaining = 0; this.attackCooldownRemaining = 0; this._hurtRemaining = 0;
    this.emit('damaged', this.health);
  }

  /** The first move after a change of form (web/game/boss_ladder.js): a rising cut at a Shard above it, a dash strike
   *  otherwise, each behind its own tell. */
  riseAttack() {
    const p = this.findPlayer(); if (!p || p.health <= 0 || this.health <= 0 || this.mode !== 'fight' || this.attacking) return; // an attack begun is already its first move
    const P = VESSEL_PHASES[this.phase], tell = { t: P.tell, tell: true, face: true };
    if (p.y < this.body.cy - 50 && Math.abs(p.x - this.body.cx) < 190) this._start('rising', [tell, { t: 0.08, tap: ['jump'] }, { t: 0.3, tap: ['attack'] }, { t: 0.2 }]);
    else this._start('dashstrike', [tell, { t: 0.04, tap: ['temporal_dash'] }, { t: 0.3, tap: ['attack'] }]);
  }

  // --- the AI --------------------------------------------------------------------------------
  releaseKeys() { for (const k of KEYS) this.input.release(k); this._held.clear(); this._taps.length = 0; }
  _abort() { this._plan = null; this.tell = 0; this._feint = false; }
  _perceive(p) {
    // the Shard as it was `react` seconds ago
    this._seen.push({ x: p.x, y: p.y, vx: p.body.vx, vy: p.body.vy, onFloor: p.isOnFloor(), attacking: p.attackPhase !== 'idle', windup: p.attackPhase === 'windup', guarding: p.isGuarding, low: p.isLow, dashing: p.isDashing(), facing: p.facing, health: p.health });
    const lag = Math.round(VESSEL_PHASES[this.phase].react / (1 / 60));
    while (this._seen.length > lag + 1) this._seen.shift();
    this._view = this._seen[0]; // everything it steers by: facing, 'toward', and how far the Shard is
    return this._view;
  }

  /** A plan is a list of steps: { t (s), hold: [...], tap: [...], tell, face, until(ctx) }. */
  _start(name, steps) { this._plan = { name, steps, i: 0, t: 0, tapped: false, strikes: steps.reduce((n, q) => n + (q.tap ?? []).filter((k) => k === 'attack' || k === 'chant').length + ((q.hold ?? []).includes?.('chant') ? 1 : 0), 0) }; this.moves[name] = (this.moves[name] ?? 0) + 1; }

  _choose(s, dx, adx) {
    const P = VESSEL_PHASES[this.phase], r = () => this.rng.randf(), tell = { t: P.tell, tell: true, face: true };
    const above = s.y < this.body.cy - 50, near = adx < 120, mid = adx >= 120 && adx < 330;
    if (this._escape) { this._escape = false; return this._start('escape', r() < P.slide ? [{ t: 0.02, face: true }, { t: 0.4, tap: ['slide'], hold: ['toward'] }, { t: 0.15 }] : [{ t: 0.02, face: true }, { t: 0.35, hold: ['guard'], tap: ['temporal_dash'] }]); }
    if (this._punish) { this._punish = false; return this._start('punish', [{ t: PARRY_WINDOW, tell: true, face: true }, { t: 0.04, tap: ['temporal_dash'] }, { t: 0.3, tap: ['attack'] }]); }
    const L = this.learned; // what it learned of the Shard (habits.js); a Shard that waits on its guard is lied to more often
    // a held blow (it used to be a feint, a tell and then a step back; the owner saw cancelled attacks): its cracks flare as
    // long as ever, then it holds the blow a moment before it falls, so a guard raised on the flare's end is no longer a
    // perfect block; the blow always comes
    if (near && r() < P.feint + (L.includes('guard') ? VESSEL_LEARNS.feint : 0)) { this._feint = true; return this._start('feint', [{ t: P.tell + VESSEL_LEARNS.hold, tell: true, face: true }, { t: 0.34, tap: ['attack'] }, { t: 0.3, hold: ['guard'], tap: ['temporal_dash'] }, { t: 0.05, face: true }]); } // the blow, then the step back the feint had
    if (this._riposte) { this._riposte = false; return this._start('riposte', [{ t: PARRY_WINDOW, tell: true, face: true }, { t: 0.2, tap: ['attack'] }, { t: 0.2, tap: ['attack'] }, { t: 0.2 }]); }
    // an answer to a habit it learned, when the moment for it comes
    if (L.length && r() < VESSEL_LEARNS.answer) {
      if (L.includes('dash') && s.dashing && adx < 240) return this._start('dashcounter', [{ t: 0.02, face: true }, { t: 0.24, hold: ['guard'] }, { t: 0.2, tap: ['attack'] }, { t: 0.12 }]);
      if ((L.includes('jump') || L.includes('pogo')) && !s.onFloor && adx < 190 && s.y < this.body.cy + 10) return this._start('antiair', [{ t: 0.02, face: true }, { t: 0.06, tap: ['jump'] }, { t: 0.3, tap: ['attack'] }, { t: 0.2 }]);
      if (L.includes('slide') && s.low && adx < 220) return this._pogo(tell);
      if (L.includes('chant') && adx >= 200) return this._chant(tell, P);
    }
    // the Shard up on a ledge or in the air above: rise to it
    if (above && adx < 160 && !s.onFloor && s.vy < 0) return this._start('rising', [{ t: 0.02, face: true }, { t: 0.08, tap: ['jump'] }, { t: 0.3, tap: ['attack'] }, { t: 0.2 }]);
    if (above && s.onFloor && adx < 260) {
      if (r() < P.wall) return this._wallVault();
      return this._climb();
    }
    // A light combo's real capsule and both body widths reach at most
    // ~69 px center-to-center. Close the gap before choosing a near melee
    // plan; do not repeatedly swing at an unreachable idle Shard. Preserve
    // the separate above-target climb and the original attack/tell timings.
    if(near&&!above&&adx>62)return this._start('approach',[
      {t:0.50,hold:['toward'],until:()=>Math.abs(this._dx())<=55}
    ]);
    // a Shard holding its guard in front invites a guard break or a down-thrust over it
    if (near && s.guarding && this.phase >= 2) return r() < 0.5 ? this._start('guardbreak', [tell, { t: 0.12, hold: ['guard'] }, { t: 0.12, hold: ['guard'], tap: ['attack'] }, { t: 0.4 }, { t: 0.3, tap: ['attack'] }, { t: 0.1 }]) /* the follow-up waits out the break's own 0.5 s cooldown, inside the 0.6 s the Shard's guard is broken */ : this._pogo(tell);
    if (near) {
      const roll = r();
      if (roll < P.pogo) return this._pogo(tell);
      const n = P.combo, steps = [tell, { t: 0.18, tap: ['attack'] }, { t: 0.18, tap: ['attack'] }];
      if (n >= 3) steps.push({ t: 0.36, tap: ['attack'] });
      steps.push({ t: 0.15 });
      return this._start(n >= 3 ? 'combo3' : 'combo2', steps);
    }
    if (mid) {
      const roll = r();
      if (roll < 0.4) return this._start('dashstrike', [tell, { t: 0.04, tap: ['temporal_dash'] }, { t: 0.3, tap: ['attack'] }]);
      if (roll < 0.55) return this._chant(tell, P);
      if (roll < 0.55 + P.wall * 0.5) return this._wallVault();
      return this._start('stalk', [{ t: 0.7, hold: ['toward', 'walk'], until: () => Math.abs(this._dx()) < 110 }]);
    }
    // far
    const roll = r();
    if (roll < 0.35) return this._chant(tell, P);
    if (roll < 0.6) return this._start('dashstrike', [{ t: 0.6, hold: ['toward'], until: () => Math.abs(this._dx()) < 280 }, tell, { t: 0.04, tap: ['temporal_dash'] }, { t: 0.3, tap: ['attack'] }]);
    return this._start('approach', [{ t: 1.6, hold: ['toward'], until: () => Math.abs(this._dx()) < 110 }]);
  }
  /** Up onto the ledge the Shard stands on: out from under it to its nearer edge, then a running jump onto it. */
  _climb() {
    const p = this.findPlayer(), plat = p?.body.floorSolid;
    if (!plat) return this._start('wait', [{ t: 0.3 }]);
    const left = plat.cx - plat.hw, right = plat.cx + plat.hw, fromLeft = this.body.cx < plat.cx;
    const launch = fromLeft ? left - 46 : right + 46, dirKey = fromLeft ? 'move_right' : 'move_left', backKey = fromLeft ? 'move_left' : 'move_right';
    return this._start('climb', [
      { t: 1.2, hold: [this.body.cx > launch ? 'move_left' : 'move_right'], until: () => Math.abs(this.body.cx - launch) < 10 },
      { t: 0.15, hold: [backKey], until: () => Math.abs(this.body.vx) < 30 },
      { t: 0.06, tap: ['jump'], hold: [dirKey, 'jump'] },
      { t: 0.6, hold: [dirKey, 'jump'], until: () => this.body.onFloor && this.body.cy < plat.cy },
      { t: 0.05 }]);
  }
  _chant(tell, P) { if (this.chantCooldownRemaining > tell.t) return this._start('dashstrike', [tell, { t: 0.04, tap: ['temporal_dash'] }, { t: 0.3, tap: ['attack'] }]); // never a tell for a chant that cannot come
    return this.rng.randf() < P.charged ? this._start('chant_charged', [tell, { t: 0.6, hold: ['chant'] }, { t: 0.1 }]) : this._start('chant', [tell, { t: 0.04, tap: ['chant'] }, { t: 0.2 }]); }
  _pogo(tell) {
    return this._start('pogo', [{ ...tell, t: tell.t * 0.7 }, { t: 0.06, tap: ['jump'], hold: ['toward'] },
      { t: 0.7, hold: ['toward', 'jump'], until: () => this.body.vy > -60 && Math.abs(this._dx()) < 18 },
      { t: 0.4, hold: ['down'], tap: ['attack'], until: () => this.body.onFloor }, { t: 0.1 }]);
  }
  /** Run at the nearest arena wall, jump into it, jump off it toward the Shard, then glide or strike from above. */
  _wallVault() {
    const P = VESSEL_PHASES[this.phase], toLeft = this.body.cx - this.arenaLeft < this.arenaRight - this.body.cx, dir = toLeft ? 'move_left' : 'move_right';
    const air = this.rng.randf() < P.glide ? { t: 0.9, hold: ['toward', 'jump'], until: () => Math.abs(this._dx()) < 20 } : { t: 0.9, hold: ['toward'], until: () => Math.abs(this._dx()) < 20 };
    return this._start('wallvault', [{ t: 1.4, hold: [dir], until: () => this._probeWall(toLeft ? -1 : 1) || Math.abs(this.body.cx - (toLeft ? this.arenaLeft : this.arenaRight)) < 24 },
      { t: 0.08, tap: ['jump'], hold: [dir] }, { t: 0.4, hold: [dir], until: () => this._wallSliding || this.body.vy > 120 },
      { t: 0.06, tap: ['jump'] }, air, { t: 0.4, hold: ['down'], tap: ['attack'], until: () => this.body.onFloor }, { t: 0.1 }]);
  }
  /** How far the Shard is, as it sees it (a reaction time late). */
  _dx() { const v = this._view ?? this.findPlayer(); return v ? v.x - this.body.cx : 0; }
  /** A swing it saw start and end in reach without landing on it may be punished; one it parried or perfect-blocked is already answered. */
  _watchSwing(s) {
    const react = VESSEL_PHASES[this.phase].react;
    if (s.attacking && !this._swing) this._swing = { hp: this.health, near: Math.abs(s.x - this.body.cx) < 120, answered: this._t - this._answeredAt < react + 0.15 };
    else if (!s.attacking && this._swing) {
      if (this._swing.near && !this._swing.answered && this.health === this._swing.hp && this.mode === 'fight' && !this._plan && this.rng.randf() < VESSEL_PHASES[this.phase].punish + (this.learned.includes('combo') ? VESSEL_LEARNS.punish : 0)) this._punish = true;
      this._swing = null;
    }
  }

  /** Turn the current plan step into held keys and taps for this tick. */
  _drive(dt, p) {
    const pl = this._plan; if (!pl) return;
    const st = pl.steps[pl.i], P0 = VESSEL_PHASES[this.phase];
    if (!st) { this._plan = null; this.tell = 0; this._feint = false; this._recover = P0.recover; return; }
    if (pl.t === 0) {
      if (st.face && p) this.facing = this._dx() >= 0 ? 1 : -1;
      if (st.tell) { this.tell = this._feint ? P0.tell : st.t; this._tellTotal = this.tell; this.emit('effect', 'tick', [this.body.cx, this.body.cy - 30], 0); this.emit('tell', pl.name); }
      if (st.tap) for (const k of st.tap) this._taps.push(k);
    }
    const dir = p ? (this._dx() >= 0 ? 1 : -1) : this.facing;
    for (const k of st.hold ?? []) {
      if (k === 'toward' || k === 'away') {
        const d = k === 'toward' ? dir : -dir, x = this.body.cx;
        if ((d < 0 && x < this.arenaLeft + 24) || (d > 0 && x > this.arenaRight - 24)) continue; // it never leaves its arena
        this._held.add(d > 0 ? 'move_right' : 'move_left');
      } else this._held.add(k);
    }
    pl.t += dt;
    if (pl.t >= st.t || (st.until && pl.t > 0.05 && st.until())) { pl.i++; pl.t = 0; }
  }

  step(dt) {
    this._t = (this._t ?? 0) + dt;
    if (this._phaseDue && this.health > 0 && this.mode === 'fight' && (!this.attacking || (this._phaseDueT += dt) > 6)) this._shatter(this._phaseDue);
    this._flash = Math.max(0, this._flash - dt); this._recover = Math.max(0, this._recover - dt);
    if (this.tell > 0) this.tell = Math.max(0, this.tell - dt);
    const p = this.findPlayer();
    this._held.clear();
    // it keeps watching while it fights, staggers or shatters, so it never acts on a frozen picture
    const s = p && (this.mode === 'fight' || this.mode === 'stagger' || this.mode === 'shatter') ? this._perceive(p) : null;
    if (s) this._watchSwing(s);
    // it reads the Shard again when the fight begins and at each of its forms
    const learnKey = this.mode === 'fight' ? `${this.phase}:${this.form?.n ?? 1}` : this._learnKey;
    if (learnKey !== this._learnKey) {
      this._learnKey = learnKey;
      this._journey ??= JSON.parse(JSON.stringify(this.journeyHabits() ?? {})); // the journey before their first meeting
      this.learned = readHabits(this._journey).slice(0, (this.form?.n ?? 1) >= VESSEL_LEARNS.secondFrom ? 2 : 1);
      this.emit('learned', this.learned);
    }
    if (this.mode === 'dormant') {
      if (p && p.health > 0 && p.x >= this.triggerX && Math.abs(p.y - this.floorTop) < 300) { this.active = true; this.mode = 'fight'; this._recover = 0.8; this.emit('triggered'); this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy - 40], 0); }
    } else if (this.mode === 'dying') {
      this._modeRemaining -= dt;
      if (this._modeRemaining <= 0) { this.mode = 'dead'; this.body.enabled = false; this.body.layer = 0; this.emit('effect', 'light', [this.body.cx, this.floorTop - 40], 0); this.emit('defeated'); }
    } else if (this.mode === 'shatter' || this.mode === 'stagger') {
      this._modeRemaining -= dt;
      if (this._modeRemaining <= 0) { this._recover = this.mode === 'stagger' ? 0.1 : 0.2; this.mode = 'fight'; }
    } else if (this.mode === 'fight' && p) {
      const dx = s.x - this.body.cx, adx = Math.abs(dx);
      const outside = p.x < this.arenaLeft - 8 || p.x > this.arenaRight + 8 || p.health <= 0; // the same margins as the scene's damage rule
      if (outside) { // it waits in its arena, guard up toward the Shard
        this._plan = null; this.tell = 0;
        if (Math.abs(this.body.cx - (this.arenaLeft + 160)) > 30) this._held.add(this.body.cx > this.arenaLeft + 160 ? 'move_left' : 'move_right'); else { this.facing = -1; this._held.add('guard'); }
      } else {
        // anticipation: the Shard rushing in close gets a guard (a 0.05 s swing cannot be read in time)
        const rushing = adx < 95 && Math.sign(s.vx) === -Math.sign(dx) && Math.abs(s.vx) > 120 && s.onFloor;
        if (!this._plan && this._recover <= 0 && rushing && this.rng.randf() < VESSEL_PHASES[this.phase].guard * (this.learned.includes('combo') ? VESSEL_LEARNS.anticipate : 0.25)) this._start('block', [{ t: 0.02, face: true }, { t: 0.45, hold: ['guard'], until: () => Math.abs(this._dx()) > 140 }]);
        if (!this._plan && (this._recover <= 0 || this._escape || this._riposte || this._punish)) this._choose(s, dx, adx);
        this._drive(dt, p);
        // unstick: pressing toward without moving for half a second means a step or a lip; jump it
        if (this._held.has('move_left') || this._held.has('move_right')) { this._stuck = Math.abs(this.body.cx - this._lastX) < 0.5 && this.body.onFloor ? this._stuck + dt : 0; if (this._stuck > 0.5) { this._taps.push('jump'); this._stuck = 0; } } else this._stuck = 0;
      }
    }
    // apply the keys: hold what the step holds, tap for one tick, release the rest
    const taps = new Set(this._taps); this._taps.length = 0;
    for (const k of KEYS) {
      const want = this._held.has(k) || taps.has(k);
      if (want && (taps.has(k) && this.input.isPressed(k))) this.input.release(k); // a tap on a held key: release and press again
      if (want) this.input.press(k); else this.input.release(k);
    }
    this._lastX = this.body.cx;
    super.step(dt);
    this.visual.step(dt);
    this.input.endTick();
  }

  /** Pose for its rig (the Shard's animator) plus the tell and the hit flash. */
  pose() { const q = this.visual.pose(); q.clock = this.visual.animationClock; q.tell = this._tellTotal > 0 ? Math.min(1, this.tell / this._tellTotal) : 0; q.flash = this._flash > 0; q.phase = this.phase; return q; }
}
