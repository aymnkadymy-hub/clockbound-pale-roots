// The Pendulum Warden rig: a brass automaton with verdigris streaks, a glass chest showing a
// pendulum, a domed head with one glass eye, long arms, one holding a sexton's spade. The
// plates close while the pendulum swings and part when it rests (the opening the Shard can
// strike); the chant cracks the eye. Local space: origin at the body centre, facing +x.
import { circle, lightened, darkened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', BRASS = '#9c8552', BRASS_D = '#60502f', BRASS_L = '#cdb27a', VERD = '#4f8a7a', GLASS = '#1c2a36', GLOW = '#9fdcd2';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/** @returns {{shadow:string, legs:string, body:string, bodyTransform:string, ashes:string}} */
export function wardenParts(p = {}) {
  const state = p.state ?? 'patrol', clock = p.clock ?? 0, flash = !!p.flash, walking = p.walking ?? 0, pend = p.pendulum ?? 0, open = !!p.open, tell = p.tell ?? 0, cracked = !!p.cracked;
  const brass = flash ? '#e8dcc0' : BRASS, brassD = flash ? '#cbbf9f' : BRASS_D;
  const out = { shadow: `<ellipse cx="0" cy="42" rx="30" ry="7" fill="rgba(3,5,10,0.45)"/>`, legs: '', body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') {
    out.ashes = path('M-34,40 C-24,30 -10,34 0,32 C10,30 24,30 34,40 Z', '#4a4a44') + path('M-16,32 C-12,22 -2,20 8,26 C12,30 8,36 0,38 Z', brass) + stroke('M-26,36 L-6,14', brassD, 4) + [0, 1, 2, 3].map((i) => circle([-22 + i * 14, 39 + (i % 2)], 1.6, GLOW)).join('');
    return out;
  }
  const stride = Math.sin(clock * 5) * 6 * walking;
  // legs: thick, with claw feet
  const leg = (x0, a, col) => stroke(`M${f(x0)},14 Q${f(x0 + a)},28 ${f(x0 + a * 1.4)},40`, INK, 12) + stroke(`M${f(x0)},14 Q${f(x0 + a)},28 ${f(x0 + a * 1.4)},40`, col, 8) + path(`M${f(x0 + a * 1.4 - 10)},38 L${f(x0 + a * 1.4 + 10)},38 L${f(x0 + a * 1.4 + 13)},43 L${f(x0 + a * 1.4 - 12)},43 Z`, brassD);
  out.legs = leg(-12, stride, brassD) + leg(12, -stride, brass);
  // body transform by state
  let lean = 0, tilt = 0;
  if (state === 'wind') { lean = -6 - tell * 4; tilt = -0.08 - tell * 0.1; }
  else if (state === 'strike') { lean = 8; tilt = 0.18; }
  else if (state === 'stun') { lean = Math.sin(clock * 30) * 1.5; tilt = 0.05; }
  out.bodyTransform = `translate(${f(lean)},0) rotate(${f(tilt * 180 / Math.PI)})`;
  let s = '';
  // barrel body with a verdigris streak, the glass chest and the pendulum inside
  s += path('M-22,-34 C-30,-18 -30,6 -22,16 L22,16 C30,6 30,-18 22,-34 Z', brassD) + path('M-8,-34 C-14,-18 -14,6 -8,16 L22,16 C30,6 30,-18 22,-34 Z', brass);
  s += stroke('M18,-30 C24,-16 24,4 18,12', BRASS_L, 1.3) + stroke('M-20,-28 C-26,-14 -26,2 -20,12', darkened(brassD, 0.3), 1);
  s += path('M-16,-24 C-14,-30 -8,-32 -4,-26 C-2,-18 -6,-12 -10,-14 Z', VERD, ' fill-opacity="0.55"'); // verdigris
  const gap = open ? 7 : 0; // the chest plates part when the pendulum rests
  s += path(`M${f(-12 - gap)},-20 L${f(-2 - gap)},-20 L${f(-2 - gap)},10 L${f(-12 - gap)},10 Z`, brassD) + path(`M${f(2 + gap)},-20 L${f(12 + gap)},-20 L${f(12 + gap)},10 L${f(2 + gap)},10 Z`, brassD); // plates
  s += `<rect x="${f(-2 - gap)}" y="-20" width="${f(4 + gap * 2)}" height="30" fill="${GLASS}"/>`; // the glass between them
  const bob = [Math.sin(pend * 0.6) * 10, -16 + Math.cos(pend * 0.6) * 20];
  s += stroke(`M0,-18 L${f(bob[0])},${f(bob[1])}`, BRASS_L, 1.2) + circle(bob, 3.2, open ? GLOW : BRASS_L); // the pendulum
  if (open) s += `<rect x="${f(-2 - gap)}" y="-20" width="${f(4 + gap * 2)}" height="30" fill="${GLOW}" fill-opacity="0.18"/>`;
  s += stroke('M-20,0 C-10,-3 10,-3 20,0', darkened(brass, 0.35), 1) + stroke('M-22,-34 L22,-34', brassD, 2, 'butt'); // seams, collar
  for (const rx of [-18, -8, 8, 18]) s += circle([rx, 12], 1.2, darkened(brass, 0.45)); // rivets
  // domed head with one glass eye
  s += path('M-14,-36 C-16,-50 -8,-58 0,-58 C8,-58 16,-50 14,-36 Z', brassD) + path('M-4,-36 C-6,-50 -2,-58 0,-58 C8,-58 16,-50 14,-36 Z', brass);
  s += circle([6, -46], 6.5, brassD) + circle([6, -46], 5, cracked ? '#2a3a46' : GLASS) + circle([7, -47], 2.2, state === 'stun' ? '#ffb070' : GLOW);
  if (cracked) s += stroke('M3,-50 L7,-45 L4,-41 M8,-50 L9,-44', INK, 0.9);
  s += stroke('M-10,-40 L-4,-40', darkened(brass, 0.45), 1.2); // a grille
  // arms: far arm swings, near arm carries the spade
  const farHand = [-28 + stride * 0.5, 4], armD = (a, b, c) => `M${f(a[0])},${f(a[1])} Q${f(b[0])},${f(b[1])} ${f(c[0])},${f(c[1])}`;
  s += stroke(armD([-20, -24], [-34, -12], farHand), INK, 11) + stroke(armD([-20, -24], [-34, -12], farHand), brassD, 7) + circle(farHand, 4.5, brass);
  let hand = [30, -4], spadeAng = 0.9;
  if (state === 'wind') { hand = [16 + tell * 4, -44 - tell * 12]; spadeAng = -1.6 - tell * 0.5; }
  else if (state === 'strike') { hand = [48, 6]; spadeAng = 0.3; }
  else if (state === 'recover') { hand = [40, 20]; spadeAng = 1.2; }
  else if (state === 'stun') { hand = [26, 10]; spadeAng = 1.3; }
  s += stroke(armD([20, -24], [(20 + hand[0]) / 2 + 10, (-24 + hand[1]) / 2], hand), INK, 11) + stroke(armD([20, -24], [(20 + hand[0]) / 2 + 10, (-24 + hand[1]) / 2], hand), brass, 7) + circle(hand, 4.5, brassD);
  // the sexton's spade: a shaft and a flat blade
  const sx = hand[0] + Math.cos(spadeAng) * 34, sy = hand[1] + Math.sin(spadeAng) * 34, nx = -Math.sin(spadeAng), ny = Math.cos(spadeAng);
  s += stroke(`M${f(hand[0] - Math.cos(spadeAng) * 10)},${f(hand[1] - Math.sin(spadeAng) * 10)} L${f(sx)},${f(sy)}`, '#4a3a2a', 3.5, 'butt');
  s += path(`M${f(sx - nx * 8)},${f(sy - ny * 8)} L${f(sx + nx * 8)},${f(sy + ny * 8)} L${f(sx + nx * 6 + Math.cos(spadeAng) * 16)},${f(sy + ny * 6 + Math.sin(spadeAng) * 16)} L${f(sx - nx * 6 + Math.cos(spadeAng) * 16)},${f(sy - ny * 6 + Math.sin(spadeAng) * 16)} Z`, '#6e7076') + stroke(`M${f(sx - nx * 6 + Math.cos(spadeAng) * 15)},${f(sy - ny * 6 + Math.sin(spadeAng) * 15)} L${f(sx + nx * 6 + Math.cos(spadeAng) * 15)},${f(sy + ny * 6 + Math.sin(spadeAng) * 15)}`, lightened('#6e7076', 0.4), 1);
  if (p.parried) s += stroke('M-30,-8 L-22,-14 M-32,2 L-24,0 M-30,12 L-22,8', BRASS_L, 1.4);
  out.body = s;
  return out;
}
