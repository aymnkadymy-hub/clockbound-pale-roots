// The Ash Carapace: a gravedigger the silk bent double under the iron plate he carried on his
// back for a shield, until the plate grew into him. He shambles, and when the Shard is in
// front of him he lowers his head and charges. Blows from the front ring off the plate;
// blows from behind land; the guard break (S + J) cracks the plate open for a while; a
// sliding sweep from under him finds the soft belly. Four landed blows free him.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, moveToward } from '../../engine/core/geom.js';

const GRAVITY = 1500;

export class AshCarapace extends Emitter {
  /** @param {{x:number, y:number, patrolLeft?:number, patrolRight?:number, health?:number}} d */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'AshCarapace'; this.type = 'carapace'; this.groups = new Set();
    this.body = world.addBody(new Body(d.x, d.y, 54, 56, { layer: LAYER.TARGETS, mask: LAYER.WORLD, owner: this, name: 'AshCarapace' }));
    this.spawnPosition = [d.x, d.y]; this.patrolLeft = d.patrolLeft ?? d.x - 160; this.patrolRight = d.patrolRight ?? d.x + 160;
    this.healthMax = d.health ?? 4; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.patrolSpeed = 30; this.chargeSpeed = 230; this.sight = 170; this.windDuration = 0.5; this.chargeDuration = 0.55; this.recoverDuration = 0.9; this.crackDuration = 2.5;
    this.state = 'patrol'; this.facing = -1; this._clock = 0; this._stateRemaining = 0; this._flash = 0; this.cracked = 0; this._rang = 0; this._hitDone = false;
    this.findPlayer = () => null;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get parryWindow() { return this.state === 'wind' && this._stateRemaining <= 0.2; }
  parry() { if (!this.parryWindow) return false; this.body.vx = 0; this._flash = 0.15; this.cracked = Math.max(this.cracked, 1.2); this._setState('recover', 1.0); this.emit('effect', 'parry', [this.body.cx + this.facing * 24, this.body.cy - 10], this.facing); this.emit('parried_by_player'); return true; }

  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt); this.cracked = Math.max(0, this.cracked - dt); this._rang = Math.max(0, this._rang - dt);
    if (this.state === 'dead') return;
    switch (this.state) {
      case 'patrol':
        if (!this.aiEnabled) { b.vx = 0; break; }
        if (p && p.health > 0 && (p.x - b.cx) * this.facing > 0 && Math.abs(p.x - b.cx) <= this.sight && Math.abs(p.y - b.cy) <= 60) { b.vx = 0; this._setState('wind', this.windDuration); break; }
        if (b.cx <= this.patrolLeft + 1) this.facing = 1; else if (b.cx >= this.patrolRight - 1) this.facing = -1;
        b.vx = this.facing * this.patrolSpeed;
        break;
      case 'wind':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this._setState('charge', this.chargeDuration); this._hitDone = false; this.emit('effect', 'step_ash', [b.cx, b.cy + 28], this.facing); }
        break;
      case 'charge':
        this._stateRemaining -= dt; b.vx = this.facing * this.chargeSpeed;
        if (!this._hitDone && p && p.health > 0 && (p.x - b.cx) * this.facing >= -10 && Math.abs(p.x - b.cx) <= 40 && Math.abs(p.y - b.cy) <= 56) { this._hitDone = true; p.receiveDamage(1, [b.cx, b.cy]); }
        if (this._stateRemaining <= 0 || b.onWall) { b.vx = 0; this._setState('recover', this.recoverDuration); }
        break;
      case 'recover':
        b.vx = moveToward(b.vx, 0, 800 * dt); this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('patrol');
        break;
      case 'hurt':
        b.vx = moveToward(b.vx, 0, 700 * dt); this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('patrol');
        break;
    }
    if (!b.onFloor) b.vy = Math.min(b.vy + GRAVITY * dt, 900);
    b.moveAndSlide(this.world, dt);
    b.cx = clamp(b.cx, this.patrolLeft, this.patrolRight);
  }

  /** @param {'chant'|'finisher'|'pogo'|'guardbreak'|'slide'|undefined} kind */
  receiveHit(damage, source, kind) {
    if (this.health <= 0 || damage <= 0) return false;
    const frontal = (source[0] - this.body.cx) * this.facing >= 0;
    const open = this.cracked > 0 || !frontal || kind === 'slide' || kind === 'chant';
    if (kind === 'guardbreak' && frontal && this.cracked <= 0) {
      this.cracked = this.crackDuration; this._flash = 0.15;
      if (!this.superArmor) { this.body.vx = -this.facing * 120; this._setState('hurt', 0.5); } // with super armor the plate opens but its charge goes on
      this.emit('effect', 'glass_shatter', [this.body.cx + this.facing * 20, this.body.cy - 20], this.facing); this.emit('cracked');
      return true; // the break opens him; the damage comes with the next blows
    }
    if (!open) { this._rang = 0.25; this.emit('effect', 'parry', [this.body.cx + this.facing * 26, this.body.cy - 12], this.facing); this.emit('parried'); return false; }
    this.health = Math.max(0, this.health - damage); this.hitCount++; this._flash = 0.1;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy - 8], source[0] <= this.body.cx ? 1 : -1); this.emit('damaged', this.health);
    if (this.health === 0) { this.body.vx = 0; this._setState('dead'); this.body.layer = 0; this.body.enabled = false; this.emit('effect', 'enemy_death', [this.body.cx, this.body.cy + 12], 0); this.emit('defeated'); }
    else if (this.state !== 'charge' && !this.superArmor) { this.body.vx = (source[0] <= this.body.cx ? 1 : -1) * 90; this._setState('hurt', 0.25); } // super armor (story regions): the blow lands, the enemy does not flinch
    return true;
  }
  resetEnemy() { const b = this.body; b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.vx = 0; b.vy = 0; b.enabled = true; b.layer = LAYER.TARGETS; this.health = this.healthMax; this.hitCount = 0; this.cracked = 0; this.facing = -1; this._setState('patrol'); this.emit('damaged', this.health); }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() { return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, cracked: this.cracked > 0, rang: this._rang > 0, walking: clamp(Math.abs(this.body.vx) / this.patrolSpeed, 0, 1), tell: this.state === 'wind' ? clamp(1 - this._stateRemaining / this.windDuration, 0, 1) : 0, health: this.health }; }
}
