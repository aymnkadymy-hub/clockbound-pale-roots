// The Glass Garden's and the Frozen River's creatures, and the garden's queen.
//   Glass Worm: lives under the beds. A crack runs after the Shard, then it bursts up through
//     the floor and stands out of the ground for a moment (hit it then), and sinks back.
//   Vine Trap: a glass vine on a trellis. When the Shard passes under it quivers, then whips
//     down; it can be cut while it hangs, parried at the end of the quiver, slid under.
//   Frost Husk: a woven husk frozen in river ice. It thaws when the Shard lingers near (or
//     after two blows), and then it is faster than its cousins.
//   Ice Pike: a glass fish under the thin ice. It follows the Shard's shadow; when the Shard
//     stands over thin ice it leaps through, bites, and falls back. Hit it in the air.
//   Mother Weaver: the garden's queen on the conservatory roof. Phase 1 she hangs high and
//     spits fans of silk, descending to bite (open then). Phase 2 she drops to the floor,
//     crawls, lunges, and spins webs that cling. Her death frees the Silk Glide.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, moveToward } from '../../engine/core/geom.js';
import { WovenHusk } from './husk.js';

const GRAVITY = 1500;

export class GlassWorm extends Emitter {
  /** @param {{x:number, y:number, floorTop:number, left:number, right:number, health?:number}} d  y unused: it lives in the floor between left and right */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'GlassWorm'; this.type = 'worm'; this.groups = new Set();
    this.floorTop = d.floorTop; this.left = d.left; this.right = d.right; this.spawnPosition = [d.x, d.floorTop - 40];
    this.body = world.addBody(new Body(d.x, d.floorTop + 60, 36, 80, { layer: LAYER.TARGETS, mask: 0, owner: this, name: 'GlassWorm' }));
    this.body.enabled = false;
    this.healthMax = d.health ?? 3; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.sight = 320; this.trackSpeed = 150; this.crackTime = 0.5; this.burstTime = 0.22; this.outTime = 1.0; this.retreatTime = 0.3; this.cooldown = 1.4;
    this.state = 'lurk'; this.facing = 1; this._clock = 0; this._stateRemaining = 0; this._rest = 0; this._flash = 0; this._bit = false;
    this.findPlayer = () => null;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: 0, y: 0 }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get parryWindow() { return this.state === 'crack' && this._stateRemaining <= 0.2; }
  parry() { if (!this.parryWindow) return false; this._flash = 0.15; this._rest = 2.0; this._setState('lurk'); this.emit('effect', 'parry', [this.body.cx, this.floorTop - 10], 0); this.emit('parried_by_player'); return true; }
  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt); this._rest = Math.max(0, this._rest - dt);
    if (this.state === 'dead') return;
    const near = this.aiEnabled && p && p.health > 0 && Math.abs(p.x - b.cx) < this.sight && Math.abs(p.y - this.floorTop) < 120;
    switch (this.state) {
      case 'lurk':
        b.cy = this.floorTop + 60; b.enabled = false;
        if (near) { b.cx = clamp(moveToward(b.cx, p.x, this.trackSpeed * dt), this.left, this.right); this.facing = p.x >= b.cx ? 1 : -1; if (this._rest <= 0 && Math.abs(p.x - b.cx) < 26) { this._setState('crack', this.crackTime); this.emit('effect', 'burrow', [b.cx, this.floorTop], 0); } }
        break;
      case 'crack':
        this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this._setState('burst', this.burstTime); this._bit = false; b.enabled = true; this.emit('effect', 'glass_shatter', [b.cx, this.floorTop], 0); }
        break;
      case 'burst':
        this._stateRemaining -= dt; b.cy = this.floorTop + 60 - 100 * (1 - this._stateRemaining / this.burstTime);
        if (!this._bit && p && p.health > 0 && Math.abs(p.x - b.cx) < 24 && p.y + 26 > this.floorTop - 70) { this._bit = true; p.receiveDamage(1, [b.cx, this.floorTop]); }
        if (this._stateRemaining <= 0) { b.cy = this.floorTop - 40; this._setState('out', this.outTime); }
        break;
      case 'out':
        this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('retreat', this.retreatTime);
        break;
      case 'retreat':
        this._stateRemaining -= dt; b.cy = this.floorTop - 40 + 100 * (1 - this._stateRemaining / this.retreatTime);
        if (this._stateRemaining <= 0) { b.enabled = false; b.cy = this.floorTop + 60; this._rest = this.cooldown; this._setState('lurk'); }
        break;
      case 'hurt':
        this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('retreat', this.retreatTime);
        break;
    }
  }
  receiveHit(damage, source) {
    if (this.health <= 0 || damage <= 0 || !this.body.enabled) return false;
    this.health = Math.max(0, this.health - damage); this.hitCount++; this._flash = 0.1;
    this.emit('effect', 'glass_crack', [this.body.cx, this.body.cy - 10], source[0] <= this.body.cx ? 1 : -1); this.emit('damaged', this.health);
    if (this.health === 0) { this._setState('dead'); this.body.enabled = false; this.body.layer = 0; this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy], 0); this.emit('defeated'); }
    else if (!this.superArmor) this._setState('hurt', 0.2); // super armor (story regions): the blow lands, the enemy does not flinch
    return true;
  }
  resetEnemy() { const b = this.body; b.cx = this.spawnPosition[0]; b.cy = this.floorTop + 60; b.enabled = false; b.layer = LAYER.TARGETS; this.health = this.healthMax; this.hitCount = 0; this._rest = 0; this._setState('lurk'); this.emit('damaged', this.health); }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() { return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, rise: this.state === 'burst' ? 1 - this._stateRemaining / this.burstTime : this.state === 'retreat' ? this._stateRemaining / this.retreatTime : (this.state === 'out' || this.state === 'hurt') ? 1 : 0, tell: this.state === 'crack' ? 1 - this._stateRemaining / this.crackTime : 0, floorY: this.floorTop - this.body.cy, health: this.health }; }
}

