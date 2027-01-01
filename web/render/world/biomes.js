// The eight region looks: one palette, one ground material and one set of background motifs
// per region. Every region is built from its own shapes (not a tint of shared pictures):
// the same dark-silhouette language everywhere, so the world and the characters agree.
import { f, rng, between, pick, rect, circle, ellipse, poly, line, pointedArch, roundArch, archFrame, spire, tower, gear, dome, range, shard, roots, icicles, chain, drape, chandelier, wheel, bookcase, nicheWall, lamp } from './shapes.js';

/** Palettes: sky (top, horizon, bottom), three silhouette depths, haze, ground and light colours. */
export const BIOMES = {
  cradle: { sky: ['#0b1320', '#2a405a', '#09101a'], far: '#1c2b3d', mid: '#142132', near: '#0d1622', haze: '#33506c',
    face: '#101924', line: '#1b2736', lip: '#2e4157', rim: '#a8dcf2', glow: '#bfe8ff', warm: '#ffe2a8', detail: '#9fd4ee', support: 'pillar', material: 'slate', edge: 'crystals' },
  crypts: { sky: ['#0d1017', '#232c3a', '#090b10'], far: '#1b222e', mid: '#141a24', near: '#0d1118', haze: '#2c3747',
    face: '#12161e', line: '#1d232d', lip: '#343d4a', rim: '#bcc6d0', glow: '#cfc6b1', warm: '#f0b25a', detail: '#cfc6b1', support: 'pillar', material: 'ash', edge: 'roots' },
  metropolis: { sky: ['#0c0a17', '#2a2142', '#07060d'], far: '#1c1731', mid: '#141027', near: '#0c0a17', haze: '#33294d',
    face: '#110e1c', line: '#1e1931', lip: '#2f2849', rim: '#c6b5ff', glow: '#b9a7ff', warm: '#ffc46b', detail: '#c6b5ff', support: 'strut', material: 'obsidian', edge: 'wet' },
  theatre: { sky: ['#11060e', '#321226', '#090307'], far: '#26111f', mid: '#1b0b16', near: '#12070f', haze: '#3d1a33',
    face: '#170b12', line: '#26141f', lip: '#4b2d1d', rim: '#e6b86c', glow: '#f2c46d', warm: '#f2c46d', detail: '#e6b86c', support: 'scaffold', material: 'planks', edge: 'gold', velvet: '#561530' },
  garden: { sky: ['#05120e', '#15382f', '#040a08'], far: '#10291f', mid: '#0b1f17', near: '#07150f', haze: '#1c4639',
    face: '#0c1611', line: '#15241b', lip: '#24402e', rim: '#93e4bc', glow: '#a8f0d4', warm: '#ffd27a', detail: '#6fbf8f', support: 'legs', material: 'soil', edge: 'moss' },
  library: { sky: ['#110c06', '#2e2213', '#0a0704'], far: '#251b10', mid: '#1c140b', near: '#130d07', haze: '#3c2c18',
    face: '#160f09', line: '#24190f', lip: '#3d2c19', rim: '#e2bb7c', glow: '#ffd58a', warm: '#ffd58a', detail: '#e8dcc0', support: 'chain', material: 'wood', edge: 'brass' },
  river: { sky: ['#0f1925', '#38506a', '#0a1119'], far: '#28394d', mid: '#1c2a3b', near: '#121d2a', haze: '#41597a',
    face: '#121a24', line: '#1d2734', lip: '#cfe0ec', rim: '#ffffff', glow: '#e8f6ff', warm: '#ffd9a0', detail: '#e8f6ff', support: 'pier', material: 'frost', edge: 'snow' },
  mirror: { sky: ['#05040b', '#1d1934', '#04030a'], far: '#15122b', mid: '#0e0c1f', near: '#08070f', haze: '#2c2650',
    face: '#0b0a12', line: '#17152a', lip: '#cfc8f2', rim: '#efeaff', glow: '#f4f0ff', warm: '#ffd76a', detail: '#bfb6e8', support: 'pillar', material: 'mirror', edge: 'mirror' },
  clockworks: { sky: ['#110d08', '#2c2113', '#0a0805'], far: '#231a10', mid: '#1a130b', near: '#110c06', haze: '#3b2d19',
    face: '#14100b', line: '#231a11', lip: '#3b2c19', rim: '#dcac5e', glow: '#ffc66b', warm: '#ffc66b', detail: '#b08a4a', support: 'brass', material: 'brass', edge: 'rivets' },
};
export const biomeOf = (theme) => BIOMES[theme] ?? BIOMES.clockworks;

