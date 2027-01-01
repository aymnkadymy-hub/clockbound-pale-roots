// The Shard, second design: inspired by the owner's reference (Desktop/شخصية رئيسية..png):
// an obsidian crystal for a head, teal tattered mantle, bronze clock-wheel at the shoulder
// with a hanging plumb-bob pendant, faceted black-glass armour veined with gold, and a
// curved dark-glass blade. Same part names and the same physics pose as hero.js, so the
// animator and the blade sweep are untouched.
import { poly, line, polyline, circle, arc, cubic, lightened, darkened } from './hero.js';
import { legs, standardRig } from './gait.js';
/** This rig's legs: hips and the shared stride, stance and poses (svg/src/gait.js). */
const RIG2 = standardRig([-4, 6], [5, 6]);

const f = (v) => (Math.round(v * 100) / 100).toString();
const pts = (arr) => arr.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');
export const PALETTE2 = {
  INK: '#07090d', OBSIDIAN: '#161a22', OBSIDIAN_L: '#2a3039', OBSIDIAN_H: '#3d4552',
  GOLD: '#d8a85c', GOLD_D: '#8a6a30', BRONZE: '#a8824a',
  CLOAK_D: '#1c2f27', CLOAK: '#32503f', CLOAK_L: '#5a7a66',
  GLASS: '#20262e', GLASS_EDGE: '#e2b36b', LIGHT: '#a6efe3',
};

/** A faceted crystal shape: polygon with three tones and gold hairline cracks. */
function crystal(points, tones, cracks = []) {
  const [d, m, l] = tones;
  let s = poly(points, d);
  // inner facets: shrink toward the centroid for a lighter plane, then a highlight sliver
  const cx = points.reduce((a, p) => a + p[0], 0) / points.length, cy = points.reduce((a, p) => a + p[1], 0) / points.length;
  s += poly(points.map(([x, y]) => [cx + (x - cx) * 0.72, cy + (y - cy) * 0.72]), m);
  s += poly(points.slice(0, Math.max(3, Math.ceil(points.length / 2))).map(([x, y]) => [cx + (x - cx) * 0.5, cy + (y - cy) * 0.5]), l);
  for (const [a, b] of cracks) s += line(a, b, PALETTE2.GOLD, 0.7);
  return s;
}