export class VineTrap extends Emitter {
  /** @param {{x:number, y:number, reach?:number, health?:number}} d  y = the trellis underside it hangs from */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'VineTrap'; this.type = 'vine'; this.groups = new Set();
    this.anchorY = d.y; this.reach = d.reach ?? 150; this.spawnPosition = [d.x, d.y + 30];
    this.body = world.addBody(new Body(d.x, d.y + 30, 20, 60, { layer: LAYER.TARGETS, mask: 0, owner: this, name: 'VineTrap' }));
    this.healthMax = d.health ?? 2; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.quiverTime = 0.4; this.whipTime = 0.18; this.holdTime = 0.25; this.retractTime = 1.4;
    this.state = 'hang'; this.facing = 1; this._clock = 0; this._stateRemaining = 0; this._flash = 0; this._bit = false; this.extend = 0;
    this.findPlayer = () => null;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: 0, y: 0 }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get parryWindow() { return this.state === 'quiver' && this._stateRemaining <= 0.2; }
  parry() { if (!this.parryWindow) return false; this._flash = 0.15; this._setState('retract', this.retractTime + 1.0); this.emit('effect', 'parry', [this.body.cx, this.anchorY + 40], 0); this.emit('parried_by_player'); return true; }
  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt);
    if (this.state === 'dead') return;
    const under = this.aiEnabled && p && p.health > 0 && Math.abs(p.x - b.cx) < 60 && p.y > this.anchorY && p.y < this.anchorY + this.reach + 40;
    switch (this.state) {
      case 'hang': this.extend = moveToward(this.extend, 0, 300 * dt); if (under) this._setState('quiver', this.quiverTime); break;
      case 'quiver': this._stateRemaining -= dt; if (this._stateRemaining <= 0) { this._setState('whip', this.whipTime); this._bit = false; this.emit('effect', 'silk', [b.cx, this.anchorY + 20], 0); } break;
      case 'whip':
        this._stateRemaining -= dt; this.extend = this.reach * (1 - Math.max(0, this._stateRemaining) / this.whipTime);
        if (!this._bit && p && p.health > 0 && Math.abs(p.x - b.cx) < 22 && p.y - p.body.hh < this.anchorY + this.extend && p.y + p.body.hh > this.anchorY) { this._bit = true; p.receiveDamage(1, [b.cx, this.anchorY]); } // a sliding Shard passes under the tip
        if (this._stateRemaining <= 0) this._setState('hold', this.holdTime);
        break;
      case 'hold': this._stateRemaining -= dt; if (this._stateRemaining <= 0) this._setState('retract', this.retractTime); break;
      case 'retract': this._stateRemaining -= dt; this.extend = moveToward(this.extend, 0, 200 * dt); if (this._stateRemaining <= 0) this._setState('hang'); break;
    }
    // the collider follows the tip so the blade can cut it low or high
    b.hh = 30 + this.extend / 2; b.cy = this.anchorY + b.hh;
  }
  receiveHit(damage, source) {
    if (this.health <= 0 || damage <= 0) return false;
    this.health = Math.max(0, this.health - damage); this.hitCount++; this._flash = 0.1;
    this.emit('effect', 'glass_crack', [this.body.cx, this.anchorY + 20 + this.extend * 0.5], 0); this.emit('damaged', this.health);
    if (this.health === 0) { this._setState('dead'); this.body.enabled = false; this.body.layer = 0; this.emit('effect', 'glass_shatter', [this.body.cx, this.anchorY + 30], 0); this.emit('defeated'); }
    else if (this.state !== 'whip' && !(this.superArmor && this.state === 'quiver')) this._setState('retract', this.retractTime); // a whip already gathering comes down (super armor)
    return true;
  }
  resetEnemy() { const b = this.body; b.cx = this.spawnPosition[0]; b.enabled = true; b.layer = LAYER.TARGETS; this.health = this.healthMax; this.hitCount = 0; this.extend = 0; this._setState('hang'); this.emit('damaged', this.health); }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() { return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, extend: this.extend, tell: this.state === 'quiver' ? 1 - this._stateRemaining / this.quiverTime : 0, health: this.health }; }
}

