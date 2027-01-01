// Woven Husk: port of scripts/enemies/woven_husk.gd (AI, states, damage, visual spring).
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, moveToward } from '../../engine/core/geom.js';

const GRAVITY = 1500, ATTACK_REACH = 78, ATTACK_HEIGHT = 48;

export class WovenHusk extends Emitter {
  constructor(world, x, y, { patrolLeft = 1750, patrolRight = 2120 } = {}) {
    super();
    this.world = world;
    this.groups = new Set(['attack_targets', 'enemies']);
    this.body = world.addBody(new Body(x, y, 32, 60, { layer: LAYER.TARGETS, mask: LAYER.WORLD, owner: this, name: 'WovenHusk' }));
    this.healthMax = 6; this.aiEnabled = true;
    this.patrolLeft = patrolLeft; this.patrolRight = patrolRight;
    this.patrolSpeed = 34; this.chaseSpeed = 68; this.detectionDistance = 240;
    this.windupDuration = 0.80; this.strikeDuration = 0.12; this.recoverDuration = 0.80;
    this.minWindup = 0.65; this.minRecover = 0.65; // the Godot floors; the story regions lower them (web/game/difficulty.js)
    this.health = 6; this.hitCount = 0; this.state = 'patrol'; this.facing = -1;
    this.spawnPosition = [x, y];
    this._player = null; this._stateRemaining = 0; this._attackFacing = -1; this._swingConnected = false;
    this._visualClock = 0; this._flashRemaining = 0; this._hurtRemaining = 0;
    this._recoilOffset = 0; this._recoilVelocity = 0; this._impactHold = 0;
    this.findPlayer = () => null; // set by the scene: returns the player entity (group "player")
  }

