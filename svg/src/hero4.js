// The Shard, fourth design: "the Mended Shard", from the team's parts sheet
// (~/Desktop/Screenshot_20261014_165024.png): a lanky figure wrapped in pale bandages over ball
// joints, a cracked crystal mask with one eye and a crest of crystal shards, the cracks mended
// with glowing gold (kintsugi), a scarf and a long cloak torn into feather points, a gold wheel at
// the back with a chain and a pendulum weight, pointed wrapped boots, and a crystal dagger veined
// with gold under a gold guard. It is the bright twin of the Shattered Vessel (svg/src/hero3.js),
// which keeps the same motifs in black glass and copper and is now the final boss.
//
// Same nine parts and the same pose as the other rigs, the shared gait (svg/src/gait.js) for the
// legs, and a dagger that ends 40 px from the wrist, where the swing's hit capsule ends.
import { poly, line, polyline, circle, arc } from './hero.js';
import { legs, standardRig } from './gait.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
export const PALETTE4 = {
  INK: '#14100f', CLOTH: '#ece7de', CLOTH_M: '#cfc9bf', CLOTH_D: '#a49e95', CLOTH_S: '#76716b', WRAP: '#8f897f',
  CLOAK: '#c9c4bc', CLOAK_D: '#8e8a84', CLOAK_S: '#5d5a56',
  MASK: '#e9e6df', MASK_M: '#c6c2ba', MASK_D: '#8d8a84', EYE: '#120d10',
  GOLD: '#f0b429', GOLD_D: '#a8700f', GLOW: '#ffe08a', HALO: '#ffc94a',
};
/** The dagger's reach from the wrist (the swing's hit capsule ends at 40). */
export const BLADE_REACH4 = 40;
/** Legs: hips at y 2, so the legs are long like the sheet's (ankles at 25). */
export const RIG4 = standardRig([-3, 2], [4, 2]);

const path = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
/** Bandage wraps across a limb from a to b: short diagonal bands. */
const wraps = (a, b, n) => { let d = ''; for (let i = 1; i <= n; i++) { const t = i / (n + 1), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; d += `M${f(x - nx * 2.6 - dx / L * 1.2)},${f(y - ny * 2.6 - dy / L * 1.2)}L${f(x + nx * 2.6 + dx / L * 1.2)},${f(y + ny * 2.6 + dy / L * 1.2)}`; } return d; };