/** A woven husk frozen in the river ice. */
export class FrostHusk extends WovenHusk {
  constructor(world, x, y, d = {}) {
    super(world, x, y, { patrolLeft: d.patrolLeft ?? x - 140, patrolRight: d.patrolRight ?? x + 140 });
    this.type = 'frosthusk'; this.name = 'FrostHusk'; this.frozen = true; this.thaw = 0; this.thawNeeded = 1.5; this.cracks = 0;
    if (d.health) { this.healthMax = d.health; this.health = d.health; } else { this.healthMax = 4; this.health = 4; }
    this.patrolSpeed = 50; this.chaseSpeed = 110;
  }
  step(dt) {
    if (this.frozen) {
      const p = this.findPlayer();
      if (this.aiEnabled && p && p.health > 0 && Math.abs(p.x - this.body.cx) < 120 && Math.abs(p.y - this.body.cy) < 80) this.thaw += dt; else this.thaw = Math.max(0, this.thaw - dt * 0.5);
      if (this.thaw >= this.thawNeeded) this._thawNow();
      this.body.vx = 0; if (!this.body.onFloor) this.body.vy = Math.min(this.body.vy + GRAVITY * dt, 900); this.body.moveAndSlide(this.world, dt);
      this._clock = (this._clock ?? 0) + dt;
      return;
    }
    super.step(dt);
  }
  _thawNow() { this.frozen = false; this.thaw = this.thawNeeded; this.emit('effect', 'thaw', [this.body.cx, this.body.cy - 20], 0); this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy], 0); this.emit('thawed'); }
  get parryWindow() { return !this.frozen && super.parryWindow; }
  receiveHit(damage, source, kind) {
    if (this.frozen) {
      if (this.health <= 0) return false;
      this.cracks++; this.emit('effect', 'glass_crack', [this.body.cx, this.body.cy - 10], 0);
      if (this.cracks >= 2 || kind === 'chant' || kind === 'guardbreak' || kind === 'finisher') this._thawNow();
      return false; // the ice takes the blow
    }
    return super.receiveHit(damage, source);
  }
  resetEnemy() { super.resetEnemy(); this.frozen = true; this.thaw = 0; this.cracks = 0; }
  pose() { const q = super.pose(); q.frozen = this.frozen; q.thaw = clamp(this.thaw / this.thawNeeded, 0, 1); q.cracks = this.cracks; return q; }
}

