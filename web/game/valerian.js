// Valerian, the Cursed Maestro: second boss (STORY.md). Phase 1 "the Blind Symphony": fused
// to the organ, he plays a looping score; every beat raises silk spears from the stage in
// the lanes the score names. Learn the rhythm, jump the eruptions, strike his exposed body
// at the organ. Phase 2 "the Dissonance of Pain": the organ breaks, he tears his torso free
// and crawls fast on long arms with broken brass pipes for blades; punish his short rests.
// His last echo grants the Crystal Chant.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, moveToward } from '../../engine/core/geom.js';

const GRAVITY = 1500;
/** The score: 8 beats, each a list of lane indices that erupt (0 = far left ... 5 = next to the organ). */
export const SCORE = [[1, 4], [2], [0, 3, 5], [2, 4], [1, 5], [0, 3], [2], [1, 3, 5]];
export const PITCHES = [0, 3, 7, 5, 2, 7, 10, 3]; // semitones above the organ's root, one per beat

export class Valerian extends Emitter {
  /**
   * @param {{x:number, y:number, floorTop:number, daisTop:number, lanes:number[], arenaLeft:number, arenaRight:number, triggerX:number, health?:number, beat?:number}} d
   */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'Valerian'; this.type = 'valerian';
    this.groups = new Set(['attack_targets', 'enemies', 'boss']);
    this.organX = d.x; this.floorTop = d.floorTop; this.daisTop = d.daisTop; this.lanes = d.lanes;
    this.body = world.addBody(new Body(d.x, d.daisTop - 45, 60, 90, { layer: LAYER.TARGETS, mask: LAYER.WORLD, owner: this, name: 'Valerian' }));
    this.arenaLeft = d.arenaLeft; this.arenaRight = d.arenaRight; this.triggerX = d.triggerX;
    this.healthMax = d.health ?? 24; this.health = this.healthMax; this.hitCount = 0;
    this.beatLength = d.beat ?? 0.5; this.telegraph = 0.45; this.eruptDuration = 0.3;
    this.phase2 = false; this.state = 'silent'; this.facing = -1; this.active = false;
    this._clock = 0; this._beatClock = 0; this.beatIndex = 0; this._stateRemaining = 0; this._attacks = 0;
    this._flashRemaining = 0; this._recoil = 0; this._lungeDone = false; this._lungeCooldown = 1.5;
    /** live spears: {lane, x, t (age), hit} */ this.spears = [];
    /** the freed echo (reward) */ this.echo = null;
    this.findPlayer = () => null;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  get reward() { return this.echo; }
  get vulnerable() { return this.active && this.health > 0 && this.state !== 'dying' && this.state !== 'dead' && this.state !== 'tear'; }
  /** Gathering or landing a blow; at the organ (phase 1) his blows are the spears, and those always run their course. */
  get attacking() { return ['slash_windup', 'slash', 'lunge_windup', 'lunge'].includes(this.state); }
  get crawlSpeed() { return 220; }

  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt;
    this._flashRemaining = Math.max(0, this._flashRemaining - dt);
    this._recoil = moveToward(this._recoil, 0, dt * 40);
    this._lungeCooldown = Math.max(0, this._lungeCooldown - dt);
    this._stepSpears(dt, p);
    if (this.state === 'dead') { this._stepEcho(p); return; }
    if (this.state === 'silent') {
      if (p && p.health > 0 && p.x >= this.triggerX && p.y > this.floorTop - 300) { this.active = true; this._setState('playing'); this._beatClock = 0; this.beatIndex = 0; this.emit('triggered'); }
      return;
    }
    switch (this.state) {
      case 'playing': this._play(dt); break;
      case 'tear':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) {
          this.phase2 = true; this.spears.length = 0;
          b.hh = 30; b.cy = this.daisTop - 30; // the torso leaves the lower half at the organ
          this._setState('crawl'); this.emit('phase', 2);
        }
        break;
      case 'crawl': this._crawl(p, dt); break;
      case 'slash_windup':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this._setState('slash', 0.1); this._slash(p); }
        break;
      case 'slash':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._afterAttack();
        break;
      case 'lunge_windup':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this._setState('lunge', 0.3); this._lungeDone = false; b.vx = this.facing * 520; }
        break;
      case 'lunge':
        this._stateRemaining -= dt;
        if (!this._lungeDone && p && p.health > 0 && Math.abs(p.x - b.cx) < 44 && Math.abs(p.y - b.cy) < 60) { this._lungeDone = true; p.receiveDamage(1, [b.cx, b.cy]); }
        if (this._stateRemaining <= 0 || b.onWall) { b.vx = 0; this._afterAttack(); }
        break;
      case 'rest':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('crawl');
        break;
      case 'dying':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) {
          this._setState('dead'); b.enabled = false; b.layer = 0;
          this.echo = { x: b.cx, y: this.floorTop - 40, collected: false, clock: 0 };
          this.emit('effect', 'light', [b.cx, this.floorTop - 40], 0);
          this.emit('defeated');
        }
        break;
    }
    if (this.phase2 && this.state !== 'dead') {
      if (!b.onFloor) b.vy = Math.min(b.vy + GRAVITY * dt, 1000);
      b.moveAndSlide(this.world, dt);
      b.cx = clamp(b.cx, this.arenaLeft, this.arenaRight);
    }
  }

  /** Phase 1: the organ score. Each beat names lanes; a spear telegraphs, erupts, retracts. */
  _play(dt) {
    this.body.vx = 0;
    this._beatClock += dt;
    if (this._beatClock >= this.beatLength) {
      this._beatClock -= this.beatLength;
      const lanes = SCORE[this.beatIndex % SCORE.length];
      for (const lane of lanes) this.spears.push({ lane, x: this.lanes[lane], t: 0, hit: false, base: this.floorTop });
      // one dissonant note in every bar: a spear under the Shard wherever it stands, the stage's far end and the dais too
      const p = this.findPlayer();
      if (this.beatIndex % 4 === 3 && p && p.health > 0) {
        const x = clamp(p.x, this.arenaLeft + 10, this.arenaRight - 10);
        this.spears.push({ lane: -1, x, t: 0, hit: false, base: x >= this.organX - 160 ? this.daisTop : this.floorTop });
      }
      if (lanes.length) this.emit('effect', 'silk', [this.lanes[lanes[0]], this.floorTop], 0); // one breath per beat, not per lane
      this.emit('organ', PITCHES[this.beatIndex % PITCHES.length], this.beatIndex);
      this.beatIndex++;
    }
  }

  _stepSpears(dt, p) {
    for (let i = this.spears.length - 1; i >= 0; i--) {
      const s = this.spears[i];
      s.t += dt;
      const erupting = s.t >= this.telegraph && s.t < this.telegraph + this.eruptDuration;
      const base = s.base ?? this.floorTop;
      if (erupting && !s.hit && p && p.health > 0 && Math.abs(p.x - s.x) < 40 && p.y + 26 > base - 72 && p.y - 26 < base) { s.hit = true; p.receiveDamage(1, [s.x, base]); }
      if (s.t >= this.telegraph + this.eruptDuration + 0.25) this.spears.splice(i, 1);
    }
  }

  /** Spear height in px for the renderer (0 while telegraphing, full while erupting, then retracting). */
  spearHeight(s) {
    if (s.t < this.telegraph) return 0;
    const e = s.t - this.telegraph;
    if (e < this.eruptDuration) return 72;
    return Math.max(0, 72 * (1 - (e - this.eruptDuration) / 0.25));
  }

  _crawl(p, dt) {
    const b = this.body;
    if (!p || p.health <= 0) { b.vx = 0; return; }
    const dx = p.x - b.cx;
    if (Math.abs(dx) > 4) this.facing = dx > 0 ? 1 : -1;
    if (Math.abs(dx) <= 70 && Math.abs(p.y - b.cy) <= 90) { b.vx = 0; this._setState('slash_windup', 0.3); return; }
    if (Math.abs(dx) > 180 && Math.abs(dx) < 440 && this._lungeCooldown <= 0) { b.vx = 0; this._lungeCooldown = 2.5; this._setState('lunge_windup', 0.35); return; }
    b.vx = this.facing * this.crawlSpeed;
  }

  _slash(p) {
    const b = this.body;
    this.emit('effect', 'enemy_hit', [b.cx + this.facing * 40, b.cy], this.facing);
    if (p && p.health > 0 && Math.abs(p.x - b.cx) <= 64 && Math.abs(p.y - b.cy) <= 70 && (p.x - b.cx) * this.facing >= -10) p.receiveDamage(1, [b.cx, b.cy]);
  }

  /** The first move after a change of form (web/game/boss_ladder.js): at the organ a dissonant spear under the Shard and
   *  a lane either side of it; crawling, a slash if it is near, a lunge if not, each with its own wind-up. */
  riseAttack() {
    const p = this.findPlayer(); if (!p || p.health <= 0 || this.health <= 0 || this.attacking) return; // an attack begun is already its first move
    if (this.state === 'playing') {
      for (const off of [-90, 0, 90]) { const x = clamp(p.x + off, this.arenaLeft + 10, this.arenaRight - 10); this.spears.push({ lane: -1, x, t: 0, hit: false, base: x >= this.organX - 160 ? this.daisTop : this.floorTop }); }
      this.emit('effect', 'silk', [p.x, this.floorTop], 0);
      return;
    }
    if (!this.phase2) return;
    const dx = p.x - this.body.cx; this.facing = dx >= 0 ? 1 : -1; this.body.vx = 0;
    if (Math.abs(dx) <= 90) this._setState('slash_windup', 0.3); else this._setState('lunge_windup', 0.35);
  }

  _afterAttack() {
    this._attacks++;
    if (this._attacks % 3 === 0) this._setState('rest', 1.1); else this._setState('crawl');
  }

  _stepEcho(p) {
    const e = this.echo;
    if (!e || e.collected || !p || p.health <= 0) return;
    e.clock++;
    if (Math.hypot(p.x - e.x, p.y - e.y) < 44) { e.collected = true; p.abilities.chant = true; this.emit('effect', 'light', [e.x, e.y], 0); this.emit('reward'); }
  }

  /** Clock parry: the pipe at the top of its swing, or the coil before a lunge. He drops into his rest. */
  get parryWindow() { return (this.state === 'slash_windup' || this.state === 'lunge_windup') && this._stateRemaining <= 0.18; }
  parry() {
    if (!this.parryWindow) return false;
    this.body.vx = 0; this._flashRemaining = 0.15; this._setState('rest', 1.1);
    this.emit('effect', 'parry', [this.body.cx + this.facing * 30, this.body.cy - 20], this.facing); this.emit('parried_by_player');
    return true;
  }

  receiveHit(damage, source) {
    if (!this.vulnerable || damage <= 0) return false;
    this.health = Math.max(0, this.health - damage);
    this.hitCount++;
    this._flashRemaining = 0.08;
    this._recoil = (source[0] <= this.body.cx ? 1 : -1) * 3;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy - 10], source[0] <= this.body.cx ? 1 : -1);
    this.emit('damaged', this.health);
    if (this.health === 0) {
      this.body.vx = 0; this.spears.length = 0;
      this._setState('dying', 2.0);
      this.emit('effect', 'silk', [this.body.cx, this.body.cy], 0);
    } else if (!this.phase2 && this.health <= this.healthMax / 2 && this.state === 'playing') {
      // the spears already rising keep their course (an attack begun is never cut); the tear clears the stage when it ends
      this._setState('tear', 1.4);
      this.emit('effect', 'glass_shatter', [this.organX, this.daisTop - 60], 0);
      this.emit('organ_break');
    }
    return true;
  }

  reset() {
    const b = this.body;
    this.health = this.healthMax; this.hitCount = 0; this.phase2 = false; this.active = false;
    b.hh = 45; b.cx = this.organX; b.cy = this.daisTop - 45; b.vx = 0; b.vy = 0; b.enabled = true; b.layer = LAYER.TARGETS;
    this.facing = -1; this._attacks = 0; this._flashRemaining = 0; this._recoil = 0; this._lungeCooldown = 1.5; this.spears.length = 0; this.echo = null; this._beatClock = 0; this.beatIndex = 0;
    this._setState('silent');
    this.emit('damaged', this.health);
  }

  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }

  pose() {
    const beat = this.state === 'playing' ? clamp(this._beatClock / this.beatLength, 0, 1) : 0;
    return { state: this.state, phase2: this.phase2, clock: this._clock, facing: this.facing, flash: this._flashRemaining > 0, beat, beatIndex: this.beatIndex,
      tell: this.state === 'slash_windup' ? clamp(1 - this._stateRemaining / 0.3, 0, 1) : this.state === 'lunge_windup' ? clamp(1 - this._stateRemaining / 0.35, 0, 1) : 0,
      tear: this.state === 'tear' ? clamp(1 - this._stateRemaining / 1.4, 0, 1) : 0, dying: this.state === 'dying' ? clamp(1 - this._stateRemaining / 2, 0, 1) : 0,
      recoil: this._recoil, crawling: clamp(Math.abs(this.body.vx) / this.crawlSpeed, 0, 1) };
  }
}
