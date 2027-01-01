// Clockworks props transcribed from scripts/clockworks/architecture.gd, waypoint.gd and
// landmarks.gd (_lantern chain). Pure string builders, same conventions as hero.js.
import { poly, line, polyline, circle, arc, darkened, lightened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const TAU = Math.PI * 2;
const ang = (a) => [Math.cos(a), Math.sin(a)];

/** Clock dial (architecture.gd dial). */
export function dial(at, radius, tint, hands = true) {
  const out = [];
  for (const r of [radius, radius * 0.94, radius * 0.76]) out.push(`<circle cx="${f(at[0])}" cy="${f(at[1])}" r="${f(r)}" fill="none" stroke="${tint}" stroke-width="2"/>`);
  for (let i = 0; i < 60; i++) {
    const d = ang(i * TAU / 60), inner = i % 5 === 0 ? 0.80 : 0.88;
    out.push(line([at[0] + d[0] * radius * inner, at[1] + d[1] * radius * inner], [at[0] + d[0] * radius * 0.93, at[1] + d[1] * radius * 0.93], tint, i % 5 === 0 ? 3 : 1));
  }
  for (let i = 0; i < 12; i++) { const d = ang(i * TAU / 12); out.push(circle([at[0] + d[0] * radius * 0.66, at[1] + d[1] * radius * 0.66], 2, tint)); }
  if (hands) {
    out.push(line(at, [at[0] - radius * 0.38, at[1] - radius * 0.37], tint, 4, 'round'));
    out.push(line(at, [at[0] + radius * 0.11, at[1] - radius * 0.81], tint, 2, 'round'));
    out.push(circle(at, radius * 0.055, tint));
  }
  return out.join('');
}

/** Toothed gear (architecture.gd gear). phase in radians. */
export function gear(at, radius, tint, phase = 0) {
  const out = [`<circle cx="${f(at[0])}" cy="${f(at[1])}" r="${f(radius * 0.77)}" fill="none" stroke="${tint}" stroke-width="${f(radius * 0.18)}"/>`,
    `<circle cx="${f(at[0])}" cy="${f(at[1])}" r="${f(radius * 0.68)}" fill="none" stroke="${lightened(tint, 0.04)}" stroke-width="1"/>`];
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16 + phase;
    const p = (da, k) => { const d = ang(a + da); return [at[0] + d[0] * radius * k, at[1] + d[1] * radius * k]; };
    out.push(poly([p(0, 0.83), p(0.06, 1), p(0.19, 1), p(0.25, 0.83)], tint));
  }
  for (let i = 0; i < 6; i++) {
    const d = ang(i * TAU / 6 + phase);
    out.push(line([at[0] + d[0] * radius * 0.16, at[1] + d[1] * radius * 0.16], [at[0] + d[0] * radius * 0.77, at[1] + d[1] * radius * 0.77], tint, radius * 0.09));
  }
  out.push(circle(at, radius * 0.18, tint), circle(at, radius * 0.09, darkened(tint, 0.7)));
  return out.join('');
}

/** Small five-leaf plant (architecture.gd plant). */
export function plant(at, scale, tint) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const tip = [at[0] + (i - 2) * 8 * scale, at[1] + (-18 - (2 - Math.abs(i - 2)) * 12) * scale];
    const base = [at[0] + (i - 2) * scale, at[1]];
    const mid = [base[0] + (tip[0] - base[0]) * 0.68, base[1] + (tip[1] - base[1]) * 0.68];
    const b4 = [base[0] + (tip[0] - base[0]) * 0.4, base[1] + (tip[1] - base[1]) * 0.4];
    out.push(line(base, tip, darkened(tint, 0.3), 1));
    out.push(poly([b4, [mid[0] - 4 * scale, mid[1] + 3 * scale], tip, [mid[0] + 3 * scale, mid[1] + 3 * scale]], tint));
    out.push(line(mid, tip, lightened(tint, 0.25), 1));
  }
  return out.join('');
}

