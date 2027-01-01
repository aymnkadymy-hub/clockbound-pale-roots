// Weaver of Regret (STORY.md): a spider with a weeping human face, hanging upside down
// from the ceiling. It lowers itself to spit sticky black silk: it stings (one health) and
// binds: the Shard is slowed and loses the dash for a while (the owner found the spiders
// harmless, 2026-10-15). It can only be struck while lowered.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { clamp, lerp } from '../../engine/core/geom.js';

export class Weaver extends Emitter {
  /**
   * @param {{x:number, y:number, lowY:number, range?:number, health?:number, silkSeconds?:number}} d  y = hanging height, lowY = spitting height
   */
  constructor(world, d) {
    super();
    this.world = world; this.type = 'weaver'; this.name = 'Weaver';
    this.groups = new Set(['attack_targets', 'enemies']);
    this.body = world.addBody(new Body(d.x, d.y, 36, 40, { layer: LAYER.TARGETS, mask: 0, owner: this, name: 'Weaver' }));
    this.hangY = d.y; this.lowY = d.lowY; this.range = d.range ?? 380; this.silkSeconds = d.silkSeconds ?? 4;
    this.healthMax = d.health ?? 3; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.state = 'hang'; this.facing = 1; this.spawnPosition = [d.x, d.y];
    this._stateRemaining = 0; this._cooldown = 0.8; this._flashRemaining = 0; this._clock = 0; this._spat = false; this._drop = 0;
    this.spitCooldown = 1.6; this._biteCooldown = 0; this._bit = false;
    this.findPlayer = () => null;
    /** the scene supplies a projectile sink: (p) => void */
    this.spawnProjectile = () => {};
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get velocity() { return { x: 0, y: 0 }; }
  get lowered() { return this.body.cy >= this.hangY + (this.lowY - this.hangY) * 0.5; }

  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt;
    this._flashRemaining = Math.max(0, this._flashRemaining - dt);
    if (this.state === 'dead') { if (this._drop > 0) { b.vy = Math.min(b.vy + 1500 * dt, 900); b.cy += b.vy * dt; this._drop -= dt; } return; }
    if (!this.aiEnabled) return;
    if (p && p.health > 0 && Math.abs(p.x - b.cx) > 4) this.facing = p.x > b.cx ? 1 : -1;
    const sees = p && p.health > 0 && Math.abs(p.x - b.cx) <= this.range && p.y > this.hangY + 40 && !this.world.segmentBlocked(b.cx, this.lowY, p.x, p.y, LAYER.WORLD);
    switch (this.state) {
      case 'hang':
        this._cooldown -= dt; this._biteCooldown = Math.max(0, this._biteCooldown - dt);
        // a tuned weaver drops on a Shard passing right under it: it shudders first (the tell), then bites
        if (this.bite && p && p.health > 0 && this._biteCooldown <= 0 && Math.abs(p.x - b.cx) < 34 && p.y > this.hangY && p.y < this.lowY + 90) { this._setState('bite_wind', 0.3); break; }
        if (sees && this._cooldown <= 0) { this._setState('aim', 0.6); this._spat = false; }
        break;
      case 'bite_wind':
        this._stateRemaining -= dt; b.cx = this.spawnPosition[0] + Math.sin(this._clock * 60) * 1.5;
        if (this._stateRemaining <= 0) { b.cx = this.spawnPosition[0]; this._bit = false; this._biteY = p ? clamp(p.y - 30, this.hangY, this.lowY + 90) : this.lowY; this._setState('bite_drop', 0.18); }
        break;
      case 'bite_drop': {
        this._stateRemaining -= dt;
        b.cy = lerp(this.hangY, this._biteY ?? this.lowY, clamp(1 - this._stateRemaining / 0.18, 0, 1)); // down to the Shard's head
        if (!this._bit && p && p.health > 0 && Math.abs(p.x - b.cx) < 40 && Math.abs(p.y - b.cy) < 50) { this._bit = true; p.receiveDamage(1, [b.cx, b.cy]); this.emit('effect', 'bite', [p.x, p.y], this.facing); }
        if (this._stateRemaining <= 0) { this._biteCooldown = 2.2; this._setState('rise', 0.8); }
        break;
      }
      case 'aim': {
        this._stateRemaining -= dt;
        const k = clamp(1 - this._stateRemaining / 0.6, 0, 1);
        b.cy = lerp(this.hangY, this.lowY, k);
        if (this._stateRemaining <= 0) { this._setState('spit', 0.3); }
        break;
      }
      case 'spit':
        b.cy = this.lowY;
        if (!this._spat && this._stateRemaining <= 0.2 && p) {
          this._spat = true;
          const dx = p.x - b.cx, dy = (p.y - 10) - b.cy, len = Math.hypot(dx, dy) || 1;
          this.spawnProjectile({ kind: 'silk', x: b.cx + this.facing * 10, y: b.cy + 8, vx: dx / len * 260, vy: dy / len * 260 - 60, gravity: 300, life: 2.5, owner: this, radius: 9, damage: 1 });
          this.emit('effect', 'spit', [b.cx + this.facing * 12, b.cy + 8], this.facing);
          this.emit('spat');
        }
        this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('rise', 0.8);
        break;
      case 'rise': {
        this._stateRemaining -= dt;
        const k = clamp(1 - this._stateRemaining / 0.8, 0, 1);
        b.cy = lerp(this._riseFrom ?? this.lowY, this.hangY, k); // from wherever it hangs now
        if (this._stateRemaining <= 0) { b.cy = this.hangY; this._cooldown = this.spitCooldown; this._setState('hang'); }
        break;
      }
      case 'hurt':
        this._stateRemaining -= dt;
        if (this._stateRemaining <= 0) this._setState('rise', 0.8);
        break;
    }
  }

