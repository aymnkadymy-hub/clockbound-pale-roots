// Port of scripts/vfx/effects.gd: one pool, fixed caps, seeded RNG, deterministic.
import { Rng } from '../../engine/core/rng.js';

export const MAX_PARTICLES = 160;
export const MAX_RINGS = 24;

const KINDS = {
  dash_start: { count: 8, energy: 60, lifetime: 0.22, gravity: 0, shard: true, color: '#e3be70', ring: ['#e3be70', 23, 0.22, 1.0, true] },
  dash_trail: { count: 2, energy: 16, lifetime: 0.24, gravity: 0, shard: true, color: '#d8b567' },
  step: { count: 3, energy: 24, lifetime: 0.22, color: '#8caaa9' },
  jump: { count: 11, energy: 70, lifetime: 0.30, ring: ['#94c2c4', 17, 0.30, 0.25, false] },
  land: { count: 16, energy: 95, lifetime: 0.38, ring: ['#b5d5ce', 25, 0.34, 0.22, false] },
  hit: { count: 9, energy: 155, lifetime: 0.22, gravity: 40, shard: true, color: '#e7c67f', ring: ['#e7c67f', 19, 0.24, 1.0, true] },
  enemy_hit: { count: 9, energy: 110, lifetime: 0.30, gravity: 100, shard: true, color: '#819194' },
  death: { count: 32, energy: 145, lifetime: 0.62, color: '#9cbdca', gravity: -40, ring: ['#c4e4d8', 34, 0.45, 1.0, false] },
  enemy_death: { count: 36, energy: 155, lifetime: 0.70, color: '#686978', gravity: -30, ring: ['#98a5a1', 28, 0.28, 0.5, false] },
  slam: { count: 28, energy: 190, lifetime: 0.5, color: '#b9b2a0', gravity: 220, ring: ['#d9d2c0', 46, 0.4, 0.22, false] },
  silk: { count: 16, energy: 130, lifetime: 0.45, gravity: 60, shard: true, color: '#9b2334', ring: ['#c2374b', 30, 0.35, 1.0, false] },
  light: { count: 14, energy: 55, lifetime: 0.9, gravity: -60, color: '#ffe9b0', ring: ['#fff1c8', 34, 0.6, 1.0, true] },
  parry: { count: 10, energy: 140, lifetime: 0.25, gravity: 80, shard: true, color: '#cfe9f5', ring: ['#e3f6ff', 16, 0.2, 1.0, false] },
  glass_crack: { count: 6, energy: 60, lifetime: 0.3, gravity: 120, shard: true, color: '#9fd3e6' },
  glass_shatter: { count: 30, energy: 170, lifetime: 0.6, gravity: 260, shard: true, color: '#b7e3f0', ring: ['#d8f1f8', 26, 0.3, 0.6, false] },
  bite: { count: 8, energy: 90, lifetime: 0.25, gravity: 60, shard: true, color: '#9fd3e6' },
  spit: { count: 5, energy: 40, lifetime: 0.3, gravity: 40, color: '#1a1420' },
  silk_bind: { count: 16, energy: 70, lifetime: 0.6, gravity: 30, shard: true, color: '#1a1420', ring: ['#3a2a3a', 22, 0.4, 1.0, false] },
  chant: { count: 6, energy: 60, lifetime: 0.3, gravity: 0, color: '#8fe0ff', ring: ['#8fe0ff', 22, 0.3, 1.0, false] },
  weaver_death: { count: 22, energy: 120, lifetime: 0.6, gravity: 200, color: '#2a1f30', ring: ['#5a3f5a', 24, 0.3, 0.6, false] },
  // a boss's ladder of forms (web/game/boss_ladder.js): a blow that rings off it while it changes, the light it gathers,
  // the burst of its new form, the glow before a volley
  form_immune: { count: 7, energy: 120, lifetime: 0.22, gravity: 60, shard: true, color: '#f4f1e6', ring: ['#fffaf0', 14, 0.18, 1.0, false] },
  form_gather: { count: 26, energy: 40, lifetime: 1.1, gravity: -90, color: '#ffe9b0', ring: ['#fff1c8', 70, 0.5, 0.8, false] },
  form_rise: { count: 40, energy: 230, lifetime: 0.75, gravity: 120, shard: true, color: '#fff3d6', ring: ['#fff8e6', 64, 0.45, 1.0, true] },
  form_flare: { count: 12, energy: 70, lifetime: 0.5, gravity: -40, color: '#ffd9a0', ring: ['#ffe6b8', 30, 0.5, 0.9, false] },
  // the last second (web/game/last_second.js): gold shards where the Shard was, a clock ring where it returns
  rewind_from: { count: 18, energy: 55, lifetime: 0.45, gravity: -50, shard: true, color: '#f0b429', ring: ['#ffe08a', 24, 0.32, 1.0, false] },
  rewind: { count: 22, energy: 85, lifetime: 0.5, gravity: -20, shard: true, color: '#ffe08a', ring: ['#fff1c8', 40, 0.45, 1.0, true] },
  rewind_fail: { count: 6, energy: 35, lifetime: 0.3, gravity: 80, shard: true, color: '#8a8070' },
  // the burst as a boss's change of form begins (boss_ladder.js BURST): a wide ring of light and shards flung outward
  form_burst: { count: 44, energy: 300, lifetime: 0.55, gravity: 80, shard: true, color: '#fff3d6', ring: ['#fff8e6', 150, 0.42, 1.0, false] },
  // the glass step (player.js, abilities.airJump): a pane of gold glass under the feet shatters as the Shard leaps off it
  air_jump: { count: 14, energy: 80, lifetime: 0.4, gravity: 260, shard: true, color: '#f6e7b8', ring: ['#ffe9b0', 20, 0.28, 0.25, false] },
};

