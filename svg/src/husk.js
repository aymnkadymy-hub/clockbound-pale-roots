// Woven Husk vector rig, transcribed from scripts/enemies/woven_husk.gd (_draw, _draw_ashes).
// Local space as in Godot: origin at the body centre, y down, drawn facing +x; the
// scene flips with scale(facing,1). Health bar / state text are HUD work, not art.
import { poly, line, polyline, circle, arc, darkened, lightened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();

/**
 * @param {object} p
 * @param {string} [p.state]   patrol|chase|windup|strike|recover|hurt|dead
 * @param {number} [p.clock]   visual clock (seconds) for gait/breathing/ribbons
 * @param {number} [p.walking] 0..1 (|vx| / chase_speed)
 * @param {number} [p.tell]    0..1 windup progress
 * @param {boolean} [p.flash]  hit flash
 * @param {number} [p.recoil]  visual recoil offset (px)
 * @param {number} [p.facing]  1 | -1
 */
export function huskParts(p = {}) {
  const state = p.state ?? 'patrol', clock = p.clock ?? 0, walking = p.walking ?? 0, tell = p.tell ?? 0;
  const bronze = p.flash ? '#cfc5ab' : '#8c785c', steel = p.flash ? '#c4d0c7' : '#657a80';
  const stride = Math.sin(clock * 9) * 5 * walking, breathing = Math.sin(clock * 2.2);
  const recoil = p.recoil ?? 0;
  let lean = 0, tilt = state === 'hurt' ? recoil * 0.025 : 0;
  if (state === 'windup') { lean = -4 - tell * 4; tilt = -0.06 - tell * 0.10; }
  else if (state === 'strike') { lean = 7; tilt = 0.13; }
  else if (state === 'recover') { lean = 4; tilt = 0.09; }

  const shadow = `<ellipse cx="0" cy="30" rx="27" ry="${f(27 * 0.24)}" fill="rgba(3,5,10,0.40)"/>`;
  if (state === 'dead') return { shadow, ashes: ashes(), body: '', bodyTransform: '' };

  const legs = [
    line([-8, 10], [-9 + stride, 29], '#1d2b33', 7, 'round'), line([8, 10], [10 - stride, 29], '#35474e', 7, 'round'),
    line([-12 + stride, 29], [-3 + stride, 29], bronze, 3, 'round'), line([6 - stride, 29], [17 - stride, 29], bronze, 3, 'round'),
  ].join('');

  const cage = [];
  for (let i = 0; i < 4; i++) { const y = -8 + i * 5; cage.push(line([-8, y], [8, y + 3], '#3a454f', 1.3), line([-12, y], [12, y + 7], '#0b111b', 2)); }
  const weight = [Math.sin(clock * 3.2) * 3, 11];
  const ribbons = [];
  for (let i = 0; i < 4; i++) {
    const x = -18 + i * 11;
    const r = [[x, 3], [x - 3, 13], [x + Math.sin(clock * 3 + i) * 3 - 4, 26 + (i % 2) * 4]];
    ribbons.push(polyline(r, '#151722', 2), polyline(r, '#464452', 0.6));
  }

  // arm + blade by state
  let hand = [17, 3], bladeEnd = [34, 27], extra = '';
  if (state === 'windup') {
    hand = [11, -12 - tell * 3]; bladeEnd = [8 - tell * 7, -43 - tell * 6];
    extra = arc([6, -33], 21, -2.9, -2.9 + 2.6 * Math.max(tell, 0.02), '#e6b373', 1.7) + poly([[5, -58], [8, -54], [5, -50], [2, -54]], '#edc68b');
  } else if (state === 'strike') {
    hand = [22, -1]; bladeEnd = [65, 0];
    extra = arc([22, -3], 43, -0.9, 0.9, 'rgba(240,171,99,0.75)', 2.2);
  } else if (state === 'recover') { hand = [22, 5]; bladeEnd = [40, 26]; }
  else if (state === 'hurt') { hand = [12, -2]; bladeEnd = [35, -5]; }
  const dx = bladeEnd[0] - hand[0], dy = bladeEnd[1] - hand[1], len = Math.hypot(dx, dy) || 1;
  const ax = dx / len, ay = dy / len, nx = ay, ny = -ax; // Godot orthogonal(): (y, -x)
  const at = (a, b) => [bladeEnd[0] + ax * a + nx * b, bladeEnd[1] + ay * a + ny * b];
  const weapon = [
    line([11, -9], hand, '#1a2730', 7, 'round'), line([11, -9], hand, steel, 4.5, 'round'), circle(hand, 3.5, bronze),
    line([hand[0] - ax * 5, hand[1] - ay * 5], bladeEnd, '#705f45', 4.5, 'round'),
    poly([at(-14, -3), at(-7, -7), at(4, -2), at(0, 5), at(-11, 3)], bronze),
    line(at(-7, -6), at(3, -2), '#c9b58b', 1.1),
  ].join('');

  const body = [
    poly([[-17, -18], [12, -19], [24, 3], [17, 21], [9, 15], [3, 27], [-5, 19], [-19, 25], [-24, 2]], '#202b35'),
    poly([[-15, -17], [10, -17], [17, -3], [12, 10], [3, 7], [-9, 14], [-18, 3]], steel),
    poly([[-17, -18], [-5, -17], [-7, -6], [-22, -6], [-23, -12]], bronze),
    polyline([[-22, -11], [-15, -15], [-8, -13]], '#b9a77f', 1.1),
    poly([[6, -18], [16, -16], [21, -7], [10, -6]], darkened(bronze, 0.18)),
    poly([[-8, -12], [7, -12], [9, 4], [1, 14], [-8, 5]], '#121a23'),
    ...cage,
    line([-1, -11], weight, '#94866c', 0.9), circle(weight, 3.3, bronze), circle(weight, 1.4, '#27323a'),
    // hunched bell helmet
    poly([[-11, -36], [-7, -44], [4, -46], [13, -37], [11, -22], [16, -17], [6, -13], [-6, -17], [-14, -23]], '#141e27'),
    poly([[-9, -35], [-5, -42], [4, -44], [10, -36], [8, -23], [12, -19], [5, -17], [-6, -21]], bronze),
    poly([[-9, -35], [-4, -40], [-3, -27], [0, -20], [-6, -22]], lightened(bronze, 0.20)),
    polyline([[2, -42], [1, -34], [5, -31], [1, -22], [5, -18]], '#332e2d', 1.5),
    line([-6, -30], [8, -28], '#101921', 3),
    line([-3, -26], [-2, -22], '#3a3832', 0.9), line([0, -26], [1, -22], '#3a3832', 0.9), line([3, -26], [4, -22], '#3a3832', 0.9),
    (state === 'windup' || state === 'strike') ? line([-4, -30], [7, -28], '#e4b476', 1) : '',
    ...ribbons,
    extra, weapon,
  ].join('');
  const bodyTransform = `translate(${f(lean + recoil)},${f(breathing)}) rotate(${f(tilt * 180 / Math.PI)})`;
  return { shadow, legs, body, bodyTransform, ashes: '' };
}

function ashes() {
  const specks = [];
  for (let i = 0; i < 8; i++) specks.push(circle([-32 + i * 9, 29 + (i % 3)], 1.5, '#91a2a5'));
  return poly([[-30, 29], [-19, 20], [-6, 24], [4, 19], [23, 24], [31, 31]], '#46525b')
    + poly([[-8, 22], [-3, 14], [8, 19], [9, 26], [2, 29]], '#a9bcb8')
    + line([7, 24], [32, 28], '#998262', 3, 'round') + specks.join('');
}

export function huskSvg(pose = {}, opts = {}) {
  const q = huskParts(pose);
  const face = pose.facing ?? 1;
  const inner = q.ashes
    ? `<g id="ashes">${q.ashes}</g>`
    : `<g id="legs">${q.legs}</g><g id="body" transform="${q.bodyTransform}">${q.body}</g>`;
  const vb = opts.viewBox ?? '-64 -64 136 104';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${opts.width ?? 272}" height="${opts.height ?? 208}">`
    + `<title>Woven Husk, ${pose.state ?? 'patrol'}</title><g id="husk" transform="scale(${face},1)">${q.shadow}${inner}</g></svg>`;
}
