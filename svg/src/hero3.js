// The Shard, third design: "The Shattered Vessel" from the team's character sheet
// (~/Downloads/Telegram Desktop/صمرجع للعبة.png, and the side view "Obsidian Dread Knight with
// Tattered Cloak.png"): "Not a soul. Not a shadow. A vessel." A tall, slim body of black glass,
// an elongated crystal for a head with one bright crack of light in it, a second crack over the
// heart, bronze discs at the joints and a bronze wheel at the shoulder with weighted chains, a
// cloak of a few torn muted-green strips, and a serrated dark-glass blade with a bronze wheel at
// the hand. Palette from the sheet's swatches: copper, muted green, near-black, light grey.
//
// Same part names and the same pose as hero.js/hero2.js, so the animator, the blade sweep and
// every physics test stay as they are. At game size (about 80 px) it carries the silhouette, the
// palette and the motifs, not the sheet's detail. The two cracks are the brightest marks on the
// body: they are what keeps the Shard readable in the darkest regions. The blade ends at 40 px
// from the wrist along its angle, which is where the attack's hit capsule ends.
import { poly, line, polyline, circle, arc } from './hero.js';
import { legs, standardRig } from './gait.js';
/** This rig's legs: hips and the shared stride, stance and poses (svg/src/gait.js). */
const RIG3 = standardRig([-3, 4], [4, 4]);

const f = (v) => (Math.round(v * 100) / 100).toString();
export const PALETTE3 = {
  INK: '#08090c', OBS_D: '#15171d', OBS: '#23262e', OBS_L: '#3b3f49', OBS_H: '#646a78', GREY: '#cfcfd2',
  COPPER: '#b5743d', COPPER_D: '#784a25', GREEN_D: '#26332b', GREEN: '#3f5547', GREEN_L: '#66806f',
  GLOW: '#fff6e6', HALO: '#ffd8a0',
};
/** How far the drawn blade reaches from the wrist along its angle (the hit capsule ends at 40). */
export const BLADE_REACH3 = 40;

const spokes = (c, r, n, turn) => { let d = ''; for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n + turn; d += `M${f(c[0] + Math.cos(a) * r * 0.25)},${f(c[1] + Math.sin(a) * r * 0.25)}L${f(c[0] + Math.cos(a) * r)},${f(c[1] + Math.sin(a) * r)}`; } return d; };
const path = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

