// The Shard, fifth design (owner, 2026-10-15: "improve and restructure the main character, make it shorter and
// smaller, rebuild its look; all of it is broken"). The same Mended Shard, rebuilt on a compact skeleton:
//
// - Why: the fourth design stood on the shared leg rig (gait.js standardRig), whose legs are 1.3 times the hip height
//   so the stride's ends stay in reach. With hips at y 2 that bent the knees about 10 px at rest: standing, jumping and
//   falling all read as the same squat. Its head and crest also rose 34 px above the 52 px body it hits with.
// - Now: about 63 px from sole to crest (it was about 86), so the drawing sits on the body the game hits; hips at y 8
//   and legs 16% longer than the hip height, so a standing knee sits about 5 px off the straight line (the fourth
//   design's sat about 9.5); the shared stride at 0.96 with a higher knee lift, chosen by web/tools/gait_check.js over
//   72 proportions as the straightest knees that still pass every gait check (planted feet slide about 5 px/s, the shared
//   rigs 6.2; 12.5 steps a second at a run); a big readable head (a third of the height); the arm
//   solved from the shoulder to the swing's own wrist with two bones, straightening when the blade reaches far (the
//   thrust, the guard break); and the blade still ends 40 px from the wrist, where the hit capsule ends.
// - The look: a porcelain-pale crystal mask with one dark eye, its cracks mended with gold, three crystal shards swept
//   back; an amber scarf that trails and flutters; a short pale cloak torn into feather points; bandaged limbs and a
//   skirt of strips; the small gold wheel at the back with its chain and pendulum weight; wrapped pointed boots; and the
//   crystal dagger veined with gold. The Shattered Vessel (svg/src/hero3.js) keeps its own taller shape.
//
// Same nine parts as every rig, so the renderer, the reflection and the silk and glide strands stay as they are.
import { poly, line, polyline, circle, arc } from './hero.js';
import { legs } from './gait.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
export const PALETTE5 = {
  INK: '#15110f', CLOTH: '#efeae1', CLOTH_M: '#d3cdc3', CLOTH_D: '#a8a299', CLOTH_S: '#7a756e', WRAP: '#958f85',
  CLOAK: '#cdc8c0', CLOAK_D: '#908b85', CLOAK_S: '#615e5a',
  MASK: '#f1eee8', MASK_M: '#cfcbc4', MASK_D: '#938f89', EYE: '#100b0e',
  SCARF: '#e3913d', SCARF_D: '#a85d22', SCARF_L: '#f6b86a',
  GOLD: '#f0b429', GOLD_D: '#a8700f', GLOW: '#ffe08a', HALO: '#ffc94a',
};
/** The dagger's reach from the wrist (the swing's hit capsule ends at 40). */
export const BLADE_REACH5 = 40;
/** The compact legs: hips at y 8, ankles at 25, each bone 9.9 (the leg 16% longer than the hip height). */
export const RIG5 = {
  hipBack: [-2.5, 8], hipFront: [2.5, 8], ground: 25, restBack: -5.5, restFront: 6, thigh: 9.9, shin: 9.9, stride: 0.96, lift: 1.4,
  poses: {
    air: (p) => { const e = ((p.airBlend ?? 0) + 1) * 0.5; return { back: [-7 + 3 * e, 18 + 6 * e], front: [5 + 2 * e, 19 + 5 * e] }; },
    attack: { back: [-7, 25], front: [7, 25] }, dash: { back: [-8, 22], front: [5, 25] }, slide: { back: [-10, 26], front: [12, 26] },
    crouch: (p) => ({ back: [-6 - (p.stride ?? 0) * 3, 26], front: [7 + (p.stride ?? 0) * 3, 26] }), crawl: (p) => ({ back: [-6 - (p.stride ?? 0) * 3, 26], front: [7 + (p.stride ?? 0) * 3, 26] }),
    guard: { back: [-7, 25], front: [7, 25] }, glide: { back: [-5, 21], front: [4, 22] },
  },
};
const SHOULDER = [4, -5], UPPER = 7, FORE = 7;

