// The terrain kit: every solid is drawn as what it is (ground, a platform, a shelf, a desk,
// a trellis, a roof beam, a ceiling, a loft, a fallen slab, a bookcase wall, an end wall),
// and every piece that would float gets something holding it: posts down to the floor below,
// brackets into the wall beside it, chains from above, or a mass reaching out of sight.
// planTerrain() is the one decider; the renderer, the audit and the tests all read it.
import { biomeOf, materialPattern } from './biomes.js';
import { f, rng, between, rect, circle, ellipse, poly, line, icicles, roots, chain, bookcase, roundArch, pointedArch } from './shapes.js';

const rectOf = (d) => ({ name: d.name, l: d.x - d.w / 2, r: d.x + d.w / 2, t: d.y - d.h / 2, b: d.y + d.h / 2, d });
const xOverlap = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l);
const yOverlap = (a, b) => Math.min(a.b, b.b) - Math.max(a.t, b.t);
/** Where a platform that has nothing under it gets its support: a column below, or chains from above. */
const VOID = { cradle: 'column', crypts: 'column', metropolis: 'hang', theatre: 'hang', garden: 'column', library: 'hang', river: 'column', clockworks: 'column', mirror: 'hang' };

/** Classify every solid and decide what holds up each piece that would otherwise float. */
export function planTerrain(data, theme) {
  const W = data.width ?? 99999, c = data.camera ?? {}, limitTop = c.limitTop ?? -500, limitBottom = c.limitBottom ?? 1100;
  const pieces = data.terrain.map(rectOf).map((a) => {
    const d = a.d, n = a.name;
    let role;
    if (d.glass) role = 'glass';
    else if (d.thin) role = 'ice';
    else if (d.wade) role = 'water';
    else if (/trellis/i.test(n)) role = 'trellis';
    else if (/awning/i.test(n)) role = 'awning';
    else if (/planter|basket/i.test(n)) role = 'planter';
    else if (/crate/i.test(n)) role = 'crate';
    else if (/pillar|column/i.test(n)) role = 'pillar';
    else if (d.ashRim === false) {
      if (a.r <= 0 || a.l >= W) role = 'offstage';
      else if (/boundary/i.test(n)) role = 'endwall';
      else if (/trellis/i.test(n)) role = 'trellis';
      else if (/roof|beam|girder/i.test(n)) role = 'beam';
      else if (/lid|ceil|canopy/i.test(n)) role = 'ceiling';
      else if (/loft/i.test(n)) role = 'loft';
      else if (/stack|bookwall/i.test(n)) role = 'shelfwall';
      else if (/slab/i.test(n)) role = 'slab';
      else role = 'wall';
    } else if (/desk|lectern|table/i.test(n)) role = 'desk';
    else if (/shelf/i.test(n)) role = 'shelf';
    else if (a.b >= limitBottom - 40 || a.b - a.t >= 200) role = 'ground';
    else role = 'platform';
    return { ...a, role, hidden: !!d.hidden, underside: a.b < limitBottom - 40 && !d.wade };
  });
  const solid = pieces.filter((o) => !['offstage', 'glass', 'ice'].includes(o.role) && !o.hidden);
  const supports = [];
  for (const p of pieces) {
    if (p.hidden || !['platform', 'ground', 'shelf', 'ceiling', 'loft', 'trellis', 'slab', 'awning', 'planter', 'crate'].includes(p.role)) continue;
    if (p.role === 'ground' && p.b >= limitBottom - 40) continue;
    const others = solid.filter((o) => o !== p);
    const under = others.filter((o) => xOverlap(p, o) > Math.min(40, (p.r - p.l) * 0.3) && o.t >= p.b - 2).sort((a, b) => a.t - b.t)[0];
    const wallL = others.find((o) => Math.abs(o.r - p.l) < 3 && yOverlap(p, o) >= (p.b - p.t) - 2);
    const wallR = others.find((o) => Math.abs(o.l - p.r) < 3 && yOverlap(p, o) >= (p.b - p.t) - 2);
    const gap = under ? under.t - p.b : Infinity;
    if (wallL || wallR) { supports.push({ kind: 'bracket', piece: p.name, side: wallL ? -1 : 1, x: wallL ? p.l : p.r, y: p.b, len: Math.min(60, (p.r - p.l) * 0.5) }); continue; }
    if (gap <= 6) continue; // resting on what is below
    const w = p.r - p.l, n = w < 170 ? 1 : w < 420 ? 2 : Math.ceil(w / 260);
    const xs = n === 1 ? [(p.l + p.r) / 2] : Array.from({ length: n }, (_, i) => p.l + 18 + i * ((w - 36) / (n - 1)));
    const clearAbove = !others.some((o) => xOverlap(p, o) > 10 && o.b <= p.t + 2 && o.b > limitTop - 200);
    if (p.role === 'slab') { for (const x of [p.l + 14, p.r - 14]) supports.push({ kind: 'rubble', piece: p.name, x, y0: p.b, y1: under ? under.t : p.b + 40 }); continue; }
    // each post lands on whatever is directly under its own x (not on the piece found under the platform's middle)
    const landing = (x) => others.filter((o) => x >= o.l + 1 && x <= o.r - 1 && o.t >= p.b - 2).sort((a, b) => a.t - b.t)[0];
    if (gap <= 420) { for (const x of (['ceiling', 'loft', 'trellis', 'awning', 'planter'].includes(p.role) ? [p.l + 14, p.r - 14] : xs)) { const L = landing(x); supports.push({ kind: 'post', piece: p.name, x, y0: p.b, y1: L ? L.t : under.t }); } continue; }
    if (p.role === 'ground' || VOID[theme] === 'column' || !clearAbove) {
      const x0 = p.l + (p.role === 'ground' ? 0 : 8), x1 = p.r - (p.role === 'ground' ? 0 : 8);
      const stop = others.filter((o) => Math.min(o.r, x1) - Math.max(o.l, x0) > 2 && o.t >= p.b - 2).reduce((m, o) => Math.min(m, o.t), limitBottom + 500); // the first solid anywhere below the span
      supports.push({ kind: 'mass', piece: p.name, x0, x1, y0: p.b, y1: stop }); continue;
    }
    for (const x of (n === 1 ? [p.l + 16, p.r - 16] : [xs[0], xs[xs.length - 1]])) supports.push({ kind: 'hang', piece: p.name, x, y0: limitTop - 300, y1: p.t });
  }
  return { pieces, supports, theme };
}

