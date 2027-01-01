// Rigs for the Obsidian Metropolis enemies. Local space: origin at the body centre, y down,
// drawn facing +x (the scene flips with scale(facing,1)).
import { poly, line, polyline, circle, arc, darkened, lightened } from './hero.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const INK = '#0b0f16', GLASS = '#9fd3e6', GLASS_D = '#4f7f8f', GLASS_L = '#dff6ff', VELVET = '#4a1f3a', VELVET_D = '#2a1020', GOLD = '#b89a5a', SILK = '#15121a', BONE = '#d9d2c4';

/** Hollowed Aristocrat: very tall and thin, torn velvet finery, a glass umbrella. */
export function aristocratParts(p = {}) {
  const state = p.state ?? 'patrol', clock = p.clock ?? 0, tell = p.tell ?? 0, walking = p.walking ?? 0, flash = !!p.flash, parry = !!p.parry;
  const glide = Math.sin(clock * 5) * 3 * walking, breathe = Math.sin(clock * 1.4);
  // a wine-red coat: it differs from the violet city in hue and lightness (the shared velvet sat at the street's own lightness)
  const velvet = flash ? '#b088a0' : '#93304a', velvetD = flash ? '#8a6078' : '#621f30';
  const out = { shadow: `<ellipse cx="0" cy="42" rx="18" ry="5" fill="rgba(3,5,10,0.4)"/>` };
  // stilt-thin legs
  out.legs = polyline([[-5, 8], [-8 + glide, 26], [-6 + glide * 1.3, 42]], INK, 5) + polyline([[5, 8], [8 - glide, 26], [7 - glide * 1.3, 42]], INK, 5)
    + line([-10 + glide * 1.3, 42], [-1 + glide * 1.3, 42], GOLD, 2.5, 'round') + line([2 - glide * 1.3, 42], [12 - glide * 1.3, 42], GOLD, 2.5, 'round');
  let lean = 0, tilt = 0;
  if (state === 'windup' || state === 'riposte') { lean = -4 - tell * 3; tilt = -0.08 - tell * 0.08; }
  else if (state === 'strike') { lean = 8; tilt = 0.14; }
  else if (state === 'recover') { lean = 3; tilt = 0.06; }
  else if (state === 'hurt') { lean = -6; tilt = -0.2; }
  else if (state === 'turning') { tilt = 0.03 * Math.sin(clock * 12); }
  out.bodyTransform = `translate(${f(lean)},${f(breathe)}) rotate(${f(tilt * 180 / Math.PI)})`;
  // coat with tattered hem, thin torso, ruff collar, elongated pale head with hollow eyes
  let body = poly([[-10, -28], [10, -28], [13, 6], [11, 24 + Math.sin(clock * 3) * 2], [4, 20], [0, 30], [-5, 20], [-12, 26], [-13, 6]], velvetD);
  body += poly([[-8, -26], [8, -26], [10, 4], [7, 18], [-7, 18], [-10, 4]], velvet);
  body += line([-6, -20], [6, -18], GOLD, 1) + line([-7, -8], [7, -6], GOLD, 0.8) + circle([0, -14], 1.6, GOLD) + circle([0, -4], 1.6, GOLD);
  body += poly([[-13, -30], [13, -30], [10, -24], [-10, -24]], BONE); // ruff
  body += poly([[-7, -34], [7, -34], [8, -46], [6, -58], [0, -62], [-6, -58], [-8, -46]], flash ? '#f4f0ea' : BONE);
  body += poly([[-4, -52], [-1, -51], [-2, -46], [-5, -47]], INK) + poly([[1, -51], [4, -52], [5, -47], [2, -46]], INK); // hollow eyes
  body += line([-2, -41], [2, -41], '#6a5a60', 1) + polyline([[-7, -56], [-9, -64], [-3, -70], [5, -70], [9, -64], [7, -56]], velvetD, 3); // top hat brim/crown
  body += poly([[-7, -64], [7, -64], [6, -82], [-6, -82]], velvetD) + line([-7, -66], [7, -66], GOLD, 1);
  // left arm trailing; right arm holds the umbrella
  body += polyline([[-9, -22], [-16, -4], [-12, 10]], INK, 4) + polyline([[-9, -22], [-16, -4], [-12, 10]], velvet, 2.5);
  let hand = [14, -6], tipAngle = -0.35, open = parry || state === 'windup' || state === 'riposte';
  if (state === 'strike') { hand = [22, -14]; tipAngle = 0; }
  else if (state === 'windup' || state === 'riposte') { hand = [10, -30 - tell * 8]; tipAngle = -1.2 - tell * 0.4; }
  else if (state === 'hurt' || p.umbrellaDown) { hand = [8, 0]; tipAngle = 0.6; } // the umbrella knocked aside
  body += polyline([[9, -22], hand], INK, 4) + polyline([[9, -22], hand], velvet, 2.5) + circle(hand, 2.4, BONE);
  // umbrella: a glass shaft with a glass canopy (closed = narrow spike, open = fan shield)
  const ax = Math.cos(tipAngle), ay = Math.sin(tipAngle);
  const tip = [hand[0] + ax * 46, hand[1] + ay * 46];
  body += line(hand, tip, GLASS_D, 2.2) + line(hand, tip, GLASS_L, 0.8);
  if (open) {
    const cx = hand[0] + ax * 30, cy = hand[1] + ay * 30, n = parry ? 1.0 : 0.6 + tell * 0.4;
    for (let i = -3; i <= 3; i++) {
      const a = tipAngle + i * 0.26 * n;
      body += line([cx - ax * 8, cy - ay * 8], [cx - ax * 8 + Math.cos(a) * 24 * n, cy - ay * 8 + Math.sin(a) * 24 * n], GLASS, 1.2);
    }
    body += poly([[cx - ax * 8, cy - ay * 8], [cx - ax * 8 + Math.cos(tipAngle - 0.78 * n) * 24 * n, cy - ay * 8 + Math.sin(tipAngle - 0.78 * n) * 24 * n], [cx + ax * 12 * n, cy + ay * 12 * n], [cx - ax * 8 + Math.cos(tipAngle + 0.78 * n) * 24 * n, cy - ay * 8 + Math.sin(tipAngle + 0.78 * n) * 24 * n]], parry ? 'rgba(223,246,255,0.55)' : 'rgba(159,211,230,0.35)');
  } else {
    body += poly([[hand[0] + ax * 14 - ay * 3, hand[1] + ay * 14 + ax * 3], tip, [hand[0] + ax * 14 + ay * 3, hand[1] + ay * 14 - ax * 3]], 'rgba(159,211,230,0.5)');
  }
  out.body = body;
  out.ashes = state === 'dead' ? poly([[-28, 40], [-14, 32], [0, 36], [14, 30], [28, 40]], '#3a2a38') + [0, 1, 2, 3, 4, 5].map((i) => poly([[-24 + i * 9, 38], [-20 + i * 9, 26 + (i % 3) * 3], [-16 + i * 9, 38]], GLASS)).join('') + line([-10, 24], [18, 12], GLASS_D, 2) : '';
  return out;
}

