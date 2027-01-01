// Platformer physics: static solids + character bodies with Godot CharacterBody2D
// semantics (move_and_slide, floor snap, wall normals, layers/masks), on axis-aligned
// rectangles only. Deterministic: plain doubles, fixed dt, no allocation surprises.
import { sweepX, sweepY, gapBelow, segmentHitsRect, capsuleHitsRect } from './geom.js';

export const LAYER = { WORLD: 1, PLAYER: 2, TARGETS: 4 };
const REST_MARGIN = 0.1; // Godot's safe margin is 0.08 px

/** A static rectangle. `layer` is a bitmask; `enabled=false` removes it from queries. */
export class Solid {
  constructor(cx, cy, w, h, { layer = LAYER.WORLD, oneWay = false, owner = null, name = '' } = {}) {
    this.cx = cx; this.cy = cy; this.hw = w * 0.5; this.hh = h * 0.5;
    this.layer = layer; this.oneWay = oneWay; this.owner = owner; this.name = name; this.enabled = true;
  }
  get w() { return this.hw * 2; } get h() { return this.hh * 2; }
  setSize(w, h) { this.hw = w * 0.5; this.hh = h * 0.5; }
}

/** Kinematic character: moves by velocity, collides with solids on `mask`, offers itself on `layer`. */
export class Body {
  constructor(cx, cy, w, h, { layer = LAYER.PLAYER, mask = LAYER.WORLD, owner = null, name = '' } = {}) {
    this.cx = cx; this.cy = cy; this.hw = w * 0.5; this.hh = h * 0.5;
    this.layer = layer; this.mask = mask; this.owner = owner; this.name = name; this.enabled = true;
    this.vx = 0; this.vy = 0;
    this.onFloor = false; this.onWall = false; this.onCeiling = false; this.wallNormalX = 0;
    this.floorSnapLength = 6;
    this.floorSolid = null;
  }
  get x() { return this.cx; } set x(v) { this.cx = v; }
  get y() { return this.cy; } set y(v) { this.cy = v; }

  /** Godot move_and_slide for AABBs: X sweep, Y sweep, rest contact, floor snap. */
  moveAndSlide(world, dt) {
    const solids = world.solidsFor(this.mask);
    const wasOnFloor = this.onFloor;
    this.onFloor = false; this.onWall = false; this.onCeiling = false; this.wallNormalX = 0; this.floorSolid = null;

    const sx = sweepX(this, this.vx * dt, solids);
    this.cx += sx.d;
    if (sx.hit) { this.onWall = true; this.wallNormalX = this.vx > 0 ? -1 : 1; this.vx = 0; }

    const sy = sweepY(this, this.vy * dt, solids);
    this.cy += sy.d;
    if (sy.hit) {
      if (this.vy > 0) { this.onFloor = true; this.floorSolid = sy.hit; }
      else this.onCeiling = true;
      this.vy = 0;
    }
    if (!this.onFloor && this.vy >= 0) {
      // resting contact (within the safe margin) or snap back to the floor we just left
      const reach = wasOnFloor ? Math.max(this.floorSnapLength, REST_MARGIN) : REST_MARGIN;
      const g = gapBelow(this, reach, solids);
      if (g.hit) { this.cy += g.d; this.onFloor = true; this.floorSolid = g.hit; }
    }
    return this;
  }
}

export class World {
  constructor() { /** @type {Solid[]} */ this.solids = []; /** @type {Body[]} */ this.bodies = []; }
  addSolid(s) { this.solids.push(s); return s; }
  removeSolid(s) { const i = this.solids.indexOf(s); if (i >= 0) this.solids.splice(i, 1); }
  addBody(b) { this.bodies.push(b); return b; }
  removeBody(b) { const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); }

  /** Enabled solids whose layer intersects `mask`. */
  solidsFor(mask) { return this.solids.filter((s) => s.enabled && (s.layer & mask)); }

  /** Everything (solids and bodies) on `mask`, for shape queries. */
  collidersFor(mask) {
    const out = [];
    for (const s of this.solids) if (s.enabled && (s.layer & mask)) out.push(s);
    for (const b of this.bodies) if (b.enabled && (b.layer & mask)) out.push(b);
    return out;
  }

  /** True when the segment is blocked by any collider on `mask` (Godot intersect_ray non-empty). */
  segmentBlocked(ax, ay, bx, by, mask = LAYER.WORLD) {
    for (const c of this.collidersFor(mask)) if (segmentHitsRect(ax, ay, bx, by, c)) return true;
    return false;
  }

  /** Colliders on `mask` overlapped by a capsule (core segment + radius), at most `limit`. */
  capsuleOverlaps(x0, y0, x1, y1, radius, mask, limit = 16) {
    const out = [];
    for (const c of this.collidersFor(mask)) {
      if (capsuleHitsRect(x0, y0, x1, y1, radius, c)) { out.push(c); if (out.length >= limit) break; }
    }
    return out;
  }
}
