// Rigs for the Glass Garden and the Frozen River: the glass worm, the vine trap, the frost
// husk's ice (over the husk rig), the ice pike, the Mother Weaver, the glide strands, and the
// thin-ice slab. Local space: origin at the body centre, facing +x.
import { circle, lightened, darkened } from './hero.js';
import { huskParts } from './husk.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', GLASS = '#2a4a46', GLASS_L = '#8fd6c4', GLASS_EDGE = '#dffcf2', MOSS = '#3f6b4a', SILK = '#15121a', SILK_RED = '#9b2334', ICE = '#dff2ff', ICE_D = '#9cc3dc', ICE_EDGE = '#ffffff', EYE = '#c8f0ff', GLOW = '#9fdcd2';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/** The glass worm: segmented, translucent, a flower of teeth at the head; rises from a crack. */
export function wormParts(p = {}) {
  const state = p.state ?? 'lurk', clock = p.clock ?? 0, rise = p.rise ?? 0, tell = p.tell ?? 0, flash = !!p.flash, floorY = p.floorY ?? 40;
  const out = { shadow: '', body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') { out.ashes = [[-14, 8, 0.4], [-2, 10, -0.9], [10, 6, 1.5]].map(([x, y, r]) => `<path d="M${f(x)},${f(y)} l${f(Math.cos(r) * 8)},${f(Math.sin(r) * 8)} l${f(-Math.sin(r) * 4)},${f(Math.cos(r) * 4)} Z" fill="${GLASS_L}" stroke="${GLASS_EDGE}" stroke-width="0.6"/>`).join(''); return out; }
  let s = '';
  // the crack line in the floor (telegraph) at floor level
  if (state === 'crack' || state === 'lurk') { s += stroke(`M${f(-30 * tell - 6)},${f(floorY)} L${f(-10)},${f(floorY - 2)} L${f(4)},${f(floorY + 1)} L${f(30 * tell + 6)},${f(floorY)}`, state === 'crack' ? GLASS_EDGE : 'rgba(223,252,242,0.3)', state === 'crack' ? 1 + tell : 0.8); return { ...out, body: s }; }
  const glass = flash ? '#f4fffb' : GLASS, light = flash ? '#ffffff' : GLASS_L;
  // segments from the floor up to the head, clipped at the floor by only drawing above it
  const top = -40 + (1 - rise) * 100;
  for (let i = 6; i >= 0; i--) { const y = top + 12 + i * 11 + Math.sin(clock * 6 + i) * 1.5; if (y > floorY + 2) continue; s += `<ellipse cx="${f(Math.sin(clock * 5 + i) * 2)}" cy="${f(y)}" rx="${f(16 - i * 1.2)}" ry="7" fill="${glass}" stroke="${light}" stroke-width="0.8"/>`; }
  s += stroke(`M-8,${f(top + 20)} C-10,${f(top + 50)} -8,${f(top + 70)} -6,${f(floorY)}`, light, 0.8); // a vein of light
  // the head: a flower of glass teeth around a dark throat
  const hy = top + 6;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + (state === 'out' ? Math.sin(clock * 8) * 0.2 : 0), open = state === 'out' ? 1 : 0.5; s += path(`M0,${f(hy)} L${f(Math.cos(a) * 14 * open)},${f(hy + Math.sin(a) * 9 * open - 8)} L${f(Math.cos(a + 0.5) * 6)},${f(hy + Math.sin(a + 0.5) * 4 - 4)} Z`, light); }
  s += circle([0, hy - 4], 5, INK) + circle([0, hy - 4], 2, SILK_RED);
  out.body = s;
  return out;
}