export class IcePike extends Emitter {
  /** @param {{x:number, y:number, left:number, right:number, iceTop:number, health?:number}} d  swims between left and right under ice whose top is iceTop */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'IcePike'; this.type = 'pike'; this.groups = new Set();
    this.left = d.left; this.right = d.right; this.iceTop = d.iceTop; this.spawnPosition = [d.x, d.iceTop + 50];
    this.body = world.addBody(new Body(d.x, d.iceTop + 50, 50, 20, { layer: LAYER.TARGETS, mask: 0, owner: this, name: 'IcePike' }));
    this.body.enabled = false;
    this.healthMax = d.health ?? 2; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.swimSpeed = 190; this.sight = 300; this.leapTime = 0.55; this.cooldown = 1.6;
    this.state = 'swim'; this.facing = 1; this._clock = 0; this._stateRemaining = 0; this._rest = 0; this._flash = 0; this._bit = false; this._vy = 0;
    this.findPlayer = () => null; this.thinIce = () => [];
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: this.body.vx, y: this._vy }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt); this._rest = Math.max(0, this._rest - dt);
    if (this.state === 'dead') return;
    switch (this.state) {
      case 'swim': {
        b.enabled = false; b.cy = this.iceTop + 50 + Math.sin(this._clock * 2) * 6;
        const near = this.aiEnabled && p && p.health > 0 && Math.abs(p.x - b.cx) < this.sight && p.y < this.iceTop && p.y > this.iceTop - 120;
        if (near) { b.cx = clamp(moveToward(b.cx, p.x, this.swimSpeed * dt), this.left, this.right); this.facing = p.x >= b.cx ? 1 : -1; }
        else { b.cx = clamp(b.cx + this.facing * 60 * dt, this.left, this.right); if (b.cx <= this.left + 1) this.facing = 1; else if (b.cx >= this.right - 1) this.facing = -1; }
        const ice = this.thinIce().find((s) => s.enabled && Math.abs(b.cx - s.cx) < s.hw);
        if (near && ice && this._rest <= 0 && Math.abs(p.x - b.cx) < 24 && p.body.floorSolid === ice) {
          ice.enabled = false; ice.visible = false; ice._mend = 4.0; this.emit('effect', 'glass_shatter', [b.cx, this.iceTop], 0); this.emit('ice_broken', ice);
          b.enabled = true; this._vy = -520; this._bit = false; this._setState('leap', this.leapTime);
        }
        break;
      }
      case 'leap':
        this._stateRemaining -= dt; this._vy += GRAVITY * dt; b.cy += this._vy * dt;
        if (!this._bit && p && p.health > 0 && Math.abs(p.x - b.cx) < 30 && Math.abs(p.y - b.cy) < 40) { this._bit = true; p.receiveDamage(1, [b.cx, b.cy]); this.emit('effect', 'bite', [p.x, p.y], this.facing); }
        if (b.cy >= this.iceTop + 50) { b.cy = this.iceTop + 50; b.enabled = false; this._rest = this.cooldown; this._setState('swim'); }
        break;
    }
  }
  receiveHit(damage, source) {
    if (this.health <= 0 || damage <= 0 || !this.body.enabled) return false;
    this.health = Math.max(0, this.health - damage); this.hitCount++; this._flash = 0.1;
    this.emit('effect', 'glass_crack', [this.body.cx, this.body.cy], source[0] <= this.body.cx ? 1 : -1); this.emit('damaged', this.health);
    if (this.health === 0) { this._setState('dead'); this.body.enabled = false; this.body.layer = 0; this.emit('effect', 'glass_shatter', [this.body.cx, this.body.cy], 0); this.emit('defeated'); }
    return true;
  }
  resetEnemy() { const b = this.body; b.cx = this.spawnPosition[0]; b.cy = this.iceTop + 50; b.enabled = false; b.layer = LAYER.TARGETS; this.health = this.healthMax; this.hitCount = 0; this._rest = 0; this._setState('swim'); this.emit('damaged', this.health); }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() { return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, under: this.state === 'swim', vy: this._vy, health: this.health }; }
}

