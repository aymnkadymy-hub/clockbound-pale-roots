// Glass Hound (STORY.md): a blind obsidian-glass guard dog animated by silk. It sleeps until
// it HEARS something: running steps, jumps, landings, blade swings, dashes. Walking (hold
// `walk`) is silent, so the Shard can pass. Once awake it charges fast and bites.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, moveToward } from '../../engine/core/geom.js';

const GRAVITY = 1500;

export class GlassHound extends Emitter {
  constructor(world, x, y, { health = 4, hearing = 320 } = {}) {
    super();
    this.world = world; this.type = 'hound'; this.name = 'GlassHound';
    this.groups = new Set(['attack_targets', 'enemies']);
    this.body = world.addBody(new Body(x, y, 60, 36, { layer: LAYER.TARGETS, mask: LAYER.WORLD, owner: this, name: 'GlassHound' }));
    this.healthMax = health; this.health = health; this.hitCount = 0; this.aiEnabled = true;
    this.hearing = hearing; this.chargeSpeed = 300; this.returnSpeed = 80; this.biteReach = 48;
    this.state = 'sleep'; this.facing = 1; this.spawnPosition = [x, y]; this.post = [x, y];
    this._stateRemaining = 0; this._targetX = x; this._quiet = 0; this._flashRemaining = 0; this._hurtRemaining = 0; this._clock = 0; this._biteDone = false; this._bladeRecoilCooldown = 0;
    this.findPlayer = () => null;
    /** the scene supplies recent noises: () => [{x, y, level, age}] */
    this.listen = () => [];
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }

  /** Loudest audible noise this tick (level attenuated by distance), or null. */
  _hear() {
    let best = null;
    for (const n of this.listen()) {
      const d = Math.hypot(n.x - this.body.cx, n.y - this.body.cy);
      const heard = n.level * (1 - d / this.hearing);
      if (heard > 0.25 && (!best || heard > best.heard)) best = { x: n.x, heard };
    }
    return best;
  }

  step(dt) {
    const b = this.body;
    this._clock += dt;
    this._flashRemaining = Math.max(0, this._flashRemaining - dt);
    this._bladeRecoilCooldown = Math.max(0, this._bladeRecoilCooldown - dt);
    if (this.state === 'dead') return;
    if (!b.onFloor) b.vy = Math.min(b.vy + GRAVITY * dt, 900); else b.vy = 0;
    if (this.state === 'hurt') {
      this._hurtRemaining = Math.max(0, this._hurtRemaining - dt);
      b.vx = moveToward(b.vx, 0, 700 * dt);
      if (this._hurtRemaining <= 0) this._setState('charge');
    } else if (!this.aiEnabled) { b.vx = 0; }
    else this._updateAi(dt);
    b.moveAndSlide(this.world, dt);
  }

  _updateAi(dt) {
    const b = this.body, p = this.findPlayer();
    const noise = this._hear();
    if (noise) { this._targetX = noise.x; this._quiet = 0; } else this._quiet += dt;
    switch (this.state) {
      case 'sleep':
        b.vx = 0;
        if (noise) { this._setState('alert', 0.35); this.emit('effect', 'glass_crack', [b.cx, b.cy - 20], 0); this.emit('alerted'); }
        break;
      case 'alert':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('charge');
        break;
      case 'charge': {
        if (b.onWall) { b.vx = 0; this._setState('listen', 1.2); this.emit('effect', 'glass_crack', [b.cx + this.facing * 30, b.cy - 10], this.facing); this.emit('stunned'); break; } // lured into a wall: dazed
        const dx = this._targetX - b.cx;
        if (p && p.health > 0 && Math.abs(p.x - b.cx) < 34 && Math.abs(p.y - b.cy) < 60) { b.vx = 0; this._biteDone = false; this._setState('bite', 0.22); break; }
        if (Math.abs(dx) < 6) { b.vx = 0; this._setState('listen', 0.6); break; }
        this.facing = dx > 0 ? 1 : -1; b.vx = this.facing * this.chargeSpeed;
        break;
      }
      case 'bite':
        b.vx = 0; this._stateRemaining -= dt;
        if (!this._biteDone && this._stateRemaining <= 0.12) {
          this._biteDone = true;
          this.emit('effect', 'bite', [b.cx + this.facing * 24, b.cy - 6], this.facing);
          if (p && p.health > 0 && Math.abs(p.x - b.cx) <= this.biteReach && Math.abs(p.y - b.cy) < 60) p.receiveDamage(1, [b.cx, b.cy]);
        }
        if (this._stateRemaining <= 0) this._setState('recover', 0.7);
        break;
      case 'recover':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState(noise || (p && Math.abs(p.x - b.cx) < 80) ? 'charge' : 'listen', 0.6);
        break;
      case 'listen':
        b.vx = 0; this._stateRemaining -= dt;
        if (noise) this._setState('charge');
        else if (this._stateRemaining <= 0 && this._quiet > 2.5) this._setState('return');
        break;
      case 'return': {
        if (noise) { this._setState('charge'); break; }
        const dx = this.post[0] - b.cx;
        if (Math.abs(dx) < 4) { b.vx = 0; b.cx = this.post[0]; this._setState('sleep'); break; }
        this.facing = dx > 0 ? 1 : -1; b.vx = this.facing * this.returnSpeed;
        break;
      }
    }
  }

