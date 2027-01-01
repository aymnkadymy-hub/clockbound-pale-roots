// The ending drawn (web/game/ending.js holds its timing). Four shots over a veil that fades the world out:
//   reflection: the Shard turns from the mirror and walks away; its reflection does not follow
//   root:       a white root under the kingdom, and a light waking in it
//   lamp:       Nell, the lamp girl of the first region, still holding her lamp
//   card:       the game's name, one line, the journey's numbers, and a new journey
// Everything is drawn with the game's own rigs (svg/src/hero5.js, svg/src/souls.js) in the HUD's palette and type.
import { t, isRtl } from '../game/strings.js';
import { text } from './hud_view.js';
import { heroParts5 } from '../../svg/src/hero5.js';
import { gaitParams } from '../../svg/src/gait.js';
import { soulParts } from '../../svg/src/souls.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const IVORY = '#e6e2d6', BRASS = '#c9a86a', SAND = '#b9a77f', GLOW = '#ffe9b0';
const smooth = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
const PART_ORDER = ['cape', 'legBack', 'legFront', 'torso', 'hood', 'mask', 'arm', 'sweep', 'weapon'];

/** The Shard at (x, y) (its body's centre), drawn `s` times larger, facing `face`. */
function shard(pose, x, y, s, face, extra = '') {
  const parts = heroParts5(pose);
  return `<g transform="translate(${f(x)},${f(y)}) scale(${f(face * s)},${f(s)})"${extra}>${PART_ORDER.map((k) => parts[k]).join('')}</g>`;
}

function reflectionShot(e, W, H, clock) {
  const horizon = H * 0.66, s = 2.6, x0 = W * 0.47, turn = 2.2;
  // a slow walk with planted feet: the gait advances by the distance covered (svg/src/gait.js)
  const walkT = Math.max(0, e.t - turn), speed = 30, dist = walkT * speed, ratio = 110 / 280;
  const cycle = gaitParams(ratio).cycle, phase = (dist / cycle) * Math.PI * 2;
  const walking = e.t >= turn, x = x0 + dist * s;
  const pose = walking ? { state: 'run', speedRatio: ratio, gait: phase, stride: Math.sin(phase), clock, flutter: Math.sin(clock * 2) * 0.6, lean: 0.03 }
    : { state: 'idle', clock, flutter: Math.sin(clock * 1.5) * 0.4 };
  const still = { state: 'idle', clock: turn, flutter: 0 }; // the reflection keeps the last instant it shared
  let m = `<defs><linearGradient id="end-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#090d13"/><stop offset="1" stop-color="#1b2431"/></linearGradient>`
    + `<linearGradient id="end-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16202c"/><stop offset="1" stop-color="#06090d"/></linearGradient>`
    + `<clipPath id="end-below"><rect x="0" y="${f(horizon)}" width="${W}" height="${f(H - horizon)}"/></clipPath></defs>`;
  m += `<rect x="0" y="0" width="${W}" height="${f(horizon)}" fill="url(#end-sky)"/><rect x="0" y="${f(horizon)}" width="${W}" height="${f(H - horizon)}" fill="url(#end-glass)"/>`;
  for (let i = 0; i < 7; i++) m += `<line x1="${f(W * (0.08 + i * 0.13))}" y1="${f(horizon + 12 + i * 9)}" x2="${f(W * (0.16 + i * 0.13))}" y2="${f(horizon + 12 + i * 9)}" stroke="#9fb4c6" stroke-opacity="0.08" stroke-width="1"/>`;
  m += `<line x1="0" y1="${f(horizon)}" x2="${W}" y2="${f(horizon)}" stroke="#c9d6e2" stroke-opacity="0.25" stroke-width="1"/>`;
  // the reflection under the glass: where the Shard stood, facing where it faced, never following
  m += `<g clip-path="url(#end-below)" opacity="0.5"><g transform="translate(${f(x0)},${f(horizon + 26 * s)}) scale(${f(-s)},${f(-s)})">${PART_ORDER.map((k) => heroParts5(still)[k]).join('')}</g></g>`;
  m += `<rect x="0" y="${f(horizon)}" width="${W}" height="${f(H - horizon)}" fill="#0b1622" fill-opacity="0.35"/>`;
  m += shard(pose, x, horizon - 26 * s, s, walking ? 1 : -1);
  return m;
}

