// Axis-aligned geometry for the platformer physics. Rects are centre + half extents
// ({cx, cy, hw, hh}), y grows downward (screen space, same as Godot 2D).

export const EPS = 1e-6;

/** @typedef {{cx:number, cy:number, hw:number, hh:number}} Rect */

/** @returns {Rect} */
export function rect(cx, cy, w, h) { return { cx, cy, hw: w * 0.5, hh: h * 0.5 }; }

export function overlaps(a, b) {
  return Math.abs(a.cx - b.cx) < a.hw + b.hw - EPS && Math.abs(a.cy - b.cy) < a.hh + b.hh - EPS;
}

function spanY(a, b) { return a.cy - a.hh < b.cy + b.hh - EPS && a.cy + a.hh > b.cy - b.hh + EPS; }
function spanX(a, b) { return a.cx - a.hw < b.cx + b.hw - EPS && a.cx + a.hw > b.cx - b.hw + EPS; }

/**
 * Sweep `box` horizontally by `dx` against `solids`. Returns the allowed travel and the
 * first solid touched (or null). A solid already overlapping the box is ignored, as
 * Godot's recovery would push out of it instead of blocking.
 */
export function sweepX(box, dx, solids) {
  let best = dx, hit = null;
  if (dx === 0) return { d: 0, hit };
  for (const s of solids) {
    if (!spanY(box, s)) continue;
    if (dx > 0) {
      const gap = (s.cx - s.hw) - (box.cx + box.hw);
      if (gap >= -EPS && gap < best) { best = Math.max(0, gap); hit = s; }
    } else {
      const gap = (s.cx + s.hw) - (box.cx - box.hw);
      if (gap <= EPS && gap > best) { best = Math.min(0, gap); hit = s; }
    }
  }
  return { d: best, hit };
}

/** Vertical sweep; see sweepX. `oneWay` solids only block downward motion from above. */
export function sweepY(box, dy, solids) {
  let best = dy, hit = null;
  if (dy === 0) return { d: 0, hit };
  for (const s of solids) {
    if (!spanX(box, s)) continue;
    if (dy > 0) {
      const gap = (s.cy - s.hh) - (box.cy + box.hh);
      if (gap >= -EPS && gap < best) { best = Math.max(0, gap); hit = s; }
    } else {
      if (s.oneWay) continue;
      const gap = (s.cy + s.hh) - (box.cy - box.hh);
      if (gap <= EPS && gap > best) { best = Math.min(0, gap); hit = s; }
    }
  }
  return { d: best, hit };
}

/** Distance from the box bottom to the nearest solid top within `dist` (or Infinity). */
export function gapBelow(box, dist, solids) {
  let best = Infinity, hit = null;
  for (const s of solids) {
    if (!spanX(box, s)) continue;
    const gap = (s.cy - s.hh) - (box.cy + box.hh);
    if (gap >= -EPS && gap <= dist && gap < best) { best = Math.max(0, gap); hit = s; }
  }
  return { d: best, hit };
}

/** Segment a→b intersects rect (slab test), used for line-of-sight. */
export function segmentHitsRect(ax, ay, bx, by, r) {
  const dx = bx - ax, dy = by - ay;
  let t0 = 0, t1 = 1;
  const slab = (p, d, lo, hi) => {
    if (Math.abs(d) < EPS) return p > lo && p < hi;
    let ta = (lo - p) / d, tb = (hi - p) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    return t0 <= t1;
  };
  return slab(ax, dx, r.cx - r.hw, r.cx + r.hw) && slab(ay, dy, r.cy - r.hh, r.cy + r.hh);
}

/** Squared distance from point to rect. */
function pointRectDist2(px, py, r) {
  const ox = Math.max(0, Math.abs(px - r.cx) - r.hw), oy = Math.max(0, Math.abs(py - r.cy) - r.hh);
  return ox * ox + oy * oy;
}

/** Capsule (core segment p0→p1 plus radius) overlaps rect. Convex 1-D minimisation. */
export function capsuleHitsRect(x0, y0, x1, y1, radius, r) {
  const f = (t) => pointRectDist2(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r);
  let lo = 0, hi = 1;
  const g = (Math.sqrt(5) - 1) / 2;
  let a = hi - g * (hi - lo), b = lo + g * (hi - lo), fa = f(a), fb = f(b);
  for (let i = 0; i < 40; i++) {
    if (fa < fb) { hi = b; b = a; fb = fa; a = hi - g * (hi - lo); fa = f(a); }
    else { lo = a; a = b; fa = fb; b = lo + g * (hi - lo); fb = f(b); }
  }
  const best = Math.min(f(0), f(1), fa, fb, f((lo + hi) * 0.5));
  return best <= radius * radius + EPS;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const moveToward = (from, to, delta) => (Math.abs(to - from) <= delta ? to : from + Math.sign(to - from) * delta);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
