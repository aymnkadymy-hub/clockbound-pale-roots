// Hollowed Aristocrat (STORY.md): tall, thin, in torn finery, carries a glass umbrella.
// Frontal blade hits are PARRIED with the umbrella and answered by a riposte; the dash lets
// the Shard pass behind and stab the back for double damage. Turning takes time.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, moveToward } from '../../engine/core/geom.js';

const GRAVITY = 1500, REACH = 72, HEIGHT = 50;

export class Aristocrat extends Emitter {
  constructor(world, x, y, { patrolLeft = x - 200, patrolRight = x + 200, health = 5 } = {}) {
    super();
    this.world = world; this.type = 'aristocrat'; this.name = 'Aristocrat';
    this.groups = new Set(['attack_targets', 'enemies']);
    this.body = world.addBody(new Body(x, y, 30, 84, { layer: LAYER.TARGETS, mask: LAYER.WORLD, owner: this, name: 'Aristocrat' }));
    this.healthMax = health; this.health = health; this.hitCount = 0; this.aiEnabled = true;
    this.patrolLeft = patrolLeft; this.patrolRight = patrolRight;
    this.patrolSpeed = 45; this.chaseSpeed = 70; this.detectionDistance = 260; this.turnDuration = 0.45;
    this.state = 'patrol'; this.facing = -1; this.spawnPosition = [x, y];
    this._player = null; this._stateRemaining = 0; this._attackFacing = -1; this._swingConnected = false;
    this._wantFacing = -1; this._turnRemaining = 0; this._flashRemaining = 0; this._hurtRemaining = 0; this._clock = 0; this._parryFlash = 0;
    this.findPlayer = () => null;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }

  step(dt) {
    const b = this.body;
    this._clock += dt;
    this._flashRemaining = Math.max(0, this._flashRemaining - dt);
    this._parryFlash = Math.max(0, this._parryFlash - dt); this._thrustCooldown = Math.max(0, (this._thrustCooldown ?? 0) - dt); this._umbrellaDown = Math.max(0, (this._umbrellaDown ?? 0) - dt);
    if (this.state === 'dead') return;
    if (!b.onFloor) b.vy = Math.min(b.vy + GRAVITY * dt, 900); else b.vy = 0;
    if (this.state === 'hurt') {
      this._hurtRemaining = Math.max(0, this._hurtRemaining - dt);
      b.vx = moveToward(b.vx, 0, 600 * dt);
      if (this._hurtRemaining <= 0) this._setState('patrol');
    } else if (!this.aiEnabled) { b.vx = 0; this._setState('patrol'); }
    else this._updateAi(dt);
    b.moveAndSlide(this.world, dt);
    b.cx = clamp(b.cx, this.patrolLeft, this.patrolRight);
  }

  /** Facing changes only after a deliberate turn; attacks lock the facing. */
  _turnToward(want, dt) {
    if (want === this.facing) { this._turnRemaining = 0; this._wantFacing = want; return; }
    if (this._wantFacing !== want) { this._wantFacing = want; this._turnRemaining = this.turnDuration; }
    this._turnRemaining -= dt;
    if (this._turnRemaining <= 0) { this.facing = want; this._turnRemaining = 0; }
  }