/** Per-piece fade into the dark below a lit top. */
function fade(id, top, depth = 190, strength = 0.93) {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(top)}" x2="0" y2="${f(top + depth)}"><stop offset="0" stop-color="#020306" stop-opacity="0"/><stop offset="1" stop-color="#020306" stop-opacity="${strength}"/></linearGradient>`;
}

/** Details along a walkable top edge, by the region's edge style. */
function edgeDetails(B, theme, p, r) {
  const w = p.r - p.l, out = [];
  switch (B.edge) {
    case 'roots': { let d = ''; for (let x = p.l + between(r, 20, 60); x < p.r - 20; x += between(r, 90, 200)) d += roots(r, x, p.t + 6, between(r, 30, 90), 2); out.push(`<path d="${d}" fill="none" stroke="${B.glow}" stroke-width="1.6" stroke-opacity="0.2" stroke-linecap="round"/>`); let lumps = ''; for (let x = p.l + 10; x < p.r - 10; x += between(r, 40, 110)) lumps += ellipse(x, p.t, between(r, 4, 10), 2.2); out.push(`<path d="${lumps}" fill="${B.lip}"/>`); break; }
    case 'crystals': { let d = ''; for (let x = p.l + between(r, 30, 80); x < p.r - 20; x += between(r, 160, 320)) { const w = between(r, 8, 16); d += poly([[x, p.t + 1], [x + w * 0.4, p.t - 2.5], [x + w, p.t + 0.5], [x + w * 0.5, p.t + 2.5]]); } out.push(`<path d="${d}" fill="${B.glow}" fill-opacity="0.5"/>`); break; } // flat glints lying in the lip, never upright spikes
    case 'wet': { let d = ''; for (let x = p.l + between(r, 20, 60); x < p.r - 30; x += between(r, 120, 260)) d += ellipse(x, p.t + 3, between(r, 14, 30), 1.4); out.push(`<path d="${d}" fill="${B.rim}" fill-opacity="0.16"/>`, `<path d="${line(p.l, p.t + 9, p.r, p.t + 9)}" stroke="${B.rim}" stroke-opacity="0.12" stroke-width="1"/>`); break; }
    case 'gold': out.push(`<path d="${rect(p.l, p.t + 7, w, 2.5)}" fill="${B.rim}" fill-opacity="0.55"/>`); if (p.role === 'platform') out.push(`<path d="${rect(p.l, p.b - 1, w, 10)}" fill="${B.velvet}" fill-opacity="0.85"/>`); break;
    case 'moss': { let d = ''; for (let x = p.l + 4; x < p.r - 4; x += between(r, 8, 22)) d += ellipse(x, p.t + 1, between(r, 4, 9), between(r, 1.6, 3.4)); out.push(`<path d="${d}" fill="${B.detail}" fill-opacity="0.55"/>`); let lv = ''; for (let x = p.l + between(r, 20, 60); x < p.r - 20; x += between(r, 110, 240)) lv += roots(r, x, p.t + 4, between(r, 20, 50), 2); out.push(`<path d="${lv}" fill="none" stroke="${B.detail}" stroke-width="1.4" stroke-opacity="0.35"/>`); break; }
    case 'brass': out.push(`<path d="${rect(p.l, p.t + 7, w, 1.5)}" fill="${B.rim}" fill-opacity="0.4"/><path d="${rect(p.l, p.t, 8, 8) + rect(p.r - 8, p.t, 8, 8)}" fill="${B.rim}" fill-opacity="0.5"/>`); break;
    case 'snow': { let cap = `M${f(p.l - 2)},${f(p.t + 1)}`; for (let x = p.l; x <= p.r; x += 14) cap += `L${f(x)},${f(p.t + between(r, 3, 8))}`; cap += `L${f(p.r + 2)},${f(p.t + 1)}L${f(p.r + 2)},${f(p.t - 3)}Q${f((p.l + p.r) / 2)},${f(p.t - 6)} ${f(p.l - 2)},${f(p.t - 3)}Z`; out.push(`<path d="${cap}" fill="${B.lip}" fill-opacity="0.95"/>`); if (p.role !== 'ground') out.push(`<path d="${icicles(r, p.l, p.r, p.b, 18)}" fill="${B.glow}" fill-opacity="0.55"/>`); break; }
    case 'mirror': out.push(`<path d="${line(p.l, p.t + 2.5, p.r, p.t + 2.5)}" stroke="${B.glow}" stroke-opacity="0.22" stroke-width="1"/>`); break;
    case 'rivets': { let d = ''; for (let x = p.l + 12; x < p.r - 8; x += 40) d += circle(x, p.t + 11, 1.6); out.push(`<path d="${rect(p.l, p.t + 7, w, 8)}" fill="${B.detail}" fill-opacity="0.18"/><path d="${d}" fill="${B.rim}" fill-opacity="0.55"/>`); break; }
  }
  return out.join('');
}

