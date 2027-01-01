// Port of scripts/player/player_visual.gd state (pose parameters only; drawing is the rig).
import { clamp, lerp } from '../../engine/core/geom.js';
import { gaitParams } from '../../svg/src/gait.js';

export class HeroAnimator {
  constructor(player) {
    this.player = player;
    this.animationEnabled = true;
    this.currentState = 'idle'; this.animationClock = 0;
    this._face = 1; this._speedRatio = 0; this._lean = 0; this._bob = 0; this._squash = 1;
    this._attackProgress = 0; this._attackVariant = 0; this._invulnerable = false;
    this.weaponAngle = 0.57; this.weaponWrist = [12, 0]; this.weaponPhase = 'idle';
    this._gaitPhase = 0; this._capeLift = 0; this._airBlend = 0; this._landingRemaining = 0; this._wasAirborne = false;
    this.alpha = 1;
  }

  step(dt) {
    const p = this.player, b = p.body;
    this.currentState = p.animationState;
    this._face = p.facing;
    const speed = p.moveSpeed;
    this._speedRatio = clamp(Math.abs(b.vx) / Math.max(speed, 1), 0, 1);
    this._attackProgress = clamp(p.attackVisualProgress, 0, 1);
    this._attackVariant = p.attackVariant;
    this._invulnerable = p.invulnerabilityRemaining > 0;
    if (this.currentState === 'attack') {
      const pose = p.getAttackPose();
      this.weaponAngle = pose.angle; this.weaponWrist = pose.wrist; this.weaponPhase = pose.phase;
    } else this.weaponPhase = 'idle';
    if (this.animationEnabled) {
      this.animationClock += dt;
      // the gait advances with the ground actually covered (not a fixed 150 px per cycle), and only on
      // the floor: a planted foot then moves back at exactly the ground speed and never skates
      if (b.onFloor) this._gaitPhase += this._face * b.vx * dt * Math.PI * 2 / gaitParams(this._speedRatio,p.gaitSpeedFactor??1).cycle;
      const airborne = !b.onFloor;
      if (this._wasAirborne && !airborne) this._landingRemaining = 0.13;
      this._wasAirborne = airborne;
      this._landingRemaining = Math.max(0, this._landingRemaining - dt);
      const secondary = 1 - Math.exp(-dt * 12);
      this._capeLift = lerp(this._capeLift, this._speedRatio * 10 + (airborne ? 9 : 0), secondary);
      if (p.isDashing()) this._capeLift = lerp(this._capeLift, 22, secondary);
      this._airBlend = lerp(this._airBlend, clamp(b.vy / 560, -1, 1), secondary);
      let targetLean = b.vx * this._face / Math.max(speed, 1) * 0.10;
      let targetBob = Math.sin(this.animationClock * 2.7) * 0.8;
      let targetSquash = 1 + Math.sin(this.animationClock * 2.7) * 0.008;
      switch (this.currentState) {
        case 'run': targetBob = (Math.abs(Math.sin(this._gaitPhase)) - 0.4) * 2.2 * this._speedRatio; break; // lowest at mid-stance, highest as the feet change
        case 'jump': targetLean = 0.04; targetSquash = 1.04; break;
        case 'fall': targetLean = -0.045; targetSquash = 1.015; break;
        case 'attack': targetLean = Math.sin(this._attackProgress * Math.PI) * 0.16; targetBob = Math.sin(this._attackProgress * Math.PI) * 1.7; break;
        case 'dash': targetLean = 0.19 * p.dashDirection * this._face; targetSquash = 0.93; targetBob = 0.8; break;
        case 'wallslide': targetLean = -0.14; targetSquash = 1.03; targetBob = 2; break;
        case 'slide': targetLean = 0.32; targetSquash = 0.56; targetBob = 0; break;
        case 'crouch': case 'crawl': targetLean = 0.12; targetSquash = 0.6; targetBob = 0; break;
        case 'guard': targetLean = -0.06; targetSquash = 0.97; targetBob = 0.4; break;
        case 'glide': targetLean = 0.1; targetSquash = 1.0; targetBob = -2; break;
        case 'hurt': targetLean = -0.20; targetSquash = 0.91; break;
        case 'dead': targetLean = -0.28; targetBob = 11; targetSquash = 0.62; break;
      }
      if (this._landingRemaining > 0 && (this.currentState === 'idle' || this.currentState === 'run')) {
        const compression = Math.sin(this._landingRemaining / 0.13 * Math.PI);
        targetSquash -= compression * 0.09; targetBob += compression * 1.8;
      }
      const blend = 1 - Math.exp(-dt * 18);
      this._lean = lerp(this._lean, targetLean, blend);
      this._bob = lerp(this._bob, targetBob, blend);
      this._squash = lerp(this._squash, targetSquash, blend);
    }
    this.alpha = (this._invulnerable && Math.sin(this.animationClock * 37) > 0.25) ? 0.58 : 1;
  }

  /** Pose for the SVG rig (svg/src/hero.js heroParts). */
  pose() {
    const s = this.currentState, airborne = s === 'jump' || s === 'fall' || s === 'wallslide' || s === 'glide';
    return {
      state: s, stride: Math.sin(this._gaitPhase) * this._speedRatio, speedRatio: this._speedRatio, gaitSpeedFactor:this.player.gaitSpeedFactor??1, gait: this._gaitPhase, floor: this.player.body.hh,
      lift: this._capeLift, flutter: Math.sin(this.animationClock * 5) * 1.3, airborne, airBlend: this._airBlend,
      weaponAngle: s === 'attack' ? this.weaponAngle : undefined, wrist: s === 'attack' ? this.weaponWrist : undefined,
      sweep: s === 'attack' && this.weaponPhase === 'active', variant: this._attackVariant,
      face: this._face, bob: this._bob, lean: this._lean, squash: this._squash, alpha: this.alpha,
      idleWeaponWobble: Math.sin(this.animationClock * 2.7) * 0.025,
    };
  }
}
