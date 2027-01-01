// The Last Clockmaker rig: a tall brass figure grown into the observatory's clock face, the
// escapement in his chest (the plates part when he is open), a great pendulum blade on a
// chain, gears in the works above, silk threads from the broken face in phase 2.
// Local space: origin at the body centre (90x150), facing +x, the floor at +75.
import { circle, lightened, darkened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', BRASS = '#a08857', BRASS_D = '#6f5a35', BRASS_L = '#d2b47a', VERD = '#4f8a7a', GLASS = '#1c2a36', GLOW = '#9fdcd2', SILK = '#15121a', SILK_RED = '#9b2334', FACE = '#e8e2d6', IRON = '#4a4e55';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/** @returns {{shadow:string, body:string, bodyTransform:string, ashes:string}} */
export function clockmakerParts(p = {}) {
  const state = p.state ?? 'fused', clock = p.clock ?? 0, tell = p.tell ?? 0, open = !!p.open, cracked = !!p.cracked, flash = !!p.flash, phase2 = !!p.phase2, tear = p.tear ?? 0, dying = p.dying ?? 0, stopped = !!p.stopped;
  const out = { shadow: `<ellipse cx="0" cy="76" rx="70" ry="9" fill="rgba(3,5,10,0.45)"/>`, body: '', bodyTransform: `translate(${f(p.recoil ?? 0)},${f(dying * 30)})`, ashes: '' };
  if (state === 'dead') {
    out.ashes = path('M-70,76 C-50,58 -20,66 0,60 C20,54 50,62 70,76 Z', '#3a3a38') + path('M-30,66 C-26,40 -6,36 6,44 C14,52 8,66 -6,70 Z', BRASS_D) + stroke('M-56,70 L-20,30', IRON, 5); // no glowing beads: they read as something to pick up (his real gift is the light beside him)
    return out;
  }
  const brass = flash ? '#e8dcc0' : BRASS, brassD = flash ? '#cbbf9f' : BRASS_D;
  let s = '';
  // the clock face behind him (the observatory's), cracked in phase 2
  s += circle([0, -40], 120, '#1a1f28') + circle([0, -40], 112, GLASS) + stroke(`M0,-40 L${f(Math.cos(clock * 0.1) * 80)},${f(-40 + Math.sin(clock * 0.1) * 80)}`, BRASS_L, 2) + stroke('M0,-40 L-40,-100', BRASS_L, 3);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s += stroke(`M${f(Math.cos(a) * 100)},${f(-40 + Math.sin(a) * 100)} L${f(Math.cos(a) * 110)},${f(-40 + Math.sin(a) * 110)}`, BRASS, i % 3 === 0 ? 3 : 1.5); }
  if (phase2 || state === 'tear') { const k = state === 'tear' ? tear : 1; s += stroke(`M-10,-150 L-4,-80 L-20,-20 L6,20 M30,-140 L18,-70 L40,-30 M-70,-90 L-40,-60 L-60,-10`, '#0a0e14', 2.4 * k) + stroke(`M-10,-150 L-4,-80 L-20,-20 L6,20 M30,-140 L18,-70 L40,-30`, GLOW, 0.8 * k); }
  // silk threads from the face to the pulled Shard (phase 2) and loose threads
  if (phase2) for (let i = 0; i < 5; i++) s += stroke(`M${f(-80 + i * 40)},-140 C${f(-70 + i * 40)},-100 ${f(-60 + i * 40 + Math.sin(clock * 1.5 + i) * 8)},-60 ${f(-50 + i * 40)},-20`, SILK, 1.6);
  if (p.pullX !== null && p.pullX !== undefined) s += stroke(`M0,-50 Q${f(p.pullX * 0.5)},${f(p.pullY * 0.5 - 60)} ${f(p.pullX)},${f(p.pullY)}`, SILK, 3) + stroke(`M0,-50 Q${f(p.pullX * 0.5)},${f(p.pullY * 0.5 - 60)} ${f(p.pullX)},${f(p.pullY)}`, SILK_RED, 0.9);
  // gear lanes telegraph: rings on the floor and a glint in the works
  for (const lx of p.lanes ?? []) s += `<ellipse cx="${f(lx)}" cy="75" rx="${f(18 + tell * 10)}" ry="5" fill="none" stroke="${GLOW}" stroke-opacity="${f(0.4 + tell * 0.5)}" stroke-width="1.5"/>` + circle([lx, -380 + tell * 20], 8, brassD);
  // the body: a long brass coat grown into the clock, legs lost in the works
  s += path('M-40,75 C-46,40 -40,0 -30,-30 L30,-30 C40,0 46,40 40,75 Z', brassD) + path('M-8,75 C-12,40 -8,0 0,-30 L30,-30 C40,0 46,40 40,75 Z', brass);
  for (let i = 0; i < 4; i++) s += stroke(`M-36,${f(50 - i * 20)} C-10,${f(44 - i * 20)} 10,${f(44 - i * 20)} 36,${f(50 - i * 20)}`, darkened(brassD, 0.3), 1);
  s += path('M-14,-18 C-16,-26 -10,-30 -4,-26 C-2,-18 -6,-10 -10,-10 Z', VERD, ' fill-opacity="0.5"');
  // the escapement chest: two plates and the pallet fork behind glass
  const gap = open ? 10 : cracked ? 7 : 0;
  s += path(`M${f(-22 - gap)},-20 L${f(-2 - gap)},-20 L${f(-2 - gap)},34 L${f(-22 - gap)},34 Z`, brassD) + path(`M${f(2 + gap)},-20 L${f(22 + gap)},-20 L${f(22 + gap)},34 L${f(2 + gap)},34 Z`, brassD);
  s += `<rect x="${f(-2 - gap)}" y="-20" width="${f(4 + gap * 2)}" height="54" fill="${GLASS}"/>`;
  const esc = Math.sin(clock * 6) * 0.4;
  s += stroke(`M0,-14 L${f(Math.sin(esc) * 10)},${f(2 + Math.cos(esc) * 10)}`, BRASS_L, 1.3) + circle([Math.sin(esc) * 10, 2 + Math.cos(esc) * 10], 3, open || stopped ? GLOW : BRASS_L) + circle([0, 20], 7, 'none') + stroke('M-6,20 A6,6 0 1 1 6,20', BRASS_L, 1.2);
  if (open || stopped) s += `<rect x="${f(-2 - gap)}" y="-20" width="${f(4 + gap * 2)}" height="54" fill="${GLOW}" fill-opacity="${f(0.2 + Math.sin(clock * 10) * 0.08)}"/>`;
  if (cracked) s += stroke('M-16,-10 L-10,4 L-14,20 M12,-14 L16,6', GLOW, 1.2);
  // shoulders and the two arms: the far one holds the chain of the pendulum blade
  s += path('M-52,-34 C-52,-48 -36,-54 -22,-50 L-18,-30 C-32,-26 -46,-26 -52,-34 Z', brassD) + path('M22,-50 C36,-54 52,-48 52,-34 C46,-26 32,-26 18,-30 Z', brass) + stroke('M26,-48 C38,-50 48,-44 50,-34', BRASS_L, 1.4);
  // the pendulum blade: hangs beside him or sweeps along the floor
  const sweeping = p.sweepX !== null && p.sweepX !== undefined;
  const bx = sweeping ? p.sweepX : 70 + (state === 'sweep_wind' ? -tell * 30 : 0), by = sweeping ? 50 : -30 - (state === 'sweep_wind' ? tell * 90 : 0);
  s += stroke(`M40,-40 L${f(bx)},${f(by)}`, '#3b3128', 4) + stroke(`M40,-40 L${f(bx)},${f(by)}`, BRASS_L, 1);
  s += path(`M${f(bx - 26)},${f(by + 26)} C${f(bx - 10)},${f(by + 8)} ${f(bx + 10)},${f(by + 8)} ${f(bx + 26)},${f(by + 26)} L${f(bx + 20)},${f(by + 32)} C${f(bx + 8)},${f(by + 22)} ${f(bx - 8)},${f(by + 22)} ${f(bx - 20)},${f(by + 32)} Z`, '#6e7076') + circle([bx, by + 10], 9, brassD) + circle([bx, by + 10], 4, BRASS_L);
  // the head: a dome with a clock-glass visor, one lens; in phase 2 silk pours from the cracks
  s += path('M-20,-50 C-24,-74 -10,-90 4,-90 C18,-90 28,-74 22,-50 C14,-44 -12,-44 -20,-50 Z', brassD) + path('M-4,-50 C-6,-74 -2,-90 4,-90 C18,-90 28,-74 22,-50 C14,-44 2,-44 -4,-50 Z', brass);
  s += circle([8, -68], 9, GLASS) + circle([8, -68], 6, '#0a1018') + circle([9, -69], 2.4, state === 'stop_wind' || stopped ? '#ffffff' : phase2 ? '#ff8a60' : GLOW);
  s += stroke('M-16,-56 L-8,-56', darkened(brass, 0.45), 1.3) + stroke('M12,-84 C18,-86 24,-82 26,-76', BRASS_L, 1.3);
  if (phase2) s += stroke('M-10,-50 C-14,-30 -20,-10 -16,10 M16,-48 C22,-30 28,-12 24,8', SILK, 2) + stroke('M-10,-50 C-14,-30 -20,-10 -16,10', SILK_RED, 0.6);
  if (state === 'stop_wind') s += `<circle cx="0" cy="-40" r="${f(20 + tell * 120)}" fill="none" stroke="#ffffff" stroke-opacity="${f(0.6 - tell * 0.5)}" stroke-width="2"/>`;
  if (dying > 0) for (let i = 0; i < 8; i++) s += stroke(`M${f(-40 + i * 11)},${f(40 - (i % 3) * 20)} L${f(-46 + i * 12)},${f(-10 - dying * 90)}`, i % 2 ? '#d86a2a' : SILK, 1.6 * (1 - dying) + 0.3);
  out.body = s;
  return out;
}

/** A falling gear. */
export function gearMarkup(life = 0) {
  const rot = life * 400;
  let s = `<g transform="rotate(${f(rot)})">`;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; s += path(`M${f(Math.cos(a - 0.2) * 11)},${f(Math.sin(a - 0.2) * 11)} L${f(Math.cos(a - 0.12) * 16)},${f(Math.sin(a - 0.12) * 16)} L${f(Math.cos(a + 0.12) * 16)},${f(Math.sin(a + 0.12) * 16)} L${f(Math.cos(a + 0.2) * 11)},${f(Math.sin(a + 0.2) * 11)} Z`, BRASS_D); }
  s += circle([0, 0], 11, BRASS) + circle([0, 0], 4, '#2a2018') + stroke('M-6,-6 L6,6 M-6,6 L6,-6', BRASS_L, 1.2);
  return s + '</g>';
}