/** A support, drawn behind the pieces. */
function supportMarkup(B, theme, s, defs) {
  const st = B.support, col = '#0b0f15', edge = B.rim;
  switch (s.kind) {
    case 'bracket': { const d = poly([[s.x, s.y], [s.x - s.side * s.len, s.y], [s.x, s.y + s.len * 0.8]]); return `<path d="${d}" fill="${col}"/><path d="${line(s.x - s.side * s.len, s.y, s.x, s.y + s.len * 0.8)}" stroke="${edge}" stroke-opacity="0.18" stroke-width="1.2"/>`; }
    case 'hang': return `<path d="${chain(s.x, s.y0, s.y1, 10)}" fill="${col}" stroke="${edge}" stroke-opacity="0.12" stroke-width="0.8"/>`;
    case 'rubble': { let d = ''; const r = rng(Math.round(s.x)); for (let i = 0; i < 4; i++) d += ellipse(s.x + between(r, -12, 12), s.y1 - between(r, 4, Math.max(6, s.y1 - s.y0 - 4)), between(r, 7, 13), between(r, 5, 9)); return `<path d="${d}" fill="${col}"/>`; }
    case 'mass': { const id = `massfade-${s.piece}`; defs.push(fade(id, s.y0, 160, 0.97)); return `<rect x="${f(s.x0)}" y="${f(s.y0)}" width="${f(s.x1 - s.x0)}" height="${f(s.y1 - s.y0)}" fill="url(#mat-${theme})"/><rect x="${f(s.x0)}" y="${f(s.y0)}" width="${f(s.x1 - s.x0)}" height="${f(s.y1 - s.y0)}" fill="url(#${id})"/><path d="${line(s.x0, s.y0, s.x0, s.y1) + line(s.x1, s.y0, s.x1, s.y1)}" stroke="${edge}" stroke-opacity="0.07" stroke-width="1.2"/>`; }
    default: { // post: the region's own kind of post
      const h = s.y1 - s.y0, x = s.x;
      if (st === 'strut') return `<path d="${rect(x - 4, s.y0, 8, h) + rect(x - 10, s.y1 - 6, 20, 6)}" fill="${col}"/><path d="${line(x - 4, s.y0 + 10, x - 22, s.y0 + 36) + line(x + 4, s.y0 + 10, x + 22, s.y0 + 36)}" stroke="${col}" stroke-width="3"/>`;
      if (st === 'scaffold') return `<path d="${rect(x - 5, s.y0, 10, h)}" fill="#1c1009"/><path d="${line(x - 5, s.y0 + 6, x + 30, s.y0 + Math.min(h, 60)) }" stroke="#1c1009" stroke-width="4"/>`;
      if (st === 'legs') return `<path d="${rect(x - 3, s.y0, 6, h)}" fill="${col}"/><path d="M${f(x)},${f(s.y0 + 10)}c-14,4 -16,18 -6,22" fill="none" stroke="${col}" stroke-width="2.4"/>`;
      if (st === 'pier') return `<path d="${rect(x - 7, s.y0, 14, h)}" fill="#1a1612"/><path d="${line(x - 7, s.y0 + h * 0.35, x + 7, s.y0 + h * 0.35)}" stroke="#2a221a" stroke-width="2"/>`;
      if (st === 'chain') return `<path d="${rect(x - 6, s.y0, 12, h)}" fill="#1a1109"/><path d="${line(x - 6, s.y0, x - 6, s.y1)}" stroke="${edge}" stroke-opacity="0.12" stroke-width="1"/>`;
      if (st === 'brass') return `<path d="${rect(x - 9, s.y0, 18, h) + rect(x - 13, s.y0, 26, 8) + rect(x - 13, s.y1 - 8, 26, 8)}" fill="${col}"/><path d="${line(x - 9, s.y0 + 8, x - 9, s.y1 - 8)}" stroke="${B.detail}" stroke-opacity="0.25" stroke-width="1.2"/>`;
      return `<path d="${rect(x - 10, s.y0, 20, h) + rect(x - 15, s.y0, 30, 9) + rect(x - 15, s.y1 - 9, 30, 9)}" fill="${col}"/><path d="${line(x + 10, s.y0 + 9, x + 10, s.y1 - 9)}" stroke="${edge}" stroke-opacity="0.12" stroke-width="1.2"/>`;
    }
  }
}

