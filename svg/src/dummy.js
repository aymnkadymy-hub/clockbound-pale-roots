// Training dummy ("practice effigy") rig, transcribed from scripts/combat/training_dummy.gd.
import { poly, line, polyline, circle } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();

/**
 * @param {object} p
 * @param {number} [p.health]    0..3 (lost hp draws silk tears)
 * @param {number} [p.healthMax]
 * @param {number} [p.sway]      -1..1 (hit sway)
 * @param {number} [p.clock]
 * @param {boolean} [p.flash]
 * @param {number} [p.reform]    0..1 when health is 0 (reforming progress)
 */
export function dummyParts(p = {}) {
  const health = p.health ?? 3, healthMax = p.healthMax ?? 3, sway = p.sway ?? 0, clock = p.clock ?? 0;
  const base = poly([[-23, 33], [-12, 26], [-4, 27], [0, 8], [5, 27], [16, 28], [23, 33]], '#445960')
    + polyline([[-21, 32], [-7, 29], [0, 10], [3, 29], [20, 32]], '#93a5a3', 1.5);
  if (health <= 0) {
    const progress = Math.min(1, Math.max(0, p.reform ?? 0)), s = smooth(0.15, 1, progress);
    const shards = [];
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7, dest = [Math.cos(a) * 13, Math.sin(a) * 13 - 9], start = [-21 + i * 7, 26];
      const pt = [start[0] + (dest[0] - start[0]) * s, start[1] + (dest[1] - start[1]) * s];
      shards.push(line([0, 11], pt, 'rgba(122,158,161,0.28)', 0.8), poly([[pt[0] - 3, pt[1] - 3], [pt[0] + 4, pt[1] - 2], [pt[0] + 2, pt[1] + 4]], '#a9b7af'));
    }
    return { base, body: shards.join(''), bodyTransform: '' };
  }
  const cloth = p.flash ? '#b4bdb4' : '#607888';
  const dial = [];
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rx = Math.cos(a), ry = Math.sin(a); dial.push(line([rx * 6, -13 + ry * 6], [rx * 7.8, -13 + ry * 7.8], '#746d52', 0.9)); }
  const tears = [];
  for (let i = 0; i < healthMax - health; i++) { const o = i * 4; tears.push(polyline([[-4 + o, -23], [-2 + o, -18], [-5 + o, -14], [-2 + o, -7]], '#273b43', 1.1, 'butt')); }
  const body = [
    poly([[-18, -14], [-8, -25], [9, -25], [19, -12], [16, 15], [7, 11], [3, 21], [-5, 15], [-16, 18]], '#17232c'),
    poly([[-16, -13], [-8, -23], [9, -22], [16, -11], [12, 11], [6, 7], [2, 17], [-7, 11], [-13, 14]], cloth),
    polyline([[-11, -11], [-9, 4], [-12, 12]], '#92a7ad', 1.1),
    line([-17, -8], [16, 2], '#121922', 3), line([11, -14], [-10, 10], '#23212b', 2.2),
    circle([0, -13], 12, '#ae925c'), circle([0, -13], 10, '#243740'), circle([0, -13], 8, p.flash ? '#eee3c5' : '#c4c8b5'),
    ...dial,
    line([0, -13], [2, -19], '#3c4743', 1.1), line([0, -13], [-4, -10], '#3c4743', 1.4), circle([0, -13], 1.4, '#a37d43'),
    ...tears,
  ].join('');
  const rot = sway * 0.11 + Math.sin(clock * 2) * 0.018;
  return { base, body, bodyTransform: `translate(${f(sway * 5)},0) rotate(${f(rot * 180 / Math.PI)})` };
}

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

export function dummySvg(pose = {}, opts = {}) {
  const q = dummyParts(pose);
  const vb = opts.viewBox ?? '-40 -40 80 80';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${opts.width ?? 160}" height="${opts.height ?? 160}">`
    + `<title>Training dummy</title><g id="dummy"><g id="base">${q.base}</g><g id="body" transform="${q.bodyTransform}">${q.body}</g></g></svg>`;
}
