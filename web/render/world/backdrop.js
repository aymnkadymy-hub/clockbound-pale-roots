// Parallax backdrop for a region: a sky and three silhouette depths, each with haze rising
// from its base, drawn only over the strip that the camera can actually reveal.
import { biomeOf, motifs } from './biomes.js';
import { f, rng, rect } from './shapes.js';

/** Back layers, far to near (parallax 1 = world speed). */
export const BACK_LAYERS = [
  { name: 'back-sky', p: 0.04 },
  { name: 'back-far', p: 0.18, depth: 'far' },
  { name: 'back-mid', p: 0.42, depth: 'mid' },
  { name: 'back-near', p: 0.72, depth: 'near' },
];

/** The camera's reach for a region: where its centre can go (SvgRenderer clamps to the limits). */
export function cameraReach(data) {
  const c = data.camera ?? {}, W = data.width ?? c.limitRight ?? 2200;
  const left = c.limitLeft ?? 0, right = c.limitRight ?? W, top = c.limitTop ?? -500, bottom = c.limitBottom ?? 1100;
  const camXmin = left + 576, camYmin = top + 324;
  return { camXmin, camXmax: Math.max(camXmin, right - 576), camYmin, camYmax: Math.max(camYmin, bottom - 324) };
}

/**
 * Layer coordinates a parallax layer can show. SvgRenderer puts layer point (lx, ly) on screen at
 * sx = lx - p (camX - 576), sy = ly - p (camY - 476) - 152 (and p = 1 is the world itself).
 */
export function layerExtent(data, p) {
  const c = cameraReach(data);
  return { x0: p * (c.camXmin - 576) - 120, x1: 1152 + p * (c.camXmax - 576) + 120, y0: 152 + p * (c.camYmin - 476) - 200, y1: 800 + p * (c.camYmax - 476) + 200 };
}

/** Layer y that sits on the floor line when the Shard stands on the region's spawn floor. */
export function horizon(data, p, nodeY) {
  const F = (data.player?.y ?? 674) + 26, camY0 = F - 26 + nodeY, syFloor = 350 - nodeY;
  return syFloor + 152 + p * (camY0 - 476);
}

const item = (it) => `<path d="${it.d}"${it.fill ? ` fill="${it.fill}"` : ' fill="none"'}${it.stroke ? ` stroke="${it.stroke}" stroke-width="${it.sw ?? 1}" stroke-linecap="round" stroke-linejoin="round"` : ''}${it.op !== undefined ? ` opacity="${it.op}"` : ''}${it.rule ? ` fill-rule="${it.rule}"` : ''}/>`;

/** Build the back layers: returns { defs, layers: [{name, parallax, html}] }. */
export function backdrop(data, theme, nodeY = -100) {
  const B = biomeOf(theme), seed = (data.terrain?.[0]?.seed ?? 7) * 7919 + (data.width ?? 3000);
  let defs = '';
  const layers = [];
  for (const spec of BACK_LAYERS) {
    const E = layerExtent(data, spec.p), base = horizon(data, spec.p, nodeY) + 30;
    let html = '';
    if (!spec.depth) {
      // the sky: a vertical gradient from the dark top to a lighter horizon, a faint glow
      const id = `sky-${theme}`, hz = Math.min(0.95, Math.max(0.05, (base - E.y0) / (E.y1 - E.y0)));
      defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(E.y0)}" x2="0" y2="${f(E.y1)}"><stop offset="0" stop-color="${B.sky[0]}"/><stop offset="${f(hz * 0.92)}" stop-color="${B.sky[1]}"/><stop offset="1" stop-color="${B.sky[2]}"/></linearGradient>`;
      defs += `<radialGradient id="${id}-glow"><stop offset="0" stop-color="${B.glow}" stop-opacity="0.16"/><stop offset="0.5" stop-color="${B.glow}" stop-opacity="0.05"/><stop offset="1" stop-color="${B.glow}" stop-opacity="0"/></radialGradient>`;
      html += `<rect x="${f(E.x0)}" y="${f(E.y0)}" width="${f(E.x1 - E.x0)}" height="${f(E.y1 - E.y0)}" fill="url(#${id})"/>`;
      html += `<ellipse cx="${f(E.x0 + (E.x1 - E.x0) * 0.38)}" cy="${f(base - 300)}" rx="700" ry="420" fill="url(#${id}-glow)"/>`;
    } else {
      const r = rng(seed + spec.p * 1000);
      const items = motifs(theme, { depth: spec.depth, r, x0: E.x0, x1: E.x1, base, top: E.y0, bottom: E.y1 });
      html += items.map(item).join('');
      // haze rising from the layer's base, so each depth sits apart from the next
      const hid = `haze-${theme}-${spec.depth}`, hTop = base - (spec.depth === 'far' ? 260 : spec.depth === 'mid' ? 200 : 140);
      defs += `<linearGradient id="${hid}" gradientUnits="userSpaceOnUse" x1="0" y1="${f(hTop)}" x2="0" y2="${f(base + 60)}"><stop offset="0" stop-color="${B.haze}" stop-opacity="0"/><stop offset="1" stop-color="${B.haze}" stop-opacity="${spec.depth === 'far' ? 0.55 : spec.depth === 'mid' ? 0.4 : 0.22}"/></linearGradient>`;
      html += `<rect x="${f(E.x0)}" y="${f(hTop)}" width="${f(E.x1 - E.x0)}" height="${f(base + 60 - hTop)}" fill="url(#${hid})"/>`;
    }
    layers.push({ name: spec.name, parallax: spec.p, html });
  }
  return { defs, layers };
}
