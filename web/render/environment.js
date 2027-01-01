// Static environment markup for both scenes: ports of room_art.gd, platform.gd,
// masonry.gd, depth_layer.gd, landmarks.gd, painted_assets.gd and soft_light.gd.
import { stoneArch, lanternChain, dial as drawDial, wrap } from '../../svg/src/props.js';
import { darkened, lightened } from '../../svg/src/hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const TEX = { stone: [1254, 1254], ledge: [2172, 724], arch: [1254, 1254], clock: [1254, 1254], distant: [1536, 1024], roots: [1774, 887], lantern: [852, 1846] };
const FILES = { stone: 'stone_wall', ledge: 'ledge_rim', arch: 'ruined_arch', clock: 'clock_facade', distant: 'distant_halls', roots: 'pale_roots', lantern: 'hanging_lantern' };
const LEDGE_REGION = [16, 238, 2139, 352], ROOTS_REGION = [40, 96, 1700, 699], CLOCK_REGION = [16, 10, 1215, 1220];
const rgb = (r, g, b) => `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;

/** feColorMatrix filter that multiplies RGB by a tint (Godot modulate). */
function tintFilter(id, r, g, b, a = 1) {
  return `<filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${f(r)} 0 0 0 0  0 ${f(g)} 0 0 0  0 0 ${f(b)} 0 0  0 0 0 ${f(a)} 0"/></filter>`;
}

export class Painted {
  constructor(assetBase) { this.base = assetBase; this.filters = new Map(); this.defs = []; this.theme = 'clockworks'; }
  /** Theme colour: the crypts are colder and paler (ash and blue sap), the clockworks warm grey. */
  tone(rgb) {
    if (this.theme === 'crypts') return [rgb[0] * 0.82, rgb[1] * 0.9, rgb[2] * 1.08];     // cold ash and blue sap
    if (this.theme === 'metropolis') return [rgb[0] * 0.76, rgb[1] * 0.72, rgb[2] * 0.92]; // obsidian, violet
    if (this.theme === 'theatre') return [rgb[0] * 0.94, rgb[1] * 0.8, rgb[2] * 0.9];      // plum velvet and brass
    if (this.theme === 'library') return [rgb[0] * 0.96, rgb[1] * 0.9, rgb[2] * 0.76];     // parchment, old wood, ink
    if (this.theme === 'garden') return [rgb[0] * 0.7, rgb[1] * 1.0, rgb[2] * 0.9];        // cold green glass, moss
    if (this.theme === 'river') return [rgb[0] * 0.98, rgb[1] * 1.04, rgb[2] * 1.14];      // white ice, silver, a blue shadow
    return rgb;
  }
  href(name) { return `${this.base}assets/clockworks/${FILES[name] ?? name}.png`; }
  tint(r, g, b, a = 1) {
    const key = [r, g, b, a].map((v) => Math.round(v * 100)).join('_'), id = 'tint_' + key;
    if (!this.filters.has(key)) { this.filters.set(key, id); this.defs.push(tintFilter(id, r, g, b, a)); }
    return `filter="url(#${id})"`;
  }
  /** draw_texture_rect: stretch the whole image into rect. */
  image(name, x, y, w, h, tint, flip = false) {
    const t = tint ? this.tint(...tint) : '';
    const tr = flip ? ` transform="translate(${f(x + w)},${f(y)}) scale(-1,1)"` : ` transform="translate(${f(x)},${f(y)})"`;
    return `<g${tr}><image href="${this.href(name)}" x="0" y="0" width="${f(w)}" height="${f(h)}" preserveAspectRatio="none" ${t}/></g>`;
  }
  /** draw_texture_rect_region: crop `src` [sx,sy,sw,sh] of the image into rect. */
  region(name, x, y, w, h, src, tint, flip = false) {
    const [W, H] = TEX[name], [sx, sy, sw, sh] = src;
    const t = tint ? this.tint(...tint) : '';
    const tr = flip ? ` transform="translate(${f(x + w)},${f(y)}) scale(-1,1)"` : ` transform="translate(${f(x)},${f(y)})"`;
    return `<g${tr}><svg x="0" y="0" width="${f(w)}" height="${f(h)}" viewBox="${f(sx)} ${f(sy)} ${f(sw)} ${f(sh)}" preserveAspectRatio="none" overflow="hidden"><image href="${this.href(name)}" x="0" y="0" width="${W}" height="${H}" ${t}/></svg></g>`;
  }
  arch(baseX, baseY, w, h, tint) { return this.image('arch', baseX - w * 0.5, baseY - h, w, h, tint); }
  clockFacade(cx, cy, d, tint) { return this.region('clock', cx - d * 0.5, cy - d * 0.5, d, d, CLOCK_REGION, tint); }
  roots(bx, by, w, tint, flip = false) { const h = w * ROOTS_REGION[3] / ROOTS_REGION[2]; return this.region('roots', bx - w * 0.5, by - h, w, h, ROOTS_REGION, tint, flip); }
  lantern(tx, ty, h = 70) { return this.image('lantern', tx - h * 0.24, ty, h * 0.48, h, [0.82, 0.79, 0.71]); }
}

