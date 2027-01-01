// The Shard's legs: one gait for every rig, so the feet never skate.
//
// Why: the old rigs swung each foot on a sine of +-7 px while the gait phase advanced once per
// 150 px of travel. A foot on the floor therefore moved back ~15 px while the body moved ~75 px:
// the "planted" feet were dragged across the floor at almost the full run speed (measured
// 277 px/s at a run speed of 280). The lift came at the wrong time (max(sin) lifts a foot at the
// back of its stride, while it should still be pushing), and the knees were fixed points, so the
// legs stretched by up to 28% and bent backward in almost half of the frames.
//
// Now:
// - each foot is planted for a fraction `beta` of the cycle, moving back in a straight line at
//   exactly the ground speed, then swings forward through the air (lifted) for the rest;
// - the animator advances the phase by distance: phase += facing*vx*dt*2pi/cycle, where
//   cycle = 2A/beta is the ground covered while one foot sweeps its stride 2A;
// - planted feet are placed on the world floor (the rig's bob and squash are undone for them);
// - knees are solved from hip and foot with fixed thigh and shin (two-bone IK), always bending
//   forward.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/** Gait numbers: stride half-length A (px), stance share beta, lift (px). Walk speed is 110/280 of a run. */
export const GAIT = { walkRatio: 110 / 280, walkA: 11, runA: 13, walkBeta: 0.62, runBeta: 0.5, settle: 0.22, liftPerA: 0.5 };

/** Stride for a speed ratio (0..1): A, beta, and the ground covered in one full cycle (both steps). */
export function gaitParams(speedRatio, speedFactor=1) {
  const s = clamp(speedRatio, 0, 1);
  const u = clamp((s - GAIT.walkRatio) / (1 - GAIT.walkRatio), 0, 1);
  const settle = Math.min(1, s / GAIT.settle); // the stride shrinks to nothing as the Shard stops
  // Keep a natural planted stride at the owner's faster story run. A
  // modestly longer run step and shorter stance share accommodate the extra
  // speed without turning the animation into a frantic foot shuffle.
  const extra=Math.max(0,Math.min(.15,speedFactor-1));
  const A = lerp(GAIT.walkA, GAIT.runA*(1+extra*.52), u) * settle;
  const beta = lerp(GAIT.walkBeta, GAIT.runBeta-extra*.16, u);
  return { A, beta, settle, cycle: Math.max(1e-6, (2 * A) / beta) };
}

/** One foot at cycle time t (0..1, 0 = touching down at the front of its stride). */
export function footAt(t, A, beta, lift) {
  if (t < beta) return { x: A - (2 * A * t) / beta, up: 0, planted: true };
  const u = (t - beta) / (1 - beta), e = u * u * (3 - 2 * u);
  return { x: -A + 2 * A * e, up: lift * Math.sin(Math.PI * u), planted: false };
}

/** Two-bone IK: the knee for hip and foot with fixed segment lengths, bending toward +x. */
export function solveKnee(hip, foot, thigh, shin) {
  let fx = foot[0], fy = foot[1];
  let dx = fx - hip[0], dy = fy - hip[1], d = Math.hypot(dx, dy);
  const reach = thigh + shin - 0.01;
  if (d > reach) { fx = hip[0] + (dx * reach) / d; fy = hip[1] + (dy * reach) / d; dx = fx - hip[0]; dy = fy - hip[1]; d = reach; }
  d = Math.max(d, Math.abs(thigh - shin) + 0.01, 0.01);
  const a = (thigh * thigh - shin * shin + d * d) / (2 * d), h = Math.sqrt(Math.max(0, thigh * thigh - a * a));
  const ux = dx / d, uy = dy / d;
  let nx = -uy, ny = ux; if (nx < 0) { nx = -nx; ny = -ny; }
  return { knee: [hip[0] + ux * a + nx * h, hip[1] + uy * a + ny * h], foot: [fx, fy] };
}

/**
 * Legs for a pose. `rig`: { hipBack, hipFront, ground (local y of a planted ankle), restBack, restFront
 * (foot x at rest), thigh, shin, poses: { state: {back, front} } }. Returns feet and knees.
 */
