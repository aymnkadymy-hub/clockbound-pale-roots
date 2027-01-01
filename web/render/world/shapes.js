// Vector primitives for the world art: every function returns SVG path data ("d") in the
// caller's coordinates, so a whole layer can be merged into a few <path> elements by colour.
// Deterministic: shapes that vary take an rng from rng(seed).

export const f = (v) => (Math.round(v * 10) / 10).toString();

/** mulberry32: small deterministic generator, values in [0, 1). */
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const between = (r, a, b) => a + (b - a) * r();
export const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

export const rect = (x, y, w, h) => `M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
export const circle = (cx, cy, r) => `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0Z`;
export const ellipse = (cx, cy, rx, ry) => `M${f(cx - rx)},${f(cy)}a${f(rx)},${f(ry)} 0 1,0 ${f(2 * rx)},0a${f(rx)},${f(ry)} 0 1,0 ${f(-2 * rx)},0Z`;
export const poly = (pts) => 'M' + pts.map(([x, y]) => `${f(x)},${f(y)}`).join('L') + 'Z';
export const line = (x1, y1, x2, y2) => `M${f(x1)},${f(y1)}L${f(x2)},${f(y2)}`;

/** A pointed (gothic) arch silhouette standing on `base`, closed along the base. */
export function pointedArch(cx, base, w, h) {
  const l = cx - w / 2, r = cx + w / 2, spring = base - h + w * 0.55, apex = base - h;
  return `M${f(l)},${f(base)}V${f(spring)}Q${f(l)},${f(apex + w * 0.1)} ${f(cx)},${f(apex)}Q${f(r)},${f(apex + w * 0.1)} ${f(r)},${f(spring)}V${f(base)}Z`;
}
/** A round (romanesque) arch silhouette. */
export function roundArch(cx, base, w, h) {
  const l = cx - w / 2, r = cx + w / 2, spring = base - h + w / 2;
  return `M${f(l)},${f(base)}V${f(spring)}A${f(w / 2)},${f(w / 2)} 0 0,1 ${f(r)},${f(spring)}V${f(base)}Z`;
}
/** An arch frame: outer silhouette with the opening cut out (draw with fill-rule evenodd). */
export function archFrame(cx, base, w, h, t, round = false) {
  const A = round ? roundArch : pointedArch;
  return A(cx, base, w, h) + A(cx, base + 1, w - 2 * t, h - t);
}

/** A spire: a shaft, a steep roof and two small pinnacles. */
export function spire(cx, base, w, h) {
  const shaft = base - h * 0.55;
  let d = `M${f(cx - w / 2)},${f(base)}V${f(shaft)}L${f(cx)},${f(base - h)}L${f(cx + w / 2)},${f(shaft)}V${f(base)}Z`;
  for (const s of [-1, 1]) { const px = cx + s * w * 0.62; d += `M${f(px - w * 0.12)},${f(shaft + h * 0.12)}L${f(px)},${f(shaft - h * 0.12)}L${f(px + w * 0.12)},${f(shaft + h * 0.12)}Z`; }
  return d;
}
/** A tower with a pitched roof; returns {body, windows} so windows can take a lit colour. */
export function tower(r, cx, base, w, h, litChance = 0.35) {
  const roofH = w * between(r, 0.6, 1.4), top = base - h;
  const body = `M${f(cx - w / 2)},${f(base)}V${f(top)}L${f(cx)},${f(top - roofH)}L${f(cx + w / 2)},${f(top)}V${f(base)}Z`;
  let windows = '';
  const cols = Math.max(1, Math.floor(w / 16)), rows = Math.floor(h / 26);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) if (r() < litChance) windows += rect(cx - w / 2 + 5 + j * ((w - 10) / cols) + 2, top + 12 + i * 26, 4, 8);
  return { body, windows };
}

/** A gear outline with `n` teeth and a hollow hub (evenodd). */
export function gear(cx, cy, r, n = 12, hub = 0.35) {
  const ro = r, ri = r * 0.84, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, s = Math.PI / n;
    pts.push([cx + Math.cos(a - s * 0.55) * ri, cy + Math.sin(a - s * 0.55) * ri], [cx + Math.cos(a - s * 0.3) * ro, cy + Math.sin(a - s * 0.3) * ro], [cx + Math.cos(a + s * 0.3) * ro, cy + Math.sin(a + s * 0.3) * ro], [cx + Math.cos(a + s * 0.55) * ri, cy + Math.sin(a + s * 0.55) * ri]);
  }
  let d = poly(pts) + circle(cx, cy, r * hub);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; d += circle(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.12); }
  return d;
}

/** A dome (half ellipse) and its ribs as a stroke path. */
export function dome(cx, base, rx, ry, ribs = 7) {
  const shell = `M${f(cx - rx)},${f(base)}A${f(rx)},${f(ry)} 0 0,1 ${f(cx + rx)},${f(base)}Z`;
  let lines = '';
  for (let i = 1; i < ribs; i++) { const t = i / ribs, x = cx - rx + 2 * rx * t; lines += `M${f(x)},${f(base)}Q${f(x + (cx - x) * 0.4)},${f(base - ry * 0.9)} ${f(cx)},${f(base - ry)}`; }
  lines += `M${f(cx - rx * 0.97)},${f(base - ry * 0.25)}Q${f(cx)},${f(base - ry * 0.42)} ${f(cx + rx * 0.97)},${f(base - ry * 0.25)}`;
  lines += `M${f(cx - rx * 0.8)},${f(base - ry * 0.6)}Q${f(cx)},${f(base - ry * 0.78)} ${f(cx + rx * 0.8)},${f(base - ry * 0.6)}`;
  return { shell, lines };
}

/** Jagged range along a baseline, closed down to `bottom`. */
export function range(r, x0, x1, base, h, bottom, step = 60) {
  const pts = [[x0, bottom], [x0, base - h * between(r, 0.2, 0.5)]];
  for (let x = x0 + step; x < x1; x += step * between(r, 0.6, 1.4)) pts.push([x, base - h * between(r, 0.15, 1)]);
  pts.push([x1, base - h * 0.3], [x1, bottom]);
  return poly(pts);
}

/** A crystal / glass shard standing on `base`. */
export function shard(r, cx, base, w, h) {
  const lean = between(r, -0.25, 0.25) * w;
  return poly([[cx - w / 2, base], [cx - w * 0.35 + lean * 0.3, base - h * 0.55], [cx + lean, base - h], [cx + w * 0.3 + lean * 0.4, base - h * 0.62], [cx + w / 2, base]]);
}

/** Hanging roots / vines from y=top: thin curves (stroke them). */
export function roots(r, x, top, len, count = 3) {
  let d = '';
  for (let i = 0; i < count; i++) {
    const x0 = x + between(r, -14, 14), L = len * between(r, 0.5, 1), sway = between(r, -24, 24);
    d += `M${f(x0)},${f(top)}C${f(x0 + sway * 0.4)},${f(top + L * 0.35)} ${f(x0 - sway * 0.6)},${f(top + L * 0.65)} ${f(x0 + sway)},${f(top + L)}`;
  }
  return d;
}

/** Icicles hanging along [x0, x1] from y. */
export function icicles(r, x0, x1, y, maxLen = 26) {
  let d = '';
  for (let x = x0 + 4; x < x1 - 4; x += between(r, 7, 18)) { const w = between(r, 3, 7), L = between(r, 5, maxLen); d += `M${f(x - w / 2)},${f(y)}L${f(x)},${f(y + L)}L${f(x + w / 2)},${f(y)}Z`; }
  return d;
}

/** A chain from (x, y0) down to (x, y1): links as small rounded rectangles (stroke). */
export function chain(x, y0, y1, link = 9) {
  let d = '';
  for (let y = y0, i = 0; y < y1 - 2; y += link, i++) d += i % 2 ? rect(x - 1, y, 2, link + 1) : rect(x - 2.5, y, 5, link + 1);
  return d;
}

/** A curtain with folds from `top`, `w` wide, `h` tall; folds as darker strokes. */
export function drape(r, x, top, w, h) {
  const folds = Math.max(3, Math.round(w / 26));
  let edge = `M${f(x)},${f(top)}H${f(x + w)}V${f(top + h * between(r, 0.85, 1))}`;
  for (let i = folds; i >= 0; i--) { const px = x + (i / folds) * w; edge += `Q${f(px + w / folds / 2)},${f(top + h + between(r, -6, 12))} ${f(px)},${f(top + h * between(r, 0.88, 1))}`; }
  edge += 'Z';
  let lines = '';
  for (let i = 1; i < folds; i++) { const px = x + (i / folds) * w + between(r, -4, 4); lines += `M${f(px)},${f(top + 4)}Q${f(px + between(r, -6, 6))},${f(top + h * 0.5)} ${f(px)},${f(top + h * 0.95)}`; }
  return { edge, lines };
}

/** A chandelier: ring, arms and hanging crystals (stroke) plus candle points (fill). */
export function chandelier(cx, top, r) {
  let stroke = line(cx, top - 400, cx, top) + `M${f(cx - r)},${f(top + 10)}Q${f(cx)},${f(top + 28)} ${f(cx + r)},${f(top + 10)}` + `M${f(cx - r * 0.6)},${f(top + 2)}Q${f(cx)},${f(top + 14)} ${f(cx + r * 0.6)},${f(top + 2)}`;
  let crystals = '', flames = '';
  for (let i = 0; i <= 6; i++) { const x = cx - r + (i / 6) * 2 * r, y = top + 10 + Math.sin((i / 6) * Math.PI) * 18; crystals += poly([[x - 2, y], [x, y + 12], [x + 2, y]]); flames += ellipse(x, y - 6, 1.6, 3); }
  return { stroke, crystals, flames };
}

/** A waterwheel: rim and spokes (stroke) and paddles (fill). */
export function wheel(cx, cy, r, spokes = 8) {
  let stroke = circle(cx, cy, r) + circle(cx, cy, r * 0.82) + circle(cx, cy, r * 0.12);
  let paddles = '';
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * Math.PI * 2; stroke += line(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  for (let i = 0; i < spokes * 2; i++) { const a = (i / (spokes * 2)) * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; paddles += poly([[x, y], [x + Math.cos(a) * 16 - Math.sin(a) * 7, y + Math.sin(a) * 16 + Math.cos(a) * 7], [x + Math.cos(a) * 16 + Math.sin(a) * 7, y + Math.sin(a) * 16 - Math.cos(a) * 7]]); }
  return { stroke, paddles };
}

/** A bookcase: carcass (fill), shelf boards, and spines grouped in three tones. */
export function bookcase(r, x, base, w, h, shelfGap = 34, bookW = [4, 9]) {
  const carcass = rect(x, base - h, w, h);
  let boards = '', spines = ['', '', ''];
  for (let y = base - h + 8; y < base - 8; y += shelfGap) {
    boards += rect(x + 4, y + shelfGap - 4, w - 8, 3);
    for (let sx = x + 6; sx < x + w - 8;) { const bw = between(r, bookW[0], bookW[1]), bh = shelfGap * between(r, 0.55, 0.85); if (r() < 0.9) spines[Math.floor(r() * 3) % 3] += rect(sx, y + shelfGap - 4 - bh, bw, bh); sx += bw + between(r, 0.5, 2.5); }
  }
  return { carcass, boards, spines };
}

/** A wall of arched niches (catacomb): the wall with niches cut out (evenodd) and niche backs. */
export function nicheWall(r, x0, x1, base, h, bottom) {
  let wall = rect(x0, base - h, x1 - x0, bottom - (base - h));
  const holes = [];
  for (let row = 0; row < 3; row++) {
    const y = base - h + 30 + row * (h / 3.2);
    for (let x = x0 + 30 + (row % 2) * 30; x < x1 - 60; x += between(r, 70, 110)) { const w = between(r, 26, 40); wall += roundArch(x + w / 2, y + w * 1.3, w, w * 1.3); holes.push([x + w / 2, y + w * 1.3, w]); }
  }
  return { wall, holes };
}

/** Lamp: a chain from y0 to the lamp at (x, y), lamp body (fill) and the flame point. */
export function lamp(x, y0, y) {
  return { chain: chain(x, y0, y - 14, 8), body: `M${f(x - 8)},${f(y - 14)}H${f(x + 8)}L${f(x + 11)},${f(y + 6)}L${f(x + 6)},${f(y + 14)}H${f(x - 6)}L${f(x - 11)},${f(y + 6)}Z` + rect(x - 4, y - 18, 8, 4), flame: ellipse(x, y + 1, 3.2, 5.5) };
}