/** Ground material as an SVG pattern (id mat-<theme>): face colour with the joints of that material. */
export function materialPattern(theme) {
  const B = biomeOf(theme), id = `mat-${theme}`;
  const L = (d, w = 1, op = 1) => `<path d="${d}" fill="none" stroke="${B.line}" stroke-width="${w}" stroke-opacity="${op}"/>`;
  switch (B.material) {
    case 'ash': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="96" height="56"><rect width="96" height="56" fill="${B.face}"/>${L('M2,4 Q2,2 6,2 H40 Q44,2 44,6 V24 Q44,27 40,27 H6 Q2,27 2,24 Z M50,3 Q50,1 54,1 H90 Q94,1 94,5 V23 Q94,27 90,27 H54 Q50,27 50,23 Z M-20,31 Q-20,29 -16,29 H22 Q26,29 26,33 V51 Q26,54 22,54 H-16 Z M30,31 Q30,29 34,29 H70 Q74,29 74,33 V51 Q74,54 70,54 H34 Q30,54 30,51 Z M78,31 Q78,29 82,29 H118 V54 H82 Q78,54 78,51 Z', 1.4)}</pattern>`;
    case 'obsidian': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="90" height="70"><rect width="90" height="70" fill="${B.face}"/>${L('M0,20 L34,4 L70,16 L90,8 M0,50 L28,36 L60,58 L90,44 M34,4 L28,36 M70,16 L60,58', 1.2)}<path d="M36,7 L66,17" stroke="${B.rim}" stroke-opacity="0.08" stroke-width="1"/></pattern>`;
    case 'planks': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="160" height="40"><rect width="160" height="40" fill="${B.face}"/>${L('M0,20 H160 M0,40 H160 M60,0 V20 M130,20 V40 M20,20 V40', 1.3)}${L('M8,8 Q30,6 52,9 M70,28 Q100,26 120,29', 0.8, 0.6)}</pattern>`;
    case 'soil': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="70" height="60"><rect width="70" height="60" fill="${B.face}"/>${[[8, 10, 3], [30, 22, 2], [52, 8, 2.5], [18, 42, 3.5], [44, 46, 2], [62, 30, 2.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${B.line}"/>`).join('')}${L('M0,28 Q20,24 36,30 T70,27', 1, 0.7)}</pattern>`;
    case 'wood': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="120" height="70"><rect width="120" height="70" fill="${B.face}"/>${L('M0,0 H120 V70 H0 Z M60,0 V70 M0,35 H120', 1.6)}${L('M6,10 Q20,14 30,10 T56,12 M66,48 Q80,44 92,49 T116,47', 0.8, 0.6)}</pattern>`;
    case 'frost': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="88" height="48"><rect width="88" height="48" fill="${B.face}"/>${L('M0,24 H88 M0,48 H88 M44,0 V24 M0,24 V48 M66,24 V48', 1.3)}${[[12, 8], [70, 14], [30, 34], [80, 40], [52, 6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="${B.lip}" fill-opacity="0.18"/>`).join('')}</pattern>`;
    case 'mirror': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="160" height="60"><rect width="160" height="60" fill="${B.face}"/><path d="M0,14 H70 M90,14 H150 M20,38 H120 M0,52 H40 M110,52 H160" stroke="${B.lip}" stroke-opacity="0.05" stroke-width="1"/></pattern>`;
    case 'brass': return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="96" height="48"><rect width="96" height="48" fill="${B.face}"/>${L('M0,24 H96 M0,48 H96 M48,0 V24 M24,24 V48 M72,24 V48', 1.3)}<rect x="56" y="4" width="30" height="16" fill="none" stroke="${B.detail}" stroke-opacity="0.22" stroke-width="1"/>${[[59, 7], [83, 7], [59, 17], [83, 17]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="${B.detail}" fill-opacity="0.35"/>`).join('')}</pattern>`;
    default: return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="80" height="40"><rect width="80" height="40" fill="${B.face}"/>${L('M0,20 H80 M0,40 H80 M40,0 V20 M0,20 V40 M20,20 V40 M60,20 V40', 1.2)}</pattern>`;
  }
}

