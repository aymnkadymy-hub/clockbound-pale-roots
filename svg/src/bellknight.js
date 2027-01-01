// The Suspended Bell-Knight rig: a huge blind guardian fused with his bronze alarm bell,
// bound in black silk. Local space: origin at the body centre (64x110), y down, faces +x.
// Second drawing: rounded plate with a darker back half and rim highlights, a torn tabard
// with the bell device, chain under the plates, silk wrapped diagonally, a great helm with
// a sealed visor; the phase-2 silk arms are tapering curves rather than straight lines.
import { poly, line, polyline, circle, arc, darkened, lightened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', STEEL = '#5a5f68', STEEL_D = '#363b44', BRONZE = '#a08857', BRONZE_D = '#6f5a35', SILK = '#15121a', SILK_RED = '#9b2334', GLOW = '#ff6a5a', CLOTH = '#2b2330', CLOTH_D = '#1b1520';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

function bell(cx, cy, r, tilt, cracked, flash) {
  const c = flash ? '#e8dcc0' : BRONZE, d = flash ? '#cbbf9f' : BRONZE_D;
  let s = `<g transform="translate(${f(cx)},${f(cy)}) rotate(${f(tilt)})">`;
  // a real bell profile: shoulder, waist, flaring lip; shaded back, bright front rim
  const body = `M${f(-r * 0.5)},${f(-r * 1.3)} C${f(-r * 0.7)},${f(-r * 0.6)} ${f(-r * 0.75)},${f(r * 0.2)} ${f(-r * 1.1)},${f(r * 0.9)} L${f(r * 1.1)},${f(r * 0.9)} C${f(r * 0.75)},${f(r * 0.2)} ${f(r * 0.7)},${f(-r * 0.6)} ${f(r * 0.5)},${f(-r * 1.3)} Z`;
  s += path(body, d) + path(`M${f(-r * 0.2)},${f(-r * 1.3)} C${f(-r * 0.3)},${f(-r * 0.6)} ${f(-r * 0.3)},${f(r * 0.2)} ${f(-r * 0.5)},${f(r * 0.9)} L${f(r * 1.1)},${f(r * 0.9)} C${f(r * 0.75)},${f(r * 0.2)} ${f(r * 0.7)},${f(-r * 0.6)} ${f(r * 0.5)},${f(-r * 1.3)} Z`, c);
  s += path(`M${f(-r * 1.15)},${f(r * 0.78)} L${f(r * 1.15)},${f(r * 0.78)} L${f(r * 1.1)},${f(r * 1.08)} L${f(-r * 1.1)},${f(r * 1.08)} Z`, d);
  s += stroke(`M${f(-r * 0.6)},${f(-r * 0.2)} C${f(-r * 0.2)},${f(-r * 0.3)} ${f(r * 0.2)},${f(-r * 0.3)} ${f(r * 0.6)},${f(-r * 0.2)}`, darkened(d, 0.3), 1) + stroke(`M${f(-r * 0.8)},${f(r * 0.45)} C${f(-r * 0.3)},${f(r * 0.3)} ${f(r * 0.3)},${f(r * 0.3)} ${f(r * 0.85)},${f(r * 0.45)}`, darkened(d, 0.3), 1);
  s += circle([0, -r * 1.45], r * 0.22, d) + line([0, r * 0.2], [0, r * 1.15], '#2a2420', 3) + circle([0, r * 1.15], r * 0.2, '#2a2420');
  s += stroke(`M${f(r * 0.35)},${f(-r * 1.0)} C${f(r * 0.45)},${f(-r * 0.4)} ${f(r * 0.5)},${f(r * 0.2)} ${f(r * 0.7)},${f(r * 0.7)}`, lightened(c, 0.3), 1.3);
  if (cracked) s += stroke(`M${f(r * 0.2)},${f(-r * 1.0)} L${f(r * 0.05)},${f(-r * 0.3)} L${f(r * 0.3)},${f(r * 0.2)} L${f(r * 0.1)},${f(r * 0.85)}`, INK, 1.6, 'butt');
  return s + '</g>';
}

/** A tapering silk arm: a quadratic curve drawn in three thinning strokes with a red core. */
function silkArm(pts, red, glow) {
  const [a, c, b] = pts;
  const d = `M${f(a[0])},${f(a[1])} Q${f(c[0])},${f(c[1])} ${f(b[0])},${f(b[1])}`;
  const mid = [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4];
  return stroke(`M${f(a[0])},${f(a[1])} Q${f((a[0] + c[0]) / 2)},${f((a[1] + c[1]) / 2)} ${f(mid[0])},${f(mid[1])}`, SILK, 5) + stroke(d, SILK, 3) + stroke(`M${f(mid[0])},${f(mid[1])} Q${f((c[0] + b[0]) / 2)},${f((c[1] + b[1]) / 2)} ${f(b[0])},${f(b[1])}`, SILK, 1.8) + stroke(d, red, 0.9) + circle(b, 2.2, glow);
}

/**
 * @param {object} p pose from web/game/bellknight.js
 */
export function bellKnightParts(p = {}) {
  const state = p.state ?? 'hanging', clock = p.clock ?? 0, tell = p.tell ?? 0, pulse = p.pulse ?? 0, phase2 = !!p.phase2;
  const walking = p.walking ?? 0, flash = !!p.flash, dying = p.dying ?? 0;
  const hanging = state === 'hanging', airborne = state === 'leap' || state === 'drop';
  const stride = Math.sin(clock * 6) * 7 * walking, breathe = Math.sin(clock * 1.6) * 1.5;
  const kneel = state === 'dying' ? dying : 0;
  const steel = flash ? '#cfd3d6' : STEEL, steelD = flash ? '#a9b0b8' : STEEL_D, bronze = flash ? '#e8dcc0' : BRONZE, bronzeD = flash ? '#cbbf9f' : BRONZE_D;
  const out = {};

  // silk threads to the ceiling (hanging) or burning away (dying)
  let threads = '';
  if (hanging || state === 'drop' || kneel > 0) {
    for (let i = 0; i < 7; i++) {
      const x0 = -26 + i * 9, sway = Math.sin(clock * 1.3 + i) * 4;
      const topY = hanging ? -(p.hangHeight ?? 200) - 140 : -260 - kneel * 200;
      const col = kneel > 0 ? (i % 2 ? '#d86a2a' : '#5a2a1a') : (pulse > 0.5 && (i % 3 === 0) ? SILK_RED : SILK);
      threads += stroke(`M${f(x0 + sway)},${f(topY)} C${f(x0 + sway * 0.8)},${f(topY * 0.5)} ${f(x0 * 0.8 + sway * 0.5)},-90 ${f(x0 * 0.6)},-40`, col, kneel > 0 ? 1.2 * (1 - kneel) + 0.2 : 2.2);
    }
  }
  out.threads = threads;

  out.shadow = airborne || hanging ? `<ellipse cx="0" cy="${f(55 + (p.hangHeight ?? 0))}" rx="30" ry="7" fill="rgba(3,5,10,0.25)"/>` : `<ellipse cx="0" cy="55" rx="38" ry="9" fill="rgba(3,5,10,0.45)"/>`;

  // legs: greaves with knee cops and sabatons (round-capped strokes, ink under steel)
  const legY = 55, hipY = 10 + kneel * 22;
  const leg = (pts, col, foot) => {
    const d = `M${f(pts[0][0])},${f(pts[0][1])} Q${f(pts[1][0])},${f(pts[1][1])} ${f(pts[2][0])},${f(pts[2][1])}`;
    let s = stroke(d, INK, 13) + stroke(d, col, 9) + stroke(`M${f(pts[0][0])},${f(pts[0][1])} L${f(pts[1][0])},${f(pts[1][1])}`, lightened(col, 0.12), 2, 'butt') + circle(pts[1], 4.2, bronzeD) + circle(pts[1], 2.4, bronze);
    if (foot) s += path(`M${f(pts[2][0] - 9)},${f(pts[2][1] - 4)} L${f(pts[2][0] + 11)},${f(pts[2][1] - 4)} L${f(pts[2][0] + 13)},${f(pts[2][1] + 2)} L${f(pts[2][0] - 8)},${f(pts[2][1] + 2)} Z`, bronze);
    return s;
  };
  let legs = '';
  if (hanging) legs = leg([[-12, 14], [-15, 36], [-10, 58]], steelD, false) + leg([[10, 14], [15, 38], [12, 58]], steelD, false);
  else if (kneel > 0) legs = leg([[-14, hipY], [-26, 38], [-30, 55]], steelD, true) + leg([[12, hipY], [26, 30], [8, 55]], steelD, true);
  else { const a = airborne ? -6 : stride, b2 = airborne ? 6 : -stride; legs = leg([[-12, 10], [-18 + a, 32], [-14 + a * 1.4, legY]], steelD, true) + leg([[12, 10], [16 + b2, 32], [14 + b2 * 1.4, legY]], steel, true); }
  out.legs = legs;

  // body transform: lean/tilt by state
  let lean = 0, tilt = 0, bob = breathe;
  if (state === 'slam_windup') { lean = -8 - tell * 6; tilt = -0.12 - tell * 0.1; }
  else if (state === 'slam' || state === 'stuck') { lean = 10; tilt = 0.22; }
  else if (state === 'leap_windup') { lean = -4; tilt = -0.08; bob = 4 * tell; }
  else if (state === 'leap') { lean = 6; tilt = 0.15; }
  else if (state === 'scream') { lean = -6; tilt = -0.16; bob = -3 + Math.sin(clock * 30) * 1.2; }
  else if (hanging) { lean = 0; tilt = 0.06 + Math.sin(clock * 0.9) * 0.05; bob = 0; }
  else if (kneel > 0) { lean = 6; tilt = 0.18 + kneel * 0.1; bob = kneel * 24; }
  out.bodyTransform = `translate(${f(lean + (p.recoil ?? 0))},${f(bob)}) rotate(${f(tilt * 180 / Math.PI)})`;

  // ragged cloak behind, then chain, cuirass, tabard, belt
  const flutter = Math.sin(clock * 2.3) * 3 + walking * 6;
  let body = path(`M-24,-30 C-38,-10 -40,20 -34,${f(48 + flutter * 0.6)} L-28,${f(40 + flutter * 0.4)} L-22,${f(50 + flutter * 0.5)} L-14,${f(42 + flutter * 0.3)} L-6,${f(46 + flutter * 0.4)} L2,40 L10,${f(46 + flutter)} L22,${f(44 + flutter)} C30,20 32,-10 20,-32 Z`, CLOTH_D);
  body += path(`M-24,-30 C-34,-10 -36,18 -30,${f(44 + flutter * 0.5)} L-20,${f(36 + flutter * 0.3)} L-12,${f(42 + flutter * 0.3)} L-4,32 L-4,-28 Z`, CLOTH);
  for (let i = 0; i < 5; i++) body += arc([-20 + i * 10, 24], 4, Math.PI, Math.PI * 2, darkened(steelD, 0.2), 1.2); // chain skirt under the plates
  body += path('M-22,-34 C-31,-20 -31,8 -21,26 L21,26 C31,8 31,-20 22,-34 Z', steelD);
  body += path('M-6,-34 C-14,-20 -14,8 -6,26 L21,26 C31,8 31,-20 22,-34 Z', steel);
  body += stroke('M18,-30 C26,-16 26,8 18,22', lightened(steel, 0.25), 1.4) + stroke('M-20,-28 C-27,-14 -27,6 -20,22', darkened(steelD, 0.25), 1);
  body += stroke('M-20,-4 C-10,-8 10,-8 20,-4', darkened(steel, 0.3), 1) + stroke('M-18,12 C-8,8 8,8 18,12', darkened(steel, 0.3), 1); // plate seams
  // the tabard: a torn cloth over the belly with the bell device
  body += path('M-12,-2 L12,-2 L13,24 L8,19 L3,26 L-2,20 L-7,27 L-12,22 Z', CLOTH) + path('M-12,-2 L-3,-2 L-3,22 L-7,27 L-12,22 Z', CLOTH_D);
  body += path('M-4,2 C-5,8 -6,10 -7,12 L7,12 C6,10 5,8 4,2 Z', bronzeD) + circle([0, 13], 1.2, bronzeD);
  body += path('M-24,26 L24,26 L23,31 L-23,31 Z', bronzeD) + `<rect x="-4" y="25" width="8" height="7" fill="${bronze}"/>`; // belt and buckle
  // black silk wound diagonally across the plates, pulsing red when roused
  for (let i = 0; i < 3; i++) { const y = -26 + i * 14; body += stroke(`M-26,${f(y)} C-10,${f(y + 2)} 10,${f(y + 8)} 26,${f(y + 10)}`, SILK, 3.2) + stroke(`M-26,${f(y)} C-10,${f(y + 2)} 10,${f(y + 8)} 26,${f(y + 10)}`, pulse > 0.6 || phase2 ? SILK_RED : '#2a2630', 0.8); }
  // pauldrons: rounded, rimmed
  body += path('M-38,-30 C-38,-40 -26,-44 -14,-42 L-12,-22 C-24,-18 -34,-20 -38,-30 Z', bronzeD) + path('M-35,-30 C-35,-38 -26,-41 -16,-40 L-15,-25 C-24,-22 -32,-23 -35,-30 Z', bronze);
  body += path('M14,-42 C26,-44 38,-40 38,-30 C34,-20 24,-18 12,-22 Z', bronzeD) + path('M16,-40 C26,-41 35,-38 35,-30 C32,-23 24,-22 15,-25 Z', bronze) + stroke('M17,-38 C25,-39 32,-36 33,-30', lightened(bronze, 0.35), 1.2);
  // phase-2 chest glow and silk spider-arms
  if (phase2 || state === 'scream') {
    const k = state === 'scream' ? 1 : 0.6 + pulse * 0.4;
    body += `<circle cx="0" cy="-8" r="${f(14 + k * 6)}" fill="${GLOW}" fill-opacity="${f(0.18 * k)}"/>`;
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1, lvl = i % 2;
      const reach = state === 'scream' ? 70 + tell * 20 : 58 + Math.sin(clock * 3 + i) * 8;
      body += silkArm([[side * 10, -20 - lvl * 10], [side * (34 + lvl * 10), -60 - lvl * 16 + Math.sin(clock * 5 + i) * 6], [side * (reach + 14), -8 - lvl * 20]], SILK_RED, GLOW);
    }
  }
  // great helm: rounded crown, sealed visor with rivets and breathing slits, a crack down the crown
  body += path('M-19,-42 C-20,-60 -14,-78 0,-80 C14,-78 20,-60 19,-42 C14,-37 -14,-37 -19,-42 Z', steelD);
  body += path('M-4,-42 C-6,-60 -4,-78 0,-80 C14,-78 20,-60 19,-42 C14,-37 2,-37 -4,-42 Z', steel);
  body += stroke('M12,-74 C17,-66 18,-56 17,-46', lightened(steel, 0.3), 1.3);
  body += path('M-15,-54 L15,-54 L15,-48 L-15,-48 Z', bronzeD) + `<rect x="-14" y="-53" width="28" height="4" fill="${bronze}"/>`;
  for (const rx of [-11, -4, 4, 11]) body += circle([rx, -51], 0.9, darkened(bronze, 0.45));
  for (let i = 0; i < 3; i++) body += line([-6 + i * 5, -46], [-6 + i * 5, -41], INK, 1);
  body += stroke('M2,-79 C0,-70 4,-62 1,-54', INK, 1.4, 'butt');
  if (state === 'scream' || (tell > 0.5)) body += line([-8, -49], [8, -49], GLOW, 1.6);
  // left arm (shield side) and right arm holding the bell
  const armL = hanging ? [[-28, -22], [-36, 4], [-32, 26]] : kneel ? [[-28, -22], [-44, 6], [-40, 24]] : [[-28, -22], [-40, -4 + stride * 0.3], [-34, 16]];
  const armD = (a) => `M${f(a[0][0])},${f(a[0][1])} Q${f(a[1][0])},${f(a[1][1])} ${f(a[2][0])},${f(a[2][1])}`;
  body += stroke(armD(armL), INK, 11) + stroke(armD(armL), steelD, 7) + circle(armL[1], 4, bronzeD) + circle(armL[2], 5, bronze);
  let bellAt = [34, 30], bellTilt = 10, hand = [30, -6];
  if (hanging) { bellAt = [30, 44]; bellTilt = 25 + Math.sin(clock) * 6; hand = [26, 0]; }
  else if (state === 'slam_windup') { bellAt = [14 + tell * 6, -92 - tell * 10]; bellTilt = 150 + tell * 25; hand = [22, -46 - tell * 8]; }
  else if (state === 'slam' || state === 'stuck') { bellAt = [50, 44]; bellTilt = 95; hand = [40, 10]; }
  else if (state === 'leap_windup') { bellAt = [10, -60]; bellTilt = 170; hand = [20, -30]; }
  else if (state === 'leap') { bellAt = [26, -40]; bellTilt = 120; hand = [30, -20]; }
  else if (state === 'scream') { bellAt = [40, 26]; bellTilt = 40; hand = [34, -2]; }
  else if (kneel > 0) { bellAt = [44, 44]; bellTilt = 80; hand = [36, 14]; }
  else { bellAt = [34 + Math.sin(clock * 6) * 2 * walking, 30]; bellTilt = 10 + stride * 1.2; }
  const armR = [[24, -24], [(24 + hand[0]) / 2 + 8, (-24 + hand[1]) / 2], hand];
  body += stroke(armD(armR), INK, 11) + stroke(armD(armR), steel, 7) + circle(armR[1], 4, bronzeD) + circle(hand, 5, bronze);
  body += stroke(`M${f(hand[0])},${f(hand[1])} L${f(bellAt[0])},${f(bellAt[1] - 26)}`, '#3b3128', 4, 'butt');
  for (let i = 1; i < 4; i++) body += circle([hand[0] + (bellAt[0] - hand[0]) * i / 4, hand[1] + (bellAt[1] - 26 - hand[1]) * i / 4], 2.2, '#5a4a3a'); // chain links
  body += bell(bellAt[0], bellAt[1], 22, bellTilt, state === 'stuck' || state === 'slam' || kneel > 0, flash);
  if (state === 'stuck') body += arc([bellAt[0], bellAt[1] + 22], 30, Math.PI + 0.3, Math.PI * 2 - 0.3, '#d9cfb8', 1.2) + line([bellAt[0] - 36, bellAt[1] + 24], [bellAt[0] + 36, bellAt[1] + 24], '#8b8373', 1);
  out.body = body;

  // ashes after death
  out.ashes = state === 'dead'
    ? path('M-46,52 C-36,40 -20,44 -8,46 C2,38 20,40 34,44 C44,46 50,50 52,54 Z', '#46525b') + path('M-14,44 C-10,34 0,30 10,36 C14,42 10,50 2,54 Z', '#a9bcb8')
      + bell(30, 30, 22, 100, true, false) + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => circle([-50 + i * 12, 53 + (i % 3)], 1.8, '#91a2a5')).join('')
    : '';
  return out;
}

