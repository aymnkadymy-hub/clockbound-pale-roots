// Hero ("the Shard") vector rig, transcribed from scripts/player/player_visual.gd.
// Pure functions, no DOM: usable by the engine at runtime (SVG DOM renderer) and by
// tools that export static SVG files. Coordinates are the Godot ones (origin at the
// body centre, y down); every group gets a stable id so animators can address it.
import { legs, standardRig } from './gait.js';
/** This rig's legs: hips and the shared stride, stance and poses (svg/src/gait.js). */
const RIG1 = standardRig([-4, 6], [5, 6]);

export const PALETTE = {
  INK: '#0a121d', CLOTH_DARK: '#1d3043', CLOTH: '#52738b', CLOTH_LIGHT: '#91aab7',
  IVORY: '#e8ebdc', IVORY_SHADE: '#aabcc0', BRASS: '#d3ad5f', LIGHT: '#a6efe3',
};

// Godot Color.darkened / lightened equivalents on hex strings.
export function darkened(hex, k) { return mapRgb(hex, (c) => c * (1 - k)); }
export function lightened(hex, k) { return mapRgb(hex, (c) => c + (1 - c) * k); }
function mapRgb(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.min(1, Math.max(0, f(v / 255))) * 255));
  return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
}

const f = (v) => (Math.round(v * 100) / 100).toString();
const pts = (arr) => arr.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');

export function poly(points, fill, extra = '') { return `<polygon points="${pts(points)}" fill="${fill}"${extra}/>`; }
export function line(a, b, stroke, w, cap = 'butt') { return `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${stroke}" stroke-width="${f(w)}" stroke-linecap="${cap}"/>`; }
export function polyline(points, stroke, w, cap = 'round') { return `<polyline points="${pts(points)}" fill="none" stroke="${stroke}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`; }
export function circle(c, r, fill) { return `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r)}" fill="${fill}"/>`; }
export function arc(c, r, a0, a1, stroke, w) {
  // Godot draw_arc(center, radius, start_angle, end_angle) in radians, y down.
  const p0 = [c[0] + Math.cos(a0) * r, c[1] + Math.sin(a0) * r];
  const p1 = [c[0] + Math.cos(a1) * r, c[1] + Math.sin(a1) * r];
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `<path d="M${f(p0[0])},${f(p0[1])} A${f(r)},${f(r)} 0 ${large} ${sweep} ${f(p1[0])},${f(p1[1])}" fill="none" stroke="${stroke}" stroke-width="${f(w)}" stroke-linecap="round"/>`;
}
export function cubic(a, c1, c2, d) { return `M${f(a[0])},${f(a[1])} C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(d[0])},${f(d[1])}`; }

/**
 * Pose inputs mirror player_visual.gd state. All optional; defaults = idle at t=0.
 * @param {object} p
 * @param {number} [p.stride]      sin(gait)*speedRatio  (-1..1)
 * @param {number} [p.speedRatio]  0..1
 * @param {number} [p.lift]        cape lift (0 idle, 10 run, 9 airborne, 22 dash)
 * @param {number} [p.flutter]     sin(clock*5)*1.3
 * @param {boolean} [p.airborne]
 * @param {number} [p.airBlend]    -1 rising .. 1 falling
 * @param {string} [p.state]       idle|run|jump|fall|attack|dash|hurt|dead
 * @param {number} [p.weaponAngle] radians (0.57 idle)
 * @param {number[]} [p.wrist]     [12,0] idle
 * @param {boolean} [p.sweep]      draw the active-swing arc
 * @param {number} [p.variant]     0|1 swing variant
 */
