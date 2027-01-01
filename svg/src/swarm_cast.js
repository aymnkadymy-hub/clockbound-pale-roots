// Tick Mite and Silk Nurse rigs. Local space: origin at the body centre, facing +x.
import { circle, lightened, darkened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', BRASS = '#a08857', BRASS_D = '#6f5a35', BRASS_L = '#d2b47a', GLOW = '#9fdcd2', SILK = '#15121a', SILK_RED = '#9b2334', VEIL = '#cfc8d8', VEIL_D = '#9a92a8', GOWN = '#4a3a56', GOWN_D = '#2e2338', SKIN = '#cfc4b4';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/** A brass clock-bug: a domed shell with a wind-up key, six legs, two mandibles. */
export function miteParts(p = {}) {
  const state = p.state ?? 'sleep', clock = p.clock ?? 0, running = p.running ?? 0, flash = !!p.flash;
  const out = { shadow: `<ellipse cx="0" cy="8" rx="10" ry="2.5" fill="rgba(3,5,10,0.4)"/>`, body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') { out.ashes = [[-6, 6, 0.3], [0, 7, 1.1], [6, 5, 2.0]].map(([x, y, r]) => `<path d="M${f(x)},${f(y)} l${f(Math.cos(r) * 4)},${f(Math.sin(r) * 4)} l${f(-Math.sin(r) * 2)},${f(Math.cos(r) * 2)} Z" fill="${BRASS_D}"/>`).join('') + circle([0, 4], 1.4, GLOW); return out; }
  const brass = flash ? '#e8dcc0' : BRASS, brassD = flash ? '#cbbf9f' : BRASS_D, scuttle = Math.sin(clock * 30) * 3 * running;
  let s = '';
  for (let i = 0; i < 3; i++) { const lx = -6 + i * 6, k = (i % 2 ? 1 : -1) * scuttle; s += stroke(`M${f(lx)},2 L${f(lx - 3)},${f(6 + k)} L${f(lx - 5)},${f(9)}`, brassD, 1.2) + stroke(`M${f(lx)},2 L${f(lx + 3)},${f(6 - k)} L${f(lx + 5)},${f(9)}`, brassD, 1.2); }
  s += path('M-9,4 C-10,-4 -5,-8 0,-8 C6,-8 10,-4 9,4 Z', brassD) + path('M-2,4 C-3,-4 -1,-8 0,-8 C6,-8 10,-4 9,4 Z', brass) + stroke('M-6,-2 C-2,-5 2,-5 6,-2', BRASS_L, 0.8);
  s += `<g transform="translate(-4,-7) rotate(${f((clock * 180) % 360)})">` + stroke('M-2.5,0 L2.5,0', brassD, 1.4, 'butt') + circle([-2.5, 0], 1.2, brassD) + circle([2.5, 0], 1.2, brassD) + '</g>';
  s += circle([8, 0], 2.8, brassD) + circle([9, -0.5], 0.9, state === 'sleep' ? '#2a2018' : GLOW) + stroke(`M10,1 L13,${f(3 - running)} M10,-1 L13,${f(-3 + running)}`, INK, 1);
  out.body = s;
  out.bodyTransform = `translate(0,${f(state === 'chase' ? Math.sin(clock * 30) * 1 : 0)})`;
  return out;
}

/** The Silk Nurse: a veiled, floating-gowned figure with a spool of black silk and a needle. */
export function nurseParts(p = {}) {
  const state = p.state ?? 'drift', clock = p.clock ?? 0, flash = !!p.flash, moving = p.moving ?? 0, mending = !!p.mending;
  const out = { shadow: `<ellipse cx="0" cy="30" rx="18" ry="4.5" fill="rgba(3,5,10,0.4)"/>`, body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') { out.ashes = path('M-18,28 C-10,20 10,20 18,28 Z', GOWN_D) + path('M-8,24 C-4,16 4,16 8,24 Z', VEIL_D) + stroke('M-4,26 L4,20', SILK, 2); return out; }
  const veil = flash ? '#fff7e8' : VEIL, gown = flash ? '#8a7a98' : GOWN, sway = Math.sin(clock * 2.2) * 2 + moving * 4;
  let s = '';
  // the mending thread toward her patient
  if (p.mendX !== null && p.mendX !== undefined && mending) s += stroke(`M12,-4 Q${f(p.mendX * 0.5)},${f(p.mendY * 0.5 - 40)} ${f(p.mendX)},${f(p.mendY)}`, SILK, 1.6) + stroke(`M12,-4 Q${f(p.mendX * 0.5)},${f(p.mendY * 0.5 - 40)} ${f(p.mendX)},${f(p.mendY)}`, SILK_RED, 0.5);
  // the gown: long, torn hem, drifting
  s += path(`M-14,-10 C-20,8 -22,22 ${f(-20 - sway)},30 L${f(-12 - sway)},26 L${f(-6 - sway * 0.5)},31 L${f(2)},27 L${f(8 + sway * 0.5)},31 L${f(14 + sway)},26 L${f(20 + sway)},30 C22,22 20,8 14,-10 Z`, gown) + path(`M-14,-10 C-20,8 -22,22 ${f(-20 - sway)},30 L${f(-12 - sway)},26 L-6,-10 Z`, darkened(gown, 0.35));
  s += stroke('M-8,-6 C-10,6 -12,16 -12,24 M6,-6 C8,6 10,16 10,24', darkened(gown, 0.25), 0.8);
  // bodice, arms, the spool and the needle
  s += path('M-12,-12 C-14,-24 -8,-32 0,-32 C8,-32 14,-24 12,-12 Z', VEIL_D) + path('M-12,-12 C-14,-24 -8,-32 0,-32 C-4,-26 -5,-18 -4,-12 Z', darkened(VEIL_D, 0.3));
  s += stroke('M-10,-24 C-16,-18 -16,-10 -12,-4', gown, 5) + circle([-12, -4], 3, SKIN) + circle([-12, -4], 5, SILK) + circle([-12, -4], 5, 'none') + stroke('M-17,-4 A5,5 0 1 1 -7,-4', SILK_RED, 0.6);
  s += stroke('M10,-24 C16,-18 16,-10 12,-4', gown, 5) + circle([12, -4], 3, SKIN) + stroke(`M12,-4 L${f(22)},${f(-14 - (mending ? Math.sin(clock * 12) * 4 : 0))}`, '#c9c9d2', 1.4, 'butt');
  // the veiled head: a long veil over a hidden face, two dark hollows through the gauze
  s += path('M-11,-34 C-12,-52 -6,-60 0,-60 C6,-60 12,-52 11,-34 C6,-30 -6,-30 -11,-34 Z', veil) + path('M-11,-34 C-12,-52 -6,-60 0,-60 C-2,-52 -3,-44 -2,-34 Z', VEIL_D);
  s += path(`M-12,-40 C-16,-28 -18,-14 ${f(-14 - sway * 0.5)},0 L-8,-4 C-10,-16 -10,-28 -8,-40 Z`, veil, ' fill-opacity="0.85"') + path(`M12,-40 C16,-28 18,-14 ${f(14 + sway * 0.5)},0 L8,-4 C10,-16 10,-28 8,-40 Z`, veil, ' fill-opacity="0.85"');
  s += `<ellipse cx="-3" cy="-46" rx="2" ry="2.6" fill="${INK}" fill-opacity="0.55"/><ellipse cx="4" cy="-46" rx="2" ry="2.6" fill="${INK}" fill-opacity="0.55"/>`;
  s += stroke('M-6,-39 C-3,-37 3,-37 6,-39', darkened(VEIL_D, 0.3), 0.7);
  out.body = s;
  out.bodyTransform = `translate(0,${f(Math.sin(clock * 1.8) * 2)})`;
  return out;
}