/** Full SVG document for one pose. */
export function bellKnightSvg(pose = {}, opts = {}) {
  const q = bellKnightParts(pose);
  const face = pose.facing ?? -1;
  const inner = q.ashes ? `<g id="ashes">${q.ashes}</g>` : `<g id="legs">${q.legs}</g><g id="body" transform="${q.bodyTransform}">${q.body}</g>`;
  const vb = opts.viewBox ?? '-120 -200 240 280';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${opts.width ?? 240}" height="${opts.height ?? 280}"><title>The Suspended Bell-Knight, ${pose.state ?? 'hanging'}</title><g id="bellknight"><g transform="scale(${face},1)">${q.threads}${q.shadow}${inner}</g></g></svg>`;
}

/** The First Drop of Light pickup. */
export function firstLightMarkup(clock = 0) {
  const k = (Math.sin(clock * 0.15) + 1) * 0.5;
  return `<circle cx="0" cy="0" r="${f(26 + k * 6)}" fill="#ffe9b0" fill-opacity="0.12"/><circle cx="0" cy="0" r="${f(12 + k * 2)}" fill="#ffe9b0" fill-opacity="0.35"/>`
    + poly([[0, -14], [5, -4], [0, 8], [-5, -4]], '#fff4cf') + circle([0, -2], 3, '#ffffff')
    + [0, 1, 2, 3].map((i) => { const a = i * Math.PI / 2 + clock * 0.05; return line([Math.cos(a) * 16, Math.sin(a) * 16], [Math.cos(a) * 24, Math.sin(a) * 24], '#ffe9b0', 1.2); }).join('');
}

/** A ground shockwave crest at (x, floorTop). */
export function shockwaveMarkup(dir, life) {
  const k = Math.min(1, life / 1.8);
  return `<g transform="scale(${dir},1)">` + poly([[-14, 0], [-4, -26 * k - 6], [6, -14], [14, 0]], '#c9c2b2') + poly([[-10, 0], [-2, -18 * k - 4], [4, -9], [10, 0]], '#eee8d8')
    + [0, 1, 2].map((i) => line([-16 - i * 8, 0], [-10 - i * 8, -5 - i * 2], '#9d968a', 1.2)).join('') + '</g>';
}