  _updateAi(dt) {
    const b = this.body, p = this._playerAlive() ? this._player : null;
    switch (this.state) {
      case 'windup': case 'riposte':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this._swingConnected = false; this._setState('strike', 0.12); this._tryStrike(); }
        break;
      case 'strike':
        b.vx = 0; this._tryStrike(); this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('recover', 0.7);
        break;
      case 'recover':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('patrol');
        break;
      case 'thrust_wind': // draws back on its heel: the tell
        b.vx = -this.facing * 30; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this._swingConnected = false; this._setState('thrust', 0.24); this.emit('effect', 'dash_start', [b.cx, b.cy], this.facing); }
        break;
      case 'thrust':
        b.vx = this.facing * 520; this._tryStrike(); this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { b.vx = 0; this._thrustCooldown = 2.4; this._setState('recover', 0.6); }
        break;
      default: {
        if (p) {
          const dx = p.x - b.cx, dy = p.y - b.cy;
          const inside = p.x >= this.patrolLeft - 40 && p.x <= this.patrolRight + 40;
          if (inside && Math.abs(dx) <= this.detectionDistance && Math.abs(dy) <= 90 && this._hasLineOfSight()) {
            this._turnToward(dx >= 0 ? 1 : -1, dt);
            if (this.facing !== this._wantFacing) { b.vx = 0; this._setState('turning'); return; } // exposed back
            if (Math.abs(dx) <= 70 && Math.abs(dy) <= HEIGHT) { this._attackFacing = this.facing; b.vx = 0; this._setState('windup', 0.5); return; }
            if (this.thrust && this._thrustCooldown <= 0 && Math.abs(dx) > 110 && Math.abs(dx) < 240 && Math.abs(dy) <= HEIGHT) { this._attackFacing = this.facing; b.vx = 0; this._setState('thrust_wind', 0.45); return; } // a tuned noble lunges from mid range
            this._setState('chase'); b.vx = this.facing * this.chaseSpeed; return;
          }
        }
        this._setState('patrol');
        if (b.cx <= this.patrolLeft + 1) this._turnToward(1, dt); else if (b.cx >= this.patrolRight - 1) this._turnToward(-1, dt);
        b.vx = this.facing === this._wantFacing ? this.facing * this.patrolSpeed : 0;
      }
    }
  }

  _playerAlive() {
    if (!this._player) this._player = this.findPlayer();
    return !!this._player && this._player.health > 0;
  }
  _hasLineOfSight() { return !!this._player && !this.world.segmentBlocked(this.body.cx, this.body.cy, this._player.x, this._player.y, LAYER.WORLD); }

  _tryStrike() {
    if (this._swingConnected || !this._playerAlive()) return;
    const dx = this._player.x - this.body.cx, dy = this._player.y - this.body.cy;
    if (Math.abs(dx) > REACH || Math.abs(dy) > HEIGHT || dx * this._attackFacing < 0 || !this._hasLineOfSight()) return;
    this._swingConnected = true;
    this._player.receiveDamage(1, [this.body.cx, this.body.cy]);
  }

  /** Frontal hits are parried (returns false) and answered; hits from behind count double. */
  /** Clock parry: the instant before his strike or riposte. Frozen, his front is open for once. */
  get parryWindow() { return (this.state === 'windup' && this._stateRemaining <= 0.2) || (this.state === 'riposte' && this._stateRemaining <= 0.15); }
  parry() {
    if (!this.parryWindow) return false;
    this.body.vx = -this.facing * 40; this._flashRemaining = 0.15; this._hurtRemaining = 0.9; this._setState('hurt');
    this.emit('effect', 'parry', [this.body.cx + this.facing * 22, this.body.cy - 10], this.facing); this.emit('parried_by_player');
    return true;
  }

  receiveHit(damage, source, kind) {
    if (this.health <= 0 || damage <= 0) return false;
    const fromAbove = source[1] < this.body.cy - 50; // a down-thrust lands on the hat, not the umbrella
    if (kind === 'guardbreak' && (source[0] - this.body.cx) * this.facing >= 0 && this.state !== 'hurt' && !(this._umbrellaDown > 0)) {
      // the guard break knocks the umbrella aside: he reels, open from the front for a moment; with super armor
      // (story regions) only the umbrella goes: he is open, but whatever he was doing goes on
      this._flashRemaining = 0.15;
      if (this.superArmor) this._umbrellaDown = 0.9; else { this._hurtRemaining = 0.9; this.body.vx = -this.facing * 120; this._setState('hurt'); }
      this.emit('effect', 'glass_shatter', [this.body.cx + this.facing * 22, this.body.cy - 10], this.facing); this.emit('umbrella_broken');
    }
    const frontal = (source[0] - this.body.cx) * this.facing >= 0 && !fromAbove;
    if (frontal && this.state !== 'hurt' && !(this._umbrellaDown > 0)) {
      this._parryFlash = 0.3;
      this.emit('effect', 'parry', [this.body.cx + this.facing * 22, this.body.cy - 10], this.facing);
      this.emit('parried');
      if (this.state !== 'strike' && this.state !== 'riposte') { this._attackFacing = this.facing; this.body.vx = 0; this._setState('riposte', 0.25); }
      return false;
    }
    const dealt = frontal ? damage : damage * 2;
    this.health = Math.max(0, this.health - dealt);
    this.hitCount++;
    this._flashRemaining = 0.1;
    const away = source[0] <= this.body.cx ? 1 : -1;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy - 10], away);
    if (this.health === 0) {
      this.body.vx = 0; this._setState('dead'); this.body.layer = 0; this.body.enabled = false;
      this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy], away);
      this.emit('damaged', this.health); this.emit('defeated');
    } else {
      if (!this.superArmor) { this.body.vx = away * 100; this._hurtRemaining = 0.25; this._setState('hurt'); } // super armor: no flinch
      this._wantFacing = -away; this._turnRemaining = this.turnDuration; // he will turn toward the attacker
      this.emit('damaged', this.health);
    }
    return true;
  }

  resetEnemy() {
    const b = this.body; this._thrustCooldown = 0;
    this.health = this.healthMax; this.hitCount = 0; b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.vx = 0; b.vy = 0;
    this.facing = -1; this._wantFacing = -1; this._turnRemaining = 0; this._attackFacing = -1; this._flashRemaining = 0; this._hurtRemaining = 0; this._parryFlash = 0; this._umbrellaDown = 0; this._swingConnected = false;
    b.layer = LAYER.TARGETS; b.enabled = true;
    this._setState('patrol'); this.emit('damaged', this.health);
  }

  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }

  pose() {
    const tell = (this.state === 'windup' || this.state === 'riposte') ? clamp(1 - this._stateRemaining / (this.state === 'windup' ? 0.5 : 0.25), 0, 1) : this.state === 'thrust_wind' ? clamp(1 - this._stateRemaining / 0.45, 0, 1) : 0;
    return { state: this.state === 'thrust_wind' ? 'windup' : this.state === 'thrust' ? 'strike' : this.state, clock: this._clock, facing: this.facing, flash: this._flashRemaining > 0, tell, parry: this._parryFlash > 0,
      walking: clamp(Math.abs(this.body.vx) / this.chaseSpeed, 0, 1), turning: this.facing !== this._wantFacing ? clamp(1 - this._turnRemaining / this.turnDuration, 0, 1) : 0, umbrellaDown: this._umbrellaDown > 0 };
  }
}