/** The vine trap: a knotted glass vine on a trellis, with thorns, a bud of teeth at the tip. */
export function vineParts(p = {}) {
  const state = p.state ?? 'hang', clock = p.clock ?? 0, extend = p.extend ?? 0, tell = p.tell ?? 0, flash = !!p.flash;
  const out = { shadow: '', body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') { out.ashes = stroke('M-10,-20 C-4,-10 4,-10 10,-20', MOSS, 3) + [0, 1, 2].map((i) => circle([-8 + i * 8, -14 + (i % 2) * 4], 2, GLASS_L)).join(''); return out; }
  const moss = flash ? '#9fe0b0' : MOSS, glass = flash ? '#f4fffb' : GLASS_L, len = 60 + extend, quiver = state === 'quiver' ? Math.sin(clock * 40) * 3 * tell : 0;
  let s = `<g transform="translate(0,${f(-30 - extend / 2)})">`; // origin at the anchor
  s += stroke(`M-14,0 L14,0 M-10,-6 L10,-6`, '#4a3a2a', 2.5); // the trellis bar
  const d = `M0,0 C${f(6 + quiver)},${f(len * 0.25)} ${f(-6 + quiver)},${f(len * 0.55)} ${f(quiver * 0.5)},${f(len * 0.8)} C${f(2)},${f(len * 0.9)} 0,${f(len)} 0,${f(len)}`;
  s += stroke(d, INK, 7) + stroke(d, moss, 5) + stroke(d, glass, 1.2);
  for (let i = 1; i < 5; i++) { const t = i / 5, y = len * t * 0.85, side = i % 2 ? 1 : -1; s += path(`M${f(side * 2)},${f(y)} L${f(side * 10)},${f(y - 4)} L${f(side * 3)},${f(y + 3)} Z`, glass); }
  // the bud at the tip: petals of glass teeth, open when whipping
  const open = state === 'whip' || state === 'hold' ? 1 : 0.3;
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.55 * open; s += path(`M0,${f(len)} L${f(Math.cos(a) * 9)},${f(len + 10 + Math.sin(a) * 12)} L${f(Math.cos(a + 0.4) * 4)},${f(len + 6)} Z`, glass); }
  s += circle([0, len + 4], 3.5, INK) + circle([0, len + 4], 1.4, SILK_RED);
  out.body = s + '</g>';
  return out;
}

/** The frost husk: the husk rig under a sheath of ice that cracks as it thaws. */
export function frostHuskParts(p = {}) {
  const q = huskParts(p);
  if (!p.frozen || p.state === 'dead') return q;
  const cracks = p.cracks ?? 0, thaw = p.thaw ?? 0;
  let ice = `<path d="M-26,34 C-30,10 -26,-30 -10,-56 C0,-70 14,-64 24,-44 C32,-20 30,10 26,34 Z" fill="${ICE}" fill-opacity="0.55" stroke="${ICE_EDGE}" stroke-width="1.2"/>`;
  ice += stroke('M-18,-30 C-14,-10 -16,10 -12,26 M14,-40 C18,-20 16,0 18,22', ICE_EDGE, 0.8);
  for (let i = 0; i < cracks + Math.floor(thaw * 2); i++) ice += stroke([`M-6,-40 L0,-20 L-8,-4`, `M12,-20 L6,0 L14,16`, `M-20,10 L-10,20 L-18,30`][i % 3], INK, 0.9);
  q.body += ice;
  return q;
}

