// The Lamp Moth: a pale moth the size of a cat, drawn to the gold lamps that no longer burn.
// It drifts in a slow figure of eight around its lamp. When the Shard comes close beneath it,
// it lifts for a breath, then dives in a straight line at where the Shard stood, bites once,
// and flutters back to the lamp. Two hits kill it. The crypts' first airborne enemy: it
// teaches striking upward and stepping out of a telegraphed line.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { moveToward } from '../../engine/core/geom.js';

export class LampMoth extends Emitter {
  /** @param {{x:number, y:number, health?:number, sight?:number}} d  (x, y) = the lamp it circles */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'LampMoth'; this.type = 'moth'; this.groups = new Set();
    this.home = [d.x, d.y]; this.spawnPosition = [d.x, d.y];
    this.body = world.addBody(new Body(d.x, d.y, 26, 18, { layer: LAYER.TARGETS, mask: 0, owner: this, name: 'LampMoth' }));
    this.healthMax = d.health ?? 2; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.sight = d.sight ?? 230; this.diveSpeed = 320; this.returnSpeed = 150; this.aimDuration = 0.35; this.diveDuration = 0.6;
    this.state = 'drift'; this.facing = 1; this._clock = 0; this._stateRemaining = 0; this._dive = [0, 0]; this._knock = 0; this._flash = 0; this._bit = false; this._rest = 0;
    this.findPlayer = () => null;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }

  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt); this._rest = Math.max(0, this._rest - dt);
    if (this.state === 'dead') return;
    if (this.state === 'hurt') {
      this._stateRemaining -= dt; b.cx += this._knock * dt; this._knock = moveToward(this._knock, 0, 600 * dt);
      if (this._stateRemaining <= 0) this._setState('return');
      return;
    }
    if (this.state === 'drift') {
      const t = this._clock * 1.6, tx = this.home[0] + Math.sin(t) * 46, ty = this.home[1] + Math.sin(t * 2) * 14;
      b.cx = moveToward(b.cx, tx, 160 * dt); b.cy = moveToward(b.cy, ty, 120 * dt);
      if (Math.abs(tx - b.cx) > 1) this.facing = tx >= b.cx ? 1 : -1;
      if (this.aiEnabled && this._rest <= 0 && p && p.health > 0 && Math.abs(p.x - b.cx) < this.sight && p.y > b.cy - 40 && p.y - b.cy < 260) {
        this.facing = p.x >= b.cx ? 1 : -1; this._setState('aim', this.aimDuration); this.emit('effect', 'silk', [b.cx, b.cy], this.facing);
      }
    } else if (this.state === 'aim') {
      this._stateRemaining -= dt; b.cy -= 24 * dt;
      if (this._stateRemaining <= 0) {
        const dx = p ? p.x - b.cx : this.facing * 100, dy = p ? p.y - b.cy : 100, len = Math.hypot(dx, dy) || 1;
        this._dive = [dx / len * this.diveSpeed, dy / len * this.diveSpeed]; this._bit = false; this.facing = dx >= 0 ? 1 : -1;
        this._setState('dive', this.diveDuration);
      }
    } else if (this.state === 'dive') {
      this._stateRemaining -= dt;
      const nx = b.cx + this._dive[0] * dt, ny = b.cy + this._dive[1] * dt;
      if (this.world.solidsFor(LAYER.WORLD).some((s) => s.enabled && Math.abs(s.cx - nx) < s.hw + b.hw && Math.abs(s.cy - ny) < s.hh + b.hh)) { this._setState('return'); this.emit('effect', 'step', [b.cx, b.cy + 9], 0); }
      else { b.cx = nx; b.cy = ny; }
      if (!this._bit && p && p.health > 0 && Math.abs(p.x - b.cx) < 24 && Math.abs(p.y - b.cy) < 34) { this._bit = true; p.receiveDamage(1, [b.cx, b.cy]); this.emit('effect', 'bite', [p.x, p.y - 10], this.facing); }
      if (this._stateRemaining <= 0 || b.cy > this.home[1] + 320) this._setState('return');
    } else if (this.state === 'return') {
      b.cx = moveToward(b.cx, this.home[0], this.returnSpeed * dt); b.cy = moveToward(b.cy, this.home[1], this.returnSpeed * dt);
      if (Math.abs(this.home[0] - b.cx) > 1) this.facing = this.home[0] >= b.cx ? 1 : -1;
      if (Math.abs(b.cx - this.home[0]) < 2 && Math.abs(b.cy - this.home[1]) < 2) { this._rest = 1.2; this._setState('drift'); }
    }
    b.vx = 0; b.vy = 0;
  }

  /** @param {'chant'|undefined} kind */
  /** Clock parry: the breath before the dive. It is batted back toward its lamp. */
  get parryWindow() { return this.state === 'aim' && this._stateRemaining <= 0.2; }
  parry(by) {
    if (!this.parryWindow) return false;
    this._knock = (by && by.x > this.body.cx ? -1 : 1) * 240; this._flash = 0.15; this._setState('hurt', 0.6);
    this.emit('effect', 'parry', [this.body.cx, this.body.cy], 0); this.emit('parried_by_player');
    return true;
  }

  receiveHit(damage, source, kind) {
    if (this.health <= 0 || damage <= 0) return false;
    this.health = Math.max(0, this.health - damage); this.hitCount++; this._flash = 0.1;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy], source[0] <= this.body.cx ? 1 : -1);
    this.emit('damaged', this.health);
    if (this.health === 0) {
      this._setState('dead'); this.body.enabled = false; this.body.layer = 0;
      this.emit('effect', 'enemy_death', [this.body.cx, this.body.cy], 0); this.emit('defeated');
    } else if (!this.superArmor || (kind === 'chant' && !['aim', 'dive'].includes(this.state))) { this._knock = (source[0] <= this.body.cx ? 1 : -1) * (kind === 'chant' ? 320 : 220); this._setState('hurt', 0.25); } // the chant knocks it aside, but never out of a dive it began // a blade no longer knocks it off its dive; the chant's wave still does
    return true;
  }

  resetEnemy() {
    const b = this.body; b.cx = this.home[0]; b.cy = this.home[1]; b.enabled = true; b.layer = LAYER.TARGETS;
    this.health = this.healthMax; this.hitCount = 0; this._knock = 0; this._rest = 0; this._setState('drift'); this.emit('damaged', this.health);
  }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() {
    return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, health: this.health,
      aim: this.state === 'aim' ? 1 - this._stateRemaining / this.aimDuration : 0, dive: this.state === 'dive' ? this._dive : null };
  }
}
