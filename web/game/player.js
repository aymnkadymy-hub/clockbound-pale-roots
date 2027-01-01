// The Shard: port of scripts/player/player.gd. Same numbers, same order of operations.
// Physics: engine Body (CharacterBody2D semantics). Rendering is elsewhere (hero rig).
//
// "Feel" mechanics (2026-10-14) sit on top of the Godot port behind `this.feel`; the parity
// scenes (test room, original clockworks) set it to null and get the exact original:
//   wall slide and wall jump · ledge mantle · dash jump (momentum kept in the air)
//   three-hit combo with a heavy finisher · rising cut · down-thrust (pogo) · dash thrust
//   clock parry (a swing started in an enemy's last telegraph instant freezes it and
//   empowers the next hit) · charged chant (hold K) · a landed hit refreshes the dash.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, moveToward, lerp, smoothstep, overlaps } from '../../engine/core/geom.js';
import {swordDifficultyScale} from './difficulty.js';
import {CHANT_MAX_HOLD,chantFraction,chantSpec} from './chant_charge.js';

/** Swing variants: 0/1 the alternating light swings, 2 rising cut, 3 finisher, 4 dash thrust, 5 down-thrust, 6 sliding sweep, 7 guard break (S+J). */
export const SWING = { LIGHT_A: 0, LIGHT_B: 1, RISING: 2, FINISHER: 3, THRUST: 4, POGO: 5, SLIDE: 6, BREAK: 7 };
/** Enemy states in which a blow is landing: dashing through one is a time-slip. */
const STRIKING = new Set(['strike', 'bite', 'slash', 'lunge', 'slam', 'spit']);
const SWING_TIMING = {
  [SWING.LIGHT_A]: { windup: 0.05, active: 0.14, recovery: 0.12, cooldown: 0.38, damage: 1 },
  [SWING.LIGHT_B]: { windup: 0.05, active: 0.14, recovery: 0.12, cooldown: 0.38, damage: 1 },
  [SWING.RISING]: { windup: 0.04, active: 0.12, recovery: 0.10, cooldown: 0.34, damage: 1 },
  [SWING.FINISHER]: { windup: 0.08, active: 0.18, recovery: 0.16, cooldown: 0.52, damage: 2 },
  [SWING.THRUST]: { windup: 0.02, active: 0.12, recovery: 0.08, cooldown: 0.30, damage: 1 },
  [SWING.POGO]: { windup: 0.03, active: 0.16, recovery: 0.08, cooldown: 0.30, damage: 1 },
  [SWING.SLIDE]: { windup: 0.02, active: 0.14, recovery: 0.08, cooldown: 0.30, damage: 1 },
  [SWING.BREAK]: { windup: 0.10, active: 0.12, recovery: 0.22, cooldown: 0.50, damage: 1 },
};

export class Player extends Emitter {
  constructor(world, x, y) {
    super();
    this.world = world;
    this.body = world.addBody(new Body(x, y, 28, 52, { layer: LAYER.PLAYER, mask: LAYER.WORLD, owner: this, name: 'Player' }));
    // exported tuning
    this.moveSpeed = 280; this.acceleration = 1900; this.braking = 2400; this.jumpVelocity = -560;
    this.gravity = 1500; this.maximumFallSpeed = 900; this.coyoteDuration = 0.10; this.jumpBufferDuration = 0.12;
    this.attackDuration = 0.14; this.attackCooldown = 0.38; this.attackWindup = 0.05; this.attackRecovery = 0.12;
    this.healthMax = 5; this.invulnerabilityDuration = 0.85;
    this.dashSpeed = 820; this.dashDuration = 0.14; this.dashCooldown = 0.65;
    this._cameraShakeEnabled = true;
    // state
    this.dashTimeRemaining = 0; this.dashCooldownRemaining = 0; this.dashDirection = 1; this._dashTrailDistance = 0;
    this.health = 5; this.invulnerabilityRemaining = 0; this.animationState = 'idle';
    this.attackVisualProgress = 1; this.attackVariant = 0; this._attackVisualRemaining = 0;
    this.attackElapsed = 0; this.attackPhase = 'idle'; this._previousAttackElapsed = 0; this._previousAttackPosition = [x, y];
    this._swingWindup = 0.05; this._swingActive = 0.14; this._swingRecovery = 0.12;
    this._hurtRemaining = 0; this._stepRemaining = 0; this._cameraShake = 0;
    this.facing = 1; this.spawnPosition = [x, y]; this.attackTimeRemaining = 0; this.attackCooldownRemaining = 0;
    this._coyoteRemaining = 0; this._jumpBufferRemaining = 0; this._attackFacing = 1; this._hitIds = new Set();
    this._visualClock = 0;
    this.attackShapeRadius = 4; this.attackShapeHeight = 38; this.bladeLengthScale = 1; this.bladeExtension = 0;
    this.camera = { offsetX: 0, offsetY: 0, nodeX: 0, nodeY: -100, limitLeft: 0, limitTop: 0, limitRight: 2200, limitBottom: 920, smoothing: true, smoothingSpeed: 7, resetRequested: true };
    this.killY = 1150;
    this.input = null; // ActionInput, set by the scene
    this.abilities = { dash: true, chant: false, glide: false }; // ability gates (the Bell-Knight grants the dash, Valerian the chant, the Mother Weaver the silk glide)
    this.chantCooldown = 1.2; this.chantCooldownRemaining = 0;
    this.progressiveChant=false; this._chantActive=false; this._chantSeconds=0;
    this.walkSpeed = 110;          // holding `walk` keeps steps silent (Glass Hounds hear running)
    this.silkRemaining = 0;        // Weaver silk: half speed and no dash while > 0
    // feel mechanics (null = the exact Godot behaviour)
    this.feel = { combo: true, wallJump: true, mantle: true, dashJump: true, pogo: true, risingCut: true, dashStrike: true, parry: true, chargedChant: true, hitRefresh: true, slip: true, slide: true, guard: true, glide: true, airJump: true };
    this.airJumps = 1; this.airJumpScale = 0.86; this._airJumps = 0; // the glass step (abilities.airJump, from the Inverted Library): one more jump in the air
    this.wallSlideSpeed = 140; this.wallJumpVx = 330; this.wallJumpVy = -545; this.wallLockDuration = 0.14;
    this.dashJumpSpeed = 430; this.pogoBounce = -440; this.chantChargeTime = 0.5; this.comboBufferDuration = 0.3;
    this.comboIndex = 0; this.swingVariant = SWING.LIGHT_A; this.swingDamage = 1; this.empowered = 0;
    this._comboQueued = false; this._comboBuffer = 0; this._wallLock = 0; this._wallSliding = false; this._wallSide = 0; this._slideStepRemaining = 0;
    this._dashJump = false; this._dashJumpDir = 1; this._chantHeld = 0; this.chantCharge = 0;
    /** hazards the down-thrust may bounce off (boss spears, shockwaves): () => [{x,y,w,h}] in world space, set by the scene */
    this.pogoSurfaces = null; this._slipped = false; this.slipRefresh = 0.05; this.finisherKnockback = 240;
    // the story regions' tuning (web/game/difficulty.js tuneHero): swing times, blade damage, and how long a blow that
    // lands on the Shard keeps it from swinging; these defaults are the Godot Shard
    this.swingTime = 1; this.damageScale = 1; this.hitAttackLock = 0; this._attackLock = 0;
    this._wallBeside = 0; this._wallCoyote = 0; this.wallCoyoteDuration = 0.09; // a wall touched an instant ago still takes a jump
    // ground slide (Z): low and fast, dodge frames at the start, crawls on under a low ceiling
    this.slideSpeed = 430; this.slideMinSpeed = 200; this.slideDuration = 0.38; this.slideCooldown = 0.45; this.slideDodge = 0.22; this.crawlSpeed = 110; this.standHeight = 52; this.slideHeight = 26;
    this._slideRemaining = 0; this._slideCooldown = 0; this._dodgeRemaining = 0; this._crouched = false;
    // guard (hold S): stand fast, blocks blows from the front; a block in the first instant is perfect
    this.perfectBlockWindow = 0.15; this.backstepSpeed = 520; this.backstepDuration = 0.12; this.backstepCooldown = 0.45;
    this._guardHeld = 0; this._guardStun = 0; this._guardBroken = 0; this._backstep = false; this.blocks = 0; this.perfectBlocks = 0;
    this.glideFall = 95; this._gliding = false; this._glideStrand = 0; this._slideSlick = false; // silk glide and slick floors
  }