/** scripts/world/platform.gd placeholder stone (test room). */
export function placeholderPlatform(t) {
  const x = t.x - t.w * 0.5, y = t.y - t.h * 0.5, w = t.w, h = t.h;
  let s = `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="#182931"/><rect x="${f(x)}" y="${f(y + 8)}" width="${f(w)}" height="${f(Math.max(h - 8, 0))}" fill="#101b25"/>`;
  if (t.ashRim !== false) s += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x + w)}" y2="${f(y)}" stroke="#99b8b7" stroke-width="3"/><line x1="${f(x)}" y1="${f(y + 4)}" x2="${f(x + w)}" y2="${f(y + 4)}" stroke="#355963" stroke-width="2"/>`;
  const steps = Math.max(1, Math.floor(w / 125));
  for (let i = 0; i < steps; i++) { const sx = x + i * 125 + 33; s += `<polyline points="${f(sx)},${f(y + 10)} ${f(sx + 16)},${f(y + h * 0.56)} ${f(sx + 8)},${f(y + h)}" fill="none" stroke="#293b43" stroke-width="1"/>`; }
  return s;
}

/** scripts/world/room_art.gd backdrop (test room). */
export function roomArt() {
  let s = `<rect x="-160" y="-200" width="2520" height="1500" fill="#080e18"/>`;
  for (let i = 0; i < 10; i++) {
    const x = i * 270 - 100, shift = (i % 3) * 65;
    s += `<polygon points="${f(x)},-100 ${f(x + 75)},-100 ${f(x + 60)},${f(460 + shift)} ${f(x + 30)},725 ${f(x - 14)},940" fill="#101d2a"/>`;
    s += `<line x1="${f(x + 64)}" y1="20" x2="${f(x + 50)}" y2="${f(435 + shift)}" stroke="#172734" stroke-width="2"/>`;
  }
  for (let i = 0; i < 7; i++) {
    const x = i * 370 - 50, depth = 180 + (i % 3) * 90;
    const root = `${f(x)},-50 ${f(x + 38)},70 ${f(x + 14)},125 ${f(x + 65)},${f(depth)} ${f(x + 46)},${f(depth + 40)}`;
    s += `<polyline points="${root}" fill="none" stroke="#304851" stroke-width="12" stroke-linejoin="round"/><polyline points="${root}" fill="none" stroke="#688186" stroke-width="3"/>`;
    s += `<polyline points="${f(x + 22)},125 ${f(x - 38)},156 ${f(x - 62)},224" fill="none" stroke="#3b555e" stroke-width="4"/>`;
    const sx = x + 46, sy = depth + 46;
    s += `<circle cx="${f(sx)}" cy="${f(sy)}" r="18" fill="rgba(51,163,189,0.045)"/><circle cx="${f(sx)}" cy="${f(sy)}" r="8" fill="rgba(82,191,204,0.10)"/><circle cx="${f(sx)}" cy="${f(sy)}" r="2.6" fill="#91d6d8"/>`;
  }
  for (let i = 0; i < 12; i++) { const x = i * 193 + 65; s += `<line x1="${f(x)}" y1="-80" x2="${f(x + 48)}" y2="${f(170 + (i % 4) * 30)}" stroke="#030710" stroke-width="2"/>`; }
  for (let i = 0; i < 80; i++) { const x = (i * 173 + 29) % 2200, y = (i * 109 + 61) % 780; s += `<circle cx="${x}" cy="${y}" r="${f(0.7 + (i % 3) * 0.3)}" fill="rgba(143,181,186,0.18)"/>`; }
  for (let i = 0; i < 4; i++) s += `<rect x="0" y="${700 + i * 25}" width="2200" height="25" fill="rgba(31,61,71,${f(0.045 + i * 0.015)})"/>`;
  return s;
}

/** scripts/clockworks/masonry.gd: painted stone skin for one platform. */
export function masonry(P, t) {
  const x0 = t.x - t.w * 0.5, y0 = t.y - t.h * 0.5, unit = 360;
  let s = '';
  for (let y = 0; y < t.h; y += unit) {
    for (let x = 0; x < t.w; x += unit) {
      const tw = Math.min(unit, t.w - x), th = Math.min(unit, t.h - y);
      const k = 1 - Math.min(0.38, y / 900);
      s += P.region('stone', x0 + x, y0 + y, tw, th, [0, 0, tw / unit * TEX.stone[0], th / unit * TEX.stone[1]], P.tone([0.51 * k, 0.52 * k, 0.54 * k]));
    }
  }
  if (t.ashRim === false) return s;
  const capH = Math.min(t.h, 67);
  for (let x = 0; x < t.w; x += 440) {
    const w = Math.min(440, t.w - x);
    const src = [LEDGE_REGION[0] + (t.seed % 3) * 90, LEDGE_REGION[1], w / 440 * 1800, Math.min(LEDGE_REGION[3], capH / 67 * 352)];
    s += P.region('ledge', x0 + x, y0, w, capH, src, P.theme === 'crypts' ? [0.88, 0.9, 0.92] : [0.79, 0.79, 0.76]);
  }
  s += `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x0 + t.w)}" y2="${f(y0)}" stroke="rgba(128,145,150,0.70)" stroke-width="1"/>`;
  if (t.bronze) s += `<line x1="${f(x0)}" y1="${f(y0 + 10)}" x2="${f(x0 + t.w)}" y2="${f(y0 + 10)}" stroke="rgba(158,120,61,0.62)" stroke-width="1"/>`;
  if (t.w >= 180) s += P.roots(x0 + 35, y0 + 1, 66, [0.56, 0.62, 0.65], t.seed % 2 === 0);
  if (t.w >= 650) s += P.roots(x0 + t.w - 38, y0 + 1, 78, [0.52, 0.58, 0.62], true);
  return s;
}

