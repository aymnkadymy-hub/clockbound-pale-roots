// Life in the regions: ambient particles (snow, rain, pages, spores, embers, glitter, ash,
// glints), light shafts, and small props on the floors. The particles are drawn once as a
// screen-sized tile and moved by a single transform per frame (no markup rebuilt each frame).
import { biomeOf } from './biomes.js';
import { f, rng, between, rect, circle, ellipse, poly, line, gear, shard } from './shapes.js';

export const TILE = [1152, 648];

/** Per-region particles: count, kind, drift (px/s), colour, size range; twinkle adds a shimmering second set. */
export const AMBIENT = {
  cradle: { count: 30, kind: 'glint', vx: 5, vy: -4, color: '#d6f2ff', size: [0.7, 1.7], op: [0.25, 0.7], twinkle: true },
  crypts: { count: 42, kind: 'ash', vx: 7, vy: 16, color: '#cfc6b1', size: [0.7, 1.5], op: [0.18, 0.5] },
  metropolis: { count: 80, kind: 'rain', vx: -70, vy: 560, color: '#c6b5ff', len: 16, op: [0.12, 0.3] },
  theatre: { count: 34, kind: 'glitter', vx: 3, vy: 12, color: '#f6d58a', size: [0.6, 1.3], op: [0.2, 0.6], twinkle: true },
  garden: { count: 28, kind: 'spore', vx: 6, vy: -14, color: '#b4f5dc', size: [1, 2.3], op: [0.2, 0.6], twinkle: true },
  library: { count: 9, kind: 'page', vx: 16, vy: 20, color: '#e8dcc0', op: [0.25, 0.5] },
  river: { count: 64, kind: 'snow', vx: -14, vy: 38, color: '#ffffff', size: [0.8, 2.2], op: [0.3, 0.8] },
  mirror: { count: 34, kind: 'ember', vx: 2, vy: -16, color: '#f4f0ff', size: [0.6, 1.5], op: [0.2, 0.6], twinkle: true },
  clockworks: { count: 32, kind: 'ember', vx: 3, vy: -18, color: '#ffc66b', size: [0.7, 1.6], op: [0.25, 0.75], twinkle: true },
};

function tileMarkup(S, seed) {
  const r = rng(seed), [W, H] = TILE;
  let d = '', strokes = '', halos = '';
  const fills = [];
  for (let i = 0; i < S.count; i++) {
    const x = r() * W, y = r() * H, op = between(r, S.op[0], S.op[1]);
    if (S.kind === 'rain') { strokes += line(x, y, x + S.vx * 0.03, y + S.len); continue; }
    if (S.kind === 'page') { const a = between(r, -0.8, 0.8), c = Math.cos(a), s = Math.sin(a); fills.push([poly([[x, y], [x + 11 * c, y + 11 * s], [x + 11 * c - 8 * s, y + 11 * s + 8 * c], [x - 8 * s, y + 8 * c]]), op]); continue; }
    const rad = between(r, S.size[0], S.size[1]);
    if (S.kind === 'spore' || S.kind === 'ember') halos += circle(x, y, rad * 3.2); // a soft halo drawn as a faint larger circle (no blur filter to repaint)
    fills.push([S.kind === 'snow' || S.kind === 'spore' || S.kind === 'ember' ? circle(x, y, rad) : ellipse(x, y, rad, rad * (S.kind === 'ash' ? 0.6 : 1)), op]);
  }
  // group by opacity band so the tile stays a handful of paths
  const bands = [[], [], []];
  for (const [p, op] of fills) bands[Math.min(2, Math.floor((op - S.op[0]) / ((S.op[1] - S.op[0]) / 3 + 1e-9)))].push(p);
  if (halos) d += `<path d="${halos}" fill="${S.color}" fill-opacity="${f(S.op[0] * 0.22)}"/>`;
  for (let b = 0; b < 3; b++) if (bands[b].length) d += `<path d="${bands[b].join('')}" fill="${S.color}" fill-opacity="${f(S.op[0] + (b + 0.5) * (S.op[1] - S.op[0]) / 3)}"/>`;
  if (strokes) d += `<path d="${strokes}" stroke="${S.color}" stroke-opacity="${f((S.op[0] + S.op[1]) / 2)}" stroke-width="1" fill="none"/>`;
  return d;
}

