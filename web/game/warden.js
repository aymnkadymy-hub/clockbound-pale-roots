// The Pendulum Warden: a brass automaton the clockmakers built to guard the Observatory, a
// pendulum swinging behind the glass of its chest. While the pendulum swings, blows ring off
// its plates (a parry clank); when the pendulum rests at the end of a swing (half a second,
// a tick sounds) the plates part and it can be hurt. The Crystal Chant cracks its glass eye
// and stuns it for two seconds. It patrols slowly, winds up a wide blow with its sexton's
// spade when the Shard is close, and recovers afterwards.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp } from '../../engine/core/geom.js';

const GRAVITY = 1500;

export class PendulumWarden extends Emitter {
  /** @param {{x:number, y:number, patrolLeft?:number, patrolRight?:number, health?:number}} d */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'PendulumWarden'; this.type = 'warden'; this.groups = new Set();
    this.body = world.addBody(new Body(d.x, d.y, 48, 80, { layer: LAYER.TARGETS, mask: LAYER.WORLD, owner: this, name: 'PendulumWarden' }));
    this.spawnPosition = [d.x, d.y]; this.patrolLeft = d.patrolLeft ?? d.x - 200; this.patrolRight = d.patrolRight ?? d.x + 200;
    this.healthMax = d.health ?? 6; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.patrolSpeed = 50; this.reach = 76; this.swingDuration = 0.7; this.restDuration = 0.5; this.windDuration = 0.45; this.strikeDuration = 0.15; this.recoverDuration = 0.55; this.stunDuration = 2.0;
    this.state = 'patrol'; this.facing = -1; this._clock = 0; this._stateRemaining = 0; this._flash = 0;
    /** the pendulum: 'swing' or 'rest', the time left in it, and the side it rests on */
    this.pendulum = 'swing'; this._pendulumRemaining = this.swingDuration; this._pendulumSide = 1; this._pendulumFrom = -1;
    this._parried = 0; this._struck = false;
    this.findPlayer = () => null;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  /** Hurt only while the pendulum rests, or while stunned by the chant. */
  get vulnerable() { return this.health > 0 && this.state !== 'dead' && (this.state === 'stun' || this.pendulum === 'rest'); }
  /** -1..1: where the bob is (eased swing between the two rests). */
  get pendulumAngle() {
    if (this.pendulum === 'rest') return this._pendulumSide;
    const k = 1 - this._pendulumRemaining / this.swingDuration, e = 0.5 - 0.5 * Math.cos(k * Math.PI);
    return this._pendulumFrom + (this._pendulumSide - this._pendulumFrom) * e;
  }

  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt); this._parried = Math.max(0, this._parried - dt);
    if (this.state === 'dead') return;
    if (this.state !== 'stun') this._stepPendulum(dt);
    switch (this.state) {
      case 'patrol':
        if (!this.aiEnabled) { b.vx = 0; break; }
        if (p && p.health > 0 && Math.abs(p.x - b.cx) <= this.reach + 10 && Math.abs(p.y - b.cy) <= 70) { this.facing = p.x >= b.cx ? 1 : -1; b.vx = 0; this._setState('wind', this.windDuration); break; }
        if (b.cx <= this.patrolLeft + 1) this.facing = 1; else if (b.cx >= this.patrolRight - 1) this.facing = -1;
        b.vx = this.facing * this.patrolSpeed;
        break;
      case 'wind':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this._setState('strike', this.strikeDuration); this._struck = false; this.emit('effect', 'slam', [b.cx + this.facing * 50, b.cy + 40], this.facing); }
        break;
      case 'strike':
        b.vx = 0; this._stateRemaining -= dt;
        if (!this._struck && p && p.health > 0 && (p.x - b.cx) * this.facing >= -8 && Math.abs(p.x - b.cx) <= this.reach && Math.abs(p.y - b.cy) <= 70) { this._struck = true; p.receiveDamage(1, [b.cx, b.cy]); }
        if (this._stateRemaining <= 0) {
          // a tuned warden swings its spade again while the Shard stays in reach: a shorter wind-up, still a tell
          if (this.combo && !this._second && p && p.health > 0 && Math.abs(p.x - b.cx) <= this.reach + 30 && Math.abs(p.y - b.cy) <= 70) { this._second = true; this.facing = p.x >= b.cx ? 1 : -1; this._setState('wind', Math.max(0.3, this.windDuration * 0.6)); this.emit('combo'); }
          else { this._second = false; this._setState('recover', this.recoverDuration); }
        }
        break;
      case 'recover':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('patrol');
        break;
      case 'stun':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('patrol');
        break;
    }
    if (!b.onFloor) b.vy = Math.min(b.vy + GRAVITY * dt, 1000);
    b.moveAndSlide(this.world, dt);
    b.cx = clamp(b.cx, this.patrolLeft, this.patrolRight);
  }

  _stepPendulum(dt) {
    this._pendulumRemaining -= dt;
    if (this._pendulumRemaining > 0) return;
    if (this.pendulum === 'swing') { this.pendulum = 'rest'; this._pendulumRemaining = this.restDuration; this.emit('tick', this._pendulumSide); this.emit('effect', 'tick', [this.body.cx, this.body.cy - 10], 0); }
    else { this.pendulum = 'swing'; this._pendulumRemaining = this.swingDuration; this._pendulumFrom = this._pendulumSide; this._pendulumSide = -this._pendulumSide; }
  }

  /** @param {'chant'|undefined} kind */
  /** Clock parry: the top of the spade's wind-up. The pendulum stops and the plates part. */
  get parryWindow() { return this.state === 'wind' && this._stateRemaining <= 0.2; }
  parry() {
    if (!this.parryWindow) return false;
    this.body.vx = 0; this._flash = 0.15; this._setState('stun', 1.0);
    this.emit('effect', 'parry', [this.body.cx + this.facing * 24, this.body.cy - 10], this.facing); this.emit('parried_by_player');
    return true;
  }

  receiveHit(damage, source, kind) {
    if (this.health <= 0 || damage <= 0 || this.state === 'dead') return false;
    const dir = source[0] <= this.body.cx ? 1 : -1;
    if (kind === 'chant') {
      this.health = Math.max(0, this.health - damage); this.hitCount++; this._flash = 0.1;
      this.emit('effect', 'glass_crack', [this.body.cx + this.facing * 8, this.body.cy - 30], 0);
      if (this.health > 0 && !(this.superArmor && (this.state === 'wind' || this.state === 'strike'))) { this.body.vx = 0; this._setState('stun', this.stunDuration); } // a swing already begun is finished (super armor)
    } else if (!this.vulnerable) {
      this._parried = 0.25;
      this.emit('effect', 'parry', [this.body.cx - dir * 20, this.body.cy], -dir); this.emit('parried');
      return false;
    } else { this.health = Math.max(0, this.health - damage); this.hitCount++; this._flash = 0.1; this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy - 10], dir); }
    this.emit('damaged', this.health);
    if (this.health === 0) {
      this._setState('dead'); this.body.vx = 0; this.body.enabled = false; this.body.layer = 0;
      this.emit('effect', 'enemy_death', [this.body.cx, this.body.cy], 0); this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy - 30], 0); this.emit('defeated');
    }
    return true;
  }

  resetEnemy() {
    this._second = false;
    const b = this.body; b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.vx = 0; b.vy = 0; b.enabled = true; b.layer = LAYER.TARGETS;
    this.health = this.healthMax; this.hitCount = 0; this.facing = -1; this.pendulum = 'swing'; this._pendulumRemaining = this.swingDuration; this._pendulumSide = 1; this._pendulumFrom = -1;
    this._setState('patrol'); this.emit('damaged', this.health);
  }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() {
    return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, walking: clamp(Math.abs(this.body.vx) / this.patrolSpeed, 0, 1),
      pendulum: this.pendulumAngle, open: this.vulnerable, parried: this._parried > 0, cracked: this.state === 'stun' || this.health < this.healthMax / 2,
      tell: this.state === 'wind' ? clamp(1 - this._stateRemaining / this.windDuration, 0, 1) : 0, health: this.health };
  }
}
