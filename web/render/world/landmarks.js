// Landmarks (the regions' architecture entries) and the boss arenas' set pieces, drawn in each
// region's own style. Landmarks stand on the floor at (a.x, a.y); kinds keep their old meaning:
// 0 grand gate, 1 arch, 2 arcade, 3 arch with an ornament, 4 a great ornament, 5 a hanging lamp.
import { biomeOf } from './biomes.js';
import { f, rng, between, rect, circle, ellipse, poly, line, archFrame, roundArch, pointedArch, roots, icicles, chain, drape, chandelier, dome, shard, bookcase, lamp } from './shapes.js';

const STYLE = { cradle: 'pointed', crypts: 'pointed', metropolis: 'pointed', theatre: 'stage', garden: 'iron', library: 'books', river: 'pointed', clockworks: 'round', mirror: 'pointed' };

function ornament(B, theme, cx, cy, R, r) {
  if (theme === 'clockworks') {
    let ticks = ''; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ticks += line(cx + Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.82, cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95); }
    return `<path d="${circle(cx, cy, R)}" fill="#0e0a06"/><path d="${circle(cx, cy, R) + circle(cx, cy, R * 0.97)}" fill="${B.detail}" fill-opacity="0.35" fill-rule="evenodd"/><path d="${ticks}" stroke="${B.rim}" stroke-opacity="0.45" stroke-width="${f(Math.max(1.5, R * 0.03))}"/><path d="${line(cx, cy, cx + R * 0.1, cy - R * 0.62) + line(cx, cy, cx + R * 0.5, cy + R * 0.2)}" stroke="${B.rim}" stroke-opacity="0.55" stroke-width="${f(Math.max(2, R * 0.04))}" stroke-linecap="round"/>`;
  }
  if (theme === 'metropolis') return `<path d="${circle(cx, cy, R)}" fill="#0a0812"/><path d="${rect(cx - R * 0.3, cy - R * 0.6, R * 0.6, R * 1.2)}" fill="${B.warm}" fill-opacity="0.35"/>`;
  if (theme === 'library') return `<path d="${circle(cx, cy, R)}" fill="#0c0805"/><path d="${circle(cx, cy, R * 0.8)}" fill="${B.warm}" fill-opacity="0.12"/><path d="${line(cx - R * 0.8, cy, cx + R * 0.8, cy) + line(cx, cy - R * 0.8, cx, cy + R * 0.8)}" stroke="#0c0805" stroke-width="${f(R * 0.08)}"/>`;
  // a rose window: petals of pale light
  let tracery = circle(cx, cy, R * 0.92) + circle(cx, cy, R * 0.3);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; tracery += circle(cx + Math.cos(a) * R * 0.6, cy + Math.sin(a) * R * 0.6, R * 0.26) + line(cx + Math.cos(a) * R * 0.3, cy + Math.sin(a) * R * 0.3, cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92); }
  return `<path d="${circle(cx, cy, R)}" fill="#07090d"/><path d="${circle(cx, cy, R * 0.92)}" fill="${B.glow}" fill-opacity="0.06"/><path d="${tracery}" fill="none" stroke="${B.glow}" stroke-opacity="0.22" stroke-width="${f(Math.max(1.5, R * 0.025))}"/>`;
}