  /** Clock parry: as it tenses to charge, or in the first instant of a bite. */
  get parryWindow() { return (this.state === 'alert' && this._stateRemaining <= 0.2) || (this.state === 'bite' && this._stateRemaining >= 0.12); }
  parry(by) {
    if (!this.parryWindow) return false;
    this.body.vx = (by && by.x > this.body.cx ? -1 : 1) * 80; this._flashRemaining = 0.15; this._hurtRemaining = 0.8; this._setState('hurt');
    this.emit('effect', 'parry', [this.body.cx, this.body.cy - 14], 0); this.emit('parried_by_player');
    return true;
  }

  receiveHit(damage, source) {
    if (this.health <= 0 || damage <= 0) return false;
    this.health = Math.max(0, this.health - damage);
    this.hitCount++;
    this._flashRemaining = 0.08;
    const away = source[0] <= this.body.cx ? 1 : -1;
    this.emit('effect', 'glass_crack', [this.body.cx, this.body.cy - 10], away);
    this._targetX = source[0];
    if (this.health === 0) {
      this.body.vx = 0; this._setState('dead'); this.body.layer = 0; this.body.enabled = false;
      this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy], away);
      this.emit('damaged', this.health); this.emit('defeated');
    } else {
      if (!this.superArmor) { this.body.vx = away * 90; this._hurtRemaining = 0.2; this._setState('hurt'); } // super armor (story regions): the blow lands, the enemy does not flinch
      this.emit('damaged', this.health);
    }
    return true;
  }

  /** Story Hounds alone recoil after a real accepted player sword hit.
   * The existing swept body movement and hurt recovery handle the impulse;
   * the short cooldown prevents consecutive sword swings from locking it.
   */
  onPlayerBladeHit(source) {
    if (!this.tuned || this.health <= 0 || this._bladeRecoilCooldown > 0) return false;
    this.body.vx = (source[0] <= this.body.cx ? 1 : -1) * 220;
    this._hurtRemaining = 0.24;
    this._bladeRecoilCooldown = 0.65;
    this._setState('hurt');
    return true;
  }

  resetEnemy() {
    const b = this.body;
    this.health = this.healthMax; this.hitCount = 0; b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.vx = 0; b.vy = 0;
    this.facing = 1; this._targetX = b.cx; this._quiet = 0; this._flashRemaining = 0; this._hurtRemaining = 0; this._bladeRecoilCooldown = 0;
    b.layer = LAYER.TARGETS; b.enabled = true;
    this._setState('sleep'); this.emit('damaged', this.health);
  }

  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }

  pose() {
    return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flashRemaining > 0,
      running: clamp(Math.abs(this.body.vx) / this.chargeSpeed, 0, 1), bite: this.state === 'bite' ? clamp(1 - this._stateRemaining / 0.22, 0, 1) : 0 };
  }
}