/** Static markup for the ambient layer: a 2x2 block of tiles (and a second, shimmering block). */
export function ambientMarkup(theme) {
  const S = AMBIENT[theme] ?? AMBIENT.clockworks, [W, H] = TILE;
  const tile = tileMarkup(S, theme.length * 977 + 31), block = (html) => [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => `<g transform="translate(${x},${y})">${html}</g>`).join('');
  const defs = '';
  return { defs, base: block(tile), shimmer: S.twinkle ? block(tileMarkup({ ...S, count: Math.round(S.count * 0.6) }, theme.length * 31 + 977)) : '' };
}

const mod = (a, n) => ((a % n) + n) % n;
/** Per-frame transform (and shimmer opacity) for the ambient layer: drift plus a little parallax. */
export function ambientFrame(theme, t, camX, camY) {
  const S = AMBIENT[theme] ?? AMBIENT.clockworks, [W, H] = TILE;
  const ox = mod(t * S.vx - camX * 0.25, W), oy = mod(t * S.vy - camY * 0.25, H);
  return { transform: `translate(${f(camX - 576 - W + ox)},${f(camY - 324 - H + oy)})`, shimmer: 0.35 + 0.35 * Math.sin(t * 2.3) };
}

/** Light shafts for one back layer (layer coordinates): a few soft beams in the region's light. */
export function lightShafts(theme, E, base, seed) {
  const B = biomeOf(theme), r = rng(seed);
  const style = { cradle: { n: 3, lean: 0.35, w: [60, 120], color: B.glow }, crypts: { n: 2, lean: 0.2, w: [30, 60], color: B.glow }, metropolis: { n: 2, lean: -0.25, w: [50, 90], color: B.glow },
    theatre: { n: 3, lean: 0, w: [70, 110], color: B.warm, cone: true }, garden: { n: 4, lean: 0.18, w: [50, 100], color: B.glow }, library: { n: 3, lean: 0.3, w: [60, 110], color: B.warm },
    river: { n: 2, lean: 0.25, w: [80, 140], color: B.glow }, mirror: { n: 2, lean: 0.05, w: [90, 150], color: B.glow }, clockworks: { n: 3, lean: -0.2, w: [50, 90], color: B.warm } }[theme] ?? { n: 2, lean: 0.2, w: [50, 90], color: B.glow };
  const id = `shaft-${theme}`, top = base - 620;
  let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${style.color}" stop-opacity="0.16"/><stop offset="0.7" stop-color="${style.color}" stop-opacity="0.05"/><stop offset="1" stop-color="${style.color}" stop-opacity="0"/></linearGradient></defs>`;
  const span = (E.x1 - E.x0) / Math.max(1, style.n * 1.6);
  for (let x = E.x0 + between(r, 0.2, 0.8) * span; x < E.x1; x += span * between(r, 1.2, 2)) {
    const w = between(r, style.w[0], style.w[1]), h = base - top, spread = style.cone ? w * 1.6 : w * 0.35, dx = style.lean * h;
    s += `<path d="${poly([[x - w * 0.18, top], [x + w * 0.18, top], [x + dx + w / 2 + spread, base], [x + dx - w / 2 - spread, base]])}" fill="url(#${id})"/>`;
  }
  return s;
}

/** Points that floor props keep away from: the spawn, the dummy, checkpoints, souls and enemies. */
export function propKeepouts(data) {
  return [[data.player?.x, data.player?.y], [data.dummy?.x, data.dummy?.y], ...(data.waypoints ?? []).map((w) => [w.x, w.y]), ...(data.souls ?? []).map((s) => [s.x, s.y]), ...(data.enemies ?? []).map((e) => [e.x, e.y])].filter(([x]) => x !== undefined);
}

/** Where floor props stand: on walkable tops, clear of every keep-out point and of the boss arena. */
export function propSpots(plan, data) {
  const r = rng((data.width ?? 3000) * 3 + 11), keep = propKeepouts(data);
  const arena = data.boss ? [data.boss.arenaLeft, data.boss.arenaRight] : null;
  const free = (x, top) => !keep.some(([kx, ky]) => Math.abs(kx - x) < 120 && Math.abs((ky ?? top) - top) < 140) && !(arena && x > arena[0] - 40 && x < arena[1] + 40);
  const spots = [];
  for (const p of plan.pieces.filter((q) => (q.role === 'ground' || q.role === 'platform') && !q.hidden && !q.d.slick && q.r - q.l >= 160)) {
    for (let x = p.l + between(r, 60, 160); x < p.r - 40; x += between(r, 280, 460)) if (free(x, p.t)) spots.push({ x, y: p.t, piece: p.name, k: r() });
  }
  return spots;
}