/** Glass Hound: low obsidian-glass dog, eyeless, silk-threaded joints. */
export function houndParts(p = {}) {
  const state = p.state ?? 'sleep', clock = p.clock ?? 0, running = p.running ?? 0, flash = !!p.flash, bite = p.bite ?? 0;
  const g = flash ? GLASS_L : GLASS, gd = flash ? GLASS : GLASS_D;
  const asleep = state === 'sleep', alert = state === 'alert';
  const gait = Math.sin(clock * 16) * 6 * running;
  const out = { shadow: `<ellipse cx="0" cy="18" rx="30" ry="5" fill="rgba(3,5,10,0.45)"/>` };
  let s = '';
  if (asleep) {
    s += poly([[-26, 16], [-24, 2], [-10, -8], [14, -8], [26, 2], [28, 16]], gd) + poly([[-22, 14], [-20, 4], [-8, -4], [12, -4], [22, 4], [24, 14]], g);
    s += poly([[8, -4], [26, -6], [30, 4], [24, 10], [12, 8]], gd) + poly([[10, -2], [24, -4], [27, 4], [22, 8], [12, 6]], g); // head tucked
    s += polyline([[-24, 2], [-30, -4], [-26, -8]], gd, 2); // tail
  } else {
    const headY = alert ? -26 : -10 - bite * 6, headX = 22 + bite * 8;
    // legs
    s += line([-18, 4], [-22 + gait, 16], gd, 4) + line([18, 4], [22 - gait, 16], gd, 4) + line([-10, 4], [-8 - gait, 16], gd, 3) + line([10, 4], [12 + gait, 16], gd, 3);
    // body
    s += poly([[-28, 8], [-24, -6], [-8, -12], [14, -12], [22, -4], [24, 8]], gd) + poly([[-24, 6], [-20, -4], [-8, -9], [12, -9], [19, -2], [20, 6]], g);
    for (let i = 0; i < 3; i++) s += line([-16 + i * 10, -8], [-12 + i * 10, 4], SILK, 1.6); // silk seams
    // neck + eyeless head with open jaw
    s += line([16, -6], [headX - 6, headY + 4], gd, 7) + poly([[headX - 10, headY - 8], [headX + 14, headY - 8], [headX + 18, headY + 2], [headX + 8, headY + 6 + bite * 6], [headX - 8, headY + 6]], gd);
    s += poly([[headX - 8, headY - 6], [headX + 12, headY - 6], [headX + 15, headY + 1], [headX + 6, headY + 4], [headX - 6, headY + 4]], g);
    s += [0, 1, 2].map((i) => poly([[headX + 2 + i * 4, headY + 4], [headX + 4 + i * 4, headY + 9 + bite * 4], [headX + 6 + i * 4, headY + 4]], GLASS_L)).join(''); // teeth
    s += line([headX - 10, headY - 2], [headX - 4, headY + 2], SILK, 1.2); // sealed eye socket
    s += polyline([[-26, 0], [-34, -8 - running * 6], [-30, -14]], gd, 2); // tail
    if (alert) s += arc([headX, headY - 4], 14, -2.6, -0.5, GLASS_L, 1);
  }
  out.body = s;
  out.ashes = state === 'dead' ? [0, 1, 2, 3, 4, 5, 6].map((i) => poly([[-30 + i * 10, 16], [-26 + i * 10, 4 + (i % 3) * 4], [-22 + i * 10, 16]], i % 2 ? GLASS : GLASS_D)).join('') + line([-20, 14], [20, 10], SILK, 1.5) : '';
  return out;
}