export function heroParts3(p = {}) {
  const P = PALETTE3;
  const stride = p.stride ?? 0, speed = p.speedRatio ?? 0, flutter = p.flutter ?? 0, clock = p.clock ?? 0;
  const state = p.state ?? 'idle';
  const airborne = p.airborne ?? (state === 'jump' || state === 'fall');
  const lift = (p.lift ?? 0) + (state === 'glide' ? 12 : 0);
  const hurt = state === 'hurt', dead = state === 'dead';

  // cloak: one dark mass hanging from the shoulders behind the body, its hem torn into points; it
  // trails and lifts with speed, jumps and the glide, and at rest ends just above the floor (feet at +26)
  const sp = speed, tipX = -23 - sp * 10 - lift * 0.45, tipY = 22 - lift * 0.8;
  const hem = []; const n = 6;
  for (let i = 0; i <= n; i++) { const t = i / n; hem.push([tipX + (0 - tipX) * t + (i % 2 ? 1.5 : 0), tipY + (19 - lift * 0.3 - tipY) * t + (i % 2 ? -5 : 0) + Math.sin(clock * 4 + i) * 0.8 * (sp + 0.2)]); }
  const back = [[-8, -20], [-15 - sp * 3, -10 - lift * 0.15], [-19 - sp * 4, 4 - lift * 0.4], [tipX + 2, tipY - 7]];
  let cape = poly([[6, -20], ...back, ...hem, [2, 4], [4, -12]], P.GREEN_D);
  cape += poly([[3, -18], [-6, -18], [-12 - sp * 2, -8 - lift * 0.1], [-15 - sp * 3, 5 - lift * 0.35], [tipX + 8, tipY - 7], ...hem.slice(2).map(([x, y]) => [x + 2, y - 3]), [1, 2]], P.GREEN);
  cape += polyline([[-6, -15], [-12 - sp * 2, 0], [tipX + 9, tipY - 4]], P.GREEN_L, 0.9) + polyline([[-2, -14], [-6 - sp, 3], [tipX + 17, tipY - 3]], P.GREEN_L, 0.7);
  // two weighted chains from the shoulder wheel, swinging against the motion
  const swing = Math.sin(clock * 3) * 2.2 - (p.lean ?? 0) * 18;
  for (const [k, len] of [[0, 19], [1, 12]]) {
    const top = [-7 + k * 2, -12], end = [-9 + k * 3 + swing * (0.6 + k * 0.3), -12 + len - lift * 0.2];
    cape += polyline([top, [(top[0] + end[0]) / 2 + swing * 0.2, (top[1] + end[1]) / 2], end], P.COPPER_D, 0.9);
    cape += poly([[end[0], end[1]], [end[0] + 1.8, end[1] + 2.6], [end[0], end[1] + 6], [end[0] - 1.8, end[1] + 2.6]], P.COPPER_D);
  }

  // legs: slim black glass with a lit shin edge; one bronze disc, at the front knee
  // feet and knees from the shared gait (svg/src/gait.js): planted feet never skate, knees bend forward
  const LG = legs(p, RIG3);
  const leg = (hip, knee, foot, front) => polyline([hip, knee, foot], P.INK, 6) + polyline([hip, knee, foot], front ? P.OBS_L : P.OBS, 3.6)
    + (front ? polyline([[knee[0] + 1.4, knee[1]], [foot[0] + 1.6, foot[1] - 3]], P.OBS_H, 1) + circle(knee, 2, P.COPPER) : '')
    + poly([[foot[0] - 2, foot[1] - 2.5], [foot[0] + 7, foot[1] - 1.5], [foot[0] + 2, foot[1] + 1], [foot[0] - 3, foot[1] + 1]], front ? P.OBS_H : P.OBS_L);
  const legBack = leg(LG.backHip, LG.backKnee, LG.backFoot, false);
  const legFront = leg(LG.frontHip, LG.frontKnee, LG.frontFoot, true);

  // torso: broad crystal shoulders narrowing to the waist, plated hips; the crack over the heart is one of the two lights
  let torso = poly([[-8, -20], [8, -21], [11, -11], [6, -1], [5, 4], [-5, 4], [-7, -2], [-10, -11]], P.OBS_D)
    + poly([[-5, -18], [7, -19], [9, -11], [5, -2], [-4, -2], [-6, -10]], P.OBS) + poly([[3, -19], [8, -20], [10, -12], [5, -14]], P.OBS_H);
  torso += poly([[-6, 2], [6, 2], [8, 9], [-7, 9]], P.OBS_D) + line([-6, 2.5], [6, 2.5], P.COPPER_D, 1.2);
  const heart = 'M1,-16C-1,-13 2,-10 0,-6M0.5,-11L3.5,-12.5';
  torso += path(heart, P.HALO, hurt ? 5 : 3.4, ' stroke-opacity="0.5"') + path(heart, P.GLOW, 1.2);
  // a faceted pauldron over the near shoulder
  torso += poly([[1, -22], [9, -23], [13, -17], [9, -12], [2, -15]], P.OBS) + poly([[4, -22], [9, -23], [11, -19]], P.OBS_H);

  // collar and the bronze shoulder wheel with turning spokes (it clasps the cloak)
  const wheel = [-7, -15];
  let hood = line([1, -20], [3, -23], P.OBS, 3.2) + circle(wheel, 4.6, P.COPPER_D) + circle(wheel, 3.7, P.COPPER) + path(spokes(wheel, 3.4, 8, clock * 0.5), P.COPPER_D, 0.8) + circle(wheel, 1.1, P.INK);

  // head: an elongated crystal leaning forward, no face; one bright crack of light runs down it
  const crown = [[1, -22], [10, -31], [12, -43], [5, -55], [-4, -45], [-7, -32]];
  let mask = poly(crown, P.OBS_D) + poly([[1, -25], [8, -32], [10, -42], [5, -51], [-2, -44], [-4, -33]], P.OBS) + poly([[5, -55], [12, -43], [8, -40], [3, -48]], P.OBS_H);
  mask += polyline([[5, -55], [12, -43], [10, -31]], P.GREY, 0.8) + polyline([[-7, -32], [-4, -45], [5, -55]], P.OBS_L, 0.8);
  const seam = 'M8,-51C4,-45 7,-39 4,-34S1,-28 2,-25M5.5,-41L9,-38';
  mask += path(seam, P.HALO, hurt ? 6 : 4, ' stroke-opacity="0.45"') + path(seam, P.GLOW, 1.4);

  // the arm and the weapon: a bronze wheel at the hand, a serrated dark-glass blade to 40 px
  let wrist = p.wrist ?? [12, 0], angle = p.weaponAngle ?? 0.57;
  if (p.weaponAngle === undefined) {
    if (state === 'jump') angle = 0.1;
    else if (state === 'fall') { angle = 1.04; wrist = [12, -7]; }
    else if (state === 'wallslide') { angle = 1.3; wrist = [6, -4]; }
    else if (state === 'slide') { angle = 0.35; wrist = [16, 4]; }
    else if (state === 'crouch' || state === 'crawl') { angle = 0.9; wrist = [10, 2]; }
    else if (state === 'guard') { angle = -1.15; wrist = [10, -10]; }
    else if (state === 'glide') { angle = 0.6; wrist = [14, -2]; }
    else if (state === 'run') { angle = 0.49 + stride * 0.12; wrist = [12, -1 + stride * 1.4]; }
    else if (state === 'dash') { angle = 0.18; wrist = [12, -5]; }
    else if (hurt) { angle = -0.85; wrist = [8, -3]; }
    else if (dead) angle = 0.15;
  }
  const arm = polyline([[6, -15], [10, -7], wrist], P.INK, 4.8) + polyline([[6, -15], [10, -7], wrist], P.OBS_L, 2.8);
  let sweep = '';
  if (p.sweep) {
    const turn = (p.variant ?? 0) % 2 === 0 ? 1 : -1;
    const tail = angle - turn * 1.24, s0 = Math.min(tail, angle), e0 = Math.max(tail, angle);
    sweep = arc(wrist, 38, s0, e0, 'rgba(255,216,160,0.26)', 5) + arc(wrist, 39, s0 + 0.06, e0, 'rgba(255,246,230,0.85)', 1.3);
  }
  const R = BLADE_REACH3;
  const weapon = `<g id="weapon" transform="translate(${f(wrist[0])},${f(wrist[1])}) rotate(${f(angle * 180 / Math.PI)})">`
    + circle([0, 0], 3.4, P.COPPER_D) + path(spokes([0, 0], 2.8, 6, 0.3), P.COPPER, 0.8) + circle([0, 0], 1, P.INK)
    + poly([[5, -2.4], [14, -3.8], [24, -6], [33, -6.2], [R, -1.2], [34, 1.4], [30, 1.2], [27, 3.8], [23, 1.6], [18, 3.6], [14, 1.8], [9, 3.4], [5, 2.2]], P.INK)
    + poly([[7, -1.4], [15, -2.8], [24, -4.8], [32, -4.9], [R - 3, -1], [24, 0.4], [14, 0.8], [7, 1.2]], P.OBS)
    + polyline([[6, -2.3], [15, -3.7], [24, -5.9], [33, -6.1], [R, -1.2]], P.COPPER, 0.9)
    + '</g>';

  // hit: the vessel sheds a few shards; dead: the shards lie at its feet
  if (hurt) torso += [[-16, -32, 0.4], [16, -24, 1.6], [-13, 4, 2.6], [15, 6, -0.6]].map(([x, y, a]) => poly([[x, y], [x + Math.cos(a) * 6, y + Math.sin(a) * 6], [x + Math.cos(a + 2) * 3, y + Math.sin(a + 2) * 3]], P.OBS_H)).join('');
  if (dead) torso += [[-12, 26], [-4, 27], [9, 26]].map(([x, y], i) => poly([[x, y], [x + 5, y - 3 - i], [x + 8, y]], P.OBS_L)).join('');
  return { cape, legBack, legFront, torso, hood, mask, arm, sweep, weapon };
}

export function heroSvg3(pose = {}, opts = {}) {
  const parts = heroParts3(pose);
  const face = pose.face ?? 1, bob = pose.bob ?? 0, lean = pose.lean ?? 0, squash = pose.squash ?? 1;
  const body = `<g id="hero" transform="translate(0,${f(bob)}) rotate(${f(lean * face * 180 / Math.PI)}) scale(${face},${f(squash)})">`
    + `<g id="cape">${parts.cape}</g><g id="leg-back">${parts.legBack}</g><g id="leg-front">${parts.legFront}</g>`
    + `<g id="torso">${parts.torso}</g><g id="hood">${parts.hood}</g><g id="mask">${parts.mask}</g>`
    + `<g id="arm">${parts.arm}</g>${parts.sweep}${parts.weapon}</g>`;
  const vb = opts.viewBox ?? '-52 -62 104 94';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${opts.width ?? 208}" height="${opts.height ?? 188}"><title>The Shard (the Shattered Vessel), ${pose.state ?? 'idle'}</title>${body}</svg>`;
}