export class Effects {
  constructor(seed = 271828) {
    this.particles = []; this.rings = []; this.rng = new Rng(seed); this.processing = false;
  }

  burst(at, kind, direction = 0) {
    const k = KINDS[kind] ?? {};
    const count = k.count ?? 10, energy = k.energy ?? 75, lifetime = k.lifetime ?? 0.38;
    const color = k.color ?? '#c5d2cd', gravity = k.gravity ?? 180, shard = !!k.shard;
    if (k.ring) this._ring(at, ...k.ring);
    const r = this.rng;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const spread = r.randfRange(-Math.PI, Math.PI);
      const speed = r.randfRange(energy * 0.25, energy);
      let vx = Math.cos(spread) * speed, vy = Math.sin(spread) * speed;
      if (kind === 'step' || kind === 'jump' || kind === 'land') { vy = -Math.abs(vy) * 0.65; vx *= 1.4; }
      else if (kind === 'dash_trail') { vx = -direction * 20; vy = r.randfRange(-3, 3); }
      else vx += direction * energy * 0.30;
      const tintMix = r.randfRange(0, 0.3);
      const life = lifetime * r.randfRange(0.65, 1.25);
      const size = shard ? r.randfRange(2, 5) : r.randfRange(1, 2.6);
      const px = at[0] + r.randfRange(-4, 4), py = at[1] + r.randfRange(-3, 3);
      this.particles.push({ x: px, y: py, vx, vy, life, total: life, size, color, tintMix, gravity, shard,
        timeSpark: kind === 'hit' || kind === 'dash_start', dashStreak: kind === 'dash_trail', direction });
    }
    this.processing = true;
  }

  clearAll() { this.particles.length = 0; this.rings.length = 0; this.processing = false; }
  activeCount() { return this.particles.length; }

  _ring(at, color, radius, lifetime, vertical, clock = false) {
    if (this.rings.length >= MAX_RINGS) this.rings.shift();
    this.rings.push({ x: at[0], y: at[1], color, radius, life: lifetime, total: lifetime, vertical, clock });
  }

  process(dt) {
    if (!this.processing) return;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.vx *= Math.exp(-3 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life -= dt;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }
    if (this.particles.length === 0 && this.rings.length === 0) this.processing = false;
  }
}