/** Weaver of Regret: hanging spider with a weeping human face. */
export function weaverParts(p = {}) {
  const state = p.state ?? 'hang', clock = p.clock ?? 0, aim = p.aim ?? 0, flash = !!p.flash, threadTop = p.threadTop ?? -60;
  const body = flash ? '#6a4f78' : '#2a1f30', bodyL = flash ? '#8f7aa0' : '#3f2f48';
  const sway = Math.sin(clock * 1.2) * 3;
  const out = { shadow: '' };
  let s = line([0, threadTop], [sway, -22], SILK, 2) + line([0, threadTop], [sway, -22], '#4a3a4a', 0.6); // thread
  // 8 legs
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? -1 : 1, k = i % 2, spread = 1 + aim * 0.3;
    const wiggle = Math.sin(clock * 4 + i) * 2;
    const pts = [[side * 6, -8 + k * 8], [side * (20 + k * 6) * spread, -18 + k * 10 + wiggle], [side * (34 + k * 4) * spread, -4 + k * 14], [side * (38 + k * 4) * spread, 6 + k * 14]];
    s += polyline(pts, body, 2.6) + polyline(pts, bodyL, 1);
  }
  // abdomen + thorax
  s += `<ellipse cx="${f(sway * 0.3)}" cy="-14" rx="12" ry="10" fill="${body}"/>` + `<ellipse cx="${f(sway * 0.3)}" cy="-14" rx="8" ry="6" fill="${bodyL}"/>`;
  s += `<ellipse cx="0" cy="4" rx="15" ry="14" fill="${body}"/>`;
  // weeping human face, upside down relative to us (eyes below mouth)
  const stretch = 1 + aim * 0.25;
  s += `<ellipse cx="0" cy="6" rx="${f(11 * stretch)}" ry="${f(11)}" fill="${flash ? '#f4f0ea' : BONE}"/>`;
  s += poly([[-5, 2], [-1, 3], [-2, 7], [-6, 6]], INK) + poly([[1, 3], [5, 2], [6, 6], [2, 7]], INK); // eyes
  s += line([-4, 8], [-5, 15], '#8aa0b0', 1) + line([4, 8], [5, 15], '#8aa0b0', 1); // tears (running down = toward the floor)
  s += aim > 0 ? `<ellipse cx="0" cy="-2" rx="${f(3 + aim * 4)}" ry="${f(2 + aim * 3)}" fill="${INK}"/>` : line([-3, -2], [3, -2], INK, 1.4); // mouth opens to spit
  if (state === 'spit') s += circle([8, 4], 5, SILK);
  out.body = s;
  out.ashes = state === 'dead' ? poly([[-16, 14], [-8, 4], [8, 6], [16, 14]], body) + [0, 1, 2, 3].map((i) => line([-14 + i * 9, 14], [-18 + i * 9, 22], body, 2)).join('') : '';
  return out;
}

/** A silk ball in flight. */
export function silkBallMarkup(vx, vy) {
  const a = Math.atan2(vy, vx) * 180 / Math.PI;
  return `<g transform="rotate(${f(a)})"><ellipse cx="0" cy="0" rx="10" ry="7" fill="${SILK}"/><ellipse cx="-2" cy="-1" rx="5" ry="3" fill="#3a2a3a"/><line x1="-14" y1="0" x2="-26" y2="2" stroke="${SILK}" stroke-width="1.5"/></g>`;
}

/** Silk strands on the bound hero. */
export function silkStrandsMarkup(clock = 0) {
  let s = '';
  for (let i = 0; i < 4; i++) { const y = -10 + i * 9, w = Math.sin(clock * 6 + i) * 2; s += line([-13, y + w], [13, y + 3 - w], SILK, 2.2) + line([-13, y + w], [13, y + 3 - w], '#3a2a3a', 0.6); }
  return s;
}
