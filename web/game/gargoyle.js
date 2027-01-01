// The Glass Gargoyle: a reading-room statue of volcanic glass the silk woke. It perches on a
// shelf end and never moves. When the Shard comes into its sight it screeches (a long
// telegraph) and spits a fan of three glass shards, then rests with its jaw open. Being
// glass, it fears sound: a plain chant deals two, a charged chant shatters it outright; the
// blade chips it one by one, and a swing at the end of the screech freezes it.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp } from '../../engine/core/geom.js';

export class GlassGargoyle extends Emitter {
  /** @param {{x:number, y:number, facing?:number, health?:number, sight?:number}} d  y = body centre (perched) */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'GlassGargoyle'; this.type = 'gargoyle'; this.groups = new Set();
    this.spawnPosition = [d.x, d.y]; this.homeFacing = d.facing ?? -1;
    this.body = world.addBody(new Body(d.x, d.y, 44, 44, { layer: LAYER.TARGETS, mask: 0, owner: this, name: 'GlassGargoyle' }));
    this.healthMax = d.health ?? 4; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.sight = d.sight ?? 320; this.screechDuration = 0.55; this.restDuration = 1.6; this.shardSpeed = 300;
    this.state = 'perch'; this.facing = this.homeFacing; this._clock = 0; this._stateRemaining = 0; this._flash = 0; this._cracks = 0;
    this.spawnProjectile = () => {}; this.findPlayer = () => null;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: 0, y: 0 }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get parryWindow() { return this.state === 'screech' && this._stateRemaining <= 0.2; }
  parry() { if (!this.parryWindow) return false; this._flash = 0.15; this._setState('stun', 1.2); this.emit('effect', 'parry', [this.body.cx + this.facing * 20, this.body.cy - 8], this.facing); this.emit('parried_by_player'); return true; }

  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt);
    if (this.state === 'dead') return;
    const sees = this.aiEnabled && p && p.health > 0 && Math.abs(p.x - b.cx) < this.sight && p.y > b.cy - 120 && p.y < b.cy + 320 && !this.world.segmentBlocked(b.cx + this.facing * 24, b.cy, p.x, p.y, LAYER.WORLD); // sight from the snout, clear of the wall it perches on
    switch (this.state) {
      case 'perch':
        if (sees) { this.facing = p.x >= b.cx ? 1 : -1; this._setState('screech', this.screechDuration); this.emit('effect', 'screech', [b.cx, b.cy - 10], this.facing); }
        break;
      case 'screech':
        this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) {
          const tx = p ? p.x : b.cx + this.facing * 200, ty = p ? p.y : b.cy + 100, base = Math.atan2(ty - b.cy, tx - b.cx);
          for (const spread of [-0.22, 0, 0.22]) this.spawnProjectile({ kind: 'shard', x: b.cx + this.facing * 18, y: b.cy - 4, vx: Math.cos(base + spread) * this.shardSpeed, vy: Math.sin(base + spread) * this.shardSpeed, gravity: 0, life: 1.4, radius: 6, damage: 1, owner: this });
          this.emit('effect', 'shard', [b.cx + this.facing * 18, b.cy - 4], this.facing);
          this._setState('rest', this.restDuration);
        }
        break;
      case 'rest': case 'stun':
        this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('perch');
        break;
    }
  }

  /** @param {'chant'|'finisher'|'pogo'|undefined} kind */
  receiveHit(damage, source, kind) {
    if (this.health <= 0 || damage <= 0) return false;
    let dealt = damage;
    if (kind === 'chant') dealt = damage >= 2 ? this.health : damage + 1; // sound: a charged wave shatters it whole
    this.health = Math.max(0, this.health - dealt); this.hitCount++; this._flash = 0.1; this._cracks = Math.min(3, this._cracks + 1);
    this.emit('effect', 'glass_crack', [this.body.cx, this.body.cy - 8], source[0] <= this.body.cx ? 1 : -1); this.emit('damaged', this.health);
    if (this.health === 0) { this._setState('dead'); this.body.enabled = false; this.body.layer = 0; this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy], 0); this.emit('defeated'); }
    return true;
  }
  resetEnemy() { const b = this.body; b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.enabled = true; b.layer = LAYER.TARGETS; this.health = this.healthMax; this.hitCount = 0; this._cracks = 0; this.facing = this.homeFacing; this._setState('perch'); this.emit('damaged', this.health); }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() { return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, cracks: this._cracks, tell: this.state === 'screech' ? clamp(1 - this._stateRemaining / this.screechDuration, 0, 1) : 0, health: this.health }; }
}