export function heroParts2(p = {}) {
  const P = PALETTE2;
  const stride = p.stride ?? 0, speed = p.speedRatio ?? 0, lift = p.lift ?? 0, flutter = p.flutter ?? 0;
  const state = p.state ?? 'idle';
  const airborne = p.airborne ?? (state === 'jump' || state === 'fall');
  const clock = p.clock ?? 0;
  const tip = [-30 - speed * 6, 24 - lift + flutter];

  // mantle: three ragged teal layers trailing back, hem torn into points
  const hem = (base, n, len, jag) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; out.push([base[0] + (tip[0] - base[0]) * t, base[1] + (tip[1] - base[1]) * t + (i % 2 ? jag : 0) + len * Math.sin(t * Math.PI)]); } return out; };
  let cape = `<path d="${cubic([-6, -16], [-24, -10], [-18, 10 - lift], tip)} L${pts([...hem([tip[0] + 4, tip[1] + 2], 6, 6, 5).reverse(), [-10, 24], [-4, 10], [2, -10]])} Z" fill="${P.CLOAK_D}"/>`;
  cape += `<path d="${cubic([-6, -15], [-21, -8], [-17, 11 - lift], [tip[0] + 3, tip[1] - 2])} L${pts([...hem([tip[0] + 8, tip[1]], 5, 4, 4).reverse(), [-10, 20], [-5, 8], [1, -9]])} Z" fill="${P.CLOAK}"/>`;
  cape += `<path d="${cubic([-7, -13], [-17, -4], [-14, 8 - lift * 0.8], [tip[0] + 9, tip[1] - 6])}" fill="none" stroke="${P.CLOAK_L}" stroke-width="1.2"/>`;
  for (let i = 0; i < 4; i++) cape += line([-12 - i * 3, 2 + i * 5 - lift * 0.3], [-16 - i * 4, 14 + i * 4 - lift * 0.5], darkened(P.CLOAK_D, 0.3), 1);
  // a chain with a bronze plumb-bob pendant, swinging against the motion
  const swing = Math.sin(clock * 3) * 2 - (p.lean ?? 0) * 20;
  const pend = [-9 + swing, 12 - lift * 0.4];
  cape += polyline([[-7, -8], [-8 + swing * 0.5, 2 - lift * 0.2], pend], P.GOLD_D, 1) + [0, 1, 2].map((i) => circle([-7 + (pend[0] + 7) * (i + 1) / 4, -8 + (pend[1] + 8) * (i + 1) / 4], 0.9, P.BRONZE)).join('');
  cape += poly([[pend[0], pend[1]], [pend[0] + 3, pend[1] + 4], [pend[0], pend[1] + 11], [pend[0] - 3, pend[1] + 4]], P.BRONZE) + line([pend[0], pend[1] + 4], [pend[0], pend[1] + 9], P.GOLD, 0.7);

  // legs: faceted obsidian greaves, gold-edged, knee wheel on the front leg
  // feet and knees from the shared gait (svg/src/gait.js): planted feet never skate, knees bend forward
  const LG = legs(p, RIG2);
  const leg = (hip, knee, foot, front) => {
    let s = polyline([hip, knee, foot], P.INK, 6.5);
    s += line(hip, knee, front ? P.OBSIDIAN_L : P.OBSIDIAN, 4) + line(knee, foot, front ? P.OBSIDIAN_L : P.OBSIDIAN, 4.2);
    s += line([knee[0] + 1, knee[1]], [foot[0] + 1, foot[1] - 2], P.GOLD_D, 0.8);
    s += poly([[foot[0] - 2, foot[1] - 2], [foot[0] + 6, foot[1] - 3], [foot[0] + 7, foot[1] + 1], [foot[0] - 3, foot[1] + 1]], front ? P.OBSIDIAN_H : P.OBSIDIAN_L);
    if (front) s += circle(knee, 2.6, P.BRONZE) + circle(knee, 1.2, P.INK);
    return s;
  };
  const legBack = leg(LG.backHip, LG.backKnee, LG.backFoot, false);
  const legFront = leg(LG.frontHip, LG.frontKnee, LG.frontFoot, true);

  // torso: black-glass cuirass with gold veins, a gear buckle
  let torso = crystal([[-8, -10], [8, -11], [11, 8], [5, 15], [-8, 13]], [P.INK, P.OBSIDIAN, P.OBSIDIAN_L], [[[-3, -8], [1, 2]], [[1, 2], [-2, 10]], [[4, -6], [7, 5]]]);
  torso += line([-7, 8], [7, 8], P.GOLD_D, 2) + circle([0, 8], 2.4, P.BRONZE) + circle([0, 8], 1, P.INK);
  torso += poly([[-10, -8], [-3, -6], [-4, 8], [-9, 18], [-13, 15], [-11, 2]], P.CLOAK_D); // inner mantle panel
  torso += poly([[5, -8], [11, -10], [13, 4], [15, 17 + flutter], [6, 14], [4, 5]], P.CLOAK) + polyline([[10, -5], [10, 5], [13, 15 + flutter]], P.CLOAK_L, 0.9);

  // collar + shoulder: a bronze clock wheel on the shoulder with spokes and a hanging chain
  let hood = poly([[-12, -16], [-10, -24], [-3, -29], [6, -29], [12, -24], [12, -14], [6, -10], [-9, -10]], P.OBSIDIAN);
  hood += poly([[-12, -14], [-3, -10], [10, -14], [12, -9], [2, -6], [-11, -10]], P.OBSIDIAN_L) + line([-11, -12], [0, -8], P.OBSIDIAN_H, 1);
  const wheel = [-9, -14];
  hood += circle(wheel, 3.9, P.GOLD_D) + circle(wheel, 3.1, P.BRONZE);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + clock * 0.4; hood += line([wheel[0] + Math.cos(a) * 0.9, wheel[1] + Math.sin(a) * 0.9], [wheel[0] + Math.cos(a) * 3, wheel[1] + Math.sin(a) * 3], P.GOLD, 0.7); }
  hood += circle(wheel, 1.0, P.INK) + arc(wheel, 4.3, -2.4, -0.4, P.GOLD, 0.7);

  // head: a tilted obsidian crystal crown, no face; a single pale seam of light as the "eye"
  const crown = [[-10, -22], [-8, -36], [-1, -46], [6, -54], [14, -46], [16, -32], [12, -22], [2, -18]];
  let mask = crystal(crown, [P.INK, P.OBSIDIAN, P.OBSIDIAN_L], [[[-5, -34], [1, -24]], [[1, -24], [9, -38]], [[6, -52], [9, -44]], [[-6, -30], [-2, -40]]]);
  mask += poly([[-1, -46], [6, -54], [14, -46], [7, -42]], P.OBSIDIAN_H); // top facet catches the light
  mask += poly([[6, -54], [14, -46], [16, -32], [12, -36]], lightened(P.OBSIDIAN_L, 0.08)); // front plane
  mask += polyline([[-8, -36], [-1, -46], [6, -54]], P.GOLD_D, 0.9) + polyline([[6, -54], [14, -46], [16, -32]], P.GOLD, 0.8); // gold-lit edges
  mask += line([-4, -32], [7, -28], P.LIGHT, 1.4) + line([-4, -32], [7, -28], '#ffffff', 0.5); // cold light seam
  mask += circle([1, -30], 1.2, '#ffffff');
  if (state === 'hurt') mask += poly(crown, 'rgba(240,206,155,0.35)');
  mask += line([14, -46], [19, -49], P.GOLD, 0.8) + line([16, -32], [20, -31], P.GOLD, 0.8); // crystal splinters

  // weapon: curved dark-glass blade (an hour hand turned sickle) on the same wrist/angle
  let wrist = p.wrist ?? [12, 0];
  let angle = p.weaponAngle ?? 0.57;
  if (p.weaponAngle === undefined) {
    if (state === 'jump') angle = 0.10;
    else if (state === 'fall') { angle = 1.04; wrist = [12, -7]; }
    else if (state === 'wallslide') { angle = 1.3; wrist = [6, -4]; }
    else if (state === 'slide') { angle = 0.35; wrist = [16, 4]; }
    else if (state === 'crouch' || state === 'crawl') { angle = 0.9; wrist = [10, 2]; }
    else if (state === 'guard') { angle = -1.15; wrist = [10, -10]; } // the blade held across the body
    else if (state === 'glide') { angle = 0.6; wrist = [14, -2]; }
    else if (state === 'run') { angle = 0.49 + stride * 0.12; wrist = [12, -1 + stride * 1.4]; }
    else if (state === 'dash') { angle = 0.18; wrist = [12, -5]; }
    else if (state === 'hurt') { angle = -0.85; wrist = [8, -3]; }
    else if (state === 'dead') angle = 0.15;
  }
  const deg = angle * 180 / Math.PI;
  const L = (a, b) => [7 + a, -b];
  const arm = line([8, -5], wrist, P.INK, 6, 'round') + line([9, -5], wrist, P.OBSIDIAN_L, 3.5, 'round') + line([9, -5], wrist, P.GOLD_D, 0.7);
  let sweep = '';
  if (p.sweep) {
    const turn = (p.variant ?? 0) % 2 === 0 ? 1 : -1;
    const tail = angle - turn * 1.24, s0 = Math.min(tail, angle), e0 = Math.max(tail, angle), k = 0.82;
    sweep = arc(wrist, 42, s0, e0, `rgba(166,239,227,${k * 0.28})`, 4) + arc(wrist, 43, s0 + 0.06, e0, `rgba(226,179,107,${k * 0.8})`, 1.3) + arc(wrist, 34, s0 + 0.18, e0, `rgba(166,239,227,${k * 0.4})`, 0.8);
  }
  const weapon = `<g id="weapon" transform="translate(${f(wrist[0])},${f(wrist[1])}) rotate(${f(deg)})">`
    + line([-7, 0], [3, 0], P.OBSIDIAN_L, 3) + circle([-7, 0], 2, P.BRONZE) + circle([0, 0], 2.8, P.OBSIDIAN_H)
    + circle([7, 0], 3.2, P.BRONZE) + circle([7, 0], 1.6, P.INK)
    // a curved sickle blade: dark glass with a lighter inner facet, a gold spine and a bronze tooth
    + poly([L(2, -2.5), L(10, -4), L(19, -8.5), L(27, -11.5), L(34, -10), L(36, -5), L(32, -1.5), L(25, 0.5), L(17, 2.5), L(9, 3.5), L(2, 2.5)], P.INK)
    + poly([L(3, -1.8), L(10, -3.2), L(19, -7.2), L(27, -10), L(33, -8.8), L(34.5, -5), L(31, -2.3), L(24, -0.4), L(16, 1.6), L(9, 2.6), L(3, 1.8)], P.GLASS)
    + poly([L(5, -1), L(12, -2.2), L(20, -5.8), L(27, -8.2), L(31, -7.2), L(31, -5), L(26, -3.2), L(19, -1.4), L(12, 0.2), L(5, 0.8)], P.OBSIDIAN_L)
    + polyline([L(4, -2.2), L(11, -3.8), L(20, -8), L(28, -10.8), L(34, -9.6)], P.GLASS_EDGE, 1.1)
    + polyline([L(8, 0.6), L(18, -1.6), L(27, -4.4)], P.GOLD, 0.6)
    + poly([L(28, -3.2), L(33, -7.8), L(35, -3.6)], P.GOLD) // bronze tooth under the tip
    + '</g>';
  return { cape, legBack, legFront, torso, hood, mask, arm, sweep, weapon };
}

export function heroSvg2(pose = {}, opts = {}) {
  const parts = heroParts2(pose);
  const face = pose.face ?? 1, bob = pose.bob ?? 0, lean = pose.lean ?? 0, squash = pose.squash ?? 1;
  const body = `<g id="hero" transform="translate(0,${f(bob)}) rotate(${f(lean * face * 180 / Math.PI)}) scale(${face},${f(squash)})">`
    + `<g id="cape">${parts.cape}</g><g id="leg-back">${parts.legBack}</g><g id="leg-front">${parts.legFront}</g>`
    + `<g id="torso">${parts.torso}</g><g id="hood">${parts.hood}</g><g id="mask">${parts.mask}</g>`
    + `<g id="arm">${parts.arm}</g>${parts.sweep}${parts.weapon}</g>`;
  const vb = opts.viewBox ?? '-52 -60 104 92';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${opts.width ?? 208}" height="${opts.height ?? 184}"><title>The Shard (obsidian design), ${pose.state ?? 'idle'}</title>${body}</svg>`;
}
