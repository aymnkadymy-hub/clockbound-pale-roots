// The Suspended Bell-Knight: first boss (STORY.md). Hangs from the ceiling bound in black
// silk; drops when the Shard approaches. Phase 1: heavy bell slams that send ground
// shockwaves (jump them, strike while the bell is stuck). Phase 2 (half health): silk
// spider-arms, faster, leaps at the player (run under him, punish the landing). Death burns
// the silk away and leaves the First Drop of Light, which awakens the Temporal Dash.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, moveToward } from '../../engine/core/geom.js';

const GRAVITY = 1500;

export class BellKnight extends Emitter {
  /**
   * @param {import('../../engine/core/physics.js').World} world
   * @param {{x:number, y:number, hangY?:number, arenaLeft:number, arenaRight:number, triggerX:number, floorTop:number, health?:number}} d
   */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'BellKnight';
    this.groups = new Set(['attack_targets', 'enemies', 'boss']);
    this.spawnX = d.x; this.floorTop = d.floorTop; this.hangY = d.hangY ?? d.floorTop - 200;
    this.body = world.addBody(new Body(d.x, this.hangY, 64, 110, { layer: LAYER.TARGETS, mask: LAYER.WORLD, owner: this, name: 'BellKnight' }));
    this.arenaLeft = d.arenaLeft; this.arenaRight = d.arenaRight; this.triggerX = d.triggerX;
    this.healthMax = d.health ?? 20; this.health = this.healthMax; this.hitCount = 0;
    this.phase2 = false; this.state = 'hanging'; this.facing = -1; this.active = false;
    this._stateRemaining = 0; this._attackCount = 0; this._flashRemaining = 0; this._clock = 0;
    this._recoil = 0; this._slamDone = false; this._silkPulse = 0;
    // its later forms (web/game/boss_ladder.js): more slams in a row, each after its own lift of the bell, and a
    // narrower moment to parry it; these defaults are the knight as it always was
    this.comboSlams = 0; this._combo = 0; this.parryLead = 0.25;
    // a clean parry: with `cleanParry` on, a blade that struck the bell earlier in the same lift spends the parry, so
    // swinging without pause never stuns it; one swing at the right moment still does
    this.cleanParry = false; this._early = false;
    /** @type {{x:number, dir:number, speed:number, life:number, hit:boolean}[]} */ this.shockwaves = [];
    this.firstLight = null; // {x, y, collected}
    this.findPlayer = () => null;
    this.playerDashGranted = false;
  }

  get x() { return this.body.cx; } get y() { return this.body.cy; }
  get position() { return [this.body.cx, this.body.cy]; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  get vulnerable() { return this.active && this.health > 0 && this.state !== 'dying' && this.state !== 'dead'; }
  /** Gathering or landing a blow (a slam, its chain, a leap): nothing begun is ever cut short, not by its own scream either. */
  get attacking() { return ['slam_windup', 'slam', 'leap_windup', 'leap'].includes(this.state); }

  // tuning per phase
  get walkSpeed() { return this.phase2 ? 90 : 40; }
  get windupDuration() { return this.phase2 ? 0.6 : 0.9; }
  get stuckDuration() { return this.phase2 ? 0.8 : 1.1; }
  get waveSpeed() { return this.phase2 ? 380 : 300; }

  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt;
    this._flashRemaining = Math.max(0, this._flashRemaining - dt);
    this._recoil = moveToward(this._recoil, 0, dt * 40);
    this._silkPulse = this.phase2 || this.state === 'hanging' ? (Math.sin(this._clock * 4) + 1) * 0.5 : 0;
    this._stepShockwaves(dt, p);
    if (this.state === 'dead') { this._stepFirstLight(p); return; }
    // half its health gone: it screams once the slam or leap it is in has landed (the blow that crossed the line never
    // cuts what it began); a safety cap in case something holds it in an attack for too long
    if (this._phaseDue && this.health > 0 && (!this.attacking || (this._phaseDueT += dt) > 6)) this._scream();
    if (this.state === 'hanging') {
      if (p && p.health > 0 && p.x >= this.triggerX && p.y > this.floorTop - 260) {
        this.active = true; this._setState('drop'); this.emit('triggered');
      }
      return;
    }
    // gravity for every grounded/airborne state after the drop
    if (!b.onFloor) b.vy = Math.min(b.vy + GRAVITY * dt, 1100);
    const wasAirborne = !b.onFloor;
    switch (this.state) {
      case 'drop': b.vx = 0; break;
      case 'stunned': b.vx = 0; this._stateRemaining -= dt; if (this._stateRemaining <= 0) this._setState('approach'); break;
      case 'approach': this._approach(p); break;
      case 'slam_windup':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this._setState('slam', 0.15); this._impact(p, 1.6); }
        break;
      case 'slam':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) {
          if (this._combo < this.comboSlams && p && p.health > 0 && Math.abs(p.x - b.cx) < 170 && Math.abs(p.y - b.cy) <= 140) {
            this._combo++; this.facing = p.x >= b.cx ? 1 : -1; this._setState('slam_windup', Math.max(0.35, this.windupDuration * 0.6)); this.emit('combo');
          } else { this._combo = 0; this._setState('stuck', this.stuckDuration); }
        }
        break;
      case 'stuck': b.vx = 0; this._stateRemaining -= dt; if (this._stateRemaining <= 0) this._setState('approach'); break;
      case 'scream':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) { this.phase2 = true; this._setState('approach'); this.emit('phase', 2); }
        break;
      case 'leap_windup':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0 && p) {
          const target = clamp(p.x, this.arenaLeft + 40, this.arenaRight - 40);
          b.vx = clamp((target - b.cx) / 0.7, -520, 520); b.vy = -620;
          this.facing = b.vx >= 0 ? 1 : -1;
          this._setState('leap'); this.emit('effect', 'silk', [b.cx, b.cy], this.facing);
        }
        break;
      case 'leap': break; // airborne until the landing below
      case 'dying':
        b.vx = 0; this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) {
          this._setState('dead'); this.body.enabled = false; this.body.layer = 0;
          this.firstLight = { x: b.cx, y: this.floorTop - 30, collected: false, clock: 0 };
          this.emit('effect', 'light', [b.cx, this.floorTop - 40], 0);
          this.emit('defeated');
        }
        break;
    }
    b.moveAndSlide(this.world, dt);
    b.cx = clamp(b.cx, this.arenaLeft, this.arenaRight);
    if (wasAirborne && b.onFloor) {
      if (this.state === 'drop') { this._setState('stunned', 0.8); this.emit('landed', 3.0); this.emit('effect', 'slam', [b.cx, this.floorTop], 0); }
      else if (this.state === 'leap') { this._impact(p, 2.0); this._setState('stuck', 0.9); }
    }
  }

  _approach(p) {
    const b = this.body;
    if (!p || p.health <= 0) { b.vx = 0; return; }
    const dx = p.x - b.cx;
    if (Math.abs(dx) > 4) this.facing = dx > 0 ? 1 : -1;
    const inRange = Math.abs(dx) <= (this.phase2 ? 170 : 150) && Math.abs(p.y - b.cy) <= 140;
    if (inRange) {
      b.vx = 0;
      this._attackCount++;
      if (this.phase2 && this._attackCount % 2 === 0) this._setState('leap_windup', 0.45);
      else this._setState('slam_windup', this.windupDuration);
      return;
    }
    if (this.phase2 && Math.abs(dx) > 260 && this._attackCount > 0) { this._setState('leap_windup', 0.45); return; }
    b.vx = this.facing * this.walkSpeed;
  }

  _scream() { this._phaseDue = false; this._phaseDueT = 0; this.body.vx = 0; this._setState('scream', 1.2); this.emit('effect', 'silk', [this.body.cx, this.body.cy - 20], 0); }
  /** The first move after a change of form (web/game/boss_ladder.js): a slam on the Shard if it stands near, a leap at
   *  it if not, each with its own wind-up. */
  riseAttack() {
    const p = this.findPlayer(); if (!p || p.health <= 0 || this.health <= 0 || !this.body.onFloor || this.attacking) return; // an attack begun is already its first move
    const dx = p.x - this.body.cx; this.facing = dx >= 0 ? 1 : -1; this.body.vx = 0;
    if (Math.abs(dx) <= 170 && Math.abs(p.y - this.body.cy) <= 140) this._setState('slam_windup', this.windupDuration); else this._setState('leap_windup', 0.45);
  }

  /** Bell meets the ground: shockwaves both ways, damage in the bell zone, camera trauma. */
  _impact(p, shake) {
    const b = this.body;
    this.emit('landed', shake);
    this.emit('effect', 'slam', [b.cx + this.facing * 40, this.floorTop], this.facing);
    for (const dir of [-1, 1]) this.shockwaves.push({ x: b.cx + dir * 44, dir, speed: this.waveSpeed, life: 1.8, hit: false });
    if (p && p.health > 0 && Math.abs(p.x - b.cx) < 96 && p.y + 26 > this.floorTop - 70) p.receiveDamage(1, [b.cx, b.cy]);
  }

  _stepShockwaves(dt, p) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const w = this.shockwaves[i];
      w.x += w.dir * w.speed * dt; w.life -= dt;
      if (w.life <= 0 || w.x < this.arenaLeft - 60 || w.x > this.arenaRight + 60) { this.shockwaves.splice(i, 1); continue; }
      if (!w.hit && p && p.health > 0 && Math.abs(p.x - w.x) < 22 && p.y + 26 > this.floorTop - 34) {
        w.hit = true; p.receiveDamage(1, [w.x, this.floorTop]);
      }
    }
  }

  _stepFirstLight(p) {
    const L = this.firstLight;
    if (!L || L.collected || !p || p.health <= 0) return;
    L.clock += 1;
    if (Math.hypot(p.x - L.x, p.y - L.y) < 44) {
      L.collected = true; this.playerDashGranted = true;
      p.abilities.dash = true;
      this.emit('effect', 'light', [L.x, L.y], 0);
      this.emit('first_light');
    }
  }

  /** Clock parry: the bell at the top of its arc, or the crouch before a leap. He stalls, stunned. */
  get parryWindow() { return (this.state === 'slam_windup' && this._stateRemaining <= this.parryLead) || (this.state === 'leap_windup' && this._stateRemaining <= 0.2); }
  parry() {
    if (!this.parryWindow || (this.cleanParry && this._early)) return false;
    this.body.vx = 0; this._flashRemaining = 0.15; this._setState('stunned', 0.8);
    this.emit('effect', 'parry', [this.body.cx + this.facing * 30, this.body.cy - 30], this.facing); this.emit('parried_by_player');
    return true;
  }

  receiveHit(damage, source) {
    if (!this.vulnerable || damage <= 0) return false;
    if ((this.state === 'slam_windup' || this.state === 'leap_windup') && !this.parryWindow) this._early = true;
    this.health = Math.max(0, this.health - damage);
    this.hitCount++;
    this._flashRemaining = 0.08;
    this._recoil = (source[0] <= this.body.cx ? 1 : -1) * 4;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy - 10], source[0] <= this.body.cx ? 1 : -1);
    this.emit('damaged', this.health);
    if (this.health === 0) {
      this.body.vx = 0; this.shockwaves.length = 0;
      this._setState('dying', 2.0);
      this.emit('effect', 'silk', [this.body.cx, this.body.cy], 0);
    } else if (!this.phase2 && this.health <= this.healthMax / 2 && this.state !== 'scream' && !this._phaseDue) {
      if (this.attacking) { this._phaseDue = true; this._phaseDueT = 0; } else this._scream();
    }
    return true;
  }

  /** Back to the ceiling (checkpoint restore). The granted dash is kept by the player. */
  reset() {
    this._phaseDue = false; this._phaseDueT = 0;
    const b = this.body;
    this.health = this.healthMax; this.hitCount = 0; this.phase2 = false; this.active = false;
    b.cx = this.spawnX; b.cy = this.hangY; b.vx = 0; b.vy = 0; b.enabled = true; b.layer = LAYER.TARGETS; b.onFloor = false;
    this.facing = -1; this._attackCount = 0; this._flashRemaining = 0; this._recoil = 0; this.shockwaves.length = 0; this.firstLight = null; this._combo = 0;
    this._setState('hanging');
    this.emit('damaged', this.health);
  }

  _setState(next, duration = 0) {
    this._stateRemaining = duration;
    if (next === 'slam_windup' || next === 'leap_windup') this._early = false;
    if (this.state === next) return;
    this.state = next;
    this.emit('state_changed', next);
  }

  /** Pose for svg/src/bellknight.js */
  pose() {
    const tell = this.state === 'slam_windup' ? clamp(1 - this._stateRemaining / this.windupDuration, 0, 1)
      : this.state === 'leap_windup' ? clamp(1 - this._stateRemaining / 0.45, 0, 1) : 0;
    return { state: this.state, phase2: this.phase2, clock: this._clock, facing: this.facing, flash: this._flashRemaining > 0,
      tell, pulse: this._silkPulse, recoil: this._recoil, walking: clamp(Math.abs(this.body.vx) / 90, 0, 1),
      dying: this.state === 'dying' ? clamp(1 - this._stateRemaining / 2.0, 0, 1) : 0, hangHeight: this.floorTop - this.body.cy };
  }
}