/** Small props on the floors, at propSpots(). */
export function floorProps(plan, data, theme) {
  const B = biomeOf(theme), r = rng((data.width ?? 3000) * 5 + 3);
  const dark = [], light = [], warm = [];
  for (const { x, y } of propSpots(plan, data)) {
    {
      switch (theme) {
        case 'crypts': for (let i = 0; i < 3; i++) { const cx = x + i * 7 - 7, h = between(r, 8, 18); dark.push(rect(cx - 1.6, y - h, 3.2, h)); warm.push(ellipse(cx, y - h - 3, 1.4, 2.6)); } break;
        case 'cradle': for (let i = 0; i < 4; i++) { const px = x + i * 9 - 14, w = between(r, 6, 12); light.push(poly([[px, y], [px + w * 0.3, y - between(r, 1.5, 3)], [px + w, y - 1], [px + w * 0.8, y]])); } break; // broken glass lying flat (not upright spikes)
        case 'metropolis': light.push(ellipse(x, y - 1, between(r, 20, 36), 2)); dark.push(rect(x + 30, y - 16, 22, 16) + rect(x + 34, y - 26, 16, 10)); break;
        case 'theatre': light.push(rect(x - 9, y - 4, 18, 3)); for (let i = 0; i < 3; i++) light.push(poly([[x + 22 + i * 6, y - 1], [x + 30 + i * 6, y - 5 - i], [x + 34 + i * 6, y - 1]])); break;
        case 'garden': dark.push(poly([[x - 8, y], [x - 6, y - 12], [x + 6, y - 12], [x + 8, y]])); for (const [dx, a] of [[-5, -0.6], [0, 0], [5, 0.6]]) { const h = between(r, 9, 15), cx = x + dx + Math.sin(a) * h * 0.5, cy = y - 12 - Math.cos(a) * h * 0.5; light.push(`M${f(x + dx)},${f(y - 12)}Q${f(cx - 5)},${f(cy)} ${f(x + dx + Math.sin(a) * h)},${f(y - 12 - Math.cos(a) * h)}Q${f(cx + 5)},${f(cy)} ${f(x + dx)},${f(y - 12)}Z`); } break; // rounded leaves
        case 'library': for (let i = 0; i < 4; i++) { const bw = between(r, 18, 26); dark.push(rect(x - bw / 2 + between(r, -3, 3), y - 5 * (i + 1), bw, 4.4)); } light.push(poly([[x + 22, y - 1], [x + 34, y - 3], [x + 36, y - 1]])); break;
        case 'river': light.push(`M${f(x - 30)},${f(y)}Q${f(x - 10)},${f(y - 12)} ${f(x + 6)},${f(y - 6)}Q${f(x + 20)},${f(y - 10)} ${f(x + 34)},${f(y)}Z`); break;
        default: dark.push(gear(x, y - 7, 7, 9) + gear(x + 12, y - 5, 5, 8)); break;
      }
    }
  }
  // the theatre's footlights along the stage
  if (theme === 'theatre') for (const p of plan.pieces.filter((q) => /stage/i.test(q.name))) for (let x = p.l + 40; x < p.r - 20; x += 72) { dark.push(rect(x - 7, p.t - 6, 14, 6)); warm.push(ellipse(x, p.t - 7, 5, 2.2)); }
  const lightCol = theme === 'river' ? '#e8f4ff' : B.glow;
  return `<g data-props="${theme}">` + (dark.length ? `<path d="${dark.join('')}" fill="${B.face}" stroke="${B.rim}" stroke-opacity="0.18" stroke-width="0.8"/>` : '')
    + (light.length ? `<path d="${light.join('')}" fill="${lightCol}" fill-opacity="${theme === 'river' ? 0.85 : 0.35}"/>` : '')
    + (warm.length ? `<path d="${warm.join('')}" fill="${B.warm}" fill-opacity="0.9"/>` : '') + '</g>';
}
