// The Ash Carapace rig: a gravedigger bent double under the riveted iron plate that grew into
// his back; bone-pale face low to the ground, knuckles dragging, a lantern hook at the hip.
// The plate rings when a blow bounces, and shows a glowing seam while it is cracked open.
// Local space: origin at the body centre, facing +x.
import { circle, lightened, darkened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', IRON = '#4a4e55', IRON_D = '#1b1e23', IRON_L = '#8a9099', RAG = '#5a5248', RAG_D = '#24201b', BONE = '#d6cfc0', BONE_D = '#a79f90', SILK = '#15121a', SILK_RED = '#9b2334', GLOW = '#ff9a5a';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/** @returns {{shadow:string, legs:string, body:string, bodyTransform:string, ashes:string}} */
export function carapaceParts(p = {}) {
  const state = p.state ?? 'patrol', clock = p.clock ?? 0, walking = p.walking ?? 0, cracked = !!p.cracked, rang = !!p.rang, tell = p.tell ?? 0, flash = !!p.flash;
  const out = { shadow: `<ellipse cx="0" cy="30" rx="30" ry="6" fill="rgba(3,5,10,0.45)"/>`, legs: '', body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') {
    out.ashes = path('M-30,28 C-22,16 -10,14 0,18 C12,14 24,18 30,28 Z', '#4a4a46') + path('M-16,20 C-12,6 4,4 14,10 C20,16 12,24 2,26 Z', IRON_D) + stroke('M-10,16 C-4,10 6,10 12,14', IRON_L, 0.8) + [0, 1, 2, 3].map((i) => circle([-20 + i * 13, 27 + (i % 2)], 1.6, BONE_D)).join('');
    return out;
  }
  const iron = flash ? '#cfd3d6' : IRON, ironD = flash ? '#a9b0b8' : IRON_D, bone = flash ? '#fff7e8' : BONE;
  const stride = Math.sin(clock * 5) * 5 * walking, lunge = state === 'charge' ? 6 : state === 'wind' ? -4 - tell * 4 : 0;
  // legs: short, bent, with cloth wraps; knuckles drag ahead
  const leg = (x0, a, col) => stroke(`M${f(x0)},12 Q${f(x0 + a)},22 ${f(x0 + a * 1.3)},28`, INK, 11) + stroke(`M${f(x0)},12 Q${f(x0 + a)},22 ${f(x0 + a * 1.3)},28`, col, 7) + path(`M${f(x0 + a * 1.3 - 8)},26 L${f(x0 + a * 1.3 + 8)},26 L${f(x0 + a * 1.3 + 10)},30 L${f(x0 + a * 1.3 - 9)},30 Z`, RAG_D);
  out.legs = leg(-10, stride, RAG_D) + leg(10, -stride, RAG);
  out.bodyTransform = `translate(${f(lunge)},${f(state === 'wind' ? 3 * tell : 0)}) rotate(${f(state === 'charge' ? 6 : state === 'wind' ? -3 * tell : 0)})`;
  let s = '';
  // the bent body under the plate: rags and a ribcage showing at the side
  s += path('M-22,12 C-26,0 -18,-10 -4,-12 L18,-10 C26,-6 26,6 20,12 Z', RAG) + path('M-22,12 C-26,0 -18,-10 -4,-12 L2,-12 C-4,-4 -6,4 -4,12 Z', RAG_D);
  for (let i = 0; i < 3; i++) s += stroke(`M${f(4 + i * 5)},${f(-6 + i)} C${f(6 + i * 5)},${f(0 + i)} ${f(6 + i * 5)},${f(6 + i)} ${f(4 + i * 5)},${f(10 + i)}`, BONE_D, 1.1); // ribs
  // the iron plate grown into the back: a riveted dome with a lighter crown
  s += path('M-28,0 C-30,-18 -16,-32 4,-32 C22,-32 32,-20 30,-2 C24,2 -20,4 -28,0 Z', ironD) + path('M-12,-2 C-14,-16 -4,-28 8,-28 C22,-28 30,-18 28,-2 Z', iron);
  s += stroke('M-20,-10 C-10,-22 6,-28 22,-22', IRON_L, 1.2) + stroke('M-26,-2 C-14,-8 8,-10 28,-4', darkened(ironD, 0.3), 1);
  for (const [rx, ry] of [[-18, -8], [-6, -18], [8, -22], [20, -14], [24, -4], [-24, 0]]) s += circle([rx, ry], 1.4, darkened(iron, 0.45)) + circle([rx - 0.4, ry - 0.4], 0.6, IRON_L);
  s += stroke('M-16,-6 C-8,-14 4,-16 14,-12', SILK, 2) + stroke('M-16,-6 C-8,-14 4,-16 14,-12', SILK_RED, 0.6); // a silk strand wound over the plate
  if (cracked) s += stroke('M-8,-26 L-2,-14 L-6,-4 M-2,-14 L6,-10', GLOW, 1.6) + `<path d="M-8,-26 L-2,-14 L-6,-4 L4,-2 L6,-10 L-2,-14 Z" fill="${GLOW}" fill-opacity="${f(0.18 + Math.sin(clock * 8) * 0.08)}"/>`;
  if (rang) s += stroke('M30,-16 L36,-20 M32,-8 L39,-8 M30,0 L36,4', IRON_L, 1.3);
  // the head low in front: a bone face under a rag hood, jaw hanging
  const hx = 24 + lunge * 0.5, hy = 2;
  s += path(`M${f(hx - 8)},${f(hy - 10)} C${f(hx - 6)},${f(hy - 20)} ${f(hx + 8)},${f(hy - 22)} ${f(hx + 12)},${f(hy - 12)} C${f(hx + 14)},${f(hy - 2)} ${f(hx + 6)},${f(hy + 4)} ${f(hx - 4)},${f(hy + 2)} Z`, RAG_D);
  s += path(`M${f(hx - 4)},${f(hy - 8)} C${f(hx - 3)},${f(hy - 16)} ${f(hx + 6)},${f(hy - 17)} ${f(hx + 10)},${f(hy - 10)} C${f(hx + 11)},${f(hy - 4)} ${f(hx + 7)},${f(hy)} ${f(hx + 2)},${f(hy)} C${f(hx - 2)},${f(hy)} ${f(hx - 4)},${f(hy - 4)} ${f(hx - 4)},${f(hy - 8)} Z`, bone);
  s += `<ellipse cx="${f(hx + 3)}" cy="${f(hy - 10)}" rx="2.4" ry="2" fill="${INK}"/><ellipse cx="${f(hx + 8)}" cy="${f(hy - 9)}" rx="1.8" ry="1.6" fill="${INK}"/>`;
  s += path(`M${f(hx + 2)},${f(hy + 1)} L${f(hx + 10)},${f(hy)} L${f(hx + 9)},${f(hy + 4 + (state === 'charge' ? 3 : 0))} L${f(hx + 3)},${f(hy + 4 + (state === 'charge' ? 3 : 0))} Z`, BONE_D); // the hanging jaw
  // arms: knuckles on the ground ahead
  const handR = [32 + lunge, 28 + (state === 'charge' ? -6 : 0)], handL = [-6, 29];
  s += stroke(`M12,-4 Q28,8 ${f(handR[0])},${f(handR[1])}`, INK, 9) + stroke(`M12,-4 Q28,8 ${f(handR[0])},${f(handR[1])}`, RAG, 6) + circle(handR, 5, BONE_D);
  s += stroke(`M-14,2 Q-16,16 ${f(handL[0])},${f(handL[1])}`, INK, 9) + stroke(`M-14,2 Q-16,16 ${f(handL[0])},${f(handL[1])}`, RAG_D, 6) + circle(handL, 4.6, BONE_D);
  s += stroke('M-24,4 L-28,14', '#5a4a3a', 1.2) + path('M-33,14 L-23,14 L-24,26 L-32,26 Z', '#2a2420') + path('M-31,16 L-25,16 L-26,24 L-30,24 Z', '#3e3e46'); // the unlit lantern at the hip
  out.body = s;
  return out;
}