/** The frame of one arch in the region's style. */
function frame(B, theme, cx, w, h, t, r) {
  const st = STYLE[theme] ?? 'pointed', fill = B.near, rim = `stroke="${B.rim}" stroke-opacity="0.16" stroke-width="1.5"`;
  if (st === 'stage') {
    const d = rect(cx - w / 2, -h, t, h) + rect(cx + w / 2 - t, -h, t, h) + rect(cx - w / 2 - 10, -h - 30, w + 20, 34);
    const { edge, lines } = drape(r, cx - w / 2 + t, -h + 4, w * 0.22, h * 0.86), right = drape(r, cx + w / 2 - t - w * 0.22, -h + 4, w * 0.22, h * 0.86);
    return `<path d="${edge + right.edge}" fill="${B.velvet}" fill-opacity="0.7"/><path d="${lines + right.lines}" stroke="#2a0716" stroke-width="3" fill="none"/><path d="${d}" fill="${fill}"/><path d="${rect(cx - w / 2 - 10, -h - 30, w + 20, 4)}" fill="${B.rim}" fill-opacity="0.45"/>`;
  }
  if (st === 'iron') return `<path d="${archFrame(cx, 0, w, h, t * 0.35, true)}" fill="${fill}" fill-rule="evenodd"/><path d="${roundArch(cx, 0, w - t * 0.7, h - t * 0.35)}" fill="${B.glow}" fill-opacity="0.05"/><path d="${line(cx, -h + t * 0.35, cx, 0) + line(cx - w / 2, -h * 0.5, cx + w / 2, -h * 0.5)}" stroke="${fill}" stroke-width="5"/><path d="${roots(r, cx - w * 0.3, -h * 0.82, h * 0.5, 3) + roots(r, cx + w * 0.32, -h * 0.75, h * 0.45, 3)}" fill="none" stroke="${B.detail}" stroke-width="2" stroke-opacity="0.35"/>`;
  if (st === 'books') {
    const L = bookcase(r, cx - w / 2, 0, t * 1.6, h * 0.82, 30), R = bookcase(r, cx + w / 2 - t * 1.6, 0, t * 1.6, h * 0.82, 30);
    return `<path d="${archFrame(cx, 0, w, h, t, false)}" fill="${fill}" fill-rule="evenodd"/><path d="${L.carcass + R.carcass}" fill="#170e07"/><path d="${L.spines[0] + R.spines[0]}" fill="#5a2e1c" fill-opacity="0.7"/><path d="${L.spines[1] + R.spines[1]}" fill="#2f4030" fill-opacity="0.7"/><path d="${L.spines[2] + R.spines[2]}" fill="#6a5430" fill-opacity="0.7"/><path d="${L.boards + R.boards}" fill="#0a0604"/>`;
  }
  let s = `<path d="${archFrame(cx, 0, w, h, t, st === 'round')}" fill="${fill}" fill-rule="evenodd"/><path d="${(st === 'round' ? roundArch : pointedArch)(cx, 0, w, h)}" fill="none" ${rim}/>`;
  if (theme === 'crypts') s += `<path d="${roots(r, cx - w * 0.38, -h * 0.7, h * 0.6, 4) + roots(r, cx + w * 0.36, -h * 0.66, h * 0.55, 4)}" fill="none" stroke="${B.glow}" stroke-width="2.2" stroke-opacity="0.16"/>`;
  if (theme === 'cradle') s += `<path d="${shard(r, cx - w / 2 + 6, 0, 30, h * 0.5) + shard(r, cx + w / 2 - 6, 0, 26, h * 0.42)}" fill="${B.glow}" fill-opacity="0.1"/>`;
  if (theme === 'river') { const l = cx - w / 2, rr = cx + w / 2, spring = -h + w * 0.55, apex = -h; s += `<path d="M${f(l)},${f(spring)}Q${f(l)},${f(apex + w * 0.1)} ${f(cx)},${f(apex)}Q${f(rr)},${f(apex + w * 0.1)} ${f(rr)},${f(spring)}" fill="none" stroke="${B.lip}" stroke-width="5" stroke-opacity="0.55" stroke-linecap="round"/>`; }
  if (theme === 'metropolis') { let wnd = ''; for (let y = -h * 0.5; y < -20; y += 34) wnd += rect(cx - w / 2 + t * 0.35, y, 5, 9) + rect(cx + w / 2 - t * 0.35 - 5, y + 12, 5, 9); s += `<path d="${wnd}" fill="${B.warm}" fill-opacity="0.45"/>`; }
  return s;
}

/** Parallax of the background-architecture layer: a little slower than the playfield. */
export const ARCH_P = 0.88;

