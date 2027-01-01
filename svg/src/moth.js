// The Lamp Moth rig: two pairs of pale wings with dark eyespots, a furred thorax, feathered
// antennae. The wings beat fast while it drifts, sweep back in the dive, and crumple to ash
// when it dies. Local space: origin at the body centre, facing +x.
import { circle, lightened, darkened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', WING = '#d9d2c2', WING_D = '#aaa294', SPOT = '#3a2f3a', FUR = '#8a8276', FUR_D = '#5e574d';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/** @returns {{shadow:string, body:string, bodyTransform:string, ashes:string}} */
export function mothParts(p = {}) {
  const state = p.state ?? 'drift', clock = p.clock ?? 0, flash = !!p.flash, aim = p.aim ?? 0;
  const wing = flash ? '#fff7e8' : WING, wingD = flash ? '#e8e0d0' : WING_D;
  const out = { shadow: '', body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') {
    out.ashes = path('M-14,8 C-8,2 -2,6 2,4 C8,2 12,6 14,8 Z', '#6b665c') + path('M-9,2 C-6,-4 -2,-2 0,-6 C3,-2 6,-4 8,2 Z', WING_D, ' fill-opacity="0.7"') + [0, 1, 2].map((i) => circle([-8 + i * 8, 7], 1.2, '#b9b4a8')).join('');
    return out;
  }
  const beat = state === 'dive' ? 0.25 : state === 'aim' ? 0.6 + Math.sin(clock * 40) * 0.4 : 0.55 + Math.sin(clock * 22) * 0.45; // wing openness 0..1
  const sweep = state === 'dive' ? -0.8 : state === 'return' ? -0.3 : 0;
  const tilt = state === 'dive' && p.dive ? Math.atan2(p.dive[1], Math.abs(p.dive[0])) * 180 / Math.PI * 0.6 : state === 'aim' ? -8 * aim : Math.sin(clock * 1.6) * 4;
  let s = '';
  // far wings (drawn first), then the body, then near wings
  const wings = (k, col, colD) => {
    const sy = 0.35 + beat * 0.65 * k;
    let w = `<g transform="skewX(${f(sweep * 30)}) scale(1,${f(sy)})">`;
    w += path('M0,-2 C-6,-16 -22,-22 -26,-10 C-28,-2 -16,2 -2,2 Z', col) + path('M0,2 C-4,8 -16,14 -20,8 C-22,4 -12,0 -2,2 Z', colD); // upper and lower wing, back side
    w += path('M0,-2 C6,-16 22,-22 26,-10 C28,-2 16,2 2,2 Z', col) + path('M0,2 C4,8 16,14 20,8 C22,4 12,0 2,2 Z', colD);
    w += circle([-15, -10], 3.2, SPOT) + circle([-15, -10], 1.4, lightened(SPOT, 0.5)) + circle([15, -10], 3.2, SPOT) + circle([15, -10], 1.4, lightened(SPOT, 0.5)); // eyespots
    w += stroke('M-4,-4 C-10,-10 -16,-14 -22,-12 M4,-4 C10,-10 16,-14 22,-12', darkened(col, 0.25), 0.7); // veins
    return w + '</g>';
  };
  s += wings(0.8, wingD, darkened(wingD, 0.15));
  s += `<ellipse cx="0" cy="0" rx="5" ry="8" fill="${FUR}"/><ellipse cx="-1" cy="-1" rx="2.5" ry="6" fill="${FUR_D}"/>` + stroke('M-3,-3 L3,-3 M-3,0 L3,0 M-3,3 L3,3', darkened(FUR_D, 0.3), 0.7); // furred thorax with rings
  s += circle([0, -9], 3, FUR_D) + circle([-1, -10], 0.9, INK) + circle([1, -10], 0.9, INK);
  for (const side of [-1, 1]) { s += stroke(`M${f(side * 1)},-11 C${f(side * 4)},-17 ${f(side * 9)},-19 ${f(side * 12)},-18`, FUR_D, 0.9); for (let i = 1; i < 5; i++) s += stroke(`M${f(side * (2 + i * 2.2))},${f(-13 - i * 1.3)} L${f(side * (2 + i * 2.2))},${f(-16 - i * 1.3)}`, FUR_D, 0.6); } // feathered antennae
  s += wings(1, wing, wingD);
  out.body = s;
  out.bodyTransform = `rotate(${f(tilt)})`;
  return out;
}
