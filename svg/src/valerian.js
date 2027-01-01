// Valerian, the Cursed Maestro: a gaunt musician in a plum tailcoat, fused to a great brass
// organ by black silk, eyes sewn shut, mouth open on a symphony nobody hears.
// Drawn with curves and two-tone shading (a darker back half, thin highlights), torn edges
// and long fingers, so he reads as a figure someone inked, not a stack of rectangles.
// Local space: origin at the body centre, drawn facing +x. Phase 1 shows his upper body at
// the keys; phase 2 is the torn torso crawling on long arms with a broken brass pipe.
import { poly, line, circle, arc, lightened, darkened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', BRASS = '#a08857', BRASS_D = '#6f5a35', BRASS_L = '#d2b47a', VELVET = '#3a1230', VELVET_D = '#24091e', SKIN = '#cfc4b4', SKIN_D = '#a99d8e';
const SILK = '#15121a', SILK_RED = '#9b2334', GLOW = '#8fe0ff', HAIR = '#1d1418', LACE = '#e8e2d6';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/** The organ (static at the dais), optionally broken. Origin at the organ base centre. */
export function organMarkup(broken = false, clock = 0) {
  let s = '';
  // console: a carved cabinet with a lighter front panel, a bench shadow and two manuals
  s += path('M-72,0 L72,0 L68,-56 C40,-60 -40,-60 -68,-56 Z', '#2a1f28');
  s += path('M-60,-8 L60,-8 L57,-48 C30,-51 -30,-51 -57,-48 Z', '#1d1620');
  s += stroke('M-50,-18 C-30,-24 30,-24 50,-18 M-46,-34 C-24,-40 24,-40 46,-34', '#3a2a36', 1);
  s += path('M-58,-56 L58,-56 L54,-74 L-54,-74 Z', '#241a24');
  for (const [y, n] of [[-66, 20], [-60, 18]]) for (let i = 0; i < n; i++) { const x = -(n * 5.2) / 2 + i * 5.2; s += `<rect x="${f(x)}" y="${y}" width="4.2" height="5" rx="0.6" fill="${i % 7 === 2 || i % 7 === 5 ? INK : LACE}"/>`; }
  s += path('M-20,-74 L20,-74 L16,-88 L-16,-88 Z', '#1a1319') + stroke('M-10,-82 L10,-82 M-8,-78 L8,-78', BRASS_D, 0.8); // music stand
  // pipes: a curved rank, each with a mouth notch, a highlight and a bronze cap; cracked ones sag and split
  const heights = [120, 160, 200, 240, 270, 240, 200, 160, 120];
  heights.forEach((h, i) => {
    const x = -64 + i * 16, cracked = broken && (i === 2 || i === 4 || i === 6);
    const base = -74, top = cracked ? base - h * 0.6 : base - h, w = 12;
    s += `<rect x="${f(x)}" y="${f(top)}" width="${w}" height="${f(base - top)}" rx="2" fill="${cracked ? BRASS_D : BRASS}"/>`;
    s += `<rect x="${f(x + 2)}" y="${f(top + 6)}" width="2.6" height="${f(base - top - 10)}" rx="1" fill="${BRASS_L}" fill-opacity="0.55"/>`;
    s += path(`M${f(x + 2)},${f(base - h * 0.18)} L${f(x + 10)},${f(base - h * 0.18)} L${f(x + 8)},${f(base - h * 0.18 + 7)} L${f(x + 4)},${f(base - h * 0.18 + 7)} Z`, '#2a2018'); // mouth
    s += `<ellipse cx="${f(x + 6)}" cy="${f(top)}" rx="6.5" ry="3" fill="${cracked ? INK : BRASS_D}"/>`;
    if (cracked) s += stroke(`M${f(x + 2)},${f(top + 20)} L${f(x + 8)},${f(top + 40)} L${f(x + 3)},${f(top + 60)}`, INK, 1.4, 'butt') + path(`M${f(x)},${f(top)} L${f(x + 12)},${f(top)} L${f(x + 9)},${f(top + 14)} L${f(x + 3)},${f(top + 10)} Z`, INK);
  });
  // black silk draped over the pipes like a rotten curtain, with hanging drops
  for (let i = 0; i < 5; i++) {
    const x0 = -64 + i * 32, sway = Math.sin(clock * 0.8 + i) * 3;
    s += path(`M${f(x0)},${f(-120 - i * 10)} C${f(x0 + 10 + sway)},${f(-170 - (i % 2) * 40)} ${f(x0 + 22 + sway)},${f(-170 - (i % 2) * 40)} ${f(x0 + 32)},${f(-124 - i * 8)} C${f(x0 + 22)},${f(-150)} ${f(x0 + 10)},${f(-150)} ${f(x0)},${f(-120 - i * 10)} Z`, SILK, ' fill-opacity="0.85"');
    s += stroke(`M${f(x0 + 16 + sway)},${f(-150)} C${f(x0 + 18)},${f(-135)} ${f(x0 + 14)},${f(-120)} ${f(x0 + 16)},${f(-104 + (i % 3) * 6)}`, SILK, 1.1);
  }
  if (!broken) s += `<circle cx="0" cy="-40" r="26" fill="${SILK_RED}" fill-opacity="${f(0.08 + 0.05 * Math.sin(clock * 3))}"/>`;
  return s;
}

/** The gaunt head: hair swept back and falling behind, hollow cheeks, eyes sewn shut, an open mouth. */
function head(skin, skinD, mouth, wild, tilt = 0) {
  let s = `<g transform="rotate(${f(tilt)} 0 -36)">`;
  s += path('M-9,-60 C-18,-66 -14,-80 0,-78 C10,-77 13,-68 10,-58 C6,-63 -2,-64 -9,-60 Z', HAIR);
  for (let i = 0; i < 3 + wild * 3; i++) s += stroke(`M${f(-9 - i * 2)},${f(-60 + i * 2)} C${f(-16 - i * 3)},${f(-52 + i * 4)} ${f(-19 - i * 4)},${f(-40 + i * 5)} ${f(-14 - i * 5)},${f(-28 + i * 7)}`, HAIR, Math.max(0.6, 1.7 - i * 0.2));
  s += path('M-10,-48 C-10,-62 -6,-71 0,-71 C6,-71 10,-62 10,-48 C10,-40 6,-33 0,-33 C-6,-33 -10,-40 -10,-48 Z', skin);
  s += path('M-10,-48 C-10,-62 -6,-71 0,-71 C-2,-62 -3,-50 -1,-33 C-6,-33 -10,-40 -10,-48 Z', skinD);
  s += stroke('M-7,-46 C-6,-41 -4,-38 -2,-37', darkened(skinD, 0.25), 1) + stroke('M7,-46 C6,-41 5,-39 3,-38', darkened(skinD, 0.15), 0.8);
  for (const ex of [-4, 4]) {
    s += `<ellipse cx="${f(ex)}" cy="-53" rx="3" ry="2.2" fill="${darkened(skinD, 0.45)}"/>` + stroke(`M${f(ex - 3)},-53 L${f(ex + 3)},-53`, SILK, 1.2);
    for (let k = -1; k <= 1; k++) s += stroke(`M${f(ex + k * 2 - 0.8)},-55 L${f(ex + k * 2 + 0.8)},-51`, SILK, 0.7);
  }
  s += stroke('M1,-50 C2,-47 2,-45 0,-44', darkened(skinD, 0.3), 0.8);
  s += `<ellipse cx="0.5" cy="-39" rx="${f(2.2 + mouth * 0.4)}" ry="${f(0.8 + mouth)}" fill="${INK}"/>`;
  return s + '</g>';
}

/** A long-fingered hand: palm circle and four spread finger strokes toward `dir` (radians). */
function hand(at, skin, dir, spread = 0.35, len = 7) {
  let s = circle(at, 3.2, skin);
  for (let i = 0; i < 4; i++) { const a = dir + (i - 1.5) * spread; s += stroke(`M${f(at[0])},${f(at[1])} L${f(at[0] + Math.cos(a) * len)},${f(at[1] + Math.sin(a) * len)}`, skin, 1.4); }
  return s;
}

/** A sleeve: dark coat stroke with a lighter top edge and a lace cuff at the wrist. */
function sleeve(from, elbow, to, coat, coatD) {
  const d = `M${f(from[0])},${f(from[1])} Q${f(elbow[0])},${f(elbow[1])} ${f(to[0])},${f(to[1])}`;
  return stroke(d, INK, 8.5) + stroke(d, coatD, 6.5) + stroke(d, coat, 3.5) + circle(to, 3.6, LACE);
}

/** The broken brass pipe he fights with: a tube with finger holes and a jagged end. */
function pipe(at, ang, len = 36) {
  const ex = at[0] + Math.cos(ang) * len, ey = at[1] + Math.sin(ang) * len, nx = -Math.sin(ang), ny = Math.cos(ang);
  let s = stroke(`M${f(at[0])},${f(at[1])} L${f(ex)},${f(ey)}`, BRASS_D, 5.5, 'butt') + stroke(`M${f(at[0])},${f(at[1])} L${f(ex)},${f(ey)}`, BRASS, 3.5, 'butt');
  s += stroke(`M${f(at[0] + nx * 1.2)},${f(at[1] + ny * 1.2)} L${f(ex + nx * 1.2)},${f(ey + ny * 1.2)}`, BRASS_L, 0.8, 'butt');
  for (let i = 1; i <= 3; i++) { const k = i / 4.5; s += circle([at[0] + (ex - at[0]) * k, at[1] + (ey - at[1]) * k], 0.9, INK); }
  s += poly([[ex, ey], [ex + Math.cos(ang) * 9 - nx * 1.5, ey + Math.sin(ang) * 9 - ny * 1.5], [ex + Math.cos(ang) * 3 + nx * 3, ey + Math.sin(ang) * 3 + ny * 3], [ex + Math.cos(ang) * 6 - nx * 3, ey + Math.sin(ang) * 6 - ny * 3]], BRASS_L);
  return s;
}

/** Valerian's upper body at the organ (phase 1) or the crawling torso (phase 2). */
export function valerianParts(p = {}) {
  const state = p.state ?? 'silent', clock = p.clock ?? 0, flash = !!p.flash, beat = p.beat ?? 0, tell = p.tell ?? 0, tear = p.tear ?? 0, dying = p.dying ?? 0;
  const phase2 = !!p.phase2 || ['crawl', 'slash_windup', 'slash', 'lunge_windup', 'lunge', 'rest'].includes(state) || ((state === 'dying' || state === 'dead') && p.phase2);
  const skin = flash ? '#fff7e8' : SKIN, skinD = flash ? '#e4d6c6' : SKIN_D, coat = flash ? '#8a5a80' : VELVET, coatD = flash ? '#6a4a62' : VELVET_D;
  const out = { shadow: '' };
  let s = '';
  if (!phase2) {
    const playing = state === 'playing' || state === 'tear';
    const hammer = playing ? Math.pow(Math.sin(beat * Math.PI), 2) * 9 : 0, breathe = Math.sin(clock * 1.5) * 1.2, tilt = playing ? Math.sin(beat * Math.PI * 2) * 4 : Math.sin(clock * 0.7) * 1.5;
    // the silk that fused his lower half to the bench, with red veins
    s += path('M-32,46 C-30,30 -24,20 -16,14 C-8,9 8,9 16,14 C24,20 30,30 32,46 Z', SILK);
    s += stroke('M-20,44 C-16,30 -12,24 -8,16', SILK_RED, 1) + stroke('M4,44 C6,30 10,24 12,17', SILK_RED, 0.8) + stroke('M20,42 C18,34 16,26 12,20', '#3a2a40', 0.8);
    // coat tails behind him, torn at the hem
    s += path('M-16,12 C-22,20 -28,30 -30,44 L-24,40 L-22,46 L-18,38 L-14,44 C-14,32 -14,22 -12,12 Z', coatD);
    // torso with a shaded back half, lapels and brass buttons
    s += path(`M-15,${f(16 + breathe)} C-20,2 -18,-16 -12,-30 L12,-30 C18,-16 20,2 15,${f(16 + breathe)} Z`, coat);
    s += path(`M-15,${f(16 + breathe)} C-20,2 -18,-16 -12,-30 L-2,-30 C-7,-16 -7,0 -5,${f(16 + breathe)} Z`, coatD);
    s += path('M-12,-30 C-6,-22 -4,-12 -3,0 L-1,-2 C-2,-14 -4,-24 -2,-30 Z', lightened(coat, 0.1)) + path('M12,-30 C6,-22 4,-12 3,0 L1,-2 C2,-14 4,-24 2,-30 Z', lightened(coat, 0.2));
    for (let i = 0; i < 3; i++) s += circle([1, -14 + i * 9], 1.3, BRASS);
    // lace jabot and the thin neck
    s += path('M-8,-31 C-5,-26 -2,-22 0,-15 C2,-22 5,-26 8,-31 C5,-29 2,-29 0,-30 C-2,-29 -5,-29 -8,-31 Z', LACE);
    s += stroke('M-5,-27 C-3,-24 -1,-22 0,-19 M5,-27 C3,-24 1,-22 0,-19', '#b8b0a4', 0.6);
    s += path('M-4,-31 C-4,-34 -4,-37 -3,-39 L3,-39 C4,-37 4,-34 4,-31 Z', skinD);
    s += head(skin, skinD, playing ? 2 + beat * 3 : 1, state === 'tear' ? 1 : 0, tilt);
    // arms to the keys at chest height: the far hand first, the near hand in front
    const farHand = [-31, -13 - hammer * 0.7], nearHand = [33, -14 - hammer];
    s += sleeve([-10, -24], [-27, -12], farHand, coat, coatD) + hand(farHand, skinD, Math.PI * 0.55, 0.3);
    s += sleeve([10, -24], [29, -14], nearHand, coat, coatD) + hand(nearHand, skin, Math.PI * 0.45, 0.3);
    // silk threads from his shoulders up into the pipes
    for (let i = 0; i < 4; i++) s += stroke(`M${f(-8 + i * 5)},-28 C${f(-20 + i * 12)},-60 ${f(-30 + i * 18)},-90 ${f(-40 + i * 26)},-130`, SILK, 0.9);
    if (state === 'tear') {
      s += stroke(`M-18,14 C${f(-26 - tear * 14)},${f(-4 - tear * 20)} ${f(-28 - tear * 20)},${f(-12 - tear * 30)} ${f(-30 - tear * 22)},${f(-14 - tear * 36)}`, SILK, 2) + stroke(`M18,14 C${f(26 + tear * 14)},${f(-4 - tear * 20)} ${f(28 + tear * 20)},${f(-12 - tear * 30)} ${f(30 + tear * 22)},${f(-14 - tear * 36)}`, SILK, 2);
      s += `<circle cx="0" cy="-10" r="${f(10 + tear * 30)}" fill="${SILK_RED}" fill-opacity="${f(0.3 * (1 - tear))}"/>`;
    }
    out.body = s;
    out.bodyTransform = `translate(${f(p.recoil ?? 0)},${f(state === 'tear' ? -tear * 20 : 0)})`;
    return out;
  }
  // phase 2: the torn torso, dragging its spine, on two long arms; the right hand holds the pipe
  out.shadow = `<ellipse cx="0" cy="30" rx="36" ry="7" fill="rgba(3,5,10,0.4)"/>`;
  const drag = Math.sin(clock * 10) * 6 * (p.crawling ?? 0);
  const lift = state === 'lunge' ? -10 : state === 'rest' ? 6 : state === 'lunge_windup' ? 4 * tell : 0;
  const forward = state === 'lunge' ? 1 : 0;
  // trailing spine (vertebrae on a curve) and silk tatters
  s += stroke(`M-10,${f(14 + lift)} C-22,22 -32,26 -42,30`, SILK, 3) + stroke(`M-8,${f(12 + lift)} C-20,26 -28,32 -36,30`, SILK_RED, 0.8);
  for (let i = 0; i < 6; i++) { const t = i / 5, x = -10 - 32 * t, y = 14 + lift + 16 * t * (2 - t) * 0.9; s += circle([x, y], 2.2 - t * 0.8, SKIN_D) + circle([x, y], 0.8, darkened(SKIN_D, 0.4)); }
  // far arm (behind): shoulder high, elbow up and back, hand on the floor
  const handL = [-40 + drag, 28], handR = state === 'slash' ? [40, -2] : state === 'slash_windup' ? [12, -42 - tell * 8] : state === 'lunge' ? [44, 8] : [36 - drag, 28];
  s += sleeve([-10, -14 + lift], [-36, -34 + lift * 0.5], handL, coat, coatD) + hand(handL, skinD, Math.PI * 0.5, 0.4, 8);
  // torso: coat torn open at the waist, ribs showing, lace at the throat
  s += path(`M-14,${f(6 + lift)} C-18,${f(-8 + lift)} -16,${f(-22 + lift)} -12,${f(-30 + lift)} L12,${f(-30 + lift)} C16,${f(-22 + lift)} 18,${f(-8 + lift)} 14,${f(6 + lift)} L10,${f(16 + lift)} L6,${f(8 + lift)} L2,${f(18 + lift)} L-3,${f(10 + lift)} L-8,${f(17 + lift)} Z`, coat);
  s += path(`M-14,${f(6 + lift)} C-18,${f(-8 + lift)} -16,${f(-22 + lift)} -12,${f(-30 + lift)} L-2,${f(-30 + lift)} C-6,${f(-18 + lift)} -6,${f(-6 + lift)} -5,${f(6 + lift)} L-8,${f(17 + lift)} Z`, coatD);
  for (let i = 0; i < 3; i++) s += stroke(`M-6,${f(2 + i * 4 + lift)} C-2,${f(5 + i * 4 + lift)} 2,${f(5 + i * 4 + lift)} 6,${f(2 + i * 4 + lift)}`, skinD, 1.3);
  s += path(`M-8,${f(-31 + lift)} C-5,${f(-26 + lift)} -2,${f(-22 + lift)} 0,${f(-16 + lift)} C2,${f(-22 + lift)} 5,${f(-26 + lift)} 8,${f(-31 + lift)} Z`, LACE);
  for (let i = 0; i < 3; i++) s += circle([1, -14 + i * 8 + lift], 1.2, BRASS);
  s += path(`M-4,${f(-31 + lift)} C-4,${f(-34 + lift)} -4,${f(-37 + lift)} -3,${f(-39 + lift)} L3,${f(-39 + lift)} C4,${f(-37 + lift)} 4,${f(-34 + lift)} 4,${f(-31 + lift)} Z`, skinD);
  s += `<g transform="translate(0,${f(lift)})">` + head(skin, skinD, 2.5 + tell * 2 + forward, 1, 10 + tell * 8 + forward * 10) + '</g>';
  // near arm (in front) with the pipe
  s += sleeve([12, -14 + lift], state === 'slash_windup' ? [30, -40] : [38, -32 + lift * 0.5], handR, coat, coatD) + hand(handR, skin, state === 'slash' ? 0.2 : Math.PI * 0.5, 0.3, 7);
  const ang = state === 'slash' ? 0.25 : state === 'slash_windup' ? -1.4 : state === 'lunge' ? 0 : 0.85;
  s += pipe(handR, ang);
  if (state === 'rest') s += `<circle cx="0" cy="${f(-20 + lift)}" r="20" fill="${GLOW}" fill-opacity="0.12"/>`;
  if (state === 'slash') s += arc([handR[0], handR[1]], 40, -1.4, 0.4, 'rgba(210,180,122,0.7)', 2);
  if (dying > 0) for (let i = 0; i < 6; i++) s += line([-20 + i * 8, 10], [-26 + i * 9, -20 - dying * 60], i % 2 ? '#d86a2a' : SILK, 1.5 * (1 - dying) + 0.3);
  out.body = s;
  out.bodyTransform = `translate(${f(p.recoil ?? 0)},${f(dying * 14)})`;
  out.ashes = state === 'dead' ? path('M-30,28 C-20,18 -8,24 0,22 C8,20 20,16 30,28 Z', '#3a2a38') + pipe([-10, 24], -0.35, 36) + [0, 1, 2, 3, 4].map((i) => circle([-26 + i * 13, 27 + (i % 2) * 2], 1.8, '#a08a90')).join('') : '';
  return out;
}

/** A silk spear rising from the stage: telegraph bulge, then the full spear. */
export function spearMarkup(height, telegraphing, dangerFootprint=false) {
  if (telegraphing) return (dangerFootprint?'<g data-spear-danger="true"><rect x="-40" y="-7" width="80" height="7" rx="2" fill="#d88470" fill-opacity=".23" stroke="#e6a27c" stroke-width="1.2"/><path d="M-40,-10v10M40,-10v10" stroke="#ffe0b0" stroke-width="1.6"/></g>':'') + `<ellipse cx="0" cy="0" rx="18" ry="4" fill="${SILK}"/><ellipse cx="0" cy="-2" rx="10" ry="3" fill="${SILK_RED}" fill-opacity="0.6"/>`;
  const h = Math.max(0, height);
  return path(`M-9,0 C-6,${f(-h * 0.3)} -3,${f(-h * 0.7)} 0,${f(-h)} C3,${f(-h * 0.7)} 6,${f(-h * 0.3)} 9,0 Z`, SILK) + path(`M-4,0 C-2,${f(-h * 0.4)} -1,${f(-h * 0.8)} 0,${f(-h * 0.9)} C1,${f(-h * 0.8)} 2,${f(-h * 0.4)} 4,0 Z`, '#2a2030') + stroke(`M0,${f(-h * 0.3)} L0,${f(-h * 0.95)}`, SILK_RED, 1);
}

/** The freed echo (reward) and the crystal chant wave. */
export function echoMarkup(clock = 0) {
  const k = (Math.sin(clock * 0.12) + 1) * 0.5;
  return `<circle cx="0" cy="0" r="${f(24 + k * 6)}" fill="${GLOW}" fill-opacity="0.14"/>` + [0, 1, 2].map((i) => `<circle cx="0" cy="0" r="${f(8 + i * 6 + k * 3)}" fill="none" stroke="${GLOW}" stroke-width="1.2" stroke-opacity="${f(0.8 - i * 0.25)}"/>`).join('') + circle([0, 0], 3, '#ffffff');
}
export function chantMarkup(vx, life) {
  const dir = vx >= 0 ? 1 : -1, k = Math.min(1, life / 1.25);
  return `<g transform="scale(${dir},1)">` + [0, 1, 2].map((i) => arc([-i * 10, 0], 18 + i * 8, -0.9, 0.9, GLOW, 2 - i * 0.5).replace('stroke-linecap="round"', `stroke-linecap="round" stroke-opacity="${f(k * (0.9 - i * 0.25))}"`)).join('') + '</g>';
}