const path = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
/** Bandage wraps across a limb from a to b: short diagonal bands. */
const wraps = (a, b, n) => { let d = ''; for (let i = 1; i <= n; i++) { const t = i / (n + 1), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; d += `M${f(x - nx * 2.2 - dx / L)},${f(y - ny * 2.2 - dy / L)}L${f(x + nx * 2.2 + dx / L)},${f(y + ny * 2.2 + dy / L)}`; } return d; };
/** The elbow for a shoulder and a wrist: two bones, the elbow below the line; straight (stretched) when out of reach. */
function elbowFor(s, w) {
  const dx = w[0] - s[0], dy = w[1] - s[1], d = Math.hypot(dx, dy) || 0.01;
  if (d >= UPPER + FORE) return [(s[0] + w[0]) / 2, (s[1] + w[1]) / 2];
  const a = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UPPER * UPPER - a * a));
  const ux = dx / d, uy = dy / d; let nx = -uy, ny = ux; if (ny < 0) { nx = -nx; ny = -ny; }
  return [s[0] + ux * a + nx * h, s[1] + uy * a + ny * h];
}

export function heroParts5(p = {}) {
  const P = PALETTE5;
  const speed = p.speedRatio ?? 0, flutter = p.flutter ?? 0, clock = p.clock ?? 0;
  const state = p.state ?? 'idle';
  const low=p.lowPose==='slide'||p.lowPose==='crawl';
  const lowShoulder=[3.72,5.87];
  const lift = (p.lift ?? 0) + (state === 'glide' ? 12 : 0);
  const hurt = state === 'hurt', dead = state === 'dead';

  // the scarf tails trail from the neck; the short cloak falls from the shoulders to the thighs, torn into points
  const sx = -10 - speed * 8 - lift * 0.3, sy = -11 - lift * 0.15 + flutter + Math.sin(clock * 6) * 0.8 * (speed + 0.3);
  let cape = poly([[1, -11], [-4, -12], [sx, sy - 2], [sx + 3, sy + 1.5], [sx - 3, sy + 4.5], [-3, -8]], P.SCARF_D)
    + poly([[0, -10.5], [-3, -10.5], [sx + 4, sy + 3], [sx + 1, sy + 6.5], [-2, -7]], P.SCARF);
  const tipX = -17 - speed * 8 - lift * 0.4, tipY = 17 - lift * 0.65;
  const hem = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; hem.push([tipX + (2 - tipX) * t + (i % 2 ? 1.5 : 0), tipY + (12 - lift * 0.25 - tipY) * t + (i % 2 ? -5 : 0) + Math.sin(clock * 4 + i) * 0.6 * (speed + 0.2)]); }
  cape += poly([[5, -9], [-6, -10], [-12 - speed * 2, -2 - lift * 0.1], [-15 - speed * 3, 6 - lift * 0.3], [tipX + 1, tipY - 4], ...hem, [1, 12], [3, -3]], P.CLOAK_D);
  cape += poly([[3, -9], [-4.5, -9], [-10 - speed * 1.5, -1 - lift * 0.08], [-12.5 - speed * 2, 6.5 - lift * 0.28], [tipX + 6, tipY - 5], ...hem.slice(2).map(([x, y]) => [x + 1.5, y - 3]), [0.5, 9]], P.CLOAK);
  cape += path(`M-4,-5L${f(-9 - speed * 1.5)},4L${f(tipX + 7)},${f(tipY - 3)}M-1,-4L${f(-4 - speed)},6L${f(tipX + 13)},${f(tipY - 2)}`, P.CLOAK_S, 0.8, ' stroke-opacity="0.6"');
  // the small gold wheel at the back, its chain and pendulum weight swinging against the motion
  const swing = Math.sin(clock * 3) * 1.8 - (p.lean ?? 0) * 14, wheel = [-4, -3];
  cape += circle(wheel, 3.3, P.GOLD_D) + circle(wheel, 2.6, P.GOLD) + path(`M${f(wheel[0] - 2.2)},${f(wheel[1])}L${f(wheel[0] + 2.2)},${f(wheel[1])}M${f(wheel[0])},${f(wheel[1] - 2.2)}L${f(wheel[0])},${f(wheel[1] + 2.2)}`, P.GOLD_D, 0.8) + circle(wheel, 0.9, P.GLOW);
  const end = [-6 + swing, 8 - lift * 0.15];
  cape += polyline([[wheel[0], wheel[1] + 2.6], [(wheel[0] + end[0]) / 2 + swing * 0.2, (wheel[1] + end[1]) / 2], end], P.GOLD_D, 0.9) + poly([[end[0], end[1]], [end[0] + 1.6, end[1] + 2.4], [end[0], end[1] + 5], [end[0] - 1.6, end[1] + 2.4]], P.GOLD);

  // legs: short and bandaged, from the compact rig; wrapped pointed boots
  const LG = legs(p, RIG5);
  const leg = (hip, knee, foot, front) => polyline([hip, knee, foot], P.INK, 6.4) + polyline([hip, knee, foot], front ? P.CLOTH : P.CLOTH_D, 4.4)
    + path(wraps(knee, foot, 1) + wraps(hip, knee, 1), front ? P.WRAP : P.CLOTH_S, 0.8)
    + poly([[foot[0] - 2.5, foot[1] - 2.5], [foot[0] + 6.5, foot[1] + 0.5], [foot[0] + 1, foot[1] + 1.2], [foot[0] - 3, foot[1] + 1.2]], front ? P.SCARF_D : P.CLOTH_S);
  let legBack = leg(LG.backHip, LG.backKnee, LG.backFoot, false);
  let legFront = leg(LG.frontHip, LG.frontKnee, LG.frontFoot, true);
  if(low){
    // Real articulated low posture: two boots meet the 13px floor; the rear
    // leg folds and the leading leg braces. No whole-body y-axis compression.
    const stride=p.lowPose==='crawl'?(p.stride??0)*2.5:0;
    const lowLeg=(hip,knee,foot,front)=>polyline([hip,knee,foot],P.INK,5.6)+polyline([hip,knee,foot],front?P.CLOTH:P.CLOTH_D,3.8)
      +path(wraps(knee,foot,1)+wraps(hip,knee,1),P.WRAP,.8)
      +poly([[foot[0]-3,foot[1]-1],[foot[0]+6,foot[1]+2.4],[foot[0]-3,13]],front?P.SCARF_D:P.CLOTH_S);
    legBack=lowLeg([-12,5],[-20,0],[-23-stride,10.2],false);
    legFront=lowLeg([-9,6],[0,2],[8+stride,10.2],true);
  }

  // torso: a small bandaged body, a gold belt, a skirt of torn strips, the mended crack over the heart
  let torso = poly([[-6, -7], [6, -8], [7, 1], [5, 7.5], [-4, 7.5], [-6, 1]], P.CLOTH_D) + poly([[-4, -6], [5, -7], [6, 1], [4, 6.5], [-2, 6.5], [-4, 1]], P.CLOTH);
  torso += path('M-5,-3L5,0M-4,2L5,5M-5,-6L4,-3', P.WRAP, 0.8);
  torso += poly([[-5, 6.5], [5, 6.5], [7, 12.5], [4, 10], [2, 13.5], [0, 10], [-2, 13.5], [-4, 10], [-6, 12]], P.CLOTH_M) + line([-5, 6.9], [5, 6.9], P.GOLD_D, 1);
  const heart = 'M1.5,-5L0,-2L2,0L1,3';
  torso += path(heart, P.HALO, hurt ? 3.8 : 2.6, ' stroke-opacity="0.5"') + path(heart, P.GLOW, 0.9);

  // the amber scarf wrapped at the neck, a ball joint at the near shoulder
  let hood = poly([[-5, -11], [5, -12], [6.5, -7.5], [2, -5.5], [-3, -5.5], [-6, -8]], P.SCARF) + path('M-4,-9L5,-10M-3,-7L4,-8', P.SCARF_D, 0.8)
    + path('M-3,-11.5L4,-12', P.SCARF_L, 0.7) + circle(SHOULDER, 2.5, P.CLOTH_M);

  // the head: a porcelain-pale crystal mask with one dark eye and a glint, three shards swept back, gold in the cracks
  let mask = poly([[-4, -23], [-10, -29], [-3, -26]], P.MASK_D) + poly([[-1, -26], [-5, -35], [1, -28]], P.MASK_M) + poly([[2, -27.5], [1.5, -37], [5, -28]], P.MASK_M);
  mask += poly([[-6, -9], [-7.5, -17], [-5, -25], [1, -29], [7, -27], [9, -20], [8.5, -13], [5, -9], [0, -7.5]], P.MASK_D)
    + poly([[-4, -10], [-5.5, -17], [-3.5, -24], [1.5, -27.5], [6.5, -25.5], [8, -19.5], [7, -13], [4, -10], [0, -9]], P.MASK)
    + poly([[6.5, -25.5], [8, -19.5], [7, -13], [6, -18.5]], P.MASK_M);
  mask += `<path d="M3,-20C4.5,-22.2 7,-21.8 7.6,-19C6.2,-16.8 4.1,-16.9 3,-18.6Z" fill="${P.EYE}"/>` + circle([5.6, -19.9], 0.65, P.GLOW);
  const cracks = 'M2,-27.5L0.5,-22.5L-2.5,-19.5M-2,-14L0.5,-11.5L3,-10';
  mask += path(cracks, P.HALO, hurt ? 2.8 : 1.8, ' stroke-opacity="0.35"') + path(cracks, P.GOLD, 0.7);

  // the arm: shoulder to the swing's wrist on two bones; the dagger to 40 px
  let wrist = p.wrist ?? [12, 0], angle = p.weaponAngle ?? 0.57;
  if (p.weaponAngle === undefined) {
    if (state === 'jump') angle = 0.1;
    else if (state === 'fall') { angle = 1.04; wrist = [11, -6]; }
    else if (state === 'wallslide') { angle = 1.3; wrist = [7, -3]; }
    else if (state === 'slide') { angle = 0.35; wrist = [15, 4]; }
    else if (state === 'crouch' || state === 'crawl') { angle = 0.9; wrist = [10, 2]; }
    else if (state === 'guard') { angle = -1.15; wrist = [10, -9]; }
    else if (state === 'glide') { angle = 0.6; wrist = [13, -2]; }
    else if (state === 'run') { angle = 0.49 + (p.stride ?? 0) * 0.12; wrist = [12, -1 + (p.stride ?? 0) * 1.4]; }
    else if (state === 'dash') { angle = 0.18; wrist = [12, -4]; }
    else if (hurt) { angle = -0.85; wrist = [8, -3]; }
    else if (dead) angle = 0.15;
  }
  if(low&&p.weaponAngle===undefined){wrist=[16,1];angle=-0.13;}
  // on the floor, a resting dagger never sinks into it (through the frame's bob, lean and squash)
  if (p.weaponAngle === undefined && ['idle', 'walk', 'run', 'slide', 'crouch', 'crawl', 'guard'].includes(state)) {
    const lean = p.lean ?? 0, sq = p.squash ?? 1, sL = Math.sin(lean), cL = Math.cos(lean);
    const base = wrist[0] * sL + sq * wrist[1] * cL + (p.bob ?? 0), k = Math.hypot(sL, sq * cL), d = Math.atan2(sL, sq * cL);
    const m = ((p.floor ?? 26) - 2 - base) / (BLADE_REACH5 * k);
    if (m < 1) angle = Math.min(angle, Math.asin(Math.max(-1, m)) - d);
  }
  const shoulder=low?lowShoulder:SHOULDER;
  const elbow = elbowFor(shoulder, wrist);if(low)elbow[1]=Math.max(-10,Math.min(10,elbow[1]));
  // past its reach (the thrust, the guard break) the arm stretches, and thins as it does, the way a smear keeps its volume
  const thin = Math.sqrt(Math.min(1, (UPPER + FORE) / (Math.hypot(wrist[0] - shoulder[0], wrist[1] - shoulder[1]) || 1)));
  let arm = polyline([shoulder, elbow, wrist], P.INK, 5.2 * thin) + polyline([shoulder, elbow, wrist], P.CLOTH, 3.4 * thin) + path(wraps(elbow, wrist, 1), P.WRAP, 0.7) + circle(wrist, 2.1, P.CLOTH_M);
  let sweep = '';
  if (p.sweep) {
    const turn = (p.variant ?? 0) % 2 === 0 ? 1 : -1;
    const tail = angle - turn * 1.24, s0 = Math.min(tail, angle), e0 = Math.max(tail, angle);
    sweep = arc(wrist, 38, s0, e0, 'rgba(255,201,74,0.28)', 5) + arc(wrist, 39, s0 + 0.06, e0, 'rgba(255,240,200,0.9)', 1.3);
  }
  const R = BLADE_REACH5;
  let weapon = `<g id="weapon" transform="translate(${f(wrist[0])},${f(wrist[1])}) rotate(${f(angle * 180 / Math.PI)})">`
    + line([-5, 0], [2, 0], P.GOLD_D, 2.3) + circle([-5, 0], 1.7, P.GOLD)
    + poly([[2.5, -4.5], [4.5, -5], [5.5, 0], [4.5, 5], [2.5, 4.5]], P.GOLD) // the gold guard
    + poly([[5.5, -1.8], [14, -2.3], [23, -2.6], [31, -2.1], [36.5, -1.2], [R, 0], [35.5, 1.1], [29, 2], [21, 2.3], [13, 2.1], [5.5, 1.8]], P.INK)
    + poly([[6.5, -1.1], [15, -1.5], [23.5, -1.8], [31, -1.4], [R - 3, -0.2], [30, 1.2], [21, 1.5], [13, 1.3], [6.5, 1.1]], P.MASK_M)
    + path('M9,0L14,-0.8L19,0.6L24,-0.8L29,0.5', P.HALO, 1.3, ' stroke-opacity="0.45"') + path('M9,0L14,-0.8L19,0.6L24,-0.8L29,0.5', P.GOLD, 0.5)
    + '</g>';

  // hit: pale chips of the mask fly off; dead: they lie at its feet
  if (hurt) mask += [[-11, -24, 0.4], [12, -20, 1.8], [-9, -12, 2.5]].map(([x, y, a]) => poly([[x, y], [x + Math.cos(a) * 4, y + Math.sin(a) * 4], [x + Math.cos(a + 2) * 2.5, y + Math.sin(a + 2) * 2.5]], P.MASK)).join('');
  if (dead) torso += [[-9, 26], [-1, 27], [7, 26]].map(([x, y], i) => poly([[x, y], [x + 4, y - 2.5 - i], [x + 7, y]], P.MASK_M)).join('');
  if(low){
    // The original torso, scarf wrap, and porcelain head preserve proportions
    // as separate articulated parts, swung nearly horizontal under the slab.
    const rotated=part=>`<g data-low-articulation="true" transform="translate(-2 3) rotate(78)">${part}</g>`;
    torso=rotated(torso);hood=rotated(hood);mask=rotated(mask);
    const wave=Math.sin(clock*13)*1.2,tail=-29-speed*7;
    cape=poly([[8,0],[-1,-5],[tail,-7+wave],[tail-5,0],[tail+1,5+wave],[-8,8],[2,4]],P.CLOAK_D)
      +poly([[6,-1],[-4,-3],[tail+2,-5+wave],[tail-1,-1],[tail+7,3+wave],[-5,5]],P.CLOAK)
      +poly([[11,-2],[6,2],[-11,-5],[-24,-8+wave],[-19,-1],[3,4]],P.SCARF_D)
      +poly([[9,-2],[3,0],[-17,-3],[-24,-6+wave],[-16,1],[4,3]],P.SCARF)
      +circle([-5,2],3.3,P.GOLD_D)+circle([-5,2],2.5,P.GOLD)+circle([-5,2],.8,P.GLOW)
      +path('M-6,3L-13,6L-21,5',P.GOLD_D,1.1)+poly([[-21,3.8],[-19,5],[-21,7],[-23,5]],P.GOLD);
    // Attack wrist and angle are the original physical sweep. A visual floor
    // clip only hides portions of the blade below the solid ground; no sweep
    // capsule, damage or attack timing is modified.
    const clip='<defs><clipPath id="shard-low-body-floor"><rect x="-100" y="-100" width="200" height="113"/></clipPath></defs>';
    const aboveFloor=part=>`<g clip-path="url(#shard-low-body-floor)">${part}</g>`;
    arm=aboveFloor(arm);sweep=aboveFloor(sweep);weapon=clip+aboveFloor(weapon);
  }
  return { cape, legBack, legFront, torso, hood, mask, arm, sweep, weapon };
}

/** The whole figure as one SVG (cast sheets, docs): the parts in the renderer's order, with its bob, lean and squash. */
export function heroSvg5(pose = {}, opts = {}) {
  const parts = heroParts5(pose);
  const face = pose.face ?? 1, bob = pose.bob ?? 0, lean = pose.lean ?? 0, squash = pose.squash ?? 1;
  const body = `<g id="hero" transform="translate(0,${f(bob)}) rotate(${f(lean * face * 180 / Math.PI)}) scale(${face},${f(squash)})">`
    + `<g id="cape">${parts.cape}</g><g id="leg-back">${parts.legBack}</g><g id="leg-front">${parts.legFront}</g>`
    + `<g id="torso">${parts.torso}</g><g id="hood">${parts.hood}</g><g id="mask">${parts.mask}</g>`
    + `<g id="arm">${parts.arm}</g>${parts.sweep}${parts.weapon}</g>`;
  const vb = opts.viewBox ?? '-52 -50 104 82';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${opts.width ?? 208}" height="${opts.height ?? 164}"><title>The Shard (compact), ${pose.state ?? 'idle'}</title>${body}</svg>`;
}