  /** Only a lowered weaver is in reach of the blade; a hanging one is untouchable. */
  /** Clock parry: as it draws breath to spit. It hangs low and stunned, in reach. */
  get parryWindow() { return (this.state === 'aim' && this._stateRemaining <= 0.2) || (this.state === 'spit' && this._stateRemaining > 0.1 && !this._spat) || (this.state === 'bite_wind' && this._stateRemaining <= 0.15); }
  parry() {
    if (!this.parryWindow) return false;
    this._flashRemaining = 0.15; this._setState('hurt', 0.9);
    this.emit('effect', 'parry', [this.body.cx, this.body.cy - 14], 0); this.emit('parried_by_player');
    return true;
  }

  receiveHit(damage, source) {
    if (this.health <= 0 || damage <= 0 || !this.lowered) return false;
    this.health = Math.max(0, this.health - damage);
    this.hitCount++;
    this._flashRemaining = 0.1;
    const away = source[0] <= this.body.cx ? 1 : -1;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy], away);
    if (this.health === 0) {
      this._setState('dead'); this.body.layer = 0; this.body.enabled = false; this._drop = 1.2; this.body.vy = 0;
      this.emit('effect', 'weaver_death', [this.body.cx, this.body.cy], away);
      this.emit('damaged', this.health); this.emit('defeated');
    } else { if (!this.superArmor) this._setState('hurt', 0.3); this.emit('damaged', this.health); } // super armor (story regions): the blow lands, the enemy does not flinch
    return true;
  }

  resetEnemy() {
    this._biteCooldown = 0; this._bit = false;
    const b = this.body;
    this.health = this.healthMax; this.hitCount = 0; b.cx = this.spawnPosition[0]; b.cy = this.spawnPosition[1]; b.vy = 0;
    this._cooldown = 0.8; this._flashRemaining = 0; this._spat = false; this._drop = 0; b.layer = LAYER.TARGETS; b.enabled = true;
    this._setState('hang'); this.emit('damaged', this.health);
  }

  _setState(next, duration = 0) { this._stateRemaining = duration; if (next === 'rise') this._riseFrom = this.body.cy; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }

  pose() {
    return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flashRemaining > 0,
      aim: this.state === 'aim' ? clamp(1 - this._stateRemaining / 0.6, 0, 1) : this.state === 'bite_wind' ? clamp(1 - this._stateRemaining / 0.3, 0, 1) : (this.state === 'spit' || this.state === 'bite_drop') ? 1 : 0,
      threadTop: this.hangY - 30 - this.body.cy, lowered: this.lowered };
  }
}