/**
 * One architecture entry. Standing kinds (0-4) are drawn into the background-architecture layer: placed
 * so that they sit exactly on their spot when the camera stands there, their columns reaching down into
 * the haze (so they never float over a pit or sink into a ledge). A hanging lamp (kind 5) stays in the
 * world and hangs from the ceiling above it (`ceiling` = that y), or from far above when there is none.
 */
export function landmarkArt(theme, a, place = null, ceiling = -900) {
  const B = biomeOf(theme), r = rng(Math.round(a.x * 13 + a.y * 7 + a.kind));
  const hang = (x, y) => { const lp = lamp(x, ceiling - a.y, y); return `<path d="${lp.chain + lp.body}" fill="${B.near}"/><path d="${lp.flame}" fill="${B.warm}" fill-opacity="0.9"/>`; };
  const roots = (spans) => { // columns from the base down into the haze
    const id = `root-${a.name}`; let d = '';
    for (const [x, w] of spans) d += rect(x, -2, w, 420);
    return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="420"><stop offset="0" stop-color="${B.haze}" stop-opacity="0"/><stop offset="1" stop-color="${B.haze}" stop-opacity="0.9"/></linearGradient></defs><path d="${d}" fill="${B.near}"/><path d="${d}" fill="url(#${id})"/>`;
  };
  let s = '';
  switch (a.kind) {
    case 0: s = roots([[80 - 260, 50], [80 + 210, 50]]) + frame(B, a.theme ?? theme, 80, 520, 470, 50, r); break;
    case 1: s = roots([[50 - 300, 54], [50 + 246, 54]]) + frame(B, theme, 50, 600, 480, 54, r); break;
    case 2: s = roots([[-377, 34], [-127, 70], [272, 74], [412, 32]]) + frame(B, theme, -235, 285, 362, 34, r) + frame(B, theme, 42, 355, 435, 40, r) + frame(B, theme, 313, 266, 345, 32, r); break;
    case 3: s = roots([[-195, 44], [151, 44]]) + frame(B, theme, 0, 390, 405, 44, r) + ornament(B, theme, 0, -190, 92, r); break;
    case 4: s = roots([[-270, 540]]) + `<path d="${pointedArch(0, 0, 560, 560)}" fill="${B.near}"/>` + ornament(B, theme, 0, -215, 240, r); break; // the great window sits in a gable wall
    case 5: s = hang(0, -130); break;
  }
  const [x, y] = place ?? [a.x, a.y];
  return `<g transform="translate(${f(x)},${f(y)})" data-landmark="${a.kind}">${s}</g>`;
}

/** The arena wakes when its fight begins: a glow drawn over the set piece, shown by the renderer with an opacity. */
export function arenaGlow(theme, boss, data) {
  if (!boss) return '';
  const B = biomeOf(theme), type = boss.type ?? 'bellknight', L = boss.arenaLeft, R = boss.arenaRight, F = boss.floorTop, r = rng(L + R);
  const grad = (id, color, a = 0.38) => `<defs><radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${a}"/><stop offset="0.6" stop-color="${color}" stop-opacity="${a * 0.25}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>`;
  let s = '';
  if (type === 'bellknight') {
    const beamY = (boss.hangY ?? boss.y ?? F - 200) - 330, cx = boss.x ?? (L + R) / 2, bt = beamY + 6;
    const bell = `M${f(cx - 54)},${f(bt + 30)}Q${f(cx - 60)},${f(bt + 150)} ${f(cx - 128)},${f(bt + 214)}H${f(cx + 128)}Q${f(cx + 60)},${f(bt + 150)} ${f(cx + 54)},${f(bt + 30)}Q${f(cx)},${f(bt - 6)} ${f(cx - 54)},${f(bt + 30)}Z`;
    s += grad('ag-bell', '#ff6a3a') + `<ellipse cx="${f(cx)}" cy="${f(bt + 130)}" rx="240" ry="190" fill="url(#ag-bell)"/><path d="${bell}" fill="none" stroke="#ff8a5a" stroke-opacity="0.6" stroke-width="2.5"/>`;
  } else if (type === 'valerian') {
    const h = F - 560;
    s += grad('ag-stage', B.warm, 0.32);
    for (const x of [L + (R - L) * 0.33, L + (R - L) * 0.66]) s += `<ellipse cx="${f(x)}" cy="${f(h + 135)}" rx="120" ry="90" fill="url(#ag-stage)"/>`;
    s += `<ellipse cx="${f(boss.x ?? R - 140)}" cy="${f((boss.daisTop ?? F) - 140)}" rx="190" ry="230" fill="url(#ag-stage)"/>`;
  } else if (type === 'motherweaver') {
    const cx = (L + R) / 2, rx = (R - L) / 2, apex = boss.roofY ?? 150;
    let webs = ''; for (let i = 0; i < 7; i++) { const a = Math.PI * (0.12 + i * 0.13); webs += `M${f(cx)},${f(apex)}Q${f(cx + Math.cos(a) * rx * 0.4)},${f(apex + 160)} ${f(cx + Math.cos(a) * rx * 0.9)},${f(F - Math.sin(a) * 220)}`; }
    s += grad('ag-dome', '#d8fff0', 0.22) + `<ellipse cx="${f(cx)}" cy="${f(apex + 170)}" rx="${f(rx * 0.85)}" ry="280" fill="url(#ag-dome)"/><path d="${webs}" fill="none" stroke="#f4f0ff" stroke-opacity="0.38" stroke-width="1.4"/>`;
  } else if (type === 'vessel') {
    const cx = (L + R) / 2, R0 = 260, cy = F - 330;
    let cracks = ''; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; let x = cx, y = cy; cracks += `M${f(x)},${f(y)}`; for (let k = 1; k <= 4; k++) { x = cx + Math.cos(a + between(r, -0.15, 0.15)) * R0 * (k / 4); y = cy + Math.sin(a + between(r, -0.15, 0.15)) * R0 * (k / 4); cracks += `L${f(x)},${f(y)}`; } }
    s += grad('ag-mirror', '#e8e2ff', 0.22) + `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(R0 * 1.3)}" ry="${f(R0 * 1.3)}" fill="url(#ag-mirror)"/><path d="${cracks}" fill="none" stroke="#f4f0ff" stroke-opacity="0.75" stroke-width="1.6"/>`;
  } else if (type === 'clockmaker') {
    const cx = (L + R) / 2;
    s += grad('ag-obs', '#9fc4ff', 0.3) + `<path d="${rect(cx - 70, F - 560, 140, 330)}" fill="#6f8fd0" fill-opacity="0.28"/><ellipse cx="${f(boss.x ?? cx)}" cy="${f(F - 190)}" rx="280" ry="240" fill="url(#ag-obs)"/>`;
  }
  return `<g data-arena-glow="${type}">${s}</g>`;
}