export function heroParts(p = {}) {
  const P = PALETTE;
  const stride = p.stride ?? 0, speed = p.speedRatio ?? 0, lift = p.lift ?? 0, flutter = p.flutter ?? 0;
  const state = p.state ?? 'idle';
  const airborne = p.airborne ?? (state === 'jump' || state === 'fall');
  const tip = [-27 - speed * 5, 18 - lift + flutter];

  // cape: outline (INK) + mantle (CLOTH) + seam
  const cape = [
    `<path d="${cubic([-8, -14], [-23, -10], [-15, 8 - lift], tip)} L${pts([[tip[0] + 8, tip[1] - 1], [tip[0] + 4, tip[1] + 5], [-11, 22], [-3, 9], [3, -10]])} Z" fill="${P.INK}"/>`,
    `<path d="${cubic([-8, -13], [-20, -8], [-15, 9 - lift], [tip[0] + 2, tip[1] - 1])} L${pts([[tip[0] + 10, tip[1] - 2], [tip[0] + 6, tip[1] + 3], [-11, 19], [-4, 7], [2, -9]])} Z" fill="${P.CLOTH}"/>`,
    `<path d="${cubic([-10, -11], [-15, -3], [-12, 7], [tip[0] + 7, tip[1] + 1])}" fill="none" stroke="${darkened(P.CLOTH_LIGHT, 0.13)}" stroke-width="1.1"/>`,
    line([-10, 5], [-13, 15], P.CLOTH_DARK, 2),
  ].join('');

  // legs
  // feet and knees from the shared gait (svg/src/gait.js): planted feet never skate, knees bend forward
  const LG = legs(p, RIG1);
  const leg = (hip, knee, foot, color) => [
    polyline([hip, knee, foot], P.INK, 5.5),
    line(knee, foot, color, 4, 'round'),
    line([knee[0] + 1, knee[1]], [foot[0] + 1, foot[1] - 1], lightened(color, 0.28), 1),
    line([foot[0] - 1, foot[1]], [foot[0] + 4, foot[1]], color, 3, 'round'),
  ].join('');
  const legBack = leg(LG.backHip, LG.backKnee, LG.backFoot, '#263d4e');
  const legFront = leg(LG.frontHip, LG.frontKnee, LG.frontFoot, '#435f70');

  // torso: cuirass + cloth panels + belt
  const torso = [
    poly([[-8, -9], [8, -10], [11, 9], [5, 15], [-8, 13]], P.INK),
    poly([[-8, -10], [7, -10], [9, 2], [2, 8], [-7, 3]], '#7e9197'),
    poly([[-6, -8], [0, -8], [0, 5], [-5, 1]], '#a4b3b1'),
    line([1, -7], [2, 3], '#d0d6c6', 1),
    poly([[-10, -7], [-3, -5], [-4, 8], [-8, 20], [-13, 17], [-11, 4]], P.CLOTH_DARK),
    poly([[5, -7], [11, -9], [13, 4], [15, 17 + flutter], [6, 14], [4, 5]], P.CLOTH),
    polyline([[10, -5], [10, 5], [13, 15 + flutter]], P.CLOTH_LIGHT, 1),
    line([-7, 8], [7, 8], '#655b49', 2.5),
    `<rect x="-1" y="6" width="4" height="4" fill="none" stroke="${P.BRASS}" stroke-width="1"/>`,
  ].join('');

  // hood + collar
  const hood = [
    poly([[-13, -16], [-11, -28], [-4, -35], [7, -35], [14, -27], [13, -13], [7, -9], [-9, -10]], P.CLOTH_DARK),
    arc([1, -22], 14.5, -2.9, -0.15, P.CLOTH_LIGHT, 1.2),
    poly([[-13, -14], [-3, -10], [10, -14], [13, -9], [2, -6], [-12, -10]], P.CLOTH),
    line([-11, -12], [0, -8], P.CLOTH_LIGHT, 1.2),
    circle([7, -9], 2.5, P.BRASS), circle([7, -9], 1.2, P.INK),
  ].join('');

  // mask: enamel clock dial with a cut chin, exposed movement at the temple
  const c = [1, -24];
  const ticks = [];
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI + i * Math.PI / 8, rx = Math.cos(a), ry = Math.sin(a), ro = i % 2 === 0 ? 10.7 : 10.0;
    ticks.push(line([c[0] + rx * 8.7, c[1] + ry * 8.7], [c[0] + rx * ro, c[1] + ry * ro], '#807b68', 0.8));
  }
  const axle = [-10, -22];
  const teeth = [];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI * 2 / 8, rx = Math.cos(a), ry = Math.sin(a);
    teeth.push(line([axle[0] + rx * 3, axle[1] + ry * 3], [axle[0] + rx * 4.5, axle[1] + ry * 4.5], P.BRASS, 1.3));
  }
  const mask = [
    circle(c, 12.7, '#655d4d'), circle(c, 11.5, P.IVORY_SHADE),
    poly([[-10, -25], [12, -25], [11, -16], [5, -11], [0, -10], [-8, -16]], P.IVORY_SHADE),
    circle([c[0] + 1, c[1] - 1], 10.2, P.IVORY),
    poly([[-7, -24], [11, -24], [9, -16], [4, -12], [0, -12], [-6, -17]], P.IVORY),
    arc(c, 11.8, -2.95, -0.16, P.BRASS, 1.1),
    ...ticks, ...teeth,
    circle(axle, 3.5, P.BRASS), circle(axle, 2.0, P.INK), line(axle, [axle[0], axle[1] - 1.8], P.IVORY, 0.8),
    poly([[-6, -25], [-1, -23], [-2, -19], [-6, -20]], P.INK),
    poly([[4, -23], [9, -26], [9, -20], [4, -19]], P.INK),
    line([0, -24], [-5, -28], '#81734e', 1), line([1, -24], [5, -31], '#81734e', 1),
    circle(c, 1.2, P.BRASS),
    polyline([[2, -22], [1, -18], [3, -16], [2, -12]], '#8a9997', 0.8, 'butt'),
    line([2, -15], [2, -12], P.LIGHT, 0.75),
    state === 'hurt' ? arc(c, 12.7, -2.9, 0.1, '#f0ce9b', 1.5) : '',
  ].join('');

  // weapon: arm to the wrist, then a group pivoting at the wrist by `angle`
  let wrist = p.wrist ?? [12, 0];
  let angle = p.weaponAngle ?? 0.57;
  if (p.weaponAngle === undefined) {
    if (state === 'jump') angle = 0.10;
    else if (state === 'fall') { angle = 1.04; wrist = [12, -7]; }
    else if (state === 'run') { angle = 0.49 + stride * 0.12; wrist = [12, -1 + stride * 1.4]; }
    else if (state === 'dash') { angle = 0.18; wrist = [12, -5]; }
    else if (state === 'hurt') { angle = -0.85; wrist = [8, -3]; }
    else if (state === 'dead') angle = 0.15;
  }
  const deg = angle * 180 / Math.PI;
  // local frame: +x along the blade axis, local (a,-b) == axle + axis*a + normal*b in Godot
  const L = (a, b) => [7 + a, -b];
  const arm = line([8, -5], wrist, P.INK, 6, 'round') + line([9, -5], wrist, '#6c838a', 3.5, 'round');
  let sweep = '';
  if (p.sweep) {
    const turn = (p.variant ?? 0) % 2 === 0 ? 1 : -1;
    const tail = angle - turn * 1.24, s = Math.min(tail, angle), e = Math.max(tail, angle), k = 0.82;
    sweep = arc(wrist, 42, s, e, `rgba(227,189,102,${k * 0.32})`, 4) + arc(wrist, 43, s + 0.06, e, `rgba(255,224,156,${k * 0.86})`, 1.3)
      + arc(wrist, 34, s + 0.18, e, `rgba(199,219,214,${k * 0.38})`, 0.8);
  }
  const weapon = `<g id="weapon" transform="translate(${f(wrist[0])},${f(wrist[1])}) rotate(${f(deg)})">`
    + line([-7, 0], [3, 0], '#6d5434', 3) + circle([-7, 0], 2.1, P.BRASS) + circle([0, 0], 3.1, P.CLOTH_LIGHT)
    + arc([7, 0], 6.0, -2.4, 2.4, P.BRASS, 1.8) + circle([7, 0], 3.6, P.BRASS) + circle([7, 0], 2.1, P.INK)
    + poly([L(2, -1.7), L(13, -2.4), L(20, -4.8), L(30, -1.4), L(27, 0.2), L(31, 1.1), L(20, 4.5), L(12, 2), L(2, 1.7)], P.BRASS)
    + poly([L(11, 0), L(20, -2.4), L(25, 0), L(20, 1.8)], '#5c5741')
    + polyline([L(4, -1.4), L(14, -2), L(20, -4), L(29, -1.1)], '#f0d996', 1, 'butt')
    + line(L(7, 0), L(13, 0), '#f4dfac', 0.9)
    + '</g>';

  return { cape, legBack, legFront, torso, hood, mask, arm, sweep, weapon };
}

/** Full SVG document for one pose (static export). face=1 right, -1 left. */
export function heroSvg(pose = {}, opts = {}) {
  const parts = heroParts(pose);
  const face = pose.face ?? 1, bob = pose.bob ?? 0, lean = pose.lean ?? 0, squash = pose.squash ?? 1;
  const body = `<g id="hero" transform="translate(0,${f(bob)}) rotate(${f(lean * face * 180 / Math.PI)}) scale(${face},${f(squash)})">`
    + `<g id="cape">${parts.cape}</g><g id="leg-back">${parts.legBack}</g><g id="leg-front">${parts.legFront}</g>`
    + `<g id="torso">${parts.torso}</g><g id="hood">${parts.hood}</g><g id="mask">${parts.mask}</g>`
    + `<g id="arm">${parts.arm}</g>${parts.sweep}${parts.weapon}</g>`;
  const vb = opts.viewBox ?? '-48 -48 96 80';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${opts.width ?? 192}" height="${opts.height ?? 160}">`
    + `<title>Clockbound hero, pose ${pose.state ?? 'idle'}</title>${body}</svg>`;
}