/** The ice pike: a sleek glass fish, a spear for a snout, fins like shards. */
export function pikeParts(p = {}) {
  const state = p.state ?? 'swim', clock = p.clock ?? 0, flash = !!p.flash, under = !!p.under, vy = p.vy ?? 0;
  const out = { shadow: '', body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') { out.ashes = [[-14, 6, 0.2], [0, 8, -0.7], [14, 5, 1.1]].map(([x, y, r]) => `<path d="M${f(x)},${f(y)} l${f(Math.cos(r) * 8)},${f(Math.sin(r) * 8)} l${f(-Math.sin(r) * 3)},${f(Math.cos(r) * 3)} Z" fill="${ICE_D}" stroke="${ICE_EDGE}" stroke-width="0.6"/>`).join(''); return out; }
  const body = flash ? '#ffffff' : ICE_D, light = flash ? '#ffffff' : ICE;
  const tilt = under ? 0 : Math.atan2(vy, 200) * 180 / Math.PI * 0.6, wag = Math.sin(clock * 12) * 4;
  let s = '';
  s += path(`M-24,0 C-16,-9 10,-10 22,0 C10,10 -16,9 -24,0 Z`, body, under ? ' fill-opacity="0.45"' : '') + path(`M-24,0 C-16,-9 10,-10 22,0 C10,4 -10,4 -24,0 Z`, light, under ? ' fill-opacity="0.35"' : ' fill-opacity="0.8"');
  s += path(`M-24,0 L-34,${f(-8 + wag)} L-30,0 L-34,${f(8 + wag)} Z`, body) + path('M-4,-9 L2,-18 L8,-8 Z', light) + path('M-2,8 L2,15 L8,7 Z', light);
  s += stroke('M22,0 L36,-1', ICE_EDGE, 2.2, 'butt') + stroke('M22,0 L36,-1', light, 1); // the spear snout
  s += circle([12, -3], 2.4, INK) + circle([13, -3.5], 0.9, EYE);
  if (under) s += stroke(`M-30,-14 C-10,-16 10,-16 30,-14`, 'rgba(255,255,255,0.25)', 1); // the ice above
  out.body = s;
  out.bodyTransform = `rotate(${f(-tilt)})`;
  return out;
}

/** The Mother Weaver: a weaver grown vast, a human face under a veil of her own silk, egg-sacs on her back. */
export function motherWeaverParts(p = {}) {
  const state = p.state ?? 'roost', clock = p.clock ?? 0, flash = !!p.flash, tell = p.tell ?? 0, dying = p.dying ?? 0, phase2 = !!p.phase2, threadTop = p.threadTop ?? -300, crawling = p.crawling ?? 0;
  const out = { shadow: phase2 ? `<ellipse cx="0" cy="36" rx="60" ry="8" fill="rgba(3,5,10,0.4)"/>` : '', body: '', bodyTransform: `translate(${f(p.recoil ?? 0)},${f(dying * 20)})`, ashes: '' };
  if (state === 'dead') { out.ashes = path('M-50,34 C-30,22 -10,26 0,24 C10,22 30,20 50,34 Z', '#2a1f2e') + [0, 1, 2, 3, 4, 5].map((i) => stroke(`M${f(-40 + i * 16)},34 L${f(-44 + i * 17)},${f(10 + (i % 2) * 8)}`, SILK, 2)).join(''); return out; }
  const abd = flash ? '#8a5a80' : '#3a1f3a', abdD = flash ? '#6a4a62' : '#241225', skin = flash ? '#fff7e8' : '#d9cfc2', leg = flash ? '#9a8aa0' : '#2a1a2e';
  let s = '';
  if (!phase2) { for (let i = 0; i < 3; i++) s += stroke(`M${f(-20 + i * 20)},-30 C${f(-24 + i * 22)},${f(threadTop * 0.5)} ${f(-16 + i * 18)},${f(threadTop * 0.8)} ${f(-20 + i * 20)},${f(threadTop)}`, SILK, 1.6); }
  // eight legs: long, jointed, glassy at the joints
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? -1 : 1, k = i % 2, a = Math.sin(clock * (phase2 ? 7 : 2) + i) * (phase2 ? 10 * crawling + 2 : 3);
    // An optional presentation-only gate pull, supplied only during the
    // original safe roost intro. Two outer limbs reach for the silk then draw
    // back. Default source/export poses and all combat poses are unchanged.
    const pull=state==='intro'&&k===1?Math.max(0,Math.min(1,p.gatePull??0)):0;
    const hip = [side * 26, -10 + k * 10], knee = [side * (60 + k * 10+12*pull), -46 + k * 12 + a-11*pull], foot = [side * (84 + k * 14+24*pull), 30 + (k ? 0 : 4)-48*pull];
    s += stroke(`M${f(hip[0])},${f(hip[1])} L${f(knee[0])},${f(knee[1])} L${f(foot[0])},${f(foot[1])}`, INK, 6.5) + stroke(`M${f(hip[0])},${f(hip[1])} L${f(knee[0])},${f(knee[1])} L${f(foot[0])},${f(foot[1])}`, leg, 4) + circle(knee, 3.2, GLASS_L);
  }
  // abdomen with egg sacs, cephalothorax, the human face
  s += path('M-10,-6 C-44,-6 -56,24 -34,38 C-14,48 10,40 10,8 Z', abd) + path('M-10,-6 C-44,-6 -56,24 -34,38 C-24,40 -16,36 -14,24 C-16,10 -12,0 -10,-6 Z', abdD);
  for (const [ex, ey, r] of [[-30, 10, 7], [-18, 22, 6], [-36, 26, 5]]) s += circle([ex, ey], r, '#e8dcd0', ) + circle([ex - 1, ey - 1, 0], r * 0.5, '#f8f2ea');
  s += `<ellipse cx="6" cy="-8" rx="26" ry="22" fill="${abd}"/>` + `<ellipse cx="12" cy="-10" rx="18" ry="17" fill="${lightened(abd, 0.08)}"/>`;
  s += path('M14,-26 C10,-40 22,-48 32,-44 C40,-38 38,-26 34,-18 C30,-12 20,-12 14,-26 Z', skin) + path('M14,-26 C10,-40 22,-48 32,-44 C24,-42 20,-34 20,-20 C18,-14 16,-18 14,-26 Z', darkened(skin, 0.2));
  s += path(`M12,-30 C18,-34 30,-36 38,-30 L40,-10 C32,-6 20,-6 12,-10 Z`, SILK, ' fill-opacity="0.55"'); // the veil of silk
  s += stroke('M22,-32 L26,-32 M30,-33 L34,-33', INK, 1.2) + stroke(`M24,-22 C27,${f(-19 + tell * 4)} 31,${f(-19 + tell * 4)} 34,-22`, INK, 1.1); // eyes, a mouth that opens with the tell
  for (let i = 0; i < 4; i++) s += circle([18 + i * 5, -40 + (i % 2) * 2], 1.6, SILK_RED); // the small eyes above the face
  if (state === 'web_wind' || state === 'spin_wind') s += `<circle cx="0" cy="20" r="${f(8 + tell * 10)}" fill="${SILK}" fill-opacity="${f(0.3 + tell * 0.4)}"/>`;
  if (dying > 0) for (let i = 0; i < 6; i++) s += stroke(`M${f(-30 + i * 12)},20 L${f(-34 + i * 13)},${f(-10 - dying * 60)}`, i % 2 ? '#d86a2a' : SILK, 1.5 * (1 - dying) + 0.3);
  out.body = s;
  return out;
}