/** One piece by its role. */
function pieceMarkup(B, theme, p, defs, r) {
  const w = p.r - p.l, h = p.b - p.t, mat = `url(#mat-${theme})`;
  const block = (lip = true, fadeDepth = 190) => {
    const id = `fade-${p.name}`, under = p.underside;
    defs.push(fade(id, p.t + 8, under ? Math.min(fadeDepth, Math.max(60, (p.b - p.t) * 0.6)) : fadeDepth, under ? 0.72 : 0.93));
    let s = `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" fill="${mat}"/><rect x="${f(p.l)}" y="${f(p.t + 8)}" width="${f(w)}" height="${f(Math.max(0, h - 8))}" fill="url(#${id})"/>`;
    s += `<path d="${line(p.l + 0.5, p.t, p.l + 0.5, p.b) + line(p.r - 0.5, p.t, p.r - 0.5, p.b)}" stroke="${B.rim}" stroke-opacity="0.08" stroke-width="1"/>`;
    if (under) s += `<rect x="${f(p.l)}" y="${f(p.b - 5)}" width="${f(w)}" height="5" fill="#000" fill-opacity="0.45"/><path d="${line(p.l, p.b - 0.75, p.r, p.b - 0.75)}" stroke="${B.rim}" stroke-opacity="0.14" stroke-width="1.2"/>`;
    if (lip) s += `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="7" fill="${B.lip}"/><rect x="${f(p.l)}" y="${f(p.t + 7)}" width="${f(w)}" height="3" fill="#000" fill-opacity="0.35"/><path d="${line(p.l, p.t + 0.75, p.r, p.t + 0.75)}" stroke="${B.rim}" stroke-width="1.5" stroke-opacity="0.75"/>` + edgeDetails(B, theme, p, r);
    return s;
  };
  switch (p.role) {
    case 'ground': return p.underside && h >= 200 ? facade(B, theme, p, defs, r, block) : block(true, 190);
    case 'platform': return block(true, Math.max(14, h));
    case 'endwall': case 'wall': return block(false, 400);
    case 'water': { const id = `water-${p.name}`; defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(p.t - 68)}" x2="0" y2="${f(p.t)}"><stop offset="0" stop-color="#0d2236" stop-opacity="0.78"/><stop offset="1" stop-color="#050c14" stop-opacity="0.95"/></linearGradient>`); let rp = ''; for (let x = p.l + 14; x < p.r - 30; x += between(r, 50, 90)) rp += `M${f(x)},${f(p.t - 68 + between(r, 14, 50))}q10,-3 20,0t20,0`; return block(false, 80) + `<rect x="${f(p.l)}" y="${f(p.t - 68)}" width="${f(w)}" height="68" fill="url(#${id})"/><path d="${line(p.l, p.t - 67.5, p.r, p.t - 67.5)}" stroke="${B.glow}" stroke-opacity="0.45" stroke-width="1.5"/><path d="${rp}" fill="none" stroke="${B.glow}" stroke-opacity="0.2" stroke-width="1"/>`; }
    case 'shelf': return `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" fill="#24170c"/><rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="5" fill="${B.lip}"/><path d="${line(p.l, p.t + 0.75, p.r, p.t + 0.75)}" stroke="${B.rim}" stroke-opacity="0.7" stroke-width="1.5"/><rect x="${f(p.l)}" y="${f(p.b - 4)}" width="${f(w)}" height="4" fill="#000" fill-opacity="0.4"/>`;
    case 'desk': { const legs = rect(p.l + 8, p.t + 10, 10, h - 10) + rect(p.r - 18, p.t + 10, 10, h - 10); return `<path d="${legs}" fill="#1c1209"/><rect x="${f(p.l - 6)}" y="${f(p.t)}" width="${f(w + 12)}" height="11" rx="2" fill="#3a2614"/><path d="${line(p.l - 6, p.t + 0.75, p.r + 6, p.t + 0.75)}" stroke="${B.rim}" stroke-opacity="0.7" stroke-width="1.5"/><rect x="${f(p.l + 24)}" y="${f(p.t + 12)}" width="${f(w - 48)}" height="${f(Math.min(16, h - 14))}" fill="#2a1c0f"/><circle cx="${f((p.l + p.r) / 2)}" cy="${f(p.t + 19)}" r="2" fill="${B.rim}" fill-opacity="0.6"/>`; }
    case 'shelfwall': { const b = bookcase(r, p.l - 30, p.b, w + 60, h, 34); return `<path d="${b.carcass}" fill="#1a1009"/><path d="${b.boards}" fill="#0a0604"/><path d="${b.spines[0]}" fill="#5a2e1c" fill-opacity="0.8"/><path d="${b.spines[1]}" fill="#2f4030" fill-opacity="0.8"/><path d="${b.spines[2]}" fill="#6a5430" fill-opacity="0.8"/><path d="${line(p.l - 30, p.t, p.l - 30, p.b) + line(p.r + 30, p.t, p.r + 30, p.b)}" stroke="${B.rim}" stroke-opacity="0.15" stroke-width="1.5"/>`; }
    case 'awning': { // a market awning: an iron frame to stand on, a striped canopy hanging below it
      let stripes = '';
      for (let x = p.l, i = 0; x < p.r; x += 16, i++) if (i % 2 === 0) stripes += poly([[x, p.t + 3], [Math.min(x + 16, p.r), p.t + 3], [Math.min(x + 16, p.r) + 4, p.b + 6], [x + 4, p.b + 6]]);
      let hem = `M${f(p.l + 4)},${f(p.b + 6)}`; for (let x = p.l + 4; x < p.r + 4; x += 12) hem += `Q${f(x + 6)},${f(p.b + 14)} ${f(Math.min(x + 12, p.r + 4))},${f(p.b + 6)}`; hem += `L${f(p.l + 4)},${f(p.b + 6)}Z`;
      return `<path d="${poly([[p.l, p.t + 3], [p.r, p.t + 3], [p.r + 4, p.b + 6], [p.l + 4, p.b + 6]])}" fill="#2a1a3a"/><path d="${stripes}" fill="${B.warm}" fill-opacity="0.38"/><path d="${hem}" fill="#2a1a3a"/><rect x="${f(p.l - 2)}" y="${f(p.t)}" width="${f(w + 4)}" height="4" rx="1.5" fill="#15101f"/><path d="${line(p.l - 2, p.t + 0.75, p.r + 2, p.t + 0.75)}" stroke="${B.rim}" stroke-width="1.5" stroke-opacity="0.75"/>`;
    }
    case 'planter': { // a raised glasshouse planter: slatted box, soil, a moss lip
      let slats = ''; for (let x = p.l + 10; x < p.r - 4; x += 14) slats += line(x, p.t + 6, x, p.b);
      return `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" fill="#1c140c"/><path d="${slats}" stroke="#0b0805" stroke-width="1.4"/><rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="5" fill="#2a2016"/>` + edgeDetails(B, theme, { ...p, role: 'platform' }, r) + `<path d="${line(p.l, p.t + 0.75, p.r, p.t + 0.75)}" stroke="${B.rim}" stroke-width="1.5" stroke-opacity="0.7"/>`;
    }
    case 'crate': { // a market crate: planks and a cross brace
      const brace = line(p.l + 5, p.t + 6, p.r - 5, p.b - 4) + line(p.r - 5, p.t + 6, p.l + 5, p.b - 4);
      return `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" fill="#24191f"/><path d="${rect(p.l + 3, p.t + 3, w - 6, h - 6)}" fill="none" stroke="#120c10" stroke-width="2"/><path d="${brace}" stroke="#120c10" stroke-width="3"/><path d="${line(p.l, p.t + 0.75, p.r, p.t + 0.75)}" stroke="${B.rim}" stroke-width="1.5" stroke-opacity="0.7"/>`;
    }
    case 'pillar': { // a column hanging from the dark, its lower end broken into shards
      const shardsD = [];
      for (let x = p.l, i = 0; x < p.r; x += w / 4, i++) shardsD.push([x, p.b], [x + w / 8, p.b + 10 + (i % 2) * 12]);
      shardsD.push([p.r, p.b]);
      const id = `colfade-${p.name}`; defs.push(fade(id, p.b - 240, 240, 0.0));
      return `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" fill="url(#mat-${theme})"/><path d="${poly([[p.l, p.b - 1], ...shardsD.slice(0, -1), [p.r, p.b - 1]])}" fill="url(#mat-${theme})"/>`
        + `<path d="${line(p.l + 0.5, p.t, p.l + 0.5, p.b) + line(p.r - 0.5, p.t, p.r - 0.5, p.b)}" stroke="${B.rim}" stroke-opacity="0.18" stroke-width="1.2"/><path d="${poly([[p.l, p.b - 1], ...shardsD.slice(0, -1), [p.r, p.b - 1]])}" fill="none" stroke="${B.glow}" stroke-opacity="0.35" stroke-width="1"/>`;
    }
    case 'trellis': { let lat = ''; for (let x = p.l; x < p.r; x += 22) lat += line(x, p.t, x + 22, p.b) + line(x + 22, p.t, x, p.b); return `<path d="${rect(p.l, p.t, w, 5) + rect(p.l, p.b - 5, w, 5)}" fill="#0a120d"/><path d="${lat}" stroke="#0a120d" stroke-width="2.5"/><path d="${line(p.l, p.t + 0.75, p.r, p.t + 0.75)}" stroke="${B.rim}" stroke-opacity="${p.d.ashRim === false ? 0.35 : 0.75}" stroke-width="${p.d.ashRim === false ? 1 : 1.5}"/><path d="${roots(r, (p.l + p.r) / 2 - 60, p.b, 70, 3) + roots(r, (p.l + p.r) / 2 + 70, p.b, 60, 2)}" fill="none" stroke="${B.detail}" stroke-width="1.6" stroke-opacity="0.5"/>`; }
    case 'beam': { let rv = ''; for (let x = p.l + 10; x < p.r; x += 34) rv += circle(x, p.t + h / 2, 1.8); return `<path d="${rect(p.l, p.t, w, 6) + rect(p.l, p.b - 6, w, 6) + rect(p.l, p.t + 6, w, h - 12)}" fill="#0b130e"/><path d="${rv}" fill="${B.rim}" fill-opacity="0.35"/><path d="${line(p.l, p.b - 0.5, p.r, p.b - 0.5)}" stroke="${B.rim}" stroke-opacity="0.2" stroke-width="1"/>`; }
    case 'ceiling': { let s = `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" fill="${mat}"/><rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" fill="#000" fill-opacity="0.35"/><path d="${line(p.l, p.b - 0.75, p.r, p.b - 0.75)}" stroke="${B.rim}" stroke-opacity="0.25" stroke-width="1.5"/>`; s += B.edge === 'snow' ? `<path d="${icicles(r, p.l, p.r, p.b, 26)}" fill="${B.glow}" fill-opacity="0.5"/>` : `<path d="${roots(r, p.l + w * 0.3, p.b, 50, 2) + roots(r, p.l + w * 0.7, p.b, 40, 2)}" fill="none" stroke="${B.glow}" stroke-width="1.4" stroke-opacity="0.2"/>`; return s; }
    case 'loft': { let pl = ''; for (let x = p.l; x < p.r; x += 36) pl += line(x, p.t + 2, x, p.b); return `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" fill="#22180f"/><path d="${pl}" stroke="#120c07" stroke-width="1.5"/><path d="${line(p.l, p.t + 0.75, p.r, p.t + 0.75)}" stroke="${B.rim}" stroke-opacity="0.5" stroke-width="1.5"/>` + edgeDetails(B, theme, { ...p, role: 'platform' }, r); }
    case 'slab': { const crack = `M${f(p.l + w * 0.35)},${f(p.t)}l12,${f(h * 0.4)}l-8,${f(h * 0.3)}l10,${f(h * 0.3)}`; return `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" rx="3" fill="${mat}"/><rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="${f(h)}" rx="3" fill="#000" fill-opacity="0.25"/><path d="${crack}" fill="none" stroke="#05070a" stroke-width="2"/><path d="${line(p.l + 3, p.t + 0.75, p.r - 3, p.t + 0.75)}" stroke="${B.rim}" stroke-opacity="0.35" stroke-width="1.2"/>`; }
    default: return '';
  }
}

