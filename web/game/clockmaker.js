// The Last Clockmaker: the clockworks' boss, in the Stopped Observatory (the last boss is the Shattered Vessel,
// in the mirror after him). He built the wardens and
// wound the kingdom's clocks; when the roots dried he tried to wind time itself, and the
// silk took him at the great clock. Fused into its face he fights with the clock's parts:
//   phase 1, the Escapement: a pendulum blade sweeps the floor (slide under it or jump it),
//   gears fall from the works on telegraphed lanes (guard blocks them, the down-thrust bounces
//   off them), and every few seconds the escapement ticks and his chest opens for a second.
//   phase 2, the Heart of Silk (at half health): the face shatters; silk threads pull the
//   Shard in to be crushed (slide out of the grip, or cut the thread with the chant), and now
//   and then he stops time. Everything freezes but the Shard, a fragment of the last second:
//   free blows while the world holds its breath.
// Blows ring off his plates while he is closed; the chant jams him open for a moment (it hurts him only while he is
// open, like any blow); the guard break cracks him open for a while; a perfect block of the pendulum opens him too
// (DEFLECT in boss_ladder.js), and so does a swing at the end of a telegraph where the clock parry is on.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp } from '../../engine/core/geom.js';

const PHASE1 = ['sweep', 'gears', 'sweep', 'rest', 'gears', 'sweep'];
const PHASE2 = ['pull', 'sweep', 'gears', 'stop', 'pull', 'rest', 'sweep'];