// Temporary Weaver summons are not authored checkpoint enemies, do not
// participate in ordinary-enemy healing/relay bookkeeping, and never pin
// the Shard. A standard story blade does .5 damage: exactly two light hits.
export const BROOD = Object.freeze({maxActive:2,maxThrows:3,tell:.75,flight:.5,landing:.30,biteTell:.35,biteCooldown:1.0,speed:130,health:1});
export class RedBroodling extends Emitter {
  constructor(world,boss,target){
    super();this.world=world;this.boss=boss;this.type='redbroodling';this.name='RedBroodling';this.groups=new Set(['attack_targets','enemies']);
    this.healthMax=BROOD.health;this.health=this.healthMax;this.hitCount=0;this.state='flying';this.facing=1;this.age=0;this.timer=BROOD.flight;
    this.start=[boss.x,boss.y+22];this.target=target;
    this.body=world.addBody(new Body(this.start[0],this.start[1],36,22,{layer:0,mask:0,owner:this,name:'RedBroodling'}));
  }
  get x(){return this.body.cx;}get y(){return this.body.cy;}
  receiveHit(damage,source){
    if(this.health<=0||this.state==='flying'||damage<=0)return false;
    this.health=Math.max(0,this.health-damage);this.hitCount++;
    this.emit('effect','glass_crack',[this.x,this.y],source[0]<=this.x?1:-1);
    if(this.health===0){this.state='dead';this.body.layer=0;this.body.enabled=false;this.emit('effect','glass_shatter',[this.x,this.y],0);}
    return true;
  }
  step(dt){
    const b=this.body,p=this.boss.findPlayer();this.age+=dt;this.timer=Math.max(0,this.timer-dt);
    if(this.state==='dead')return;
    if(this.state==='flying'){
      const q=1-this.timer/BROOD.flight,arc=Math.min(42,Math.max(0,this.start[1]-this.boss.roofY-25));
      b.cx=this.start[0]+(this.target-this.start[0])*q;b.cy=this.start[1]+(this.boss.floorTop-b.hh-this.start[1])*q-Math.sin(Math.PI*q)*arc;
      if(this.timer<=0){this.state='landing';this.timer=BROOD.landing;b.cx=this.target;b.cy=this.boss.floorTop-b.hh;b.layer=LAYER.TARGETS;b.mask=LAYER.WORLD|8;b.onFloor=true;this.emit('effect','land',[b.cx,this.boss.floorTop],0);}
      return;
    }
    if(!p||p.health<=0)return;
    // One committed minion at a time, and no bite may land amid an existing
    // boss attack/volley or form burst. A warning can withdraw harmlessly.
    const allowed=this.boss.canBroodBite(this);
    const dx=p.x-b.cx;
    b.vx=0;b.vy=Math.min(800,b.vy+GRAVITY*dt);
    if(this.state==='landing'){if(this.timer<=0)this.state='chase';}
    else if(this.state==='chase'){
      if(Math.abs(dx)>3)this.facing=dx>=0?1:-1;
      if(Math.abs(dx)<30&&Math.abs(p.y-b.cy)<45&&allowed){this.state='wind';this.timer=BROOD.biteTell;}
      else if(Math.abs(dx)>20)b.vx=this.facing*BROOD.speed;
    }else if(this.state==='wind'){
      if(!allowed){this.state='recover';this.timer=.25;}
      else if(this.timer<=0){
        this.state='recover';this.timer=BROOD.biteCooldown;
        this.emit('effect','bite',[b.cx+this.facing*15,b.cy-5],this.facing);
        if(Math.abs(dx)<36&&dx*this.facing>=-4&&Math.abs(p.y-b.cy)<42)p.receiveDamage(1,[b.cx,b.cy]);
      }
    }else if(this.state==='recover'&&this.timer<=0)this.state='chase';
    b.moveAndSlide(this.world,dt);
    b.cx=clamp(b.cx,this.boss.arenaLeft+34.1,this.boss.arenaRight-34.1);
  }
  dispose(){this.health=0;this.state='dead';this.body.enabled=false;this.body.layer=0;this.world.removeBody(this.body);}
}