/** A web spun on the floor: a patch of silk the Shard sticks in. */
export function webMarkup(w, life) {
  const k = Math.min(1, life / 6);
  let s = `<ellipse cx="0" cy="0" rx="${f(w / 2)}" ry="6" fill="${SILK}" fill-opacity="${f(0.35 * k)}"/>`;
  for (let i = 0; i < 7; i++) { const x = -w / 2 + (i + 0.5) * (w / 7); s += stroke(`M${f(x)},0 L${f(x + 6)},${f(-14 - (i % 3) * 6)}`, SILK, 1); }
  return s + stroke(`M${f(-w / 2)},-2 C${f(-w / 4)},-8 ${f(w / 4)},-8 ${f(w / 2)},-2`, SILK_RED, 0.6);
}

/** A slab of thin ice over dark water (a glass-style solid). */
export function thinIceMarkup(t, level = 0, cx = 0) {
  const hw = t.w / 2, hh = t.h / 2;
  let s = `<rect x="${f(-hw)}" y="${f(-hh)}" width="${f(t.w)}" height="${f(t.h)}" fill="${ICE}" fill-opacity="0.75"/><rect x="${f(-hw)}" y="${f(-hh)}" width="${f(t.w)}" height="4" fill="${ICE_EDGE}" fill-opacity="0.9"/>`;
  for (let i = 0; i < Math.floor(t.w / 60); i++) s += stroke(`M${f(-hw + 20 + i * 60)},${f(-hh + 6)} L${f(-hw + 36 + i * 60)},${f(-hh + 14)} L${f(-hw + 30 + i * 60)},${f(-hh + 22)}`, ICE_D, 0.8);
  s += `<rect x="${f(-hw)}" y="${f(hh - 6)}" width="${f(t.w)}" height="6" fill="#0a1a2a" fill-opacity="0.7"/>`;
  // cracks spread from under the Shard while it stands still: the warning before the ice gives way
  if (level > 0) {
    let d = '';
    const arms = [[-1, -0.15], [1, 0.1], [-1, 0.35], [1, -0.3], [-1, 0.6], [1, 0.55], [-1, -0.45], [1, 0.8]].slice(0, level * 2);
    for (const [dir, k] of arms) { const L = 12 + level * 16; let x = cx, y = -hh + 3; d += `M${f(x)},${f(y)}`; for (let j = 1; j <= 3; j++) { x += dir * L / 3; y = Math.min(hh - 7, Math.max(-hh + 3, y + k * 6 + (j % 2 ? 2 : -2))); d += `L${f(x)},${f(y)}`; } }
    s += stroke(d, '#ffffff', 0.9 + level * 0.25) + `<rect x="${f(-hw)}" y="${f(-hh)}" width="${f(t.w)}" height="${f(t.h)}" fill="#ffffff" fill-opacity="${f(0.04 * level)}"/>`;
  }
  return s;
}