  get x() { return this.body.cx; } get y() { return this.body.cy; }
  get position() { return [this.body.cx, this.body.cy]; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  set velocity(v) { this.body.vx = v.x; this.body.vy = v.y; }

  step(dt) {
    const b = this.body;
    this._impactHold = Math.max(0, this._impactHold - dt);
    if (this._impactHold <= 0) this._visualClock += dt;
    const spring = 24, c = this._recoilVelocity + spring * this._recoilOffset, decay = Math.exp(-spring * dt);
    this._recoilOffset = (this._recoilOffset + c * dt) * decay;
    this._recoilVelocity = (this._recoilVelocity - spring * c * dt) * decay;
    this._flashRemaining = Math.max(0, this._flashRemaining - dt);
    if (this.state === 'dead') return;
    if (!b.onFloor) b.vy = Math.min(b.vy + GRAVITY * dt, 900); else b.vy = 0;
    if (this.state === 'hurt') {
      this._hurtRemaining = Math.max(0, this._hurtRemaining - dt);
      b.vx = moveToward(b.vx, 0, 520 * dt);
      if (this._hurtRemaining <= 0) this._setState('recover', 0.32);
    } else if (!this.aiEnabled) { b.vx = 0; this._setState('patrol'); }
    else this._updateAi(dt);
    b.moveAndSlide(this.world, dt);
    b.cx = clamp(b.cx, this.patrolLeft, this.patrolRight);
  }

  _updateAi(dt) {
    const b = this.body;
    switch (this.state) {
      case 'windup':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this._swingConnected = false; this._setState('strike', clamp(this.strikeDuration, 0.06, 0.14)); this._tryStrike(); }
        break;
      case 'strike':
        b.vx = 0; this._tryStrike(); this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) {
          // a tuned husk chains a second blow while the Shard is still close: a short wind-up first, still a tell, still parryable
          const p = this._playerIsAlive() ? this._player : null;
          if (this.combo && !this._second && p && Math.abs(p.x - b.cx) <= 96 && Math.abs(p.y - b.cy) <= ATTACK_HEIGHT) {
            this._second = true; this.facing = p.x >= b.cx ? 1 : -1; this._attackFacing = this.facing; this._swingConnected = false;
            this._setState('windup', Math.max(0.3, this.windupDuration * 0.5)); this.emit('combo');
          } else { this._second = false; this._setState('recover', Math.max(this.recoverDuration, this.minRecover)); }
        }
        break;
      case 'recover':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('patrol');
        break;
      default: this._updateNavigation();
    }
  }

  _updateNavigation() {
    const b = this.body;
    if (this._playerIsAlive()) {
      const p = this._player;
      const ox = p.x - b.cx, oy = p.y - b.cy;
      const insideArena = p.x >= this.patrolLeft - 40 && p.x <= this.patrolRight + 40;
      if (insideArena && Math.abs(ox) <= this.detectionDistance && Math.abs(oy) <= 80 && this._hasLineOfSight()) {
        if (Math.abs(ox) > 2) this.facing = ox > 0 ? 1 : -1;
        if (Math.abs(ox) <= 72 && Math.abs(oy) <= ATTACK_HEIGHT) {
          this._attackFacing = this.facing; this._swingConnected = false; b.vx = 0;
          this._setState('windup', Math.max(this.windupDuration, this.minWindup));
          return;
        }
        this._setState('chase');
        b.vx = this.facing * this.chaseSpeed;
        return;
      }
    }
    this._setState('patrol');
    if (b.cx <= this.patrolLeft + 1) this.facing = 1;
    else if (b.cx >= this.patrolRight - 1) this.facing = -1;
    b.vx = this.facing * this.patrolSpeed;
  }

  _playerIsAlive() {
    if (!this._player) this._player = this.findPlayer();
    return !!this._player && typeof this._player.receiveDamage === 'function' && this._player.health > 0;
  }

  _hasLineOfSight() {
    if (!this._player) return false;
    return !this.world.segmentBlocked(this.body.cx, this.body.cy, this._player.x, this._player.y, LAYER.WORLD);
  }

  _tryStrike() {
    if (this._swingConnected || !this._playerIsAlive()) return;
    const ox = this._player.x - this.body.cx, oy = this._player.y - this.body.cy;
    if (Math.abs(ox) > ATTACK_REACH || Math.abs(oy) > ATTACK_HEIGHT) return;
    if (ox * this._attackFacing < 0 || !this._hasLineOfSight()) return;
    this._swingConnected = true;
    this._player.receiveDamage(1, [this.body.cx, this.body.cy]);
  }

  /** Clock parry: the last instant of the wind-up. A parry leaves it open for a second. */
  get parryWindow() { return this.state === 'windup' && this._stateRemaining <= 0.22; }
  parry() {
    if (!this.parryWindow) return false;
    this.body.vx = 0; this._flashRemaining = 0.15; this._recoilOffset = -this.facing * 4;
    this._setState('recover', 1.0);
    this.emit('effect', 'parry', [this.body.cx + this.facing * 20, this.body.cy - 10], this.facing); this.emit('parried_by_player');
    return true;
  }

  receiveHit(damage, source) {
    if (this.health <= 0 || damage <= 0) return false;
    this.health = Math.max(0, this.health - damage);
    this.hitCount++;
    this._flashRemaining = 0.08;
    const away = source[0] <= this.body.cx ? 1 : -1;
    this._recoilOffset = away * 3.5; this._recoilVelocity = away * 70; this._impactHold = 0.045;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy - 8], away);
    if (this.health === 0) {
      this.body.vx = 0; this.body.vy = 0;
      this._setState('dead');
      this.body.layer = 0; this.body.enabled = false;
      this.emit('effect', 'enemy_death', [this.body.cx, this.body.cy + 12], away);
      this.emit('damaged', this.health);
      this.emit('defeated');
    } else {
      if (!this.superArmor) { this.body.vx = away * 115; this._hurtRemaining = 0.20; this._setState('hurt'); } // super armor (story regions): the blow lands, the enemy does not flinch
      this.emit('damaged', this.health);
    }
    return true;
  }

  resetEnemy() {
    const b = this.body;
    this.health = this.healthMax; this.hitCount = 0;
    b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.vx = 0; b.vy = 0;
    this.facing = -1; this._attackFacing = -1; this._flashRemaining = 0; this._hurtRemaining = 0;
    this._recoilOffset = 0; this._recoilVelocity = 0; this._impactHold = 0; this._swingConnected = false; this._second = false;
    b.layer = LAYER.TARGETS; b.enabled = true;
    this._setState('patrol');
    this.emit('damaged', this.health);
  }

  _setState(next, duration = 0) {
    this._stateRemaining = duration;
    if (this.state === next) return;
    this.state = next;
    this.emit('state_changed', next);
  }

  /** Pose for svg/src/husk.js */
  pose() {
    const tell = this.state === 'windup' ? clamp(1 - this._stateRemaining / Math.max(this.windupDuration, 0.65), 0, 1) : 0;
    return { state: this.state, clock: this._visualClock, walking: clamp(Math.abs(this.body.vx) / this.chaseSpeed, 0, 1),
      tell, flash: this._flashRemaining > 0, recoil: this._recoilOffset, facing: this.facing };
  }
}