export class MotherWeaver extends Emitter {
  /** @param {{x:number, y:number, floorTop:number, roofY:number, lowY:number, arenaLeft:number, arenaRight:number, triggerX:number, health?:number}} d */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'MotherWeaver'; this.type = 'motherweaver';
    this.groups = new Set(['attack_targets', 'enemies', 'boss']);
    this.spawnX = d.x; this.floorTop = d.floorTop; this.roofY = d.roofY; this.lowY = d.lowY; this.arenaLeft = d.arenaLeft; this.arenaRight = d.arenaRight; this.triggerX = d.triggerX;
    this.body = world.addBody(new Body(d.x, d.roofY + 50, 110, 70, { layer: LAYER.TARGETS, mask: 0, owner: this, name: 'MotherWeaver' }));
    this.healthMax = d.health ?? 24; this.health = this.healthMax; this.hitCount = 0;
    this.phase2 = false; this.state = 'roost'; this.active = false; this.facing = -1;
    this._clock = 0; this._stateRemaining = 0; this._step = 0; this._flashRemaining = 0; this._recoil = 0; this._bit = false; this._lungeCooldown = 0;
    /** webs she spins on the floor in phase 2: {x, w, life} */ this.webs = [];
    this.reward = null;
    this.findPlayer = () => null; this.spawnProjectile = () => {};
    this.broodlings=[];this.broodThrows=0;this.broodTarget=null;
    this.canThrowBrood=()=>false;this.canBroodBite=()=>false;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  get lowered() { return this.phase2 || this.body.cy >= this.lowY - 4; }
  get vulnerable() { return this.active && this.health > 0 && this.lowered && !['dying', 'dead', 'tear'].includes(this.state); }
  /** Gathering or landing a blow (a spit, a drop to bite, a bite, a lunge, a web): never cut short, not by her own tear. */
  get attacking() { return ['spin_wind', 'descend', 'bite_wind', 'bite', 'lunge_wind', 'lunge', 'web_wind', 'brood_wind'].includes(this.state); }
  get parryWindow() { return (this.state === 'bite_wind' || this.state === 'lunge_wind') && this._stateRemaining <= 0.2; }
  parry() { if (!this.parryWindow) return false; this.body.vx = 0; this._flashRemaining = 0.15; this._setState('rest', 1.3); this.emit('effect', 'parry', [this.body.cx + this.facing * 40, this.body.cy], this.facing); this.emit('parried_by_player'); return true; }
  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flashRemaining = Math.max(0, this._flashRemaining - dt); this._recoil = moveToward(this._recoil, 0, dt * 40);
    for (let i = this.webs.length - 1; i >= 0; i--) { const w = this.webs[i]; w.life -= dt; if (w.life <= 0) this.webs.splice(i, 1); else if (p && p.health > 0 && p.isOnFloor() && Math.abs(p.x - w.x) < w.w / 2 && Math.abs(p.y - this.floorTop) < 60) p.applySilk(0.6); }
    if (this.state === 'dead') { this._stepReward(p); return; }
    if (this.state === 'roost') { if (p && p.health > 0 && p.x >= this.triggerX && Math.abs(p.y - this.floorTop) < 300) { this.active = true; this._setState('intro', 1.2); this.emit('triggered'); } return; }
    // half her health gone: she tears down once the blow she is in has landed (a safety cap for an attack that holds too long)
    if (this._phaseDue && this.health > 0 && (!this.attacking || (this._phaseDueT += dt) > 6)) this._tear();
    if (p && p.health > 0 && Math.abs(p.x - b.cx) > 6) this.facing = p.x >= b.cx ? 1 : -1;
    this._stateRemaining -= dt;
    switch (this.state) {
      case 'intro': if (this._stateRemaining <= 0) this._choose(); break;
      case 'spin_wind':
        if (this._stateRemaining <= 0) {
          const tx = p ? p.x : b.cx, ty = this.floorTop - 20, base = Math.atan2(ty - b.cy, tx - b.cx);
          for (const spread of [-0.35, 0, 0.35]) this.spawnProjectile({ kind: 'silk', x: b.cx, y: b.cy + 20, vx: Math.cos(base + spread) * 260, vy: Math.sin(base + spread) * 260, gravity: 300, life: 2.0, radius: 9, owner: this, damage: 1 }); // each ball stings and binds
          this.emit('effect', 'spit', [b.cx, b.cy + 20], this.facing); this._setState('recover', 0.9);
        }
        break;
      case 'descend': {
        // she runs along the roof to above the Shard, then drops on it (nowhere under her roof is safe)
        const tx = clamp(p && p.health > 0 ? p.x : b.cx, this.arenaLeft + 55, this.arenaRight - 55);
        if (b.cy <= this.roofY + 52 && Math.abs(b.cx - tx) > 4) { b.cx = moveToward(b.cx, tx, 340 * 1.18 * dt); this.facing = tx >= b.cx ? 1 : -1; break; }
        b.cy = moveToward(b.cy, this.lowY, 260 * 1.18 * dt);
        // Landing is a genuine safe opening: the body approaches without
        // automatic contact/bite damage. Phase-two bites remain telegraphed.
        if (b.cy >= this.lowY) this._setState('linger', 1.20);
        break;
      }
      case 'bite_wind':
        if (this._stateRemaining <= 0) { this._setState('bite', 0.2); this._bit = false; }
        break;
      case 'bite':
        if (!this._bit && p && p.health > 0 && Math.abs(p.x - b.cx) < 70 && Math.abs(p.y - b.cy) < 80) { this._bit = true; p.receiveDamage(1, [b.cx, b.cy]); this.emit('effect', 'bite', [p.x, p.y], this.facing); }
        if (this._stateRemaining <= 0) this._setState(this.phase2 ? 'recover' : 'linger', 0.9);
        break;
      case 'linger': if (this._stateRemaining <= 0) this._setState('rise'); break; // open while she lingers low
      case 'rise': b.cy = moveToward(b.cy, this.roofY + 50, 220 * 1.18 * dt); if (b.cy <= this.roofY + 50) this._choose(); break;
      case 'tear': if (this._stateRemaining <= 0) { this.phase2 = true; b.cy = this.floorTop - 35; this._step = 0; this.emit('phase', 2); this._choose(); } break;
      case 'crawl': {
        if (!p || p.health <= 0) { b.vx = 0; break; }
        const dx = p.x - b.cx;
        if (Math.abs(dx) <= 80) { b.vx = 0; this._setState('bite_wind', 0.4); break; }
        if (Math.abs(dx) > 220 && Math.abs(dx) < 500 && this._lungeCooldown <= 0) { b.vx = 0; this._lungeCooldown = 3; this._setState('lunge_wind', 0.4); break; }
        b.vx = this.facing * 160 * 1.18; b.cx = clamp(b.cx + b.vx * dt, this.arenaLeft + 55, this.arenaRight - 55);
        if (this._stateRemaining <= 0) { b.vx = 0; this._choose(); }
        break;
      }
      case 'lunge_wind': if (this._stateRemaining <= 0) { this._setState('lunge', 0.35); this._bit = false; } break;
      case 'lunge':
        b.cx = clamp(b.cx + this.facing * 520 * dt, this.arenaLeft + 55, this.arenaRight - 55);
        if (!this._bit && p && p.health > 0 && Math.abs(p.x - b.cx) < 60 && Math.abs(p.y - b.cy) < 70) { this._bit = true; p.receiveDamage(1, [b.cx, b.cy]); }
        if (this._stateRemaining <= 0) this._setState('recover', 1.0);
        break;
      case 'web_wind':
        if (this._stateRemaining <= 0) { const wx = p ? clamp(p.x, this.arenaLeft + 60, this.arenaRight - 60) : b.cx; this.webs.push({ x: wx, w: 160, life: 6 }); this.emit('effect', 'silk_bind', [wx, this.floorTop - 10], 0); this.emit('web', wx); this._setState('recover', 0.8); }
        break;
      case 'brood_wind':
        if(this._stateRemaining<=0){
          // Selection promised one harmless thrown minion at a fixed target.
          if(this.broodTarget!==null&&this.broodlings.length<BROOD.maxActive&&this.broodThrows<BROOD.maxThrows){
            const baby=new RedBroodling(this.world,this,this.broodTarget);this.broodlings.push(baby);this.broodThrows++;
            baby.on('effect',(kind,at,dir)=>this.emit('effect',kind,at,dir));
            this.emit('effect','spit',[this.x,this.y+20],this.facing);
            this.emit('brood_thrown',baby);
          }
          this.broodTarget=null;this._setState('brood_recover',1.10);
        }
        break;
      case 'brood_recover': if(this._stateRemaining<=0)this._choose(); break;
      case 'rest': case 'recover': if (this._stateRemaining <= 0) this._choose(); break;
      case 'dying':
        if (this._stateRemaining <= 0) { this._setState('dead'); b.enabled = false; b.layer = 0; this.webs.length = 0; this.reward = { x: b.cx, y: this.floorTop - 40, collected: false, clock: 0 }; this.emit('effect', 'light', [b.cx, this.floorTop - 40], 0); this.emit('defeated'); }
        break;
    }
    this._lungeCooldown = Math.max(0, (this._lungeCooldown ?? 0) - dt);
  }
  _choose() {
    const seq = this.phase2 ? ['crawl', 'web', 'brood', 'crawl', 'rest'] : ['spin', 'descend', 'brood', 'spin', 'descend', 'spin'];
    let next = seq[this._step % seq.length]; this._step++;
    if(next==='brood'){
      const p=this.findPlayer(),f=this.form;
      const safe=p&&p.health>0&&this.broodThrows<BROOD.maxThrows&&this.broodlings.length<BROOD.maxActive&&!this._phaseDue&&!(f?.pending>0||f?.flare>0||f?.pulse>0||f?.burst>0||f?.transforming>0)&&this.canThrowBrood();
      if(safe){
        const candidates=[p.x-165,p.x+165].map(x=>clamp(x,this.arenaLeft+80,this.arenaRight-80));
        const target=candidates.sort((a,b)=>Math.abs(b-p.x)-Math.abs(a-p.x))[0];
        if(Math.abs(target-p.x)>=100){this.broodTarget=target;this.body.vx=0;this._setState('brood_wind',BROOD.tell);return;}
      }
      next=this.phase2?'crawl':'spin';
    }
    if (next === 'spin') this._setState('spin_wind', 0.6);
    else if (next === 'descend') this._setState('descend', 3);
    else if (next === 'crawl') this._setState('crawl', 2.2);
    else if (next === 'web') this._setState('web_wind', 0.5);
    else this._setState('rest', 1.2);
  }
  stepBroodlings(dt){
    for(const baby of this.broodlings)baby.step(dt);
    this.broodlings=this.broodlings.filter(baby=>{if(baby.health>0)return true;baby.dispose();return false;});
  }
  clearBrood(){for(const baby of this.broodlings)baby.dispose();this.broodlings=[];this.broodTarget=null;}
  _stepReward(p) { const r = this.reward; if (!r || r.collected || !p || p.health <= 0) return; r.clock++; if (Math.hypot(p.x - r.x, p.y - r.y) < 44) { r.collected = true; p.abilities.glide = true; this.emit('effect', 'light', [r.x, r.y], 0); this.emit('reward'); } }
  receiveHit(damage, source, kind) {
    if (!this.active || this.health <= 0 || damage <= 0 || ['dying', 'dead', 'tear'].includes(this.state)) return false;
    if (!this.vulnerable) { // too high to reach; the chant stings her into coming down for a bite
      this.emit('effect', 'silk', [this.body.cx, this.body.cy + 30], 0);
      if (kind === 'chant' && !this.phase2 && (this.superArmor ? ['recover', 'rest', 'rise'] : ['spin_wind', 'recover', 'rest', 'rise']).includes(this.state)) { this._setState('descend', 3); this.emit('stung'); return true; } // with super armor a fan of silk already gathering is spun first
      return false;
    }
    this.health = Math.max(0, this.health - damage); this.hitCount++; this._flashRemaining = 0.1; this._recoil = (source[0] <= this.body.cx ? 1 : -1) * 3;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy - 10], source[0] <= this.body.cx ? 1 : -1); this.emit('damaged', this.health);
    if (this.health === 0) { this.body.vx = 0; this.webs.length = 0; this.clearBrood(); this._setState('dying', 2.0); this.emit('effect', 'weaver_death', [this.body.cx, this.body.cy], 0); }
    else if (!this.phase2 && this.health <= this.healthMax / 2 && this.state !== 'tear' && !this._phaseDue) { if (this.attacking) { this._phaseDue = true; this._phaseDueT = 0; } else this._tear(); }
    return true;
  }
  _tear() { this._phaseDue = false; this._phaseDueT = 0; this.body.vx = 0; this._setState('tear', 1.2); this.emit('effect', 'glass_shatter', [this.body.cx, this.roofY], 0); this.emit('organ_break'); }
  /** The first move after a change of form (web/game/boss_ladder.js): on her thread, a spit of silk if she is up and a
   *  bite if she is low; on the floor, a bite if the Shard is near and a lunge if not; each with its own wind-up. */
  riseAttack() {
    const p = this.findPlayer(); if (!p || p.health <= 0 || this.health <= 0 || this.attacking) return; // an attack begun is already its first move
    if (!this.phase2) { this._setState(this.lowered ? 'linger' : 'spin_wind', this.lowered ? 1.2 : 0.6); return; }
    this.body.vx = 0; this._setState(Math.abs(p.x - this.body.cx) <= 110 ? 'bite_wind' : 'lunge_wind', 0.4);
  }
  reset() { this.clearBrood();this.broodThrows=0;this._phaseDue = false; this._phaseDueT = 0; const b = this.body; this.health = this.healthMax; this.hitCount = 0; this.phase2 = false; this.active = false; b.enabled = true; b.layer = LAYER.TARGETS; b.cx = this.spawnX; b.cy = this.roofY + 50; b.vx = 0; this.webs.length = 0; this.reward = null; this._step = 0; this.facing = -1; this._setState('roost'); this.emit('damaged', this.health); }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() { return { state: this.state, phase2: this.phase2, clock: this._clock, facing: this.facing, flash: this._flashRemaining > 0, recoil: this._recoil, threadTop: this.roofY - this.body.cy, lowered: this.lowered, tell: ['spin_wind', 'bite_wind', 'lunge_wind', 'web_wind','brood_wind'].includes(this.state) ? clamp(1 - this._stateRemaining / (this.state==='brood_wind'?BROOD.tell:0.5), 0, 1) : 0, dying: this.state === 'dying' ? clamp(1 - this._stateRemaining / 2, 0, 1) : 0, crawling: this.state === 'crawl' ? 1 : 0, health: this.health / this.healthMax }; }
}