export function legs(p, rig) {
  const state = p.state ?? 'idle', bob = p.bob ?? 0, squash = p.squash ?? 1;
  // a planted ankle sits 1 px above the world floor, which is `floor` px under the body's centre
  // (26 standing, 13 when low); the rig's bob and squash are undone so the foot stays down
  const ground = ((p.floor ?? rig.ground + 1) - 1 - bob) / squash;
  // the rig is drawn rotated by its lean: a foot meant to sit at (x, h) in the floor's frame is turned back by the lean first
  const th = (p.lean ?? 0), c = Math.cos(th), sn = Math.sin(th), H = (p.floor ?? rig.ground + 1) - 1 - bob;
  const placed = (x, up) => { const v = H - up; return [x * c + v * sn, (-x * sn + v * c) / squash]; };
  const onGround = (q) => (q[1] >= rig.ground - 1 ? placed(q[0], rig.ground - q[1]) : q);
  let back = null, front = null, gaitInfo = null;
  if (state === 'run') {
    // a rig with shorter legs takes shorter strides (rig.stride, 1 = the shared gait): the stride and the lift scale
    // down, and the phase runs 1/stride times faster, so a planted foot still moves back at exactly the ground speed
    const k = rig.stride ?? 1, g0 = gaitParams(p.speedRatio ?? 0,p.gaitSpeedFactor??1), g = { ...g0, A: g0.A * k }, lift = g.A * GAIT.liftPerA * (rig.lift ?? 1);
    const phase = (p.gait ?? Math.asin(clamp((p.stride ?? 0) / Math.max(p.speedRatio ?? 1, 0.01), -1, 1))) / (p.gait === undefined ? 1 : k); // a still pose (cast sheets) gives only the stride
    const t = (((phase / (2 * Math.PI)) % 1) + 1) % 1;
    const fb = footAt(t, g.A, g.beta, lift), ff = footAt((t + 0.5) % 1, g.A, g.beta, lift);
    // stride centres move from the wide rest stance to under the hips as the stride opens
    const cb = lerp(rig.restBack, rig.hipBack[0], g.settle), cf = lerp(rig.restFront, rig.hipFront[0], g.settle);
    back = placed(cb + fb.x, fb.up); front = placed(cf + ff.x, ff.up);
    gaitInfo = { back: fb, front: ff };
  } else if (rig.poses?.[state]) {
    const q = typeof rig.poses[state] === 'function' ? rig.poses[state](p) : rig.poses[state];
    back = onGround(q.back); front = onGround(q.front);
  } else if (p.airborne && rig.poses?.air) {
    const q = rig.poses.air(p); back = q.back; front = q.front;
  }
  if (!back) { back = placed(rig.restBack, 0); front = placed(rig.restFront, 0); }
  const kb = solveKnee(rig.hipBack, back, rig.thigh, rig.shin), kf = solveKnee(rig.hipFront, front, rig.thigh, rig.shin);
  return { backHip: rig.hipBack, backKnee: kb.knee, backFoot: kb.foot, frontHip: rig.hipFront, frontKnee: kf.knee, frontFoot: kf.foot, gait: gaitInfo };
}

/** The rig description shared by the three earlier designs (hips at y 7-9, ankles at y 25). */
export function standardRig(hipBack, hipFront, extra = {}) {
  const h = 25 - Math.min(hipBack[1], hipFront[1]), seg = (h * 1.3) / 2; // a leg 30% longer than the hip height: the stride's ends stay in reach, knees soft at rest
  return {
    hipBack, hipFront, ground: 25, restBack: -7, restFront: 6, thigh: seg, shin: seg,
    poses: {
      air: (p) => { const e = ((p.airBlend ?? 0) + 1) * 0.5; return { back: [-12 + 4 * e, 16 + 8 * e], front: [8 + 2 * e, 19 + 6 * e] }; },
      attack: { back: [-12, 25], front: [12, 25] }, dash: { back: [-13, 20], front: [8, 24] }, slide: { back: [-16, 26], front: [22, 26] },
      crouch: (p) => ({ back: [-10 - (p.stride ?? 0) * 4, 26], front: [12 + (p.stride ?? 0) * 4, 26] }), crawl: (p) => ({ back: [-10 - (p.stride ?? 0) * 4, 26], front: [12 + (p.stride ?? 0) * 4, 26] }),
      guard: { back: [-13, 25], front: [13, 25] }, glide: { back: [-8, 18], front: [6, 21] },
      ...extra,
    },
  };
}
