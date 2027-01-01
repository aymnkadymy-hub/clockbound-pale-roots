// The broken souls: eight quiet figures drawn from the imagination with the story's materials
// (ash, silk, brass, glass). Inspiration for silhouettes came from the reference library
// (Abuse's hunched sprites, Glitch's expressive small bodies, Crawl's hooded figures); none
// of those images is used. Local space: origin at the floor under the feet, drawn facing +x.
import { circle, lightened, darkened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', SKIN = '#cfc4b4', SKIN_D = '#a99d8e', BRASS = '#a08857', BRASS_D = '#6f5a35', BRASS_L = '#d2b47a', GLOW = '#ffe9b0', LACE = '#e8e2d6';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/** Maren, the ash keeper: stooped, a shawl, a broom of white roots, a lantern at the hip. */
function maren(p) {
  const sweep = Math.sin(p.clock * 1.4) * 9, nod = p.speaking ? Math.sin(p.clock * 6) * 2 : 0;
  const WOOL = '#4a4650', WOOL_D = '#2e2b34', SKIRT = '#3a3540';
  let s = `<ellipse cx="0" cy="0" rx="22" ry="5" fill="rgba(3,5,10,0.4)"/>`;
  s += path('M-16,0 C-20,-16 -18,-34 -10,-44 L8,-46 C16,-34 18,-16 14,0 Z', SKIRT) + path('M-16,0 C-20,-16 -18,-34 -10,-44 L-2,-45 C-8,-30 -8,-14 -6,0 Z', darkened(SKIRT, 0.3));
  s += stroke('M-12,-6 C-6,-9 4,-9 10,-6', darkened(SKIRT, 0.4), 1); // hem
  s += path(`M-14,-44 C-18,-56 -12,-70 ${f(2 + nod)},-72 C14,-70 20,-58 16,-44 Z`, WOOL) + path(`M-14,-44 C-18,-56 -12,-70 ${f(2 + nod)},-72 C-4,-62 -6,-52 -6,-44 Z`, WOOL_D); // the hunched back and shawl
  s += stroke('M-10,-52 C-4,-50 4,-50 12,-54 M-12,-60 C-4,-58 4,-58 10,-62', darkened(WOOL, 0.35), 0.9); // knit lines
  s += path(`M${f(8 + nod)},-62 C${f(6 + nod)},-72 ${f(16 + nod)},-78 ${f(22 + nod)},-70 C${f(24 + nod)},-62 ${f(18 + nod)},-56 ${f(12 + nod)},-58 Z`, SKIN) + path(`M${f(8 + nod)},-62 C${f(6 + nod)},-72 ${f(16 + nod)},-78 ${f(22 + nod)},-70 C${f(14 + nod)},-70 ${f(10 + nod)},-66 ${f(12 + nod)},-58 Z`, SKIN_D); // head bowed forward
  s += circle([12 + nod, -76], 5, '#9a9aa0') + circle([12 + nod, -76], 3, '#b8b8bd'); // grey bun
  s += stroke(`M${f(17 + nod)},-68 L${f(19 + nod)},-68`, INK, 1.2) + stroke(`M${f(19 + nod)},-63 C${f(20 + nod)},-62 ${f(21 + nod)},-62 ${f(22 + nod)},-63`, darkened(SKIN_D, 0.3), 0.8); // closed eye, tired mouth
  // the broom: root-white bristles sweeping ash
  const bx = 18 + sweep, by = -2;
  s += stroke(`M-2,-50 L${f(bx + 6)},${f(by - 2)}`, '#6b5a4a', 3, 'butt') + stroke(`M-2,-50 L${f(bx + 6)},${f(by - 2)}`, '#8a7a66', 1.2, 'butt');
  for (let i = 0; i < 7; i++) s += stroke(`M${f(bx + 2 + i * 1.6)},${f(by - 3)} L${f(bx - 4 + i * 2.4)},${f(by + 4)}`, i % 2 ? '#d9d4c8' : '#b9b4a8', 1.3);
  s += stroke(`M-6,-46 C-2,-50 4,-50 8,-48`, WOOL, 5) + circle([8, -48], 3.4, SKIN); // the arm holding the broom
  // lantern at the hip, unlit
  s += stroke('M-12,-30 L-14,-22', '#5a4a3a', 1.2) + path('M-19,-22 L-9,-22 L-10,-8 L-18,-8 Z', '#2a2420') + path('M-17,-20 L-11,-20 L-12,-10 L-16,-10 Z', '#4a4a50');
  for (let i = 0; i < 4; i++) s += circle([-26 + i * 14 + Math.sin(p.clock * 2 + i) * 2, -2 - (i % 2) * 2], 1.2, '#d9d4c8'); // drifting ash
  return s;
}

/** Teodor, the lamplighter: tall and thin, a long coat, a flat cap, a lamplighter's pole. */
function teodor(p) {
  const sway = Math.sin(p.clock * 0.9) * 2, nod = p.speaking ? Math.sin(p.clock * 6) * 1.5 : 0;
  const COAT = '#1f2a40', COAT_D = '#121a2a';
  let s = `<ellipse cx="0" cy="0" rx="18" ry="4.5" fill="rgba(3,5,10,0.4)"/>`;
  s += stroke('M-6,-30 L-8,0 M6,-30 L8,0', INK, 7) + stroke('M-6,-30 L-8,0', '#2a2a30', 4) + stroke('M6,-30 L8,0', '#35353d', 4); // legs
  s += path('M-14,-2 L-2,-2 L-3,2 L-16,2 Z', INK) + path('M2,-2 L14,-2 L16,2 L3,2 Z', INK); // shoes
  s += path(`M-12,-30 C-16,-50 -14,-72 -8,-84 L10,-84 C16,-72 18,-50 14,-30 L10,-10 L6,-28 L-4,-28 L-8,-8 Z`, COAT) + path(`M-12,-30 C-16,-50 -14,-72 -8,-84 L0,-84 C-5,-70 -6,-50 -4,-28 L-8,-8 Z`, COAT_D); // long coat, split tails
  s += stroke('M-7,-80 C-4,-66 -3,-50 -3,-32 M9,-80 C6,-66 5,-50 5,-32', lightened(COAT, 0.12), 1); // lapels
  for (let i = 0; i < 4; i++) s += circle([1, -72 + i * 11], 1.2, BRASS);
  s += path('M-6,-84 C-4,-80 4,-80 6,-84 L6,-88 L-6,-88 Z', LACE); // collar
  s += path(`M-5,-88 C-6,-98 -2,-106 ${f(3 + nod)},-106 C8,-105 10,-98 9,-88 C7,-85 -3,-85 -5,-88 Z`, SKIN) + path(`M-5,-88 C-6,-98 -2,-106 ${f(3 + nod)},-106 C0,-100 -1,-94 -1,-88 Z`, SKIN_D);
  s += path(`M-8,-104 C-6,-110 10,-112 13,-105 L-8,-102 Z`, '#2b2b33') + path('M-9,-102 L14,-104 L13,-101 L-9,-100 Z', '#1e1e26'); // flat cap and brim
  s += stroke('M-1,-97 L2,-97 M5,-97 L8,-97', INK, 1.1) + stroke('M1,-91 C3,-90 5,-90 7,-91', darkened(SKIN_D, 0.3), 0.8); // tired eyes, a line of a mouth
  // the pole with a hook and an unlit lamp, held upright in the right hand
  const px = 22 + sway;
  s += stroke(`M${f(px)},2 L${f(px)},-118`, '#5a4a3a', 3, 'butt') + stroke(`M${f(px + 1)},0 L${f(px + 1)},-116`, '#8a7a66', 1, 'butt');
  s += stroke(`M${f(px)},-118 C${f(px)},-126 ${f(px + 8)},-128 ${f(px + 10)},-122`, '#5a4a3a', 2.4);
  s += path(`M${f(px + 6)},-121 L${f(px + 16)},-121 L${f(px + 14)},-108 L${f(px + 8)},-108 Z`, '#2a2420') + path(`M${f(px + 8)},-119 L${f(px + 14)},-119 L${f(px + 13)},-110 L${f(px + 9)},-110 Z`, '#3e3e46');
  s += stroke(`M10,-70 C16,-66 20,-60 ${f(px - 2)},-56`, COAT, 6) + circle([px - 2, -56], 3.4, SKIN);
  s += stroke('M-12,-70 C-18,-62 -20,-52 -16,-44', COAT, 6) + circle([-16, -44], 3.2, SKIN); // the other arm hanging
  return s;
}

/** The usher: short and plump, a braided jacket, a pillbox cap, a white mask, tearing tickets. */
function usher(p) {
  const bob = Math.sin(p.clock * 2) * 1.2, tear = p.speaking ? Math.sin(p.clock * 8) * 3 : 0;
  const RED = '#6a1f2e', RED_D = '#3f1019';
  let s = `<ellipse cx="0" cy="0" rx="20" ry="5" fill="rgba(3,5,10,0.4)"/>`;
  s += stroke('M-7,-18 L-8,0 M7,-18 L8,0', INK, 8) + stroke('M-7,-18 L-8,0', '#1f1a24', 5) + stroke('M7,-18 L8,0', '#2a2430', 5);
  s += path('M-15,-2 L-3,-2 L-3,2 L-17,2 Z', INK) + path('M3,-2 L15,-2 L17,2 L3,2 Z', INK);
  s += path(`M-18,${f(-16 + bob)} C-24,-34 -20,-54 -8,-60 L10,-60 C22,-54 26,-34 20,${f(-16 + bob)} Z`, RED) + path(`M-18,${f(-16 + bob)} C-24,-34 -20,-54 -8,-60 L-1,-60 C-6,-46 -7,-30 -6,${f(-16 + bob)} Z`, RED_D); // round jacket
  for (let i = 0; i < 4; i++) s += stroke(`M-8,${f(-52 + i * 9)} C-2,${f(-54 + i * 9)} 6,${f(-54 + i * 9)} 12,${f(-52 + i * 9)}`, BRASS, 1.6) + circle([-9, -52 + i * 9], 1.4, BRASS_L) + circle([13, -52 + i * 9], 1.4, BRASS_L); // braid
  s += path('M-6,-60 L8,-60 L6,-66 L-4,-66 Z', SKIN_D); // neck
  s += path('M-11,-66 C-12,-80 -4,-88 2,-88 C10,-88 15,-80 13,-66 C10,-62 -8,-62 -11,-66 Z', LACE) + path('M-11,-66 C-12,-80 -4,-88 2,-88 C-2,-82 -3,-74 -4,-66 Z', '#cfc9bd'); // the mask
  s += `<ellipse cx="-3" cy="-76" rx="2.2" ry="2.8" fill="${INK}"/><ellipse cx="7" cy="-76" rx="2.2" ry="2.8" fill="${INK}"/>` + stroke('M-1,-68 C1,-66 5,-66 7,-68', INK, 1.2); // hollow eyes, a sad line
  s += path('M-9,-88 L13,-88 L12,-96 L-8,-96 Z', RED_D) + path('M-8,-96 L12,-96 L11,-98 L-7,-98 Z', BRASS); // pillbox cap
  // hands with the ticket roll and a torn stub
  s += stroke('M14,-44 C20,-42 24,-38 26,-34', RED, 6) + circle([26, -34], 3.4, SKIN) + path(`M24,-40 L34,-40 L34,-32 L24,-32 Z`, '#d8c9a0') + stroke('M26,-38 L32,-38 M26,-35 L32,-35', '#8a7a55', 0.8);
  s += stroke('M-16,-44 C-22,-42 -26,-38 -28,-34', RED, 6) + circle([-28, -34], 3.4, SKIN) + path(`M${f(-34 - tear)},-38 L${f(-26 - tear)},-38 L${f(-27 - tear)},-30 L${f(-35 - tear)},-30 Z`, '#d8c9a0');
  for (let i = 0; i < 3; i++) { const y = -20 + ((p.clock * 12 + i * 20) % 60); s += path(`M${f(-40 + i * 8)},${f(-y)} L${f(-34 + i * 8)},${f(-y - 1)} L${f(-35 + i * 8)},${f(-y + 4)} L${f(-41 + i * 8)},${f(-y + 5)} Z`, '#d8c9a0', ' fill-opacity="0.8"'); } // drifting tickets
  return s;
}

/** Pim, the clockmaker's apprentice: a small brass automaton with a key in its back, sitting. */
function pim(p) {
  const key = (p.clock * 90) % 360, breathe = Math.sin(p.clock * 1.2) * 1;
  let s = `<ellipse cx="0" cy="0" rx="16" ry="4" fill="rgba(3,5,10,0.4)"/>`;
  s += stroke('M-6,-14 L-14,-2 M6,-14 L12,-2', BRASS_D, 6) + stroke('M-6,-14 L-14,-2 M6,-14 L12,-2', BRASS, 3.5) + circle([-14, -2], 3, BRASS_D) + circle([12, -2], 3, BRASS_D); // legs folded out, sitting
  s += path(`M-13,${f(-10 + breathe)} C-16,-24 -12,-40 0,-42 C12,-40 16,-24 13,${f(-10 + breathe)} Z`, BRASS) + path(`M-13,${f(-10 + breathe)} C-16,-24 -12,-40 0,-42 C-4,-34 -5,-22 -4,${f(-10 + breathe)} Z`, BRASS_D); // round body
  s += stroke('M-9,-30 C-4,-33 4,-33 9,-30 M-10,-20 C-4,-23 4,-23 10,-20', darkened(BRASS, 0.4), 0.9); // plate seams
  s += circle([0, -26], 5, '#1a1f28') + circle([0, -26], 3.4, '#2f4a5a') + circle([-1, -27], 1.2, '#9fdcd2'); // a small glass gauge
  s += `<g transform="translate(-16,-28) rotate(${f(key)})">` + stroke('M-6,0 L6,0', BRASS_D, 3, 'butt') + circle([-6, 0], 3, BRASS_D) + circle([6, 0], 3, BRASS_D) + '</g>'; // the wind-up key turning
  s += path('M-9,-42 C-10,-54 -4,-60 0,-60 C4,-60 10,-54 9,-42 Z', BRASS_D) + path('M-7,-43 C-8,-53 -3,-57 0,-57 C3,-57 8,-53 7,-43 Z', '#1a1f28') + path('M-7,-43 C-8,-53 -3,-57 0,-57 C-1,-50 -1,-46 -1,-43 Z', '#101419'); // glass dome head
  s += `<path d="M-1,-46 C-3,-50 -2,-54 0,-55 C2,-54 3,-50 1,-46 Z" fill="${GLOW}" fill-opacity="${f(0.7 + Math.sin(p.clock * 5) * 0.2)}"/>`; // a small flame inside
  s += stroke('M10,-32 C16,-30 20,-26 22,-20', BRASS, 4) + circle([22, -20], 2.6, BRASS_D) + stroke('M-10,-32 C-16,-30 -18,-26 -16,-20', BRASS, 4) + circle([-16, -20], 2.6, BRASS_D); // arms
  return s;
}

/** The archivist: a tall, bent figure at a lectern under a shawl of pages, spectacles, a quill that never stops. */
function archivist(p) {
  const nod = p.speaking ? Math.sin(p.clock * 6) * 1.5 : Math.sin(p.clock * 0.8) * 0.8, quill = Math.sin(p.clock * 4) * 3;
  const ROBE = '#3a3326', ROBE_D = '#241f17', PAGE = '#e3dac3';
  let s = `<ellipse cx="0" cy="0" rx="22" ry="5" fill="rgba(3,5,10,0.4)"/>`;
  s += path('M-16,0 C-20,-20 -18,-46 -10,-62 L10,-64 C18,-46 20,-20 16,0 Z', ROBE) + path('M-16,0 C-20,-20 -18,-46 -10,-62 L-2,-62 C-8,-40 -8,-18 -6,0 Z', ROBE_D);
  for (let i = 0; i < 5; i++) s += `<path d="M${f(-14 + i * 6)},${f(-60 + (i % 2) * 3)} l5,1 l-1,9 l-5,-1 Z" fill="${PAGE}" fill-opacity="0.9"/>`;
  s += path(`M-5,-64 C-6,-76 -2,-84 ${f(3 + nod)},-84 C8,-83 11,-76 9,-64 C7,-61 -3,-61 -5,-64 Z`, SKIN) + path(`M-5,-64 C-6,-76 -2,-84 ${f(3 + nod)},-84 C0,-78 -1,-70 -1,-64 Z`, SKIN_D);
  s += stroke(`M-2,-76 C-2,-73 2,-73 2,-76 M4,-76 C4,-73 8,-73 8,-76 M2,-75 L4,-75`, INK, 0.9) + stroke(`M-4,-70 C0,-67 5,-67 8,-70`, darkened(SKIN_D, 0.3), 0.7);
  s += path(`M-7,-84 C-6,-92 4,-94 11,-88 L10,-84 Z`, '#8a8a90');
  s += path('M18,0 L34,0 L32,-40 L20,-40 Z', '#4a3a2a') + path('M12,-40 L42,-46 L44,-36 L14,-30 Z', '#5a4a3a') + path('M14,-41 L41,-47 L42,-44 L15,-38 Z', PAGE) + stroke('M18,-42 L36,-46 M18,-39 L34,-43', '#8a8070', 0.5);
  s += stroke(`M10,-56 C18,-54 24,-50 ${f(28 + quill)},-48`, ROBE, 5) + circle([28 + quill, -48], 3, SKIN) + stroke(`M${f(28 + quill)},-48 L${f(36 + quill)},-62`, PAGE, 1.6, 'butt');
  s += stroke('M-12,-52 C-18,-46 -20,-36 -16,-28', ROBE, 5) + circle([-16, -28], 3, SKIN);
  for (let i = 0; i < 3; i++) { const y = ((p.clock * 10 + i * 24) % 70); s += `<path d="M${f(-30 + i * 10)},${f(-90 + y)} l6,1 l-1,7 l-6,-1 Z" fill="${PAGE}" fill-opacity="0.7"/>`; }
  return s;
}

/** Nell, the lamp girl: small, a too-big coat, one lit lamp held in both hands, ash on her boots. */
function nell(p) {
  const flick = 0.7 + Math.sin(p.clock * 9) * 0.15 + Math.sin(p.clock * 23) * 0.08, nod = p.speaking ? Math.sin(p.clock * 6) * 1.5 : 0;
  const COAT = '#2c3a3c', COAT_D = '#1a2426';
  let s = `<ellipse cx="0" cy="0" rx="16" ry="4" fill="rgba(3,5,10,0.4)"/>`;
  s += stroke('M-5,-20 L-6,0 M5,-20 L6,0', INK, 7) + stroke('M-5,-20 L-6,0', '#2a2a30', 4) + stroke('M5,-20 L6,0', '#35353d', 4) + path('M-11,-2 L-1,-2 L-2,2 L-13,2 Z', '#5a5248') + path('M1,-2 L11,-2 L13,2 L1,2 Z', '#5a5248');
  s += path('M-13,-18 C-16,-32 -12,-46 -4,-50 L8,-50 C16,-46 18,-32 14,-18 Z', COAT) + path('M-13,-18 C-16,-32 -12,-46 -4,-50 L2,-50 C-3,-40 -4,-28 -3,-18 Z', COAT_D);
  for (let i = 0; i < 3; i++) s += circle([1, -42 + i * 9], 1.2, BRASS);
  s += path('M-5,-50 L7,-50 L6,-54 L-4,-54 Z', SKIN_D);
  s += path(`M-6,-54 C-7,-64 -2,-70 ${f(2 + nod)},-70 C7,-70 10,-64 8,-54 C6,-51 -4,-51 -6,-54 Z`, SKIN) + path(`M-6,-54 C-7,-64 -2,-70 ${f(2 + nod)},-70 C-1,-65 -2,-59 -2,-54 Z`, SKIN_D);
  s += path(`M-7,-66 C-5,-74 8,-75 10,-67 C6,-69 0,-69 -7,-66 Z`, '#3a2e24') + stroke('M-6,-64 C-8,-58 -8,-52 -7,-46', '#3a2e24', 2); // short hair, a braid
  s += stroke('M-2,-61 L0,-61 M4,-61 L6,-61', INK, 1) + stroke('M0,-56 C1,-55 3,-55 4,-56', darkened(SKIN_D, 0.3), 0.7);
  // the lamp held in both hands, lit
  s += stroke('M-12,-40 C-10,-34 -4,-30 2,-30', COAT, 5) + stroke('M14,-40 C12,-34 8,-30 4,-30', COAT, 5) + circle([2, -30], 3, SKIN) + circle([5, -30], 3, SKIN);
  s += stroke('M3,-28 L3,-22', '#5a4a3a', 1.2) + path('M-4,-22 L10,-22 L9,-6 L-3,-6 Z', '#2a2420') + path('M-2,-20 L8,-20 L7,-8 L-1,-8 Z', '#6a5a30');
  s += `<ellipse cx="3" cy="-14" rx="${f(2.2 * flick + 1)}" ry="${f(3.2 * flick + 1)}" fill="${GLOW}" fill-opacity="${f(0.85)}"/><circle cx="3" cy="-14" r="${f(14 + flick * 6)}" fill="${GLOW}" fill-opacity="0.08"/>`;
  return s;
}

const KINDS = { maren, teodor, usher, pim, archivist, nell }; // hesper and osk are added below
/** @returns {{body:string}} markup in local space (feet at y=0) */
export function soulParts(p = {}) {
  const draw = KINDS[p.kind] ?? maren;
  return { body: draw({ clock: p.clock ?? 0, speaking: !!p.speaking, nearby: !!p.nearby }) };
}
export const SOUL_KINDS = () => Object.keys(KINDS);

/** Hesper, the glasswright who grew the roots under glass: old, cutter's goggles pushed up, a basket of glass seedlings. */
function hesper(p) {
  const nod = p.speaking ? Math.sin(p.clock * 6) * 1.5 : 0, breath = Math.sin(p.clock * 1.6) * 0.6;
  const APRON = '#4b6b5c', APRON_D = '#2f4a3d', GLASS = '#8fd6c4';
  let s = `<ellipse cx="0" cy="0" rx="17" ry="4" fill="rgba(3,5,10,0.4)"/>`;
  s += stroke('M-6,-18 L-7,0 M4,-18 L5,0', INK, 7) + stroke('M-6,-18 L-7,0', '#2c2a2a', 4) + stroke('M4,-18 L5,0', '#3a3636', 4) + path('M-12,-2 L-2,-2 L-3,2 L-14,2 Z', '#4a4238') + path('M0,-2 L10,-2 L12,2 L0,2 Z', '#4a4238');
  s += path(`M-15,-16 C-18,-30 -14,-44 -6,-48 L8,-48 C16,-44 18,-30 15,-16 Z`, APRON) + path('M-15,-16 C-18,-30 -14,-44 -6,-48 L0,-48 C-5,-38 -6,-26 -5,-16 Z', APRON_D) + stroke('M-10,-30 C-6,-28 6,-28 10,-30', darkened(APRON, 0.3), 1);
  s += path('M-6,-48 L8,-48 L7,-52 L-5,-52 Z', SKIN_D);
  s += path(`M-7,-52 C-8,-62 -3,-68 ${f(1 + nod)},-68 C6,-68 9,-62 7,-52 C5,-49 -5,-49 -7,-52 Z`, SKIN) + path(`M-7,-52 C-8,-62 -3,-68 ${f(1 + nod)},-68 C-2,-63 -3,-57 -3,-52 Z`, SKIN_D);
  s += path('M-8,-64 C-6,-72 8,-73 10,-65 C4,-66 -2,-66 -8,-64 Z', '#d8d2c6') + stroke('M-8,-62 C-10,-56 -10,-50 -8,-44', '#d8d2c6', 2.2); // white hair tied back
  s += circle([-2, -70], 3.2, 'none') + stroke('M-5,-70 A3.2,3.2 0 1 0 1.4,-70 M3,-70 A3.2,3.2 0 1 0 9.4,-70', BRASS, 1.2) + circle([-2, -70], 2.2, GLASS) + circle([6, -70], 2.2, GLASS); // goggles pushed up
  s += stroke('M-3,-59 L-1,-59 M3,-59 L5,-59', INK, 1) + stroke('M-1,-54 C0,-53 2,-53 3,-54', darkened(SKIN_D, 0.3), 0.7);
  // the basket of glass seedlings on one arm; the other hand holds a cutter
  s += stroke('M-14,-40 C-14,-32 -10,-26 -4,-24', APRON, 5) + stroke('M14,-40 C16,-32 14,-26 10,-22', APRON, 5) + circle([-4, -24], 3, SKIN) + circle([10, -22], 3, SKIN);
  s += path('M-16,-24 L-2,-24 L-4,-10 L-14,-10 Z', '#6a5634') + stroke('M-14,-24 C-12,-32 -6,-32 -4,-24', '#6a5634', 1.4);
  for (let i = 0; i < 4; i++) s += stroke(`M${f(-13 + i * 3)},-24 C${f(-14 + i * 3)},${f(-30 - breath)} ${f(-12 + i * 3)},${f(-34 - breath)} ${f(-11 + i * 3)},-37`, GLASS, 1) + circle([-11 + i * 3, -37 - (i % 2)], 1.4, GLASS);
  s += stroke('M10,-22 L16,-16', '#9a9aa2', 1.5, 'butt') + circle([16, -16], 1.3, GLASS);
  return s;
}

/** Osk, the millwright of the frozen race: tall, a frost-stiff coat, a boat hook, frost in the beard. */
function osk(p) {
  const nod = p.speaking ? Math.sin(p.clock * 6) * 1.5 : 0, shiver = Math.sin(p.clock * 14) * 0.5;
  const COAT = '#3b4454', COAT_D = '#262c38', FROST = '#dff2ff';
  let s = `<ellipse cx="0" cy="0" rx="17" ry="4" fill="rgba(3,5,10,0.4)"/>`;
  s += stroke('M-5,-22 L-6,0 M5,-22 L6,0', INK, 8) + stroke('M-5,-22 L-6,0', '#2a2e36', 5) + stroke('M5,-22 L6,0', '#343a44', 5) + path('M-12,-2 L-1,-2 L-2,2 L-14,2 Z', '#3a342c') + path('M1,-2 L12,-2 L14,2 L1,2 Z', '#3a342c');
  s += path(`M${f(-14 + shiver)},-20 C-18,-36 -14,-54 -5,-58 L9,-58 C18,-54 20,-36 ${f(16 + shiver)},-20 Z`, COAT) + path(`M${f(-14 + shiver)},-20 C-18,-36 -14,-54 -5,-58 L1,-58 C-4,-48 -5,-32 -4,-20 Z`, COAT_D);
  s += stroke('M-12,-24 L14,-24 M-10,-34 L12,-34', FROST, 0.8) + stroke('M-14,-20 C-10,-18 10,-18 16,-20', FROST, 1.2); // frost on the hem and the seams
  s += path('M-6,-58 L10,-58 L9,-62 L-5,-62 Z', SKIN_D);
  s += path(`M-7,-62 C-8,-72 -3,-78 ${f(2 + nod)},-78 C7,-78 10,-72 8,-62 C6,-58 -4,-58 -7,-62 Z`, SKIN) + path(`M-7,-62 C-8,-72 -3,-78 ${f(2 + nod)},-78 C-2,-73 -3,-67 -3,-62 Z`, SKIN_D);
  s += path('M-8,-62 C-9,-54 -4,-48 2,-48 C8,-48 11,-54 9,-62 C6,-60 -4,-60 -8,-62 Z', '#c9c2b8') + stroke('M-5,-56 C-2,-52 4,-52 7,-56', FROST, 0.9); // the beard, frosted
  s += path('M-9,-76 C-7,-82 8,-83 10,-76 L10,-72 C4,-74 -4,-74 -9,-72 Z', '#2a2420') + stroke('M-9,-72 L10,-72', '#1a1612', 1.4); // a wool cap
  s += stroke('M-3,-69 L-1,-69 M3,-69 L5,-69', INK, 1.1);
  // the boat hook planted beside him, one hand on it
  s += stroke('M16,-70 L16,0', '#5a4a3a', 2.2, 'butt') + stroke('M16,-70 C16,-76 20,-78 24,-74', '#8a8a92', 2) + stroke('M14,-44 C14,-36 15,-30 16,-28', COAT, 5) + circle([16, -28], 3, SKIN);
  s += stroke('M-14,-44 C-18,-36 -16,-28 -10,-26', COAT, 5) + circle([-10, -26], 3, SKIN);
  return s;
}
KINDS.hesper = hesper; KINDS.osk = osk;