/** A large block hanging over open space: a facade of the region's own architecture, not a dark slab. */
function facade(B, theme, p, defs, r, block) {
  const w = p.r - p.l, h = p.b - p.t;
  if (theme === 'library') {
    const b = bookcase(r, p.l, p.b, w, h - 10, 40, [8, 16]); // seen from afar: fewer, wider books (a lighter drawing to repaint)
    return `<path d="${b.carcass}" fill="#1a1009"/><path d="${b.boards}" fill="#0a0604"/><path d="${b.spines[0]}" fill="#5a2e1c" fill-opacity="0.55"/><path d="${b.spines[1]}" fill="#2f4030" fill-opacity="0.55"/><path d="${b.spines[2]}" fill="#6a5430" fill-opacity="0.55"/>`
      + `<rect x="${f(p.l)}" y="${f(p.t)}" width="${f(w)}" height="12" fill="${B.lip}"/><path d="${line(p.l, p.t + 0.75, p.r, p.t + 0.75)}" stroke="${B.rim}" stroke-width="1.5" stroke-opacity="0.75"/><rect x="${f(p.l)}" y="${f(p.b - 6)}" width="${f(w)}" height="6" fill="#0a0604"/>` + edgeDetails(B, theme, p, r);
  }
  let arches = '';
  const ah = Math.min(h * 0.55, 170), aw = Math.min(90, ah * 0.6), A = theme === 'clockworks' || theme === 'garden' ? roundArch : pointedArch;
  for (let x = p.l + 50; x < p.r - 50; x += aw + 60) arches += A(x + aw / 2, p.t + 30 + ah, aw, ah);
  return block(true, 140) + `<path d="${arches}" fill="#000" fill-opacity="0.38"/><path d="${arches}" fill="none" stroke="${B.rim}" stroke-opacity="0.07" stroke-width="1.2"/>`;
}

