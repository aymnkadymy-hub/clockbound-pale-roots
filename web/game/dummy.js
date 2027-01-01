// Training dummy: port of scripts/combat/training_dummy.gd (a static attack target).
import { Solid, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { moveToward } from '../../engine/core/geom.js';

export class TrainingDummy extends Emitter {
  constructor(world, x, y) {
    super();
    this.world = world; this.x = x; this.y = y;
    this.groups = new Set(['attack_targets']);
    this.solid = world.addSolid(new Solid(x, y - 5, 40, 56, { layer: LAYER.TARGETS, owner: this, name: 'TrainingDummy' }));
    this.healthMax = 3; this.health = 3; this.hitCount = 0;
    this._flashRemaining = 0; this._restoreRemaining = 0; this._sway = 0; this._clock = 0;
  }
  setPosition(x, y) { this.x = x; this.y = y; this.solid.cx = x; this.solid.cy = y - 5; }
  get position() { return [this.x, this.y]; }

  receiveHit(damage, source) {
    if (this.health <= 0 || damage <= 0) return false;
    this.health = Math.max(0, this.health - damage);
    this.hitCount++;
    this._flashRemaining = 0.16;
    this._sway = this.x >= source[0] ? 1 : -1;
    this.emit('effect', 'enemy_hit', [this.x, this.y], this._sway);
    if (this.health === 0) { this._restoreRemaining = 1.5; this.emit('effect', 'enemy_death', [this.x, this.y], 0); }
    this.emit('damaged', this.health);
    return true;
  }

  resetTarget() {
    this.health = this.healthMax; this._flashRemaining = 0; this._restoreRemaining = 0; this._sway = 0;
    this.emit('restored');
  }

  process(dt) {
    this._clock += dt;
    this._sway = moveToward(this._sway, 0, dt * 3.5);
    if (this._flashRemaining > 0) this._flashRemaining = Math.max(0, this._flashRemaining - dt);
    if (this._restoreRemaining > 0) {
      this._restoreRemaining = Math.max(0, this._restoreRemaining - dt);
      if (this._restoreRemaining <= 0) this.resetTarget();
    }
  }

  /** Pose for svg/src/dummy.js */
  pose() {
    return { health: this.health, healthMax: this.healthMax, sway: this._sway, clock: this._clock,
      flash: this._flashRemaining > 0, reform: this.health <= 0 ? 1 - this._restoreRemaining / 1.5 : 0 };
  }
}