  get x() { return this.body.cx; } set x(v) { this.body.cx = v; }
  get y() { return this.body.cy; } set y(v) { this.body.cy = v; }
  get position() { return [this.body.cx, this.body.cy]; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  set velocity(v) { this.body.vx = v.x; this.body.vy = v.y; }
  isOnFloor() { return this.body.onFloor; }
  get isWallSliding() { return this._wallSliding; }

  get cameraShakeEnabled() { return this._cameraShakeEnabled; }
  set cameraShakeEnabled(value) {
    this._cameraShakeEnabled = value;
    if (!value) { this._cameraShake = 0; this.camera.offsetX = 0; this.camera.offsetY = 0; }
  }

  /** One physics tick (player.gd _physics_process). */
  step(dt) {
    const b = this.body, input = this.input, feel = this.feel;
    this._visualClock += dt;
    this.invulnerabilityRemaining = Math.max(0, this.invulnerabilityRemaining - dt);
    this._hurtRemaining = Math.max(0, this._hurtRemaining - dt);
    this.silkRemaining = Math.max(0, this.silkRemaining - dt);
    this.chantCooldownRemaining = Math.max(0, this.chantCooldownRemaining - dt);
    if(this.chantCooldownRemaining<1e-9)this.chantCooldownRemaining=0;
    this._wallLock = Math.max(0, this._wallLock - dt); this._comboBuffer = Math.max(0, this._comboBuffer - dt); this._slideStepRemaining = Math.max(0, this._slideStepRemaining - dt);
    this._slideCooldown = Math.max(0, this._slideCooldown - dt); this._dodgeRemaining = Math.max(0, this._dodgeRemaining - dt); this._guardStun = Math.max(0, this._guardStun - dt); this._guardBroken = Math.max(0, this._guardBroken - dt);
    this._previousAttackElapsed = this.attackElapsed;
    this._previousAttackPosition = [b.cx, b.cy];
    if (this._attackVisualRemaining > 0) {
      const total = this.attackTotalTime();
      this.attackElapsed = Math.min(this.attackElapsed + dt, total);
      this._attackVisualRemaining = Math.max(0, total - this.attackElapsed);
      this.attackVisualProgress = clamp(this.attackElapsed / total, 0, 1);
      this.attackPhase = this._phaseAt(this.attackElapsed);
      if (this._attackVisualRemaining <= 0 && !this._comboQueued) this.comboIndex = 0; // the chain lapses
    }
    this._cameraShake = moveToward(this._cameraShake, 0, dt * 25);
    if (this._cameraShakeEnabled) {
      this.camera.offsetX = Math.sin(this._visualClock * 97) * this._cameraShake;
      this.camera.offsetY = Math.cos(this._visualClock * 79) * this._cameraShake;
    } else { this.camera.offsetX = 0; this.camera.offsetY = 0; }
    const wasGrounded = b.onFloor;
    this.attackTimeRemaining = Math.max(this.attackTimeRemaining - dt, 0);
    this.attackCooldownRemaining = Math.max(this.attackCooldownRemaining - dt, 0);
    this._attackLock = Math.max(0, this._attackLock - dt);
    this.dashCooldownRemaining = Math.max(this.dashCooldownRemaining - dt, 0);
    this._jumpBufferRemaining = Math.max(this._jumpBufferRemaining - dt, 0);
    if (b.onFloor) { this._coyoteRemaining = this.coyoteDuration; this._dashJump = false; this._airJumps = this.airJumps; }
    else { this._coyoteRemaining = Math.max(this._coyoteRemaining - dt, 0); b.vy = Math.min(b.vy + this.gravity * dt, this.maximumFallSpeed); }
    if (this.health <= 0) {
      if(this.progressiveChant)this.cancelChantCharge();
      b.vx = moveToward(b.vx, 0, this.braking * dt);
      b.moveAndSlide(this.world, dt);
      this.animationState = 'dead';
      return;
    }
    if (this._hurtRemaining > 0) {
      if(this.progressiveChant)this.cancelChantCharge();
      b.moveAndSlide(this.world, dt);
      this.animationState = 'hurt';
      return;
    }
    const axis = input.axis('move_left', 'move_right');
    const slick = b.onFloor && !!b.floorSolid?.slick; // glass or ice underfoot: slow to turn, slow to stop
    const rate = axis !== 0 ? (slick ? this.acceleration * 0.4 : this.acceleration) : (slick ? 420 : this.braking);
    let cap = this.moveSpeed;
    if (input.isPressed('walk')) cap = Math.min(cap, this.walkSpeed);
    if (this.silkRemaining > 0) cap *= 0.5;
    if (b.onFloor && b.floorSolid?.wade) cap *= 0.55; // waist-deep water
    // the slide (Z): starts from the floor
    if (feel?.slide && input.justPressed('slide') && b.onFloor && this._slideRemaining <= 0 && this._slideCooldown <= 0 && !this.isDashing() && this._attackVisualRemaining <= 0 && !this.isGuarding && !this._crouched) {
      if (axis !== 0) this.facing = axis > 0 ? 1 : -1;
      this._slideSlick = slick; this._slideRemaining = this.slideDuration * (slick ? 1.8 : 1); this._slideCooldown = this.slideCooldown; this._dodgeRemaining = this.slideDodge; this._setHeight(this.slideHeight);
      b.vx = this.facing * this.slideSpeed; this.emit('effect', 'slide', [b.cx - this.facing * 10, b.cy + this.slideHeight / 2], this.facing);
    }
    const guarding = this.isGuarding;
    this._guardHeld = guarding ? this._guardHeld + dt : 0;
    if (this._slideRemaining > 0) {
      this._slideRemaining -= dt;
      b.vx = moveToward(b.vx, this.facing * this.slideMinSpeed, (this._slideSlick ? 220 : 600) * dt); // the slide bleeds speed, slowly on ice
      if (this._slideRemaining <= 0 && !(feel?.slide && input.isPressed('slide'))) this._tryStand();
    } else if (this.isLow) {
      // low: crawling under a ceiling (forced) or while Z is held (by choice); stand when both end and there is room
      b.vx = moveToward(b.vx, axis * this.crawlSpeed, rate * dt); if (axis !== 0) this.facing = axis > 0 ? 1 : -1;
      if (!(feel?.slide && input.isPressed('slide') && b.onFloor)) this._tryStand(); else this._crouched = this._standBlocked();
    } else if (guarding) b.vx = moveToward(b.vx, 0, this.braking * dt); // standing fast
    else if (feel?.dashJump && this._dashJump && !b.onFloor && axis * this._dashJumpDir >= 0) b.vx = moveToward(b.vx, this._dashJumpDir * this.dashJumpSpeed, this.acceleration * dt); // dash momentum carried through the jump
    else if (this._wallLock > 0) { /* committed to the wall jump for an instant */ }
    else b.vx = moveToward(b.vx, axis * cap, rate * dt);
    if (axis !== 0 && this._attackVisualRemaining <= 0 && !this.isDashing() && this._wallLock <= 0 && this._slideRemaining <= 0 && !guarding) this.facing = axis > 0 ? 1 : -1;
    // wall slide: airborne and falling with a wall right beside the body (a direct probe, not the
    // sweep flag, so touching a wall counts even before the body pushes into it)
    this._wallSliding = false;
    this._wallBeside = feel?.wallJump && !b.onFloor && !this.isDashing() ? (this._probeWall(axis || this.facing) || this._probeWall(-(axis || this.facing))) : 0;
    this._wallCoyote = this._wallBeside ? this.wallCoyoteDuration : Math.max(0, this._wallCoyote - dt);
    if (this._wallBeside && b.vy > 0 && axis === this._wallBeside) {
      this._wallSliding = true; this._wallSide = this._wallBeside;
      b.vy = Math.min(b.vy, this.wallSlideSpeed);
      if (this._slideStepRemaining <= 0) { this._slideStepRemaining = 0.14; this.emit('effect', 'wall_slide', [b.cx + this._wallSide * 14, b.cy + 10], -this._wallSide); }
    }
    if (input.justPressed('jump')) this._jumpBufferRemaining = this.jumpBufferDuration;
    const wallJumpReady = feel?.wallJump && this._jumpBufferRemaining > 0 && !b.onFloor && !this.isDashing() && (this._wallBeside || this._wallCoyote > 0);
    if (wallJumpReady) {
      // wall jump: away from the wall, committed for an instant (wins over a lingering coyote jump)
      const away = -(this._wallBeside || this._wallSide || this.facing);
      b.vy = this.wallJumpVy; b.vx = away * this.wallJumpVx; this.facing = away;
      this._wallLock = this.wallLockDuration; this._jumpBufferRemaining = 0; this._coyoteRemaining = 0; this._wallCoyote = 0; this._wallSliding = false; this._dashJump = false;
      this._airJumps = this.airJumps; // a wall jump gives the glass step back
      this.emit('effect', 'wall_jump', [b.cx - away * 14, b.cy + 10], away);
    } else if (this._jumpBufferRemaining > 0 && this._coyoteRemaining > 0 && !this._crouched && (this._slideRemaining <= 0 || !this._standBlocked())) {
      if (this._slideRemaining > 0 && this._tryStand()) { this._slideRemaining = 0; this._dodgeRemaining = 0; b.vx = this.facing * this.slideSpeed * 0.95; this._dashJump = true; this._dashJumpDir = this.facing; } // slide jump: a long leap
      b.vy = this.jumpVelocity;
      if (!input.isPressed('jump')) b.vy *= 0.52;
      this._jumpBufferRemaining = 0; this._coyoteRemaining = 0;
      if (feel?.dashJump && this.isDashing()) { this._dashJump = true; this._dashJumpDir = this.dashDirection; }
      this.emit('effect', 'jump', [b.cx, b.cy + 26], this.facing);
    } else if (feel?.airJump && this.abilities.airJump && input.justPressed('jump') && this._airJumps > 0 && !b.onFloor && this._coyoteRemaining <= 0 && !this.isDashing() && !this._wallSliding) {
      // the glass step: a pane of gold glass under the feet, shattering as the Shard leaps off it
      b.vy = this.jumpVelocity * this.airJumpScale; this._airJumps--; this._jumpBufferRemaining = 0; this._dashJump = false;
      this.emit('effect', 'air_jump', [b.cx, b.cy + 26], this.facing);
    }
    if (input.justReleased('jump') && b.vy < 0 && this._wallLock <= 0) b.vy *= 0.52;
    // silk glide: holding jump while falling spreads the silk and slows the fall
    this._gliding = !!(feel?.glide && this.abilities.glide && !b.onFloor && b.vy > 0 && input.isPressed('jump') && !this._wallSliding && !this.isDashing() && this._attackVisualRemaining <= 0);
    if (this._gliding) { b.vy = Math.min(b.vy, this.glideFall); this._glideStrand -= dt; if (this._glideStrand <= 0) { this._glideStrand = 0.18; this.emit('effect', 'glide', [b.cx - this.facing * 8, b.cy - 20], this.facing); } }
    if (input.justPressed('attack')) this.tryAttack();
    if (input.justPressed('temporal_dash')) this.tryDash();
    if(this.progressiveChant){
      if(!this.abilities.chant)this.cancelChantCharge();
      if(input.justPressed('chant')){
        this.cancelChantCharge();
        if(this.abilities.chant&&this.chantCooldownRemaining<=0&&this.health>0&&this._hurtRemaining<=0)this._chantActive=true;
      }
      if(this._chantActive){
        if(input.isPressed('chant'))this._chantSeconds=Math.min(CHANT_MAX_HOLD,this._chantSeconds+dt);
        else if(input.justReleased('chant')){const fraction=chantFraction(this._chantSeconds);this.cancelChantCharge();this.tryChant(fraction);}
        else this.cancelChantCharge();
      }
    } else if (feel?.chargedChant) {
      if (input.justPressed('chant') && this.abilities.chant) this._chantHeld = 0.0001;
      else if (this._chantHeld > 0 && input.isPressed('chant')) this._chantHeld += dt;
      if (this._chantHeld > 0 && !input.isPressed('chant')) { const charge = this._chantHeld - 0.0001 >= this.chantChargeTime ? 1 : 0; this._chantHeld = 0; this.tryChant(charge); }
    } else if (input.justPressed('chant')) this.tryChant();
    // combo: a queued press starts the next swing as soon as the active phase ends
    if (feel?.combo && this._comboQueued && this._attackVisualRemaining > 0 && this.attackElapsed >= this._swingWindup + this._swingActive) {
      this._comboQueued = false; this._attackVisualRemaining = 0; this.attackCooldownRemaining = 0;
      this._startSwing(this._pickVariant());
    }
    const dashingThisStep = this.isDashing();
    if (dashingThisStep) {
      const fraction = Math.min(this.dashTimeRemaining, dt) / Math.max(dt, 0.0001);
      b.vx = this.dashDirection * Math.max(this._backstep ? this.backstepSpeed : this.dashSpeed, 0) * fraction;
      // time-slip: dashing through an enemy's landing blow refreshes the dash at once
      if (feel?.slip && !this._slipped) {
        for (const t of this.world.capsuleOverlaps(b.cx - 40, b.cy, b.cx + 40, b.cy, 30, LAYER.TARGETS, 8)) {
          const o = t.owner;
          if (o && STRIKING.has(o.state) && o.health > 0) { this._slipped = true; this.dashCooldownRemaining = this.slipRefresh; this.emit('effect', 'slip', [b.cx, b.cy - 10], this.dashDirection); this.emit('slipped', o); break; }
        }
      }
    }
    const fallSpeed = b.vy;
    const before = [b.cx, b.cy];
    b.moveAndSlide(this.world, dt);
    if (dashingThisStep) {
      this._emitDashTrail(before, [b.cx, b.cy]);
      this.dashTimeRemaining = Math.max(0, this.dashTimeRemaining - dt);
      const blocked = b.onWall && b.wallNormalX * this.dashDirection < -0.5;
      if (blocked) this.dashTimeRemaining = 0;
      if (!this.isDashing()) {
        if (feel?.dashJump && this._dashJump && !b.onFloor && !blocked) b.vx = this._dashJumpDir * this.dashJumpSpeed;
        else b.vx = (!blocked && axis * this.dashDirection > 0) ? this.dashDirection * this.moveSpeed : 0;
      }
    }
    if (feel?.mantle && !b.onFloor && this._wallLock <= 0 && b.vy > -220 && !this.isDashing() && (b.onWall || this._probeWall(axis || this.facing))) this._tryMantle(axis || this.facing);
    if (this.swingVariant === SWING.POGO && this._attackVisualRemaining > 0 && this.attackPhase === 'active' && this.pogoSurfaces) this._checkPogoSurfaces();
    if (this.swingVariant === SWING.BREAK && this._attackVisualRemaining > 0 && this.attackPhase === 'active' && b.onFloor) b.vx = this._attackFacing * 300; // the guard break lunges
    if (b.onFloor) this._wallSliding = false;
    if (!wasGrounded && b.onFloor && fallSpeed > 180) this.emit('effect', 'land', [b.cx, b.cy + 26], 0);
    this._stepRemaining = Math.max(0, this._stepRemaining - dt);
    if (b.onFloor && Math.abs(b.vx) > 90 && this._stepRemaining <= 0) {
      this.emit('effect', 'step', [b.cx, b.cy + 25], -this.facing);
      this._stepRemaining = 0.16;
    }
    if (this.attackElapsed > this._previousAttackElapsed && this._previousAttackElapsed < this._swingWindup + this._swingActive && this.attackElapsed >= this._swingWindup) this._checkAttackHits();
    if (b.cy > this.killY) { if(this.onFall)this.onFall();else this.respawn(); }
    this._updateAnimationState();
  }

  /** A closed arena seal takes precedence over a coincident climbable wall. */
  _sealedSide(side) {
    if(!side||this.body.mask===LAYER.WORLD)return false;
    const b=this.body,face=b.cx+side*b.hw;
    return this.world.solidsFor(b.mask).some(s=>s.noClimb&&Math.abs((side>0?s.cx-s.hw:s.cx+s.hw)-face)<=4&&b.cy+b.hh>s.cy-s.hh&&b.cy-b.hh<s.cy+s.hh);
  }

  /** Is a wall flush against the body on `side` (-1 left, +1 right)? Returns the side or 0. */
  _probeWall(side) {
    if (!side||this._sealedSide(side)) return 0;
    const b = this.body, faceX = b.cx + side * b.hw;
    for (const s of this.world.solidsFor(LAYER.WORLD)) {
      if (!s.enabled||s.noClimb) continue;
      const edge = side > 0 ? s.cx - s.hw : s.cx + s.hw;
      if (Math.abs(edge - faceX) > 2.5) continue;
      if (b.cy + b.hh - 2 <= s.cy - s.hh || b.cy - b.hh + 2 >= s.cy + s.hh) continue; // no vertical overlap
      if (s.cy - s.hh > b.cy - b.hh + 48) continue; // a ledge the torso overlaps is a mantle, not a wall
      return side;
    }
    return 0;
  }

  /** The down-thrust can also bounce off hazards the scene lists (silk spears, shockwaves). */
  _checkPogoSurfaces() {
    const b = this.body, tipX = b.cx + this._attackFacing * 4, tipY = b.cy + 8 + 24;
    for (const r of this.pogoSurfaces()) {
      if (tipX < r.x - 6 || tipX > r.x + r.w + 6 || tipY < r.y - 4 || tipY > r.y + r.h) continue;
      b.vy = this.pogoBounce; this.attackCooldownRemaining = 0; this._attackVisualRemaining = 0; this.attackPhase = 'idle'; this._dashJump = false; this._airJumps = this.airJumps;
      this.emit('effect', 'pogo', [b.cx, b.cy + 26], this._attackFacing); this.emit('pogo_hazard', r);
      return true;
    }
    return false;
  }

  /** Ledge mantle: touching a wall whose top is about chest height, with room above, climbs onto it. */
  _tryMantle(preferred = 0) {
    const b = this.body, side = b.onWall ? -b.wallNormalX : preferred; // the wall is on this side
    if (!side||this._sealedSide(side)) return false;
    const faceX = b.cx + side * b.hw, top = b.cy - b.hh;
    for (const s of this.world.solidsFor(LAYER.WORLD)) {
      if (!s.enabled||s.noClimb) continue;
      const edge = side > 0 ? s.cx - s.hw : s.cx + s.hw;
      if (Math.abs(edge - faceX) > 2.5) continue;
      const ledge = s.cy - s.hh;
      if (ledge < top - 6 || ledge > top + 48) continue;
      if (b.cy + b.hh <= ledge) continue; // not actually beside the wall
      const nx = edge + side * (b.hw + 1), ny = ledge - b.hh - 0.5;
      const blocked = this.world.solidsFor(LAYER.WORLD).some((o) => o.enabled && Math.abs(o.cx - nx) < o.hw + b.hw - 0.5 && Math.abs(o.cy - ny) < o.hh + b.hh - 0.5);
      if (blocked) continue;
      b.cx = nx; b.cy = ny; b.vy = 0; b.vx = side * 60; b.onWall = false; this._dashJump = false;
      this.emit('effect', 'mantle', [edge, ledge], side);
      return true;
    }
    return false;
  }

  isDashing() { return this.dashTimeRemaining > 0; }

  tryDash() {
    if (!this.abilities.dash || this.silkRemaining > 0) return false;
    if (this.health <= 0 || this._hurtRemaining > 0 || this.isDashing() || this.dashCooldownRemaining > 0) return false;
    if (this.feel?.guard && this.isGuarding) {
      // backstep: a short dodge away from what you face, the guard kept
      this.dashDirection = -this.facing; this.dashTimeRemaining = this.backstepDuration; this.dashCooldownRemaining = this.backstepCooldown; this._dodgeRemaining = this.backstepDuration + 0.05; this._backstep = true;
      this._dashTrailDistance = 0; this.emit('effect', 'dash_start', [this.body.cx, this.body.cy - 4], this.dashDirection); this._updateAnimationState();
      return true;
    }
    this._backstep = false;
    const axis = this.input ? this.input.axis('move_left', 'move_right') : 0;
    if (axis !== 0) this.dashDirection = axis > 0 ? 1 : -1;
    else if (Math.abs(this.body.vx) > 12) this.dashDirection = this.body.vx > 0 ? 1 : -1;
    else this.dashDirection = this.facing;
    if (this._attackVisualRemaining <= 0) this.facing = this.dashDirection;
    this.dashTimeRemaining = Math.max(this.dashDuration, 0.01);
    this.dashCooldownRemaining = Math.max(this.dashCooldown, this.dashTimeRemaining);
    this._dashTrailDistance = 0; this._dashJump = false; this._wallSliding = false; this._slipped = false;
    this.emit('effect', 'dash_start', [this.body.cx, this.body.cy - 4], this.dashDirection);
    this._updateAnimationState();
    return true;
  }

  _emitDashTrail(from, to) {
    const travel = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (travel <= 0.001) return;
    let next = 18 - this._dashTrailDistance, count = 0;
    while (next <= travel && count < 16) {
      const t = next / travel;
      this.emit('effect', 'dash_trail', [lerp(from[0], to[0], t), lerp(from[1], to[1], t) - 4], this.dashDirection);
      next += 18; count++;
    }
    this._dashTrailDistance = (this._dashTrailDistance + travel) % 18;
  }

  /** Which swing the situation calls for. */
  _pickVariant() {
    const feel = this.feel, b = this.body, airborne = !b.onFloor;
    if (feel?.pogo && airborne && this.input?.isPressed('down')) return SWING.POGO;
    if (feel?.slide && this._slideRemaining > 0) return SWING.SLIDE;
    if (feel?.guard && this.isGuarding) return SWING.BREAK;
    if (feel?.dashStrike && this.isDashing()) return SWING.THRUST;
    if (feel?.risingCut && airborne && b.vy < -120) return SWING.RISING;
    if (feel?.combo && this.comboIndex >= 2) return SWING.FINISHER;
    return 1 - (this.attackVariant % 2);
  }

  get isGuarding() { return !!(this.feel?.guard && this.body.onFloor && this.input?.isPressed('guard') && this._slideRemaining <= 0 && !this.isDashing() && this._attackVisualRemaining <= 0 && !this.isLow && !(this._guardBroken > 0)); }
  get isSliding() { return this._slideRemaining > 0; }
  get isCrouched() { return this._crouched; }

  /** Grow or shrink the collider around the feet. */
  _setHeight(h) { const b = this.body; const bottom = b.cy + b.hh; b.hh = h / 2; b.cy = bottom - b.hh; }
  get isLow() { return this.body.hh * 2 < this.standHeight; }
  /** Would standing up at this spot overlap anything, a ceiling or the side of a ledge? Any overlap counts (the
   *  engine's own test): the old half-pixel allowance let the Shard stand up inside a ledge's corner, and a sweep
   *  ignores a solid the body already overlaps, so it went on into it (web/tools/glitch_hunt.js, the crypts). */
  _standBlocked() { const b = this.body, stand = { cx: b.cx, cy: b.cy + b.hh - this.standHeight / 2, hw: b.hw, hh: this.standHeight / 2 }; return this.world.solidsFor(LAYER.WORLD).some((o) => o.enabled && overlaps(stand, o)); }
  /** Stand up if there is room; otherwise stay crouched and keep crawling. */
  _tryStand() {
    const blocked = this._standBlocked();
    if (blocked) { if (!this.isLow) this._setHeight(this.slideHeight); this._crouched = true; return false; }
    this._setHeight(this.standHeight); this._crouched = false; return true;
  }

  tryAttack() {
    if (this.health <= 0 || this._hurtRemaining > 0 || this._attackLock > 0 || (this.isLow && this._slideRemaining <= 0)) return false;
    if (this.attackCooldownRemaining > 0 || this._attackVisualRemaining > 0) {
      // a press during the swing or its cooldown queues the next link of the combo
      if (this.feel?.combo && this._attackVisualRemaining > 0 && this.comboIndex < 3 && this.swingVariant <= SWING.LIGHT_B) { this._comboQueued = true; this._comboBuffer = this.comboBufferDuration; return true; }
      return false;
    }
    return this._startSwing(this._pickVariant());
  }

  _startSwing(variant) {
    const timing = SWING_TIMING[variant] ?? SWING_TIMING[SWING.LIGHT_A];
    if (variant <= SWING.LIGHT_B) { this._swingWindup = Math.max(this.attackWindup, 0.02); this._swingActive = Math.max(this.attackDuration, 0.04); this._swingRecovery = Math.max(this.attackRecovery, 0.04); this.attackCooldownRemaining = this.attackCooldown; }
    else { this._swingWindup = timing.windup; this._swingActive = timing.active; this._swingRecovery = timing.recovery; this.attackCooldownRemaining = timing.cooldown; }
    if (this.swingTime !== 1) { const k = this.swingTime; this._swingWindup *= k; this._swingActive *= k; this._swingRecovery *= k; this.attackCooldownRemaining *= k; } // a quicker blade (story regions)
    this.swingVariant = variant; this.swingDamage = timing.damage;
    this.attackTimeRemaining = this._swingWindup + this._swingActive;
    this._attackFacing = this.facing;
    this._attackVisualRemaining = this.attackTotalTime();
    this.attackElapsed = 0; this._previousAttackElapsed = 0;
    this._previousAttackPosition = [this.body.cx, this.body.cy];
    this.attackPhase = 'windup'; this.attackVisualProgress = 0;
    this.attackVariant = variant <= SWING.LIGHT_B ? variant : this.attackVariant; // the light swings keep alternating sides
    if (variant <= SWING.LIGHT_B) this.comboIndex = this.feel?.combo ? this.comboIndex + 1 : 0;
    else if (variant === SWING.FINISHER) { this.comboIndex = 0; this.emit('effect', 'finisher', [this.body.cx + this.facing * 20, this.body.cy], this.facing); }
    this.animationState = 'attack';
    this._hitIds.clear();
    this.emit('attacked', variant);
    if (this.feel?.parry && variant !== SWING.POGO) this._tryClockParry();
    return true;
  }

  /** Clock parry: a swing begun in the last instant of an enemy's telegraph freezes it. */
  _tryClockParry() {
    const b = this.body, reach = 96;
    for (const target of this.world.capsuleOverlaps(b.cx, b.cy - 6, b.cx + this.facing * reach, b.cy - 6, 34, LAYER.TARGETS, 8)) {
      const o = target.owner;
      if (!o || typeof o.parry !== 'function' || !o.parryWindow) continue;
      if (this.world.segmentBlocked(b.cx, b.cy, target.cx, target.cy, LAYER.WORLD)) continue;
      if (o.parry(this)) {
        this.empowered = 1;
        this.emit('effect', 'clockparry', [target.cx, target.cy - 24], this.facing);
        this.emit('parried', o);
        return true;
      }
    }
    return false;
  }

  _checkAttackHits() {
    const start = Math.max(this._previousAttackElapsed, this._swingWindup);
    const finish = Math.min(this.attackElapsed, this._swingWindup + this._swingActive);
    if (finish <= start) return;
    const samples = clamp(Math.ceil((finish - start) / this._swingActive * 16), 1, 16);
    for (let i = 0; i <= samples; i++) {
      const t = lerp(start, finish, i / samples);
      const pose = this.getAttackPose(t);
      const angle = pose.angle;
      let cx = pose.wrist[0] + Math.cos(angle) * (21 + this.bladeExtension * 0.5), cy = pose.wrist[1] + Math.sin(angle) * (21 + this.bladeExtension * 0.5);
      cx *= this._attackFacing;
      const frameFraction = clamp((t - this._previousAttackElapsed) / Math.max(this.attackElapsed - this._previousAttackElapsed, 0.001), 0, 1);
      const ox = lerp(this._previousAttackPosition[0], this.body.cx, frameFraction);
      const oy = lerp(this._previousAttackPosition[1], this.body.cy, frameFraction);
      const worldAngle = this._attackFacing === 1 ? angle : Math.PI - angle;
      this._queryBlade(ox + cx, oy + cy, worldAngle);
    }
  }

  /** Blade capsule, radius 4 and original height 38 plus the tuned blade tip extension. */
  _queryBlade(x, y, angle) {
    const half = this.attackShapeHeight * 0.5 - this.attackShapeRadius;
    const dx = Math.cos(angle) * half, dy = Math.sin(angle) * half;
    for (const target of this.world.capsuleOverlaps(x - dx, y - dy, x + dx, y + dy, this.attackShapeRadius, LAYER.TARGETS, 16)) {
      const owner = target.owner;
      if (!owner || !owner.groups?.has('attack_targets') || typeof owner.receiveHit !== 'function') continue;
      if (this._hitIds.has(owner)) continue;
      if (this.world.segmentBlocked(this.body.cx, this.body.cy, target.cx, target.cy, LAYER.WORLD)) continue;
      this._hitIds.add(owner);
      // Owner request: only the actual boss-target blade hit gains 15%.
      // Ordinary enemies, chant projectiles, boss-owned attacks and all
      // timing remain exactly on the original damage path.
      const bossScale=owner.groups.has('boss')?(this.bossBladeScale??1)*(owner.type==='valerian'?(this.valerianBladeScale??1):1):1;
      const damage = (this.swingDamage + this.empowered) * this.damageScale * bossScale * swordDifficultyScale(this);
      const before=owner.health;
      const accepted = owner.receiveHit(damage, [this.body.cx, this.body.cy], this.swingVariant === SWING.FINISHER ? 'finisher' : this.swingVariant === SWING.POGO ? 'pogo' : this.swingVariant === SWING.BREAK ? 'guardbreak' : this.swingVariant === SWING.SLIDE ? 'slide' : undefined);
      if (accepted !== false) {
        // Only enemies that opt in to this explicit player-blade callback
        // receive the targeted recoil; chants and generic hits do not.
        owner.onPlayerBladeHit?.([this.body.cx, this.body.cy]);
        this.empowered = 0;
        const finishing = owner.groups.has('enemies') && owner.health <= 0;
        if (finishing && this._cameraShakeEnabled) this._cameraShake = 1.8;
        this.emit('effect', 'hit', [lerp(target.cx, x, 0.5), lerp(target.cy, y, 0.5)], this._attackFacing);
        this.emit('attack_connected', owner);
        if(before>0&&owner.health<=0)this.emit('enemy_defeated_by_player',owner);
        if (this.feel?.hitRefresh) this.dashCooldownRemaining = Math.min(this.dashCooldownRemaining, 0.18);
        if (this.swingVariant === SWING.FINISHER && owner.body && owner.body.mask && !owner.groups.has('boss') && !owner.superArmor) owner.body.vx = this._attackFacing * this.finisherKnockback; // the heavy blow sends them skidding
        if (this.swingVariant === SWING.POGO) {
          // the down-thrust bounces the Shard off what it struck and is ready again at once
          this.body.vy = this.pogoBounce; this.attackCooldownRemaining = 0; this._attackVisualRemaining = 0; this.attackPhase = 'idle'; this._dashJump = false; this._airJumps = this.airJumps; // a bounce gives the glass step back
          this.emit('effect', 'pogo', [this.body.cx, this.body.cy + 26], this._attackFacing);
          return;
        }
      }
    }
  }

  attackTotalTime() { return this._swingWindup + this._swingActive + this._swingRecovery; }

  _phaseAt(elapsed) {
    if (elapsed < this._swingWindup) return 'windup';
    if (elapsed < this._swingWindup + this._swingActive) return 'active';
    return elapsed < this.attackTotalTime() ? 'recovery' : 'idle';
  }

  /** Single source for the drawn weapon and the physics sweep (local, facing +x). */
  getAttackPose(atTime = -1) {
    const elapsed = atTime < 0 ? this.attackElapsed : atTime;
    const v = this.swingVariant;
    let startAngle = this.attackVariant % 2 === 0 ? -1.22 : 1.12, endAngle = this.attackVariant % 2 === 0 ? 1.19 : -1.13;
    let restWrist = [12, 0], swingWrist = (ang) => [12 + Math.cos(ang) * 3, -12 + Math.sin(ang) * 3];
    if (v === SWING.RISING) { startAngle = 1.0; endAngle = -1.95; swingWrist = (ang) => [10 + Math.cos(ang) * 3, -14 + Math.sin(ang) * 3]; }
    else if (v === SWING.FINISHER) { startAngle = -2.35; endAngle = 1.5; swingWrist = (ang) => [12 + Math.cos(ang) * 5, -14 + Math.sin(ang) * 4]; }
    else if (v === SWING.THRUST) { startAngle = -0.15; endAngle = 0.12; swingWrist = (ang) => [22 + Math.cos(ang) * 4, -9]; restWrist = [8, -10]; }
    else if (v === SWING.POGO) { startAngle = 1.3; endAngle = 1.75; swingWrist = () => [4, 8]; restWrist = [6, 0]; }
    else if (v === SWING.SLIDE) { startAngle = 0.5; endAngle = -0.35; swingWrist = (ang) => [20 + Math.cos(ang) * 3, 6]; restWrist = [10, 4]; }
    else if (v === SWING.BREAK) { startAngle = -0.6; endAngle = 0.05; swingWrist = (ang) => [24 + Math.cos(ang) * 6, -10]; restWrist = [6, -8]; }
    let angle, wrist;
    const w = this._swingWindup, a = this._swingActive, total = this.attackTotalTime();
    if (elapsed < w) {
      const t = smoothstep(0, w, elapsed);
      angle = lerp(0.57, startAngle, t);
      const sw = swingWrist(angle);
      wrist = [lerp(restWrist[0], sw[0], t), lerp(restWrist[1], sw[1], t)];
    } else if (elapsed < w + a) {
      const t = smoothstep(w, w + a, elapsed);
      angle = lerp(startAngle, endAngle, t);
      wrist = swingWrist(angle);
    } else {
      const t = smoothstep(w + a, total, elapsed);
      angle = lerp(endAngle, 0.57, t);
      const from = swingWrist(endAngle);
      wrist = [lerp(from[0], 12, t), lerp(from[1], 0, t)];
    }
    return { angle, wrist, phase: this._phaseAt(elapsed), variant: v };
  }

  /** Weaver silk: slows and forbids the dash for `seconds` (no health loss). */
  applySilk(seconds) {
    if (this.health <= 0) return false;
    this.silkRemaining = Math.max(this.silkRemaining, seconds);
    this.dashTimeRemaining = 0; this._dashJump = false;
    this.emit('effect', 'silk_bind', [this.body.cx, this.body.cy], 0);
    return true;
  }

  isWalking() { return !!this.input && this.input.isPressed('walk'); }

  /** The story player's release uses a normalized progressive charge; enemy/parity retain the old binary behavior. */
  get chantCharging(){return this.progressiveChant&&this._chantActive;}
  get chantChargeFraction(){return this.chantCharging?chantFraction(this._chantSeconds):0;}
  cancelChantCharge(){this._chantActive=false;this._chantSeconds=0;this._chantHeld=0;}
  get chantCountdown(){const remain=Math.max(0,this.chantCooldownRemaining-1e-9);return remain<=0?'':remain<1?(Math.ceil(remain*10)/10).toFixed(1):String(Math.ceil(remain));}
  tryChant(charged = 0) {
    if (!this.abilities.chant || this.chantCooldownRemaining > 0 || this.health <= 0 || this._hurtRemaining > 0) return false;
    const spec=this.progressiveChant?chantSpec(charged):null;
    this.chantCooldownRemaining = spec?.cooldown??this.chantCooldown;
    this.chantCharge = spec?.fraction??(charged?1:0);
    this.emit('chant', [this.body.cx + this.facing * 18, this.body.cy - 8], this.facing, this.chantCharge,spec);
    this.emit('effect', 'chant', [this.body.cx + this.facing * 18, this.body.cy - 8], this.facing);
    return true;
  }

  /** `kind` 'guardbreak' (the Shattered Vessel's S+J) breaks a held guard: no harm, but no guard for 0.6 s. */
  receiveDamage(amount, source, kind) {
    if (this.health <= 0 || amount <= 0 || this.invulnerabilityRemaining > 0) return false;
    if (this._dodgeRemaining > 0) { this.emit('effect', 'slip', [this.body.cx, this.body.cy - 10], this.facing); this.emit('dodged'); return false; }
    if (this.isGuarding && (source[0] - this.body.cx) * this.facing >= 0) {
      if (kind === 'guardbreak') { this._guardBroken = 0.6; this.body.vx = -this.facing * 60; this.emit('effect', 'cracked', [this.body.cx + this.facing * 16, this.body.cy - 10], this.facing); this.emit('guard_broken'); return false; }
      // blocked: no harm, a step back; perfect when the guard was raised within the window
      const perfect = this._guardHeld <= this.perfectBlockWindow;
      this.body.vx = -this.facing * (perfect ? 40 : 140); this._guardStun = perfect ? 0 : 0.12; this.blocks++;
      if (perfect) { this.perfectBlocks++; this.empowered = 1; this.dashCooldownRemaining = Math.min(this.dashCooldownRemaining, 0.05); this.emit('effect', 'perfectblock', [this.body.cx + this.facing * 18, this.body.cy - 8], this.facing); }
      else this.emit('effect', 'block', [this.body.cx + this.facing * 18, this.body.cy - 8], this.facing);
      this.emit('blocked', perfect);
      return false;
    }
    this.health = Math.max(0, this.health - amount);
    this.invulnerabilityRemaining = this.invulnerabilityDuration;
    this._hurtRemaining = 0.14; this._attackLock = this.hitAttackLock; // a landed blow cuts the swing short and holds the next
    this.dashTimeRemaining = 0; this._dashTrailDistance = 0; this._dashJump = false;
    this.attackTimeRemaining = 0; this._attackVisualRemaining = 0; this.attackPhase = 'idle';
    this.attackElapsed = 0; this._previousAttackElapsed = 0; this._jumpBufferRemaining = 0; this._coyoteRemaining = 0;
    this.comboIndex = 0; this._comboQueued = false; this.cancelChantCharge(); this._wallLock = 0; this._wallSliding = false; this.empowered = 0;
    if (this._slideRemaining > 0 || this.isLow) { this._slideRemaining = 0; this._tryStand(); }
    const away = this.body.cx >= source[0] ? 1 : -1;
    this.body.vx = away * 170; this.body.vy = -120;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy], away);
    this.emit('health_changed', this.health, this.healthMax);
    if (this.health === 0) {
      this.body.vx = 0; this.body.vy = 0;
      this.animationState = 'dead';
      this.emit('effect', 'death', [this.body.cx, this.body.cy], 0);
      this.emit('died');
    } else this.animationState = 'hurt';
    return true;
  }

  _updateAnimationState() {
    const b = this.body;
    if (this.health <= 0) this.animationState = 'dead';
    else if (this._hurtRemaining > 0) this.animationState = 'hurt';
    else if (this._attackVisualRemaining > 0) this.animationState = 'attack';
    else if (this.isDashing()) this.animationState = 'dash';
    else if (this._slideRemaining > 0) this.animationState = 'slide';
    else if (this.isLow) this.animationState = Math.abs(b.vx) > 12 ? 'crawl' : 'crouch';
    else if (this.isGuarding) this.animationState = 'guard';
    else if (this._wallSliding && !b.onFloor) this.animationState = 'wallslide';
    else if (this._gliding) this.animationState = 'glide';
    else if (!b.onFloor) this.animationState = b.vy < -10 ? 'jump' : 'fall';
    else this.animationState = Math.abs(b.vx) > 12 ? 'run' : 'idle';
  }

  respawn() {
    const b = this.body;
    b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.vx = 0; b.vy = 0;
    this.facing = 1;
    this.attackTimeRemaining = 0; this.attackCooldownRemaining = 0;
    this.dashTimeRemaining = 0; this.dashCooldownRemaining = 0; this.dashDirection = 1; this._dashTrailDistance = 0;
    this._coyoteRemaining = 0; this._jumpBufferRemaining = 0; this._hitIds.clear();
    this.health = this.healthMax; this.invulnerabilityRemaining = 0; this._hurtRemaining = 0; this.silkRemaining = 0; this.chantCooldownRemaining = 0;
    this._attackVisualRemaining = 0; this.attackPhase = 'idle'; this.attackElapsed = 0; this._previousAttackElapsed = 0;
    this.attackVisualProgress = 1; this.animationState = 'idle';
    this.comboIndex = 0; this._comboQueued = false; this._comboBuffer = 0; this.swingVariant = SWING.LIGHT_A; this.swingDamage = 1; this.empowered = 0;
    this._wallLock = 0; this._wallSliding = false; this._dashJump = false; this.cancelChantCharge(); this.chantCharge = 0;
    this._slideRemaining = 0; this._slideCooldown = 0; this._dodgeRemaining = 0; this._guardHeld = 0; this._guardStun = 0; this._guardBroken = 0; this._backstep = false; this._crouched = false; this._gliding = false; if (this.isLow) this._setHeight(this.standHeight);
    this._cameraShake = 0; this.camera.offsetX = 0; this.camera.offsetY = 0; this.camera.resetRequested = true;
    this.emit('health_changed', this.health, this.healthMax);
    this.emit('respawned');
  }
}