/** Silk strands for the glide. */
export function glideMarkup(facing, clock) {
  let s = '';
  for (let i = 0; i < 4; i++) s += stroke(`M0,0 C${f(-facing * (10 + i * 8))},${f(-18 - Math.sin(clock * 6 + i) * 4)} ${f(-facing * (30 + i * 10))},${f(-20)} ${f(-facing * (44 + i * 12))},${f(-6 + i * 4)}`, i % 2 ? SILK : '#b9a9c8', 1 - i * 0.15);
  return s;
}

/** Small scarlet brood: original compact vector rig, no imported art. */
export function redBroodlingMarkup({clock=0,facing=1,state='chase',flash=false}={}){
  const moving=state==='chase',crouch=state==='landing'||state==='wind',tell=state==='wind';
  let s='';
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const swing=moving?Math.sin(clock*16+i*Math.PI*.62)*2.3:0;
    const x=side*(9+i*1.4),knee=[side*(13+i*.8),-3+i*2+crouch*1],foot=[side*(16+i*.8)+swing,8+(i%2)*2];
    s+=`<path d="M${side*6},${-5+i*3}L${knee[0]},${knee[1]}L${foot[0]},${foot[1]}" fill="none" stroke="#180c15" stroke-width="3.2" stroke-linecap="round"/><path d="M${side*6},${-5+i*3}L${knee[0]},${knee[1]}L${foot[0]},${foot[1]}" fill="none" stroke="#bb4656" stroke-width="1.3" stroke-linecap="round"/>`;
  }
  s+=`<ellipse cx="-5" cy="-2" rx="10" ry="8" fill="${flash?'#ffded2':'#a62b46'}" stroke="#ed9a97" stroke-width="1.1"/><path d="M-10,-5Q-7,-2 -11,4M-4,-8L-1,5" stroke="#712238" stroke-width="1.2" fill="none"/><ellipse cx="8" cy="1" rx="6" ry="5.5" fill="#6e1b35" stroke="#d97884"/><circle cx="10" cy="-1" r="1.5" fill="#ffe1bf"/><circle cx="13" cy="0" r="1.2" fill="#ffe1bf"/>`;
  if(tell)s+='<path d="M8,-10L14,-15L20,-10" stroke="#ffe1bf" stroke-width="1.8" fill="none"/>';
  return `<g data-red-broodling="${state}" transform="scale(${facing},1)">${s}</g>`;
}