/** scripts/clockworks/depth_layer.gd: three painted depth layers (static content). */
export function depthLayer(P, layer) {
  if (layer === 0) {
    let s = `<rect x="-2400" y="-2400" width="14000" height="5600" fill="#10151c"/>`;
    for (let i = -2; i < 7; i++) s += P.image('distant', i * 1800, -200, 1800, 1200, P.tone([0.45, 0.51, 0.58]), i % 2 !== 0);
    return s;
  }
  if (layer === 1) {
    let s = P.theme === 'clockworks' ? P.clockFacade(1840, 225, 760, [0.39, 0.43, 0.47]) + P.clockFacade(5480, -150, 900, [0.40, 0.43, 0.45]) : '';
    for (let i = 0; i < 5; i++) s += P.arch(-650 + i * 1700, 1190, 660, 1040 + (i % 2) * 160, P.tone([0.25, 0.30, 0.36]));
    s += `<rect x="-2400" y="-2400" width="14000" height="5600" fill="rgba(18,23,31,0.14)"/>`;
    return s;
  }
  let s = '';
  for (let i = 0; i < 7; i++) s += P.region('arch', -750 + i * 1450, 510, 180, 398, [40, 450, 360, 795], P.tone([0.24, 0.28, 0.31]));
  return s;
}

/** scripts/clockworks/landmarks.gd: one landmark by kind, at (x,y). */
export function landmark(P, kind) {
  const stone = [0.60, 0.62, 0.65], dk = (c, k) => c.map((v) => v * (1 - k));
  const lantern = (ax, ay, startY) => lanternChain([ax, ay], startY) + P.lantern(ax, ay - 18, 70);
  let s = '';
  switch (kind) {
    case 0: s += P.arch(80, 0, 490, 440, stone); for (const side of [-1, 1]) s += lantern(80 + side * 160, -145, -560); break;
    case 1: s += P.arch(50, 0, 650, 480, [0.63, 0.65, 0.66]) + lantern(-230, -115, -520); break;
    case 2:
      s += P.arch(-235, 0, 285, 362, dk(stone, 0.13)) + P.arch(42, 0, 355, 435, stone) + P.arch(313, 0, 266, 345, dk(stone, 0.10));
      for (let i = 0; i < 3; i++) s += lantern(-230 + i * 260, -185, -650);
      break;
    case 3: s += P.arch(0, 0, 390, 405, [0.69, 0.67, 0.62]) + P.clockFacade(0, -190, 210, [0.62, 0.58, 0.49]); break;
    case 4: s += P.clockFacade(0, -215, 490, [0.70, 0.65, 0.55]); for (const side of [-1, 1]) s += lantern(side * 225, -170, -780); break;
    case 5: return lantern(0, -130, -340);
  }
  for (const i of [0, 3, 8]) s += P.roots(-240 + i * 58, 0, i !== 3 ? 86 : 60, [0.58, 0.61, 0.62], i % 2 === 0);
  return s;
}

/** scripts/clockworks/soft_light.gd: additive radial pool. Returns [defs, markup]. */
export function softLight(id, l) {
  const [r, g, b, a] = l.color;
  const alpha = a * (b > r ? 0.55 : 0.80);
  const defs = `<radialGradient id="${id}"><stop offset="0" stop-color="${rgb(r, g, b)}" stop-opacity="${f(alpha)}"/><stop offset="0.28" stop-color="${rgb(r, g, b)}" stop-opacity="${f(alpha * 0.45)}"/><stop offset="0.65" stop-color="${rgb(r, g, b)}" stop-opacity="${f(alpha * 0.10)}"/><stop offset="1" stop-color="${rgb(r, g, b)}" stop-opacity="0"/></radialGradient>`;
  const markup = `<ellipse cx="${f(l.x)}" cy="${f(l.y)}" rx="${f(l.rx)}" ry="${f(l.ry)}" fill="url(#${id})"/>`;
  return [defs, markup];
}

export function signs(list, color = 'rgba(148,171,171,0.85)') {
  return list.map((s) => s.text.split('\n').map((line, i) => `<text x="${f(s.x)}" y="${f(s.y + 16 + i * (s.size + 4))}" font-family="'Cormorant Garamond', 'EB Garamond', 'DejaVu Serif', Georgia, serif" font-style="italic" font-size="${s.size + 2}" fill="${color}" fill-opacity="0.75">${line}</text>`).join('')).join('');
}

export { wrap, drawDial, darkened, lightened };