export function heroParts4(p = {}) {
  const P = PALETTE4;
  const speed = p.speedRatio ?? 0, flutter = p.flutter ?? 0, clock = p.clock ?? 0;
  const state = p.state ?? 'idle';
  const lift = (p.lift ?? 0) + (state === 'glide' ? 12 : 0);
  const hurt = state === 'hurt', dead = state === 'dead';

  // the long cloak: a pale mass from the shoulders torn into feather points at its hem; the scarf
  // tails fly from the neck. Both trail and lift with speed, jumps and the glide.
  const tipX = -24 - speed * 10 - lift * 0.45, tipY = 23 - lift * 0.8;
  const hem = [];
  for (let i = 0; i <= 7; i++) { const t = i / 7; hem.push([tipX + (1 - tipX) * t + (i % 2 ? 2 : 0), tipY + (20 - lift * 0.3 - tipY) * t + (i % 2 ? -7 : 0) + Math.sin(clock * 4 + i) * 0.8 * (speed + 0.2)]); }
  let cape = poly([[5, -20], [-7, -21], [-15 - speed * 3, -9 - lift * 0.15], [-20 - speed * 4, 5 - lift * 0.4], [tipX + 2, tipY - 6], ...hem, [2, 4], [4, -12]], P.CLOAK_D);
  cape += poly([[2, -19], [-5, -19], [-12 - speed * 2, -8 - lift * 0.1], [-16 - speed * 3, 6 - lift * 0.35], [tipX + 8, tipY - 7], ...hem.slice(2).map(([x, y]) => [x + 2, y - 4]), [1, 2]], P.CLOAK);
  cape += path(`M-6,-15L${f(-13 - speed * 2)},1L${f(tipX + 9)},${f(tipY - 5)}M-2,-14L${f(-7 - speed)},4L${f(tipX + 18)},${f(tipY - 3)}`, P.CLOAK_S, 0.9, ' stroke-opacity="0.6"');
  const sx = -10 - speed * 9 - lift * 0.3, sy = -22 - lift * 0.15 + flutter;
  cape += poly([[1, -25], [-6, -26], [sx, sy - 3], [sx + 4, sy + 1], [sx - 2, sy + 4], [-4, -21]], P.CLOTH_M) + poly([[0, -24], [-5, -24], [sx + 6, sy + 4], [sx + 2, sy + 8], [-3, -20]], P.CLOTH_D);
  // the gold wheel at the back and its chain with a pendulum weight, swinging against the motion
  const swing = Math.sin(clock * 3) * 2.2 - (p.lean ?? 0) * 18, wheel = [-6, -12];
  cape += circle(wheel, 4.4, P.GOLD_D) + circle(wheel, 3.5, P.GOLD) + path(`M${f(wheel[0] - 3)},${f(wheel[1])}L${f(wheel[0] + 3)},${f(wheel[1])}M${f(wheel[0] - 1.5)},${f(wheel[1] - 2.6)}L${f(wheel[0] + 1.5)},${f(wheel[1] + 2.6)}M${f(wheel[0] + 1.5)},${f(wheel[1] - 2.6)}L${f(wheel[0] - 1.5)},${f(wheel[1] + 2.6)}`, P.GOLD_D, 0.8);
  const end = [-8 + swing, 8 - lift * 0.2];
  cape += polyline([[wheel[0], wheel[1] + 3], [(wheel[0] + end[0]) / 2 + swing * 0.2, (wheel[1] + end[1]) / 2], end], P.GOLD_D, 1) + poly([[end[0], end[1]], [end[0] + 2, end[1] + 3], [end[0], end[1] + 7], [end[0] - 2, end[1] + 3]], P.GOLD);

  // legs: long bandaged legs from the shared gait; wraps on the shin, pointed wrapped boots
  const LG = legs(p, RIG4);
  const leg = (hip, knee, foot, front) => polyline([hip, knee, foot], P.INK, 7.6) + polyline([hip, knee, foot], front ? P.CLOTH : P.CLOTH_D, 5.4)
    + path(wraps(knee, foot, 2) + wraps(hip, knee, 1), front ? P.WRAP : P.CLOTH_S, 0.9)
    + poly([[foot[0] - 2.5, foot[1] - 3], [foot[0] + 8, foot[1] + 0.5], [foot[0] + 1, foot[1] + 1.2], [foot[0] - 3.5, foot[1] + 1.2]], front ? P.CLOTH_M : P.CLOTH_S);
  const legBack = leg(LG.backHip, LG.backKnee, LG.backFoot, false);
  const legFront = leg(LG.frontHip, LG.frontKnee, LG.frontFoot, true);

  // torso: a bandaged mannequin chest, a ball joint at the shoulder, a torn skirt of strips at the waist
  let torso = poly([[-6, -21], [7, -22], [9, -10], [5, 0], [-4, 0], [-7, -10]], P.CLOTH_D) + poly([[-4, -20], [6, -21], [7, -10], [4, -1], [-2, -1]], P.CLOTH);
  torso += path('M-5,-17L7,-12M-5,-11L6,-6M-4,-5L5,-1M-6,-14L5,-19', P.WRAP, 0.9);
  torso += poly([[-6, -1], [6, -1], [8, 7], [5, 4], [3, 9], [0, 4], [-2, 9], [-4, 4], [-7, 8]], P.CLOTH_M) + line([-6, -0.5], [6, -0.5], P.GOLD_D, 1);
  // the mended crack over the heart: one of the two lights
  const heart = 'M2,-18L0,-14L2.5,-11L1,-7';
  torso += path(heart, P.HALO, hurt ? 4.5 : 3.2, ' stroke-opacity="0.5"') + path(heart, P.GLOW, 1.1);

  // the scarf wrapped high around the neck, a ball joint at the near shoulder
  let hood = poly([[-5, -27], [6, -28], [8, -22], [3, -19], [-4, -19], [-7, -23]], P.CLOTH) + path('M-5,-24L6,-25M-4,-21L5,-22', P.WRAP, 0.9) + circle([7, -18], 3.4, P.CLOTH_M);

  // head: the cracked crystal mask with one eye, a crest of crystal shards swept back, gold in every crack
  let mask = poly([[-6, -46], [-13, -52], [-6, -42]], P.MASK_D) + poly([[-4, -50], [-9, -58], [-1, -47]], P.MASK_M) + poly([[0, -50], [-2, -60], [4, -49]], P.MASK_M);
  mask += poly([[-5, -27], [-7, -38], [-3, -47], [5, -51], [10, -44], [11, -34], [7, -27], [1, -24]], P.MASK_D) + poly([[-3, -29], [-5, -38], [-2, -45], [5, -49], [9, -43], [9, -35], [6, -29], [1, -26]], P.MASK) + poly([[5, -49], [10, -44], [11, -34], [8, -40]], P.MASK_M);
  mask += `<path d="M3,-40C5,-42 8,-41 9,-38C7,-36 5,-36 3,-38Z" fill="${P.EYE}"/>`;
  // three mended cracks, fine lines of gold (the sheet's network would read as a yellow blur at game size)
  const cracks = 'M5,-51L3,-44L-2,-41L-4,-35M3,-44L8,-43M1,-36L2,-31L6,-27M2,-31L-4,-30';
  mask += path(cracks, P.HALO, hurt ? 3.2 : 2, ' stroke-opacity="0.35"') + path(cracks, P.GOLD, 0.8);

  // the arm (bandaged, a ball joint at the elbow) and the crystal dagger to 40 px
  let wrist = p.wrist ?? [12, 0], angle = p.weaponAngle ?? 0.57;
  if (p.weaponAngle === undefined) {
    if (state === 'jump') angle = 0.1;
    else if (state === 'fall') { angle = 1.04; wrist = [12, -7]; }
    else if (state === 'wallslide') { angle = 1.3; wrist = [6, -4]; }
    else if (state === 'slide') { angle = 0.35; wrist = [16, 4]; }
    else if (state === 'crouch' || state === 'crawl') { angle = 0.9; wrist = [10, 2]; }
    else if (state === 'guard') { angle = -1.15; wrist = [10, -10]; }
    else if (state === 'glide') { angle = 0.6; wrist = [14, -2]; }
    else if (state === 'run') { angle = 0.49 + (p.stride ?? 0) * 0.12; wrist = [12, -1 + (p.stride ?? 0) * 1.4]; }
    else if (state === 'dash') { angle = 0.18; wrist = [12, -5]; }
    else if (hurt) { angle = -0.85; wrist = [8, -3]; }
    else if (dead) angle = 0.15;
  }
  // on the floor, a resting dagger never sinks into it: its tip stays 2 px above the floor line, through
  // the frame's own bob, lean and squash (the same chain the legs undo in gait.js)
  if (p.weaponAngle === undefined && ['idle', 'walk', 'run', 'slide', 'crouch', 'crawl', 'guard'].includes(state)) {
    const lean = p.lean ?? 0, sq = p.squash ?? 1, sL = Math.sin(lean), cL = Math.cos(lean);
    const base = wrist[0] * sL + sq * wrist[1] * cL + (p.bob ?? 0), k = Math.hypot(sL, sq * cL), d = Math.atan2(sL, sq * cL);
    const m = ((p.floor ?? 26) - 2 - base) / (BLADE_REACH4 * k);
    if (m < 1) angle = Math.min(angle, Math.asin(Math.max(-1, m)) - d);
  }
  const elbow = [10, -9];
  const arm = polyline([[7, -18], elbow, wrist], P.INK, 6) + polyline([[7, -18], elbow, wrist], P.CLOTH, 4) + path(wraps(elbow, wrist, 1), P.WRAP, 0.8) + circle(wrist, 2.4, P.CLOTH_M);
  let sweep = '';
  if (p.sweep) {
    const turn = (p.variant ?? 0) % 2 === 0 ? 1 : -1;
    const tail = angle - turn * 1.24, s0 = Math.min(tail, angle), e0 = Math.max(tail, angle);
    sweep = arc(wrist, 38, s0, e0, 'rgba(255,201,74,0.28)', 5) + arc(wrist, 39, s0 + 0.06, e0, 'rgba(255,240,200,0.9)', 1.3);
  }
  const R = BLADE_REACH4;
  const weapon = `<g id="weapon" transform="translate(${f(wrist[0])},${f(wrist[1])}) rotate(${f(angle * 180 / Math.PI)})">`
    + line([-6, 0], [2, 0], P.GOLD_D, 2.6) + circle([-6, 0], 1.9, P.GOLD)
    + poly([[3, -5], [5, -5.5], [6, 0], [5, 5.5], [3, 5]], P.GOLD) // the gold guard
    + poly([[6, -2.6], [14, -3.4], [22, -4.2], [30, -3.6], [36, -2.2], [R, 0], [35, 1.8], [29, 3.2], [21, 3.6], [13, 3.2], [6, 2.6]], P.INK)
    + poly([[7, -1.8], [15, -2.5], [23, -3.2], [31, -2.6], [R - 3, -0.4], [30, 2.2], [21, 2.6], [13, 2.2], [7, 1.8]], P.MASK_M)
    + path('M9,0L13,-1.5L17,1L22,-1.6L26,1.2L31,-0.8M17,1L18,2.4M22,-1.6L22,-2.8', P.HALO, 1.8, ' stroke-opacity="0.45"') + path('M9,0L13,-1.5L17,1L22,-1.6L26,1.2L31,-0.8', P.GOLD, 0.7)
    + '</g>';

  // hit: pale chips of the mask fly off; dead: they lie at its feet
  if (hurt) mask += [[-14, -46, 0.4], [16, -40, 1.8], [-12, -30, 2.5]].map(([x, y, a]) => poly([[x, y], [x + Math.cos(a) * 5, y + Math.sin(a) * 5], [x + Math.cos(a + 2) * 3, y + Math.sin(a + 2) * 3]], P.MASK)).join('');
  if (dead) torso += [[-11, 26], [-2, 27], [8, 26]].map(([x, y], i) => poly([[x, y], [x + 5, y - 3 - i], [x + 8, y]], P.MASK_M)).join('');
  return { cape, legBack, legFront, torso, hood, mask, arm, sweep, weapon };
}

export function heroSvg4(pose = {}, opts = {}) {
  const parts = heroParts4(pose);
  const face = pose.face ?? 1, bob = pose.bob ?? 0, lean = pose.lean ?? 0, squash = pose.squash ?? 1;
  const body = `<g id="hero" transform="translate(0,${f(bob)}) rotate(${f(lean * face * 180 / Math.PI)}) scale(${face},${f(squash)})">`
    + `<g id="cape">${parts.cape}</g><g id="leg-back">${parts.legBack}</g><g id="leg-front">${parts.legFront}</g>`
    + `<g id="torso">${parts.torso}</g><g id="hood">${parts.hood}</g><g id="mask">${parts.mask}</g>`
    + `<g id="arm">${parts.arm}</g>${parts.sweep}${parts.weapon}</g>`;
  const vb = opts.viewBox ?? '-52 -64 104 96';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${opts.width ?? 208}" height="${opts.height ?? 192}"><title>The Shard (the Mended Shard), ${pose.state ?? 'idle'}</title>${body}</svg>`;
}