/**
 * Background motifs for one parallax layer. `L` = { depth: 'far'|'mid'|'near', r, x0, x1, base, top, bottom };
 * returns a list of draw items {d, fill?, stroke?, sw?, op?, rule?} in that layer's coordinates.
 */
export function motifs(theme, L) {
  const B = biomeOf(theme), r = L.r, out = [];
  const add = (d, o) => { if (d) out.push({ d, ...o }); };
  const col = B[L.depth];
  const ground = rect(L.x0, L.base, L.x1 - L.x0, L.bottom - L.base);
  const span = (step, fn) => { for (let x = L.x0 + between(r, 0, step * 0.5); x < L.x1; x += step * between(r, 0.7, 1.3)) fn(x); };
  switch (theme) {
    case 'cradle': {
      if (L.depth === 'far') { let d = ground; span(120, (x) => { d += shard(r, x, L.base, between(r, 40, 90), between(r, 150, 380)); }); add(d, { fill: col }); }
      if (L.depth === 'mid') {
        let d = ground, glints = '';
        span(380, (x) => { const w = between(r, 260, 420), h = between(r, 220, 320), { shell, lines } = dome(x, L.base, w / 2, h, 7); d += ''; add(lines, { stroke: B.detail, sw: 2.2, op: 0.18 }); glints += shard(r, x + between(r, -60, 60), L.base, between(r, 30, 60), between(r, 120, 220)); });
        add(d, { fill: col }); add(glints, { fill: col }); add(glints, { stroke: B.detail, sw: 1, op: 0.25 });
      }
      if (L.depth === 'near') { let d = '', rt = ''; span(640, (x) => { d += rect(x, L.top, between(r, 40, 64), L.base - L.top + 40); rt += roots(r, x + 20, L.top, between(r, 160, 320), 4); }); add(d, { fill: col }); add(rt, { stroke: B.glow, sw: 2.2, op: 0.16 }); }
      break;
    }
    case 'crypts': {
      if (L.depth === 'far') {
        let d = ground, windows = '';
        span(260, (x) => { const w = between(r, 50, 90), h = between(r, 200, 380); d += spire(x, L.base, w, h) + rect(x - w * 1.4, L.base - h * 0.35, w * 2.8, h * 0.35); if (r() < 0.5) windows += circle(x, L.base - h * 0.42, w * 0.22); });
        add(d, { fill: col }); add(windows, { fill: B.haze, op: 0.8 });
      }
      if (L.depth === 'mid') {
        const { wall, holes } = nicheWall(r, L.x0, L.x1, L.base, between(r, 230, 290), L.bottom);
        add(wall, { fill: col, rule: 'evenodd' });
        let backs = '', flames = '';
        for (const [x, y, w] of holes) { backs += roundArch(x, y, w, w * 1.3); if (r() < 0.22) flames += ellipse(x, y - w * 0.35, 1.8, 3.2); }
        add(backs, { fill: '#07090c', op: 0.85 }); add(flames, { fill: B.warm, op: 0.9 });
      }
      if (L.depth === 'near') { let d = '', rt = ''; span(700, (x) => { const w = between(r, 60, 90); d += rect(x, L.top, w, L.base - L.top + 60) + rect(x - 10, L.base - 30, w + 20, 30) + rect(x - 8, L.top + 120, w + 16, 18); rt += roots(r, x + w / 2, L.top + 130, between(r, 200, 420), 5); }); add(d, { fill: col }); add(rt, { stroke: B.glow, sw: 2.4, op: 0.14 }); }
      break;
    }
    case 'metropolis': {
      if (L.depth === 'far') { let d = ground, win = ''; span(90, (x) => { const t = tower(r, x, L.base, between(r, 40, 80), between(r, 160, 420), 0.18); d += t.body; win += t.windows; }); add(d, { fill: col }); add(win, { fill: B.warm, op: 0.55 }); }
      if (L.depth === 'mid') {
        let d = ground, win = '', rails = '';
        span(300, (x) => { const t = tower(r, x, L.base, between(r, 70, 120), between(r, 200, 340), 0.25); d += t.body; win += t.windows; });
        span(900, (x) => { const y = L.base - between(r, 140, 220), w = between(r, 260, 420); d += rect(x, y, w, 14) + `M${f(x)},${f(y + 14)}Q${f(x + w / 2)},${f(y + 80)} ${f(x + w)},${f(y + 14)}V${f(y + 22)}Q${f(x + w / 2)},${f(y + 92)} ${f(x)},${f(y + 22)}Z`; for (let i = 0; i < w; i += 18) rails += line(x + i, y, x + i, y - 16); rails += line(x, y - 16, x + w, y - 16); });
        add(d, { fill: col }); add(win, { fill: B.warm, op: 0.7 }); add(rails, { stroke: col, sw: 2 });
      }
      if (L.depth === 'near') {
        let d = '', glass = '', rain = '';
        span(560, (x) => { d += rect(x - 3, L.base - 230, 6, 230 + 60) + rect(x - 14, L.base - 236, 28, 8); glass += ellipse(x, L.base - 248, 9, 12); });
        span(260, (x) => { const y = L.base - between(r, 260, 420), w = between(r, 40, 70); d += `M${f(x - w / 2)},${f(y)}Q${f(x)},${f(y - w * 0.55)} ${f(x + w / 2)},${f(y)}Z` + line(x, y, x, y + 46); });
        for (let i = 0; i < (L.x1 - L.x0) / 9; i++) { const x = L.x0 + r() * (L.x1 - L.x0), y = L.top + r() * (L.base - L.top); rain += line(x, y, x - 6, y + 26); }
        add(d, { fill: col }); add(d, { stroke: col, sw: 2 }); add(glass, { fill: B.warm, op: 0.75 }); add(rain, { stroke: B.glow, sw: 1, op: 0.12 });
      }
      break;
    }
    case 'theatre': {
      if (L.depth === 'far') {
        let d = ground, seats = '';
        for (let tier = 0; tier < 4; tier++) { const y = L.base - 90 - tier * 80; d += `M${f(L.x0)},${f(y)}H${f(L.x1)}V${f(y + 22)}H${f(L.x0)}Z`; span(46, (x) => { seats += ellipse(x, y - 8, 9, 7); }); }
        add(d, { fill: col }); add(seats, { fill: col, op: 0.9 }); add(seats, { stroke: B.warm, sw: 0.8, op: 0.12 });
      }
      if (L.depth === 'mid') {
        let curtains = '', folds = '', ch = '', cr = '', fl = '';
        span(520, (x) => { const w = between(r, 140, 220), { edge, lines } = drape(r, x, L.top, w, L.base - L.top - between(r, 60, 160)); curtains += edge; folds += lines; });
        span(700, (x) => { const c = chandelier(x, L.top + between(r, 120, 200), between(r, 46, 70)); ch += c.stroke; cr += c.crystals; fl += c.flames; });
        add(rect(L.x0, L.base, L.x1 - L.x0, L.bottom - L.base), { fill: col });
        add(curtains, { fill: B.velvet, op: 0.55 }); add(folds, { stroke: '#2a0716', sw: 3, op: 0.6 }); add(ch, { stroke: B.warm, sw: 1.4, op: 0.35 }); add(cr, { fill: B.glow, op: 0.35 }); add(fl, { fill: B.warm, op: 0.9 });
      }
      if (L.depth === 'near') { let d = ''; span(820, (x) => { const w = between(r, 70, 100); d += rect(x, L.top, w, L.base - L.top + 60) + rect(x - 12, L.top + 80, w + 24, 22) + rect(x - 12, L.base - 26, w + 24, 26); }); add(d, { fill: col }); add(d, { stroke: B.rim, sw: 1, op: 0.1 }); }
      break;
    }
    case 'garden': {
      if (L.depth === 'far') {
        let d = ground, ribs = '';
        add(circle(L.x0 + (L.x1 - L.x0) * 0.35, L.base - 330, 46), { fill: B.glow, op: 0.12 });
        span(420, (x) => { const { shell, lines } = dome(x, L.base, between(r, 150, 230), between(r, 160, 260), 8); d += shell; ribs += lines; });
        add(d, { fill: col, op: 0.85 }); add(ribs, { stroke: B.glow, sw: 1.6, op: 0.14 });
      }
      if (L.depth === 'mid') {
        let d = ground, frames = '', leaves = '', blooms = '';
        span(340, (x) => { const h = between(r, 200, 330), w = between(r, 120, 200); frames += roundArch(x, L.base, w, h) + roundArch(x, L.base, w - 16, h - 8) + line(x, L.base - h, x, L.base) + line(x - w / 2, L.base - h * 0.45, x + w / 2, L.base - h * 0.45); });
        span(160, (x) => { const h = between(r, 60, 180); leaves += `M${f(x)},${f(L.base)}Q${f(x - between(r, 20, 60))},${f(L.base - h * 0.6)} ${f(x + between(r, -10, 10))},${f(L.base - h)}Q${f(x + between(r, 20, 60))},${f(L.base - h * 0.5)} ${f(x)},${f(L.base)}Z`; if (r() < 0.4) blooms += shard(r, x + between(r, -20, 20), L.base, 10, between(r, 20, 50)); });
        add(d, { fill: col }); add(frames, { stroke: B.detail, sw: 2.4, op: 0.22, rule: 'evenodd' }); add(leaves, { fill: col }); add(blooms, { fill: B.glow, op: 0.35 });
      }
      if (L.depth === 'near') { let vines = '', pots = ''; span(300, (x) => { vines += roots(r, x, L.top, between(r, 180, 360), 3); if (r() < 0.5) pots += ellipse(x, L.top + between(r, 140, 260), 14, 10); }); add(vines, { stroke: col, sw: 4 }); add(vines, { stroke: B.detail, sw: 1, op: 0.18 }); add(pots, { fill: col }); }
      break;
    }
    case 'library': {
      if (L.depth === 'far') { let d = ground, sp = ''; span(150, (x) => { const w = between(r, 70, 130), h = between(r, 260, 480); d += rect(x, L.base - h, w, h); for (let y = L.base - h + 22; y < L.base - 10; y += 30) sp += rect(x + 5, y, w - 10, 2); }); add(d, { fill: col }); add(sp, { fill: B.haze, op: 0.5 }); }
      if (L.depth === 'mid') {
        let carcass = '', boards = '', s0 = '', s1 = '', s2 = '', ch = '', pages = '';
        add(rect(L.x0, L.base, L.x1 - L.x0, L.bottom - L.base), { fill: col });
        span(420, (x) => { const w = between(r, 110, 170), h = between(r, 120, 200), top = L.top + between(r, 40, 140); const b = bookcase(r, x, top + h, w, h, 30); carcass += b.carcass; boards += b.boards; [s0, s1, s2] = [s0 + b.spines[0], s1 + b.spines[1], s2 + b.spines[2]]; ch += chain(x + 10, L.top - 200, top, 10) + chain(x + w - 10, L.top - 200, top, 10); });
        span(380, (x) => { const w = between(r, 100, 150), h = between(r, 200, 300); const b = bookcase(r, x, L.base, w, h, 32); carcass += b.carcass; boards += b.boards; [s0, s1, s2] = [s0 + b.spines[0], s1 + b.spines[1], s2 + b.spines[2]]; });
        for (let i = 0; i < (L.x1 - L.x0) / 160; i++) { const x = L.x0 + r() * (L.x1 - L.x0), y = L.top + r() * (L.base - L.top), a = between(r, -0.6, 0.6); pages += poly([[x, y], [x + 12 * Math.cos(a), y + 12 * Math.sin(a)], [x + 12 * Math.cos(a) - 8 * Math.sin(a), y + 12 * Math.sin(a) + 8 * Math.cos(a)], [x - 8 * Math.sin(a), y + 8 * Math.cos(a)]]); }
        add(carcass, { fill: col }); add(boards, { fill: '#0a0704' }); add(s0, { fill: '#4a2a1c', op: 0.7 }); add(s1, { fill: '#2b3a2c', op: 0.7 }); add(s2, { fill: '#5a4626', op: 0.7 }); add(ch, { fill: col }); add(pages, { fill: B.detail, op: 0.22 });
      }
      if (L.depth === 'near') { let d = '', lamps = ''; span(520, (x) => { d += chain(x, L.top - 100, L.top + between(r, 150, 300), 11); }); span(900, (x) => { const lp = lamp(x, L.top - 100, L.top + between(r, 200, 300)); d += lp.chain + lp.body; lamps += lp.flame; }); add(d, { fill: col }); add(lamps, { fill: B.warm, op: 0.9 }); }
      break;
    }
    case 'river': {
      if (L.depth === 'far') { const m = range(r, L.x0, L.x1, L.base, 300, L.bottom, 90); add(m, { fill: col }); let snow = ''; span(200, (x) => { snow += poly([[x - 30, L.base - 200], [x, L.base - 260], [x + 34, L.base - 196], [x + 10, L.base - 210]]); }); add(snow, { fill: B.glow, op: 0.12 }); }
      if (L.depth === 'mid') {
        let d = ground, st = '', pad = '', ice = '';
        span(900, (x) => { const R = between(r, 90, 140), cy = L.base - R - 20, w = wheel(x, cy, R, 8); st += w.stroke; pad += w.paddles; d += rect(x + R + 10, L.base - 240, 180, 240) + poly([[x + R, L.base - 240], [x + R + 100, L.base - 330], [x + R + 200, L.base - 240]]); ice += icicles(r, x + R + 10, x + R + 190, L.base - 240, 40); });
        add(d, { fill: col }); add(st, { stroke: col, sw: 7 }); add(st, { stroke: B.glow, sw: 1, op: 0.12 }); add(pad, { fill: col }); add(ice, { fill: B.glow, op: 0.35 });
      }
      if (L.depth === 'near') { let ice = '', reeds = ''; ice += rect(L.x0, L.top, L.x1 - L.x0, 30) + icicles(r, L.x0, L.x1, L.top + 30, 70); span(120, (x) => { reeds += line(x, L.base + 20, x + between(r, -8, 8), L.base - between(r, 40, 110)); }); add(ice, { fill: col }); add(icicles(r, L.x0, L.x1, L.top + 30, 70), { fill: B.glow, op: 0.1 }); add(reeds, { stroke: col, sw: 3 }); }
      break;
    }
    case 'mirror': {
      if (L.depth === 'far') {
        // the sky split by white cracks: a wide faint glow and a thin bright core for each branch
        let cracks = '';
        for (let x = L.x0 + between(r, 80, 200); x < L.x1; x += between(r, 360, 620)) {
          let cx = x, cy = L.top + 40; const end = L.base - between(r, 160, 300);
          cracks += `M${f(cx)},${f(cy)}`;
          while (cy < end) { cx += between(r, -28, 28); cy += between(r, 18, 40); cracks += `L${f(cx)},${f(cy)}`; if (r() < 0.3) { const bx = cx + between(r, -60, 60), by = cy + between(r, 30, 70); cracks += `M${f(cx)},${f(cy)}L${f(bx)},${f(by)}M${f(cx)},${f(cy)}`; } }
        }
        add(cracks, { stroke: B.glow, sw: 9, op: 0.08 }); add(cracks, { stroke: B.glow, sw: 2.2, op: 0.55 });
        let d = ground; span(140, (x) => { d += spire(x, L.base, between(r, 26, 54), between(r, 160, 330)); });
        add(d, { fill: col });
      }
      if (L.depth === 'mid') {
        let d = ground, win = '';
        span(520, (x) => { const w = between(r, 180, 260), h = between(r, 260, 360); d += rect(x - w / 2, L.base - h, w, h) + poly([[x - w / 2, L.base - h], [x, L.base - h - w * 0.45], [x + w / 2, L.base - h]]); for (let i = -1; i <= 1; i++) win += pointedArch(x + i * w * 0.3, L.base - h * 0.25, w * 0.13, h * 0.5); });
        add(d, { fill: col }); add(win, { fill: B.glow, op: 0.07 });
      }
      if (L.depth === 'near') {
        let d = '', weights = '', shards = '';
        span(420, (x) => { const y = L.top + between(r, 160, 360); d += chain(x, L.top - 200, y, 11); weights += poly([[x, y], [x + 7, y + 12], [x, y + 30], [x - 7, y + 12]]); });
        span(300, (x) => { shards += shard(r, x, L.top + between(r, 260, 520), between(r, 10, 22), between(r, 30, 70)); });
        add(d, { fill: col }); add(weights, { fill: col }); add(weights, { stroke: B.warm, sw: 1, op: 0.25 }); add(shards, { fill: B.glow, op: 0.06 });
      }
      break;
    }
    default: { // clockworks
      if (L.depth === 'far') {
        let d = ground, gears = '';
        span(380, (x) => { const t = tower(r, x, L.base, between(r, 70, 110), between(r, 240, 420), 0); d += t.body + circle(x, L.base - between(r, 260, 340), between(r, 26, 40)); });
        span(520, (x) => { gears += gear(x, L.base - between(r, 120, 320), between(r, 60, 140), 14); });
        add(d, { fill: col }); add(gears, { fill: col, rule: 'evenodd' }); add(gears, { stroke: B.glow, sw: 1, op: 0.08 });
      }
      if (L.depth === 'mid') {
        let d = ground, rods = '', bobs = '', pipes = '';
        span(460, (x) => { const len = between(r, 220, 360), a = between(r, -0.3, 0.3), bx = x + Math.sin(a) * len, by = L.top + 60 + Math.cos(a) * len; rods += line(x, L.top + 40, bx, by); bobs += circle(bx, by, between(r, 22, 34)); });
        span(300, (x) => { pipes += rect(x, L.top, between(r, 14, 22), L.base - L.top); });
        span(600, (x) => { d += gear(x, L.base - between(r, 40, 160), between(r, 80, 150), 16); });
        add(d, { fill: col, rule: 'evenodd' }); add(pipes, { fill: col }); add(rods, { stroke: col, sw: 6 }); add(bobs, { fill: col }); add(bobs, { stroke: B.detail, sw: 1.2, op: 0.25 });
      }
      if (L.depth === 'near') { let d = ''; span(560, (x) => { d += chain(x, L.top - 100, L.top + between(r, 200, 420), 12); }); span(900, (x) => { d += gear(x, L.top + between(r, 40, 140), between(r, 60, 110), 12); }); add(d, { fill: col, rule: 'evenodd' }); }
    }
  }
  return out;
}