/** Markup for the supports layer and the terrain layer (glass and thin ice stay dynamic in the renderer). */
export function terrainArt(plan, data) {
  const theme = plan.theme, B = biomeOf(theme), defs = [materialPattern(theme)];
  const r = rng((data.width ?? 3000) + 17);
  const supports = plan.supports.map((s) => `<g data-support="${s.piece}">${supportMarkup(B, theme, s, defs)}</g>`).join('');
  const terrain = plan.pieces.filter((p) => !['glass', 'ice', 'offstage'].includes(p.role)).map((p) => `<g id="terrain-${p.name}" data-role="${p.role}"${p.hidden ? ' display="none"' : ''}>${pieceMarkup(B, theme, p, defs, r)}${p.d.slick ? slickSheen(B, p) : ''}</g>`).join('');
  return { defs: defs.join(''), supports, terrain };
}

/** Panes of glass laid over a slick floor. */
function slickSheen(B, p) {
  const w = p.r - p.l;
  let s = `<rect x="${f(p.l)}" y="${f(p.t - 1)}" width="${f(w)}" height="9" fill="${B.glow}" fill-opacity="0.18"/><path d="${line(p.l, p.t - 0.5, p.r, p.t - 0.5)}" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1"/>`;
  for (let x = p.l + 40; x < p.r - 20; x += 96) s += `<path d="${line(x, p.t, x + 18, p.t + 7)}" stroke="#ffffff" stroke-opacity="0.3" stroke-width="1"/>`;
  return s;
}
