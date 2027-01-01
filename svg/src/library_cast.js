// The Inverted Library's cast: the Page Wraith (a whirl of torn pages around an iron spine),
// the Glass Gargoyle (a crouched reading-room statue of volcanic glass), and the pages and
// shards they throw. Hand-drawn feel: curves, two-tone shading, ragged edges.
// Local space: origin at the body centre, facing +x.
import { circle, lightened, darkened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', PAGE = '#e3dac3', PAGE_D = '#b9ad92', IRON = '#3b3f46', IRON_L = '#6f7680', GLOW = '#8fe0ff', GLASS = '#1e2a38', GLASS_L = '#5f8aa6', GLASS_EDGE = '#bfe3f5';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/** One torn page: a slightly bent quad with a line or two of faded script. */
function page(cx, cy, rot, w = 14, h = 18, tint = PAGE) {
  const c = Math.cos(rot), s = Math.sin(rot), P = (x, y) => `${f(cx + x * c - y * s)},${f(cy + x * s + y * c)}`;
  return `<path d="M${P(-w / 2, -h / 2)} L${P(w / 2 - 2, -h / 2 + 1)} L${P(w / 2, h / 2 - 3)} L${P(-w / 2 + 3, h / 2)} Z" fill="${tint}"/><path d="M${P(-w / 2, -h / 2)} L${P(-w / 2 + 3, h / 2)} L${P(-w / 2 + 6, h / 2 - 1)} L${P(-w / 2 + 3, -h / 2)} Z" fill="${darkened(tint, 0.15)}"/>`
    + stroke(`M${P(-w / 2 + 3, -h / 2 + 5)} L${P(w / 2 - 4, -h / 2 + 5)} M${P(-w / 2 + 3, -h / 2 + 9)} L${P(w / 2 - 5, -h / 2 + 9)} M${P(-w / 2 + 3, -h / 2 + 13)} L${P(w / 2 - 7, -h / 2 + 13)}`, '#8a8070', 0.6);
}

/** @returns {{shadow:string, body:string, bodyTransform:string, ashes:string}} */
export function wraithParts(p = {}) {
  const state = p.state ?? 'drift', clock = p.clock ?? 0, exposed = !!p.exposed, scatter = p.scatter ?? 0, tell = p.tell ?? 0, flash = !!p.flash;
  const out = { shadow: '', body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') {
    out.ashes = [0, 1, 2, 3, 4, 5].map((i) => page(-30 + i * 12, 14 + (i % 2) * 4, (i - 2) * 0.3, 12, 15, PAGE_D)).join('') + stroke('M-6,10 L6,10', IRON, 4, 'butt');
    return out;
  }
  const n = 11, radius = 16 + (exposed ? 22 : 0) + scatter * 30 - tell * 8;
  let s = '';
  // pages in two rings, whirling; the far half drawn first
  const pages = [];
  for (let i = 0; i < n; i++) {
    const a = clock * (1.6 + (i % 3) * 0.3) + i * (Math.PI * 2 / n), r = radius + (i % 2) * 9 + Math.sin(clock * 3 + i) * 3;
    pages.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.65 + Math.sin(clock * 2 + i) * 2, rot: a + Math.sin(clock + i) * 0.5, depth: Math.sin(a) });
  }
  pages.sort((a, b) => a.depth - b.depth);
  for (const pg of pages.filter((q) => q.depth < 0)) s += page(pg.x, pg.y, pg.rot, 13, 17, PAGE_D);
  // the iron spine: a clasp with rivets, a faint face of a reader in the gap when exposed
  s += path('M-5,-16 C-7,-8 -7,8 -5,16 L5,16 C7,8 7,-8 5,-16 Z', flash ? '#9aa3ad' : IRON) + path('M-5,-16 C-7,-8 -7,8 -5,16 L-1,16 C-2,8 -2,-8 -1,-16 Z', flash ? '#7a838d' : darkened(IRON, 0.35));
  for (const y of [-11, -4, 3, 10]) s += circle([2, y], 1.1, IRON_L);
  s += stroke('M-3,-14 L3,-14 M-3,14 L3,14', IRON_L, 1.2);
  if (exposed) s += `<ellipse cx="0" cy="-1" rx="9" ry="12" fill="${GLOW}" fill-opacity="${f(0.16 + Math.sin(clock * 8) * 0.06)}"/>` + stroke('M-3,-4 L-1,-4 M1,-4 L3,-4 M-2,3 C-1,4 1,4 2,3', GLOW, 1);
  for (const pg of pages.filter((q) => q.depth >= 0)) s += page(pg.x, pg.y, pg.rot, 14, 18, PAGE);
  if (state === 'flutter') s += `<circle cx="0" cy="0" r="${f(radius + 14 + tell * 10)}" fill="none" stroke="${PAGE}" stroke-opacity="${f(0.25 + tell * 0.3)}" stroke-width="1" stroke-dasharray="3 5"/>`;
  out.body = s;
  out.bodyTransform = `translate(0,${f(Math.sin(clock * 1.3) * 3)})`;
  return out;
}