function rootShot(e, W, H, clock, T, rtl) {
  const bud = [W * 0.52, H * 0.46], grow = smooth(e.t / 4.5);
  let m = `<defs><linearGradient id="end-earth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0a09"/><stop offset="1" stop-color="#18120c"/></linearGradient>`
    + `<radialGradient id="end-bud"><stop offset="0" stop-color="${GLOW}" stop-opacity="0.95"/><stop offset="0.35" stop-color="${GLOW}" stop-opacity="0.35"/><stop offset="1" stop-color="${GLOW}" stop-opacity="0"/></radialGradient></defs>`;
  m += `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#end-earth)"/>`;
  for (let i = 0; i < 5; i++) m += `<path d="M0,${f(H * (0.18 + i * 0.17))} C${f(W * 0.3)},${f(H * (0.15 + i * 0.17))} ${f(W * 0.6)},${f(H * (0.22 + i * 0.17))} ${W},${f(H * (0.17 + i * 0.17))}" fill="none" stroke="#2a2117" stroke-width="2" stroke-opacity="0.7"/>`;
  const main = `M-30,${f(H * 0.36)} C${f(W * 0.2)},${f(H * 0.3)} ${f(W * 0.36)},${f(H * 0.52)} ${f(bud[0])},${f(bud[1])} S${f(W * 0.82)},${f(H * 0.58)} ${W + 30},${f(H * 0.5)}`;
  const branches = [`M${f(W * 0.3)},${f(H * 0.38)} C${f(W * 0.32)},${f(H * 0.5)} ${f(W * 0.27)},${f(H * 0.6)} ${f(W * 0.3)},${f(H * 0.72)}`,
    `M${f(W * 0.66)},${f(H * 0.52)} C${f(W * 0.7)},${f(H * 0.4)} ${f(W * 0.76)},${f(H * 0.32)} ${f(W * 0.8)},${f(H * 0.2)}`,
    `M${f(W * 0.12)},${f(H * 0.34)} C${f(W * 0.1)},${f(H * 0.24)} ${f(W * 0.14)},${f(H * 0.16)} ${f(W * 0.11)},${f(H * 0.06)}`];
  for (const [d, w0] of [[main, 1], ...branches.map((b) => [b, 0.45])]) {
    m += `<path d="${d}" fill="none" stroke="#5f584c" stroke-width="${f(24 * w0)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#d7d0c0" stroke-width="${f(17 * w0)}" stroke-linecap="round"/>`
      + `<path d="${d}" fill="none" stroke="#f3eee2" stroke-width="${f(5 * w0)}" stroke-linecap="round" stroke-opacity="0.55" transform="translate(0,-3)"/>`;
  }
  // the light waking in it, and motes rising from it
  m += `<circle cx="${f(bud[0])}" cy="${f(bud[1])}" r="${f(10 + 110 * grow)}" fill="url(#end-bud)" opacity="${f(0.3 + 0.7 * grow)}"/>`;
  m += `<circle cx="${f(bud[0])}" cy="${f(bud[1])}" r="${f(4 + 3 * grow + Math.sin(clock * 3) * 0.8)}" fill="#fff8e6"/>`;
  for (let i = 0; i < 14; i++) {
    const rise = ((e.t * 22 + i * 31) % 160), x = bud[0] + Math.sin(i * 1.7 + e.t * 0.8) * (16 + i * 3), y = bud[1] - rise;
    m += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.2 + (i % 3) * 0.5)}" fill="${GLOW}" fill-opacity="${f(grow * Math.max(0, 1 - rise / 160) * 0.8)}"/>`;
  }
  m += text(W * 0.5, H * 0.84, T('ending.root'), 24, IVORY, 'middle', rtl, rtl ? '' : ' font-style="italic"');
  return m;
}