/** Where an arena's pillars stand: clear of the walls beside them, on the floor that is really under them. */
export function arenaPillars(type, boss, solids = []) {
  const L = boss.arenaLeft, R = boss.arenaRight, F = boss.floorTop;
  const spec = type === 'bellknight' ? [[L - 30, 80], [R + 30, 80]] : type === 'valerian' ? [[L - 40, 70], [R + 40, 70]] : type === 'clockmaker' ? [[L + 20, 70], [R - 20, 70]] : [];
  return spec.map(([x0, w]) => {
    let x = x0;
    for (const p of solids) if (['endwall', 'wall'].includes(p.role) && Math.min(p.r, x + w / 2 + 14) - Math.max(p.l, x - w / 2 - 14) > 0) x = x < (p.l + p.r) / 2 ? p.l - w / 2 - 16 : p.r + w / 2 + 16;
    const base = solids.filter((p) => !['glass', 'ice', 'water', 'endwall', 'wall', 'offstage'].includes(p.role) && Math.min(p.r, x + w / 2) - Math.max(p.l, x - w / 2) > 0 && p.t >= F - 220 && p.t <= F + 220).reduce((m, p) => Math.min(m, p.t), F);
    return { x, w, base };
  });
}

/** The set piece behind a boss arena, in world coordinates. */
export function arenaArt(theme, boss, data, solids = []) {
  if (!boss) return '';
  const B = biomeOf(theme), r = rng(boss.arenaLeft + boss.arenaRight), L = boss.arenaLeft, R = boss.arenaRight, F = boss.floorTop, top = (data.camera?.limitTop ?? -500) - 200;
  const pillar = ({ x, w, base }) => {
    return `<path d="${rect(x - w / 2, top, w, base - top) + rect(x - w / 2 - 14, base - 34, w + 28, 34) + rect(x - w / 2 - 10, base - 420, w + 20, 22)}" fill="${B.near}"/><path d="${line(x + w / 2, top, x + w / 2, base - 34)}" stroke="${B.rim}" stroke-opacity="0.14" stroke-width="1.5"/>`;
  };
  const type = boss.type ?? 'bellknight';
  let s = '';
  if (type === 'bellknight') {
    const beamY = (boss.hangY ?? boss.y ?? F - 200) - 330, cx = boss.x ?? (L + R) / 2;
    s += arenaPillars(type, boss, solids).map(pillar).join('') + `<path d="${rect(L - 80, beamY - 26, R - L + 160, 30)}" fill="${B.near}"/>`;
    const bt = beamY + 6, bell = `M${f(cx - 54)},${f(bt + 30)}Q${f(cx - 60)},${f(bt + 150)} ${f(cx - 128)},${f(bt + 214)}H${f(cx + 128)}Q${f(cx + 60)},${f(bt + 150)} ${f(cx + 54)},${f(bt + 30)}Q${f(cx)},${f(bt - 6)} ${f(cx - 54)},${f(bt + 30)}Z`;
    s += `<path d="${rect(cx - 6, beamY + 2, 12, 30)}" fill="${B.near}"/><path d="${bell}" fill="#0a0d12"/><path d="${bell}" fill="none" stroke="${B.rim}" stroke-opacity="0.18" stroke-width="2"/><path d="${rect(cx - 134, bt + 210, 268, 12)}" fill="#0a0d12"/>`;
  } else if (type === 'valerian') {
    const h = F - 560;
    s += arenaPillars(type, boss, solids).map(pillar).join('');
    const valance = drape(r, L - 80, h - 20, R - L + 160, 90), left = drape(r, L - 40, h, 210, 470), right = drape(r, R - 170, h, 210, 470);
    s += `<path d="${left.edge + right.edge}" fill="${B.velvet}" fill-opacity="0.75"/><path d="${left.lines + right.lines}" stroke="#2a0716" stroke-width="3" fill="none"/><path d="${valance.edge}" fill="${B.velvet}"/><path d="${valance.lines}" stroke="#2a0716" stroke-width="3" fill="none"/><path d="${rect(L - 80, h - 24, R - L + 160, 6)}" fill="${B.rim}" fill-opacity="0.5"/>`;
    for (const x of [L + (R - L) * 0.33, L + (R - L) * 0.66]) { const c = chandelier(x, h + 110, 64); s += `<path d="${c.stroke}" stroke="${B.warm}" stroke-opacity="0.35" stroke-width="1.4" fill="none"/><path d="${c.crystals}" fill="${B.glow}" fill-opacity="0.35"/><path d="${c.flames}" fill="${B.warm}" fill-opacity="0.9"/>`; }
  } else if (type === 'motherweaver') {
    const cx = (L + R) / 2, rx = (R - L) / 2, { shell, lines } = dome(cx, F, rx, F - (boss.roofY ?? F - 450) + 30, 9);
    let webs = ''; for (let i = 0; i < 7; i++) { const a = Math.PI * (0.12 + i * 0.13); webs += `M${f(cx)},${f(boss.roofY ?? 150)}Q${f(cx + Math.cos(a) * rx * 0.4)},${f((boss.roofY ?? 150) + 160)} ${f(cx + Math.cos(a) * rx * 0.9)},${f(F - Math.sin(a) * 220)}`; }
    s += `<path d="${shell}" fill="${B.glow}" fill-opacity="0.04"/><path d="${lines}" fill="none" stroke="#08100c" stroke-width="7"/><path d="${lines}" fill="none" stroke="${B.rim}" stroke-opacity="0.12" stroke-width="1.5"/><path d="${webs}" fill="none" stroke="#e8e2f0" stroke-opacity="0.13" stroke-width="1.2"/>`;
  } else if (type === 'vessel') {
    // a great round mirror, broken, behind the arena; two tall shards of glass at its ends
    const cx = (L + R) / 2, R0 = 260, cy = F - 330;
    s += `<path d="${circle(cx, cy, R0 + 16)}" fill="${B.near}"/><path d="${circle(cx, cy, R0)}" fill="#0d0b18"/><path d="${circle(cx, cy, R0) + circle(cx, cy, R0 - 6)}" fill="${B.detail}" fill-opacity="0.25" fill-rule="evenodd"/>`;
    let cracks = ''; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; let x = cx, y = cy; cracks += `M${f(x)},${f(y)}`; for (let k = 1; k <= 4; k++) { x = cx + Math.cos(a + between(r, -0.15, 0.15)) * R0 * (k / 4); y = cy + Math.sin(a + between(r, -0.15, 0.15)) * R0 * (k / 4); cracks += `L${f(x)},${f(y)}`; } }
    s += `<path d="${cracks}" fill="none" stroke="${B.detail}" stroke-opacity="0.22" stroke-width="1.4"/>`;
    for (const [x, h] of [[L + 40, 520], [R - 40, 560]]) s += `<path d="${poly([[x - 26, F], [x - 14, F - h * 0.6], [x, F - h], [x + 12, F - h * 0.55], [x + 24, F]])}" fill="${B.near}"/><path d="${line(x, F - h, x + 12, F - h * 0.55)}" stroke="${B.glow}" stroke-opacity="0.25" stroke-width="1.5"/>`;
  } else if (type === 'clockmaker') {
    const cx = (L + R) / 2, rx = (R - L) / 2, { shell, lines } = dome(cx, F, rx, 560, 10);
    let stars = ''; for (let i = 0; i < 26; i++) stars += circle(cx - 40 + between(r, -60, 60), F - 560 + between(r, 30, 300), between(r, 0.8, 1.8));
    s += `<path d="${shell}" fill="#0b0805"/><path d="${rect(cx - 70, F - 560, 140, 330)}" fill="#15203a" fill-opacity="0.8"/><path d="${stars}" fill="#f4ecd8" fill-opacity="0.7"/><path d="${lines}" fill="none" stroke="${B.detail}" stroke-opacity="0.22" stroke-width="3"/>`;
    const tx0 = R - 150, ty0 = F - 70, tx1 = R - 430, ty1 = F - 470;
    s += `<path d="${poly([[tx0 - 16, ty0 + 6], [tx1 - 26, ty1 + 14], [tx1 + 6, ty1 - 22], [tx0 + 18, ty0 - 12]])}" fill="#120d07"/><path d="${line(tx0, ty0, tx1, ty1)}" stroke="${B.detail}" stroke-opacity="0.3" stroke-width="2"/><path d="${rect(tx0 - 30, ty0, 60, F - ty0) + poly([[tx0 - 50, F], [tx0, ty0 + 10], [tx0 + 50, F]])}" fill="#120d07"/>`;
    s += arenaPillars(type, boss, solids).map(pillar).join('');
  }
  return `<g data-arena="${type}">${s}</g>`;
}