/** @returns {{shadow:string, body:string, bodyTransform:string, ashes:string}} */
export function gargoyleParts(p = {}) {
  const state = p.state ?? 'perch', clock = p.clock ?? 0, tell = p.tell ?? 0, cracks = p.cracks ?? 0, flash = !!p.flash;
  const out = { shadow: `<ellipse cx="0" cy="22" rx="24" ry="5" fill="rgba(3,5,10,0.35)"/>`, body: '', bodyTransform: '', ashes: '' };
  if (state === 'dead') {
    out.ashes = [[-20, 18, 0.4], [-8, 20, -0.8], [6, 16, 1.2], [18, 20, 0.1], [0, 10, 2.2]].map(([x, y, r]) => `<path d="M${f(x)},${f(y)} l${f(Math.cos(r) * 7)},${f(Math.sin(r) * 7)} l${f(-Math.sin(r) * 4)},${f(Math.cos(r) * 4)} Z" fill="${GLASS_L}" stroke="${GLASS_EDGE}" stroke-width="0.6"/>`).join('');
    return out;
  }
  // pale blue-grey stone: a statue against the dark shelves (the dark glass sat at the shelves' own lightness)
  const glass = flash ? '#d9f1ff' : '#4a5d72', light = flash ? '#eaf7ff' : '#9ec0d6', jaw = state === 'screech' ? 6 + tell * 8 : state === 'rest' ? 10 : 0, lean = state === 'screech' ? -4 - tell * 4 : state === 'rest' ? 3 : 0;
  let s = '';
  // folded wings behind, ribbed
  s += path('M-10,-8 C-22,-26 -34,-22 -36,-4 C-30,-10 -22,-8 -14,2 Z', glass) + stroke('M-14,0 C-20,-10 -26,-14 -32,-14 M-16,-4 C-22,-14 -28,-18 -34,-16', light, 0.8);
  s += path('M4,-10 C14,-28 28,-24 30,-6 C24,-12 16,-10 8,0 Z', glass) + stroke('M8,-2 C14,-12 20,-16 26,-16', light, 0.8);
  // crouched body: haunches, chest, the head thrust forward
  s += path(`M-18,18 C-26,6 -22,-10 -8,-14 C4,-18 14,-12 18,${f(-4 + lean)} C22,6 16,16 8,20 Z`, glass) + path(`M-18,18 C-26,6 -22,-10 -8,-14 C-4,-6 -4,6 -2,18 Z`, darkened(glass, 0.35));
  s += stroke('M-16,14 C-14,4 -10,-4 -4,-10', light, 1) + stroke('M12,-8 C18,-2 18,8 12,16', GLASS_EDGE, 1.2); // edge lights
  s += path(`M-20,20 L-8,20 L-6,24 L-22,24 Z`, darkened(glass, 0.2)) + path(`M4,20 L18,20 L20,24 L2,24 Z`, darkened(glass, 0.2)); // claws
  // head with a hinged jaw, glass teeth, a hollow eye
  s += path(`M10,${f(-10 + lean)} C12,-22 26,-24 32,${f(-14 + lean)} C34,${f(-6 + lean)} 28,${f(-2 + lean)} 18,${f(-2 + lean)} Z`, glass) + path(`M18,${f(-2 + lean)} C24,${f(-2 + lean + jaw * 0.2)} 30,${f(2 + lean + jaw)} 34,${f(-2 + lean + jaw)} C30,${f(-4 + lean + jaw * 0.6)} 24,${f(-4 + lean + jaw * 0.3)} 18,${f(-2 + lean)} Z`, darkened(glass, 0.2));
  for (let i = 0; i < 4; i++) s += path(`M${f(21 + i * 3)},${f(-2 + lean)} l1.2,${f(2 + jaw * 0.35)} l1.2,${f(-2 - jaw * 0.35)} Z`, GLASS_EDGE);
  s += circle([24, -14 + lean], 2.8, '#0a1018') + circle([25, -15 + lean], 1, state === 'screech' ? '#ff8a60' : GLOW);
  s += stroke(`M14,${f(-18 + lean)} L20,${f(-22 + lean)} M24,${f(-22 + lean)} L28,${f(-26 + lean)}`, light, 1.4); // horns
  if (state === 'screech') s += [0, 1, 2].map((i) => `<path d="M${f(34 + i * 7)},${f(-8 + lean - i * 2)} q4,${f(4 + tell * 3)} 0,${f(8 + tell * 6)}" fill="none" stroke="${GLASS_EDGE}" stroke-opacity="${f(0.6 - i * 0.15)}" stroke-width="1"/>`).join('');
  for (let i = 0; i < cracks; i++) s += stroke([`M-6,-6 L-2,0 L-5,6`, `M8,-10 L10,-2 L6,4`, `M-14,8 L-9,12 L-12,18`][i], GLASS_EDGE, 0.8);
  if (state === 'stun') s += [0, 1, 2].map((i) => circle([-8 + i * 8, -28 + Math.sin(clock * 9 + i) * 3], 1.5, GLOW)).join('');
  out.body = s;
  out.bodyTransform = `translate(0,${f(state === 'rest' ? 2 : 0)})`;
  return out;
}

/** A thrown page: tumbling. */
export function pageMarkup(vx, vy, life) { return page(0, 0, Math.atan2(vy, vx) + life * 9, 12, 15, PAGE); }
/** A glass shard: a sliver along its flight. */
export function shardMarkup(vx, vy) {
  const a = Math.atan2(vy, vx), c = Math.cos(a), s = Math.sin(a);
  return `<path d="M${f(c * 9)},${f(s * 9)} L${f(-c * 7 - s * 3)},${f(-s * 7 + c * 3)} L${f(-c * 5)},${f(-s * 5)} L${f(-c * 7 + s * 3)},${f(-s * 7 - c * 3)} Z" fill="${GLASS_L}" stroke="${GLASS_EDGE}" stroke-width="0.7"/>`;
}