function lampShot(e, W, H, clock, T, rtl) {
  const ground = H * 0.72, s = 3.1, x = W * 0.5, flick = 0.85 + Math.sin(clock * 9) * 0.06 + Math.sin(clock * 23) * 0.04;
  const lamp = [x + 3 * s, ground - 14 * s];
  let m = `<defs><linearGradient id="end-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06080c"/><stop offset="1" stop-color="#10161d"/></linearGradient>`
    + `<radialGradient id="end-lamp"><stop offset="0" stop-color="${GLOW}" stop-opacity="0.55"/><stop offset="0.5" stop-color="${GLOW}" stop-opacity="0.12"/><stop offset="1" stop-color="${GLOW}" stop-opacity="0"/></radialGradient></defs>`;
  m += `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#end-night)"/><rect x="0" y="${f(ground)}" width="${W}" height="${f(H - ground)}" fill="#07090c"/>`;
  m += `<line x1="0" y1="${f(ground)}" x2="${W}" y2="${f(ground)}" stroke="#3a4650" stroke-opacity="0.6"/>`;
  m += `<circle cx="${f(lamp[0])}" cy="${f(lamp[1])}" r="${f(230 * flick)}" fill="url(#end-lamp)"/>`;
  m += `<g transform="translate(${f(x)},${f(ground)}) scale(${f(s)})">${soulParts({ kind: 'nell', clock }).body}</g>`;
  m += text(W * 0.5, H * 0.88, T('ending.lamp'), 24, IVORY, 'middle', rtl, rtl ? '' : ' font-style="italic"');
  return m;
}

function cardShot(e, W, H, T, rtl, clock) {
  let m = `<rect x="0" y="0" width="${W}" height="${H}" fill="#05070b"/>`;
  m += text(W * 0.5, H * 0.34, 'Clockbound', 56, IVORY, 'middle', false, ' font-style="italic"') + text(W * 0.5, H * 0.34 + 34, 'Pale Roots', 20, SAND, 'middle', false);
  m += `<path d="M${f(W * 0.5 - 90)},${f(H * 0.34 + 52)} L${f(W * 0.5 - 8)},${f(H * 0.34 + 52)} M${f(W * 0.5 + 8)},${f(H * 0.34 + 52)} L${f(W * 0.5 + 90)},${f(H * 0.34 + 52)}" stroke="${BRASS}" stroke-width="0.9" stroke-opacity="0.8"/>`
    + `<circle cx="${f(W * 0.5)}" cy="${f(H * 0.34 + 52)}" r="3" fill="none" stroke="${BRASS}" stroke-width="0.9"/>`;
  m += text(W * 0.5, H * 0.56, T('ending.card'), 26, IVORY, 'middle', rtl, rtl ? '' : ' font-style="italic"') // Arabic is never slanted;
  const sep = '   ·   ', row = [`${T('ending.time')} ${e.time}`, `${T('ending.deaths')} ${e.stats.deaths}`, `${T('ending.kills')} ${e.stats.kills}`].join(sep);
  m += text(W * 0.5, H * 0.67, row, 16, SAND, 'middle', rtl);
  if (e.t >= 1.5) m += text(W * 0.5, H * 0.8, `${T('ending.new')}  ·  E`, 17, BRASS, 'middle', rtl, ` fill-opacity="${f(0.55 + 0.4 * Math.sin(clock * 2.4))}"`);
  return m;
}

/** The ending over the whole screen, or '' when none plays. */
export function endingMarkup(scene, viewport, lang = 'en') {
  const e = scene.ending; if (!e) return '';
  const [W, H] = viewport, rtl = isRtl(lang), T = (k) => t(lang, k), clock = e.age;
  let shot = '';
  if (e.shot === 'reflection') shot = reflectionShot(e, W, H, clock);
  else if (e.shot === 'root') shot = rootShot(e, W, H, clock, T, rtl);
  else if (e.shot === 'lamp') shot = lampShot(e, W, H, clock, T, rtl);
  else shot = cardShot(e, W, H, T, rtl, clock);
  return `<g class="ending" data-shot="${e.shot}"><rect x="0" y="0" width="${W}" height="${H}" fill="#020305" fill-opacity="${f(e.veil)}"/>`
    + `<g opacity="${f(e.alpha * e.veil)}">${shot}</g></g>`;
}
