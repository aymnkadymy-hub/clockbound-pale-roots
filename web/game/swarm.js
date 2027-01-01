// Two enemy kinds the story lacked: a swarm and a support.
//   Tick Mites: tiny brass clock-bugs of the Clockworks. They sleep in a cluster, scuttle at
//   the Shard when it comes near, bite, and die in one blow, bursting into sparks that kill
//   the mites beside them (a chain). Threat by numbers, not by hit points.
//   The Silk Nurse: a veiled figure of the Metropolis who keeps away from the Shard and mends
//   the wounded hollow things around her with silk (one health every few seconds). Kill her
//   first, or every fight drags; she flees, so she must be cornered, dashed to, or chanted at.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, moveToward } from '../../engine/core/geom.js';

const GRAVITY = 1500;

export class TickMite extends Emitter {
  /** @param {{x:number, y:number, sight?:number}} d */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'TickMite'; this.type = 'mite'; this.groups = new Set();
    this.body = world.addBody(new Body(d.x, d.y, 18, 14, { layer: LAYER.TARGETS, mask: LAYER.WORLD, owner: this, name: 'TickMite' }));
    this.spawnPosition = [d.x, d.y]; this.healthMax = 1; this.health = 1; this.hitCount = 0; this.aiEnabled = true;
    this.sight = d.sight ?? 240; this.speed = 170; this.biteEvery = 0.7; this.state = 'sleep'; this.facing = -1; this._clock = 0; this._bite = 0; this._flash = 0; this._hop = 0;
    this.findPlayer = () => null; this.others = () => [];
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt); this._bite = Math.max(0, this._bite - dt);
    if (this.state === 'dead') return;
    const sees = this.aiEnabled && p && p.health > 0 && Math.abs(p.x - b.cx) < this.sight && Math.abs(p.y - b.cy) < 120;
    if (this.state === 'sleep') { b.vx = 0; if (sees) { this.state = 'chase'; this.emit('state_changed', 'chase'); this.emit('effect', 'tick', [b.cx, b.cy], 0); } }
    else if (this.state === 'chase') {
      if (!sees) { b.vx = moveToward(b.vx, 0, 900 * dt); if (Math.abs(b.vx) < 1 && this._clock % 1 < dt) { this.state = 'sleep'; this.emit('state_changed', 'sleep'); } }
      else {
        this.facing = p.x >= b.cx ? 1 : -1; b.vx = this.facing * this.speed;
        if (b.onFloor && b.onWall) b.vy = -380; // hops over a step
        if (this._bite <= 0 && Math.abs(p.x - b.cx) < 20 && Math.abs(p.y - b.cy) < 40) { this._bite = this.biteEvery; this._hop = 0.15; b.vy = -200; p.receiveDamage(1, [b.cx, b.cy]); this.emit('effect', 'bite', [p.x, p.y], this.facing); }
      }
    }
    if (!b.onFloor) b.vy = Math.min(b.vy + GRAVITY * dt, 900);
    b.moveAndSlide(this.world, dt);
  }
  receiveHit(damage, source) {
    if (this.health <= 0 || damage <= 0) return false;
    this.health = 0; this.hitCount++; this.state = 'dead'; this.body.enabled = false; this.body.layer = 0; this.body.vx = 0;
    this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy], 0); this.emit('damaged', 0); this.emit('defeated');
    // the burst takes the mites beside it with it (chained through the scene's list)
    for (const o of this.others()) if (o !== this && o.type === 'mite' && o.health > 0 && Math.abs(o.x - this.body.cx) < 44 && Math.abs(o.y - this.body.cy) < 30) o.receiveHit(1, [this.body.cx, this.body.cy]);
    return true;
  }
  resetEnemy() { const b = this.body; b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.vx = 0; b.vy = 0; b.enabled = true; b.layer = LAYER.TARGETS; this.health = 1; this.hitCount = 0; this.state = 'sleep'; this.emit('damaged', 1); }
  pose() { return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, running: clamp(Math.abs(this.body.vx) / this.speed, 0, 1) }; }
}