/** Stone arch with two piers (architecture.gd arch). `at` = centre of the base line. */
export function stoneArch(at, width, height, tint, broken = false) {
  const radius = width * 0.5, band = width * 0.105;
  const spring = [at[0], at[1] - height + radius];
  const out = [];
  for (const side of [-1, 1]) {
    const x = spring[0] + side * radius - band * 0.5;
    out.push(`<rect x="${f(x)}" y="${f(spring[1])}" width="${f(band)}" height="${f(at[1] - spring[1])}" fill="${tint}"/>`);
    out.push(`<rect x="${f(x - 7)}" y="${f(spring[1] - 10)}" width="${f(band + 14)}" height="16" fill="${lightened(tint, 0.035)}"/>`);
    out.push(`<rect x="${f(x - 10)}" y="${f(at[1] - 14)}" width="${f(band + 20)}" height="14" fill="${tint}"/>`);
    out.push(line([x + band * 0.27, spring[1] + 18], [x + band * 0.27, at[1] - 18], lightened(tint, 0.035), 2));
    const joints = Math.floor((at[1] - spring[1]) / 53);
    for (let j = 0; j < joints; j++) { const y = spring[1] + j * 53; out.push(line([x, y], [x + band, y], darkened(tint, 0.28), 2)); }
  }
  for (let i = 0; i < 18; i++) {
    if (broken && (i === 5 || i === 6 || i === 7)) continue;
    const a = Math.PI + i * Math.PI / 18 + 0.008, b = Math.PI + (i + 1) * Math.PI / 18 - 0.008;
    const P = (t, k) => { const d = ang(t); return [spring[0] + d[0] * k, spring[1] + d[1] * k]; };
    const quad = [P(a, radius + band * 0.5), P(b, radius + band * 0.5), P(b, radius - band * 0.5), P(a, radius - band * 0.5)];
    out.push(poly(quad, lightened(tint, 0.012 * (i % 3))));
    out.push(line(quad[0], quad[1], lightened(tint, 0.05), 1), line(quad[2], quad[3], darkened(tint, 0.22), 2));
  }
  return out.join('');
}

/**
 * Waypoint (waypoint.gd). kind: 0 checkpoint, 1 relic, 2 relay.
 * @param {{kind?:number, activated?:boolean, clock?:number}} p
 */
export function waypoint(p = {}) {
  const kind = p.kind ?? 0, activated = !!p.activated, clock = p.clock ?? 0;
  const gold = '#d4b574', blue = '#8cbfd0', stone = '#263c4b';
  const out = [];
  if (kind === 0) {
    out.push(`<rect x="-36" y="-10" width="72" height="10" fill="${stone}"/>`);
    out.push(poly([[-24, -10], [-17, -86], [0, -103], [17, -86], [24, -10]], '#142835'));
    for (const s of [-1, 1]) out.push(line([s * 24, -10], [s * 17, -86], darkened(gold, 0.4), 2));
    const tint = activated ? blue : darkened(blue, 0.4);
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 9, y = Math.sin(clock * 2 + i) * 5; out.push(poly([[x, -23 + y], [x - 4, -53 + y], [x, -76 + y], [x + 4, -49 + y]], tint)); }
    out.push(dial([0, -113], 24, activated ? gold : blue));
    const d = ang(-clock * 0.3 - Math.PI / 2);
    out.push(line([0, -113], [d[0] * 19, -113 + d[1] * 19], blue, 1));
    out.push(line([0, -142], [0, -174], gold, 2), poly([[0, -178], [-5, -165], [0, -153], [5, -165]], gold));
  } else if (kind === 1) {
    out.push(`<rect x="-30" y="-12" width="60" height="12" fill="${stone}"/>`, `<rect x="-19" y="-36" width="38" height="24" fill="${darkened(stone, 0.2)}"/>`);
    out.push(line([-24, -36], [24, -36], gold, 2));
    if (!activated) { const at = [0, -74 + Math.sin(clock * 2) * 4]; out.push(gear(at, 18, gold, clock * 0.25), dial(at, 29, 'rgba(194,168,107,0.45)', false)); }
  } else {
    out.push(`<rect x="-38" y="-14" width="76" height="14" fill="${stone}"/>`);
    out.push(poly([[-13, -14], [-7, -132], [0, -157], [7, -132], [13, -14]], activated ? gold : darkened(gold, 0.55)));
    out.push(dial([0, -96], 39, activated ? gold : darkened(blue, 0.3)));
  }
  return out.join('');
}

/** Hanging chain from landmarks.gd _lantern: the fine paired links from start_y down to `at`. */
export function lanternChain(at, startY) {
  const out = [line([at[0], startY], at, '#302f2a', 2)];
  for (let y = Math.floor(startY); y < at[1]; y += 12) out.push(line([at[0] - 1, y], [at[0] + 1, y + 5], '#57513f', 1));
  return out.join('');
}

export function wrap(inner, viewBox, w, h, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}"><title>${title}</title>${inner}</svg>`;
}