export class Clockmaker extends Emitter {
  /** @param {{x:number, y:number, floorTop:number, arenaLeft:number, arenaRight:number, triggerX:number, health?:number}} d */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'Clockmaker'; this.type = 'clockmaker';
    this.groups = new Set(['attack_targets', 'enemies', 'boss']);
    this.spawnX = d.x; this.floorTop = d.floorTop; this.arenaLeft = d.arenaLeft; this.arenaRight = d.arenaRight; this.triggerX = d.triggerX;
    this.body = world.addBody(new Body(d.x, d.floorTop - 75, 90, 150, { layer: LAYER.TARGETS, mask: 0, owner: this, name: 'Clockmaker' }));
    this.healthMax = d.health ?? 30; this.health = this.healthMax; this.hitCount = 0;
    this.tickEvery = 3.2; this.tickOpen = 1.0; this.sweepWind = 0.6; this.sweepTime = 0.55; this.gearWind = 0.6; this.pullWind = 0.5; this.pullTime = 1.0; this.pullSpeed = 400; this.stopTime = 1.6; this.crackTime = 1.5;
    this.phase2 = false; this.state = 'fused'; this.active = false; this.facing = -1;
    this._clock = 0; this._stateRemaining = 0; this._tickClock = 0; this._far = 0; this.open = 0; this.cracked = 0; this._flashRemaining = 0; this._recoil = 0; this._step = 0; this._stopClock = 0;
    /** the pendulum blade while it sweeps: {x, dir} */ this.sweep = null;
    /** the silk thread while it pulls: {tipX, holding} */ this.pull = null;
    this.lanes = []; this.reward = null;
    this.findPlayer = () => null; this.spawnProjectile = () => {}; this.timeStopped = () => false;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get velocity() { return { x: 0, y: 0 }; }
  get vulnerable() { return this.active && this.health > 0 && !['fused', 'intro', 'tear', 'dying', 'dead'].includes(this.state) && (this.open > 0 || this.cracked > 0 || this.timeStopped()); }
  /** Gathering or landing a blow (the pendulum, the gears, the thread, the stopped time): never cut short, not by his own tear. */
  get attacking() { return ['sweep_wind', 'sweep', 'gears_wind', 'pull_wind', 'pull', 'stop_wind'].includes(this.state); }
  get parryWindow() { return (this.state === 'sweep_wind' || this.state === 'pull_wind') && this._stateRemaining <= 0.2; }
  parry() { if (!this.parryWindow) return false; this.open = Math.max(this.open, 1.5); this.sweep = null; this.pull = null; this._setState('recover', 1.5); this.emit('effect', 'parry', [this.body.cx + this.facing * 50, this.body.cy - 20], this.facing); this.emit('parried_by_player'); return true; }
  /** Pogo surfaces: the sweeping pendulum blade. */
  hazards() { return this.sweep ? [{ x: this.sweep.x - 26, y: this.floorTop - 84, w: 52, h: 54 }] : []; }

  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flashRemaining = Math.max(0, this._flashRemaining - dt); this.open = Math.max(0, this.open - dt); this.cracked = Math.max(0, this.cracked - dt);
    this._stepReward(p, dt);
    if (this.state === 'dead') return;
    if (this.state === 'fused') {
      if (p && p.health > 0 && p.x >= this.triggerX && Math.abs(p.y - this.floorTop) < 300) { this.active = true; this._setState('intro', 1.4); this.emit('triggered'); this.emit('effect', 'organ_break', [b.cx, b.cy - 60], 0); }
      return;
    }
    // half his health gone: he tears free of the clock once the blow he is in has run (a safety cap for one that holds too long)
    if (this._phaseDue && this.health > 0 && (!this.attacking || (this._phaseDueT += dt) > 6)) this._tear();
    if (p && p.health > 0 && Math.abs(p.x - b.cx) > 6 && this.state !== 'sweep') this.facing = p.x >= b.cx ? 1 : -1;
    this._far = p && p.health > 0 && Math.abs(p.x - b.cx) > 420 ? this._far + dt : 0;
    // the escapement ticks: the chest opens for a second
    if (!['intro', 'tear', 'dying', 'stop_wind'].includes(this.state)) { this._tickClock += dt; if (this._tickClock >= this.tickEvery) { this._tickClock = 0; this.open = Math.max(this.open, this.tickOpen); this.emit('tick'); this.emit('effect', 'tick', [b.cx, b.cy - 30], 0); } }
    this._stateRemaining -= dt;
    switch (this.state) {
      case 'intro': if (this._stateRemaining <= 0) this._choose(); break;
      case 'choose': this._choose(); break;
      case 'rest': this.open = Math.max(this.open, this._stateRemaining); if (this._stateRemaining <= 0) this._choose(); break;
      case 'recover': if (this._stateRemaining <= 0) this._choose(); break;
      case 'sweep_wind':
        if (this._stateRemaining <= 0) { const dir = p && p.x < b.cx ? -1 : 1; this.sweep = { x: dir > 0 ? this.arenaLeft : this.arenaRight, dir, hit: false }; this._setState('sweep', this.sweepTime); this.emit('effect', 'slam', [b.cx, this.floorTop], dir); }
        break;
      case 'sweep': {
        const s = this.sweep, speed = (this.arenaRight - this.arenaLeft) / this.sweepTime;
        s.x = clamp(s.x + s.dir * speed * dt, this.arenaLeft, this.arenaRight);
        if (!s.hit && p && p.health > 0 && Math.abs(p.x - s.x) < 30 && p.y - p.body.hh < this.floorTop - 30 && p.y + p.body.hh > this.floorTop - 84) { s.hit = true; p.receiveDamage(1, [s.x - s.dir * 40, this.floorTop - 50]); }
        if (this._stateRemaining <= 0) { this.sweep = null; this._setState('recover', 0.7); }
        break;
      }
      case 'gears_wind':
        if (this._stateRemaining <= 0) {
          for (const x of this.lanes) this.spawnProjectile({ kind: 'gear', x, y: this.floorTop - 460, vx: 0, vy: 40, gravity: 1100, life: 2.5, radius: 14, damage: 1, owner: this });
          this.emit('effect', 'glass_crack', [b.cx, b.cy - 70], 0); this._setState('recover', 0.9);
        }
        break;
      case 'pull_wind':
        if (this._stateRemaining <= 0) {
          if (p && p.health > 0 && Math.abs(p.x - b.cx) < 560 && p._dodgeRemaining <= 0) { this.pull = { tipX: p.x, holding: true, t: 0 }; this.emit('effect', 'silk', [p.x, p.y], this.facing); this.emit('pulled'); this._setState('pull', this.pullTime); }
          else { this.emit('effect', 'silk', [b.cx + this.facing * 120, b.cy], this.facing); this._setState('recover', 0.8); }
        }
        break;
      case 'pull': {
        const pl = this.pull;
        if (!pl || !p || p.health <= 0) { this.pull = null; this._setState('recover', 0.8); break; }
        pl.t += dt; pl.tipX = p.x;
        if (p.isSliding || p._dodgeRemaining > 0 || p.isDashing()) { this.pull = null; this.emit('effect', 'parry', [p.x, p.y - 10], 0); this.emit('grip_broken'); this._setState('recover', 1.0); break; }
        const dir = b.cx > p.x ? 1 : -1;
        p.body.vx = dir * this.pullSpeed; p.body.vy = Math.min(p.body.vy, 0);
        if (Math.abs(p.x - b.cx) < 80) { this.pull = null; p.receiveDamage(2, [b.cx, b.cy]); this.emit('effect', 'slam', [p.x, p.y], dir); this._setState('recover', 1.1); break; }
        if (this._stateRemaining <= 0) { this.pull = null; this._setState('recover', 0.8); }
        break;
      }
      case 'stop_wind':
        if (this._stateRemaining <= 0) { this.emit('timestop', this.stopTime); this.emit('effect', 'timestop', [b.cx, b.cy], 0); this.open = Math.max(this.open, 0.6); this._setState('recover', 0.6); }
        break;
      case 'tear':
        if (this._stateRemaining <= 0) { this.phase2 = true; this._step = 0; this.emit('phase', 2); this._choose(); }
        break;
      case 'dying':
        if (this._stateRemaining <= 0) {
          this._setState('dead'); b.enabled = false; b.layer = 0; this.sweep = null; this.pull = null; this.emit('effect', 'light', [b.cx, this.floorTop - 60], 0);
          // what he kept of the last second: a light on the floor before the relay, taken by walking into it
          this.reward = { x: b.cx - 80, y: this.floorTop - 24, collected: false, clock: 0 };
          this.emit('defeated');
        }
        break;
    }
  }

  /** The last second: one more blow the Shard can take (its health 5 to 6, healed), carried to the Mirror. */
  _stepReward(p, dt) {
    const r = this.reward; if (!r || r.collected) return;
    r.clock += dt;
    if (p && p.health > 0 && Math.hypot(p.x - r.x, p.y - r.y) < 44) {
      r.collected = true; p.abilities.lastSecond = true; p.healthMax = Math.max(p.healthMax, 6); p.health = p.healthMax;
      this.emit('effect', 'light', [r.x, r.y], 0); this.emit('reward');
    }
  }

  /** The chant cuts the thread even mid-pull. */
  cutThread() { if (this.pull) { this.pull = null; this.emit('grip_broken'); this._setState('recover', 1.0); return true; } return false; }

  _choose() {
    const seq = this.phase2 ? PHASE2 : PHASE1; let next = seq[this._step % seq.length]; this._step++;
    const p = this.findPlayer();
    if (this._far > 2.5 && next !== 'gears') { next = this.phase2 ? 'pull' : 'gears'; this._far = 0; } // nobody fights him from the doorway
    if (next === 'sweep') this._setState('sweep_wind', this.sweepWind);
    else if (next === 'gears') { const px = clamp(p ? p.x : this.body.cx - 200, this.arenaLeft + 4, this.arenaRight - 4); this.lanes = [px, clamp(px - 150, this.arenaLeft + 4, this.arenaRight - 4), clamp(px + 150, this.arenaLeft + 4, this.arenaRight - 4)]; this._setState('gears_wind', this.gearWind); } // the first lane lands on the Shard wherever it stands on the floor
    else if (next === 'pull') this._setState('pull_wind', this.pullWind);
    else if (next === 'stop') this._setState('stop_wind', 0.6);
    else this._setState('rest', 1.4);
  }

  /** @param {'chant'|'finisher'|'pogo'|'guardbreak'|'slide'|undefined} kind */
  receiveHit(damage, source, kind) {
    if (!this.active || this.health <= 0 || damage <= 0 || ['intro', 'tear', 'dying', 'dead'].includes(this.state)) return false;
    if (kind === 'chant') { // the chant cuts the thread and jams the escapement open for a moment; it never hurts him by itself
      this.cutThread();
      if (!this.vulnerable) { this.open = Math.max(this.open, 0.7); this._flashRemaining = 0.1; this.emit('effect', 'tick', [this.body.cx, this.body.cy - 30], 0); this.emit('jammed'); return true; }
    }
    if (kind === 'guardbreak' && !this.vulnerable) { this.cracked = this.crackTime; this._flashRemaining = 0.15; this.emit('effect', 'glass_shatter', [this.body.cx + this.facing * 30, this.body.cy - 20], this.facing); this.emit('cracked'); return true; }
    if (!this.vulnerable) { this.emit('effect', 'parry', [this.body.cx + this.facing * 40, this.body.cy - 10], this.facing); this.emit('parried'); return false; }
    this.health = Math.max(0, this.health - damage); this.hitCount++; this._flashRemaining = 0.1; this._recoil = (source[0] <= this.body.cx ? 1 : -1) * 2;
    this.emit('effect', 'enemy_hit', [this.body.cx + this.facing * 20, this.body.cy - 20], source[0] <= this.body.cx ? 1 : -1); this.emit('damaged', this.health);
    if (this.health === 0) { this.sweep = null; this.pull = null; this._setState('dying', 2.5); this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy - 60], 0); }
    else if (!this.phase2 && this.health <= this.healthMax / 2 && this.state !== 'tear' && !this._phaseDue) { if (this.attacking) { this._phaseDue = true; this._phaseDueT = 0; } else this._tear(); }
    return true;
  }
  _tear() { this._phaseDue = false; this._phaseDueT = 0; this.sweep = null; this.pull = null; this.open = 0; this._setState('tear', 1.5); this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy - 60], 0); this.emit('organ_break'); }
  /** The first move after a change of form (web/game/boss_ladder.js): the pendulum, with its own wind-up. */
  riseAttack() { if (this.health > 0 && this.active && !this.attacking) this._setState('sweep_wind', this.sweepWind); } // an attack begun is already its first move

  reset() {
    this._phaseDue = false; this._phaseDueT = 0;
    const b = this.body; this.health = this.healthMax; this.hitCount = 0; this.phase2 = false; this.active = false; b.enabled = true; b.layer = LAYER.TARGETS; b.cx = this.spawnX; b.cy = this.floorTop - 75;
    this.open = 0; this.cracked = 0; this.sweep = null; this.pull = null; this._step = 0; this._tickClock = 0; this.facing = -1; this.reward = null; this._setState('fused'); this.emit('damaged', this.health);
  }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() {
    const p = this.findPlayer();
    return { state: this.state, phase2: this.phase2, clock: this._clock, facing: this.facing, flash: this._flashRemaining > 0, open: this.vulnerable, cracked: this.cracked > 0, recoil: this._recoil,
      tell: ['sweep_wind', 'gears_wind', 'pull_wind', 'stop_wind'].includes(this.state) ? clamp(1 - this._stateRemaining / (this.state === 'sweep_wind' ? this.sweepWind : this.state === 'gears_wind' ? this.gearWind : this.state === 'pull_wind' ? this.pullWind : 0.6), 0, 1) : 0,
      sweepX: this.sweep ? this.sweep.x - this.body.cx : null, pullX: this.pull && p ? p.x - this.body.cx : null, pullY: this.pull && p ? p.y - this.body.cy : null, lanes: this.state === 'gears_wind' ? this.lanes.map((x) => x - this.body.cx) : [],
      tear: this.state === 'tear' ? clamp(1 - this._stateRemaining / 1.5, 0, 1) : 0, dying: this.state === 'dying' ? clamp(1 - this._stateRemaining / 2.5, 0, 1) : 0, health: this.health / this.healthMax, stopped: this.timeStopped() };
  }
}