export class SilkNurse extends Emitter {
  /** @param {{x:number, y:number, patrolLeft?:number, patrolRight?:number, health?:number}} d */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'SilkNurse'; this.type = 'nurse'; this.groups = new Set();
    this.body = world.addBody(new Body(d.x, d.y, 30, 60, { layer: LAYER.TARGETS, mask: LAYER.WORLD, owner: this, name: 'SilkNurse' }));
    this.spawnPosition = [d.x, d.y]; this.patrolLeft = d.patrolLeft ?? d.x - 300; this.patrolRight = d.patrolRight ?? d.x + 300;
    this.healthMax = d.health ?? 2; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.fleeDistance = 190; this.fleeSpeed = 150; this.mendEvery = 3.0; this.mendRange = 320; this.state = 'drift'; this.facing = -1; this._clock = 0; this._mend = 1.5; this._flash = 0; this._hurt = 0; this.mended = 0; this.mendTarget = null;
    this.findPlayer = () => null; this.others = () => [];
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt); this._mend = Math.max(0, this._mend - dt); this._hurt = Math.max(0, this._hurt - dt);
    if (this.state === 'dead') return;
    if (this._hurt > 0) { b.vx = moveToward(b.vx, 0, 700 * dt); }
    else if (!this.aiEnabled) b.vx = 0;
    else {
      const near = p && p.health > 0 && Math.abs(p.x - b.cx) < this.fleeDistance && Math.abs(p.y - b.cy) < 90;
      if (near) { this.state = 'flee'; const away = p.x < b.cx ? 1 : -1; b.vx = away * this.fleeSpeed; this.facing = -away; } // she backs away, watching
      else { this.state = 'drift'; b.vx = moveToward(b.vx, 0, 600 * dt); if (p && Math.abs(p.x - b.cx) > 6) this.facing = p.x >= b.cx ? 1 : -1; }
      if (this._mend <= 0) {
        const wounded = this.others().filter((o) => o !== this && o.health > 0 && o.healthMax && o.health < o.healthMax && !['boss'].some((g) => o.groups?.has(g)) && Math.abs(o.x - b.cx) < this.mendRange && Math.abs(o.y - b.cy) < 200).sort((a, c) => Math.abs(a.x - b.cx) - Math.abs(c.x - b.cx))[0];
        if (wounded) { wounded.health = Math.min(wounded.healthMax, wounded.health + 1); wounded.emit?.('damaged', wounded.health); this.mended++; this.mendTarget = wounded; this._mend = this.mendEvery; this.emit('effect', 'silk', [wounded.x, wounded.y - 20], 0); this.emit('mended', wounded); }
        else this._mend = 0.5;
      }
    }
    if (!b.onFloor) b.vy = Math.min(b.vy + GRAVITY * dt, 900);
    b.moveAndSlide(this.world, dt);
    b.cx = clamp(b.cx, this.patrolLeft, this.patrolRight);
  }
  receiveHit(damage, source) {
    if (this.health <= 0 || damage <= 0) return false;
    this.health = Math.max(0, this.health - damage); this.hitCount++; this._flash = 0.1;
    if (!this.superArmor) { this.body.vx = (source[0] <= this.body.cx ? 1 : -1) * 160; this._hurt = 0.3; } // super armor (story regions): the blow lands, the enemy does not flinch
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy - 10], source[0] <= this.body.cx ? 1 : -1); this.emit('damaged', this.health);
    if (this.health === 0) { this.state = 'dead'; this.body.enabled = false; this.body.layer = 0; this.emit('effect', 'weaver_death', [this.body.cx, this.body.cy], 0); this.emit('defeated'); }
    return true;
  }
  resetEnemy() { const b = this.body; b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.vx = 0; b.vy = 0; b.enabled = true; b.layer = LAYER.TARGETS; this.health = this.healthMax; this.hitCount = 0; this.state = 'drift'; this._mend = 1.5; this.mended = 0; this.emit('damaged', this.health); }
  pose() { return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, mending: this._mend > this.mendEvery - 0.4, mendX: this.mendTarget ? this.mendTarget.x - this.body.cx : null, mendY: this.mendTarget ? this.mendTarget.y - this.body.cy : null, moving: clamp(Math.abs(this.body.vx) / this.fleeSpeed, 0, 1) }; }
}
