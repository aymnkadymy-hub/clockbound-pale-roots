// HUD, second design: quiet and hand-made. No boxed panels or caption labels; vitality as
// five glass shards, abilities as small brass medallions with an ink cooldown, a thin boss
// line with flourishes, serif messages on a soft band, a title card when a region begins,
// and the route map only while Tab is held. English or Arabic (anchors mirrored for RTL).
import { t, isRtl } from '../game/strings.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
const IVORY = '#e6e2d6', MUTED = '#8a9a9f', BRASS = '#c9a86a', BRASS_D = '#7a5f32', TEAL = '#9fdcd2', INK = '#0b0f14';
const FONT_LTR = `font-family="'Cormorant Garamond', 'EB Garamond', 'DejaVu Serif', Georgia, serif"`;
const FONT_RTL = `font-family="'Noto Naskh Arabic', 'Noto Kufi Arabic', 'DejaVu Sans', serif"`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Text with Godot-style left anchoring; in RTL the anchor is mirrored so the layout holds. */
export function text(x, y, value, size, color, anchor = 'start', rtl = false, extra = '') {
  const a = rtl ? (anchor === 'start' ? 'end' : anchor === 'end' ? 'start' : anchor) : anchor;
  const dir = rtl ? ' direction="rtl" unicode-bidi="embed"' : '';
  return `<text x="${f(x)}" y="${f(y)}" font-size="${size}" fill="${color}" text-anchor="${a}"${dir} ${rtl ? FONT_RTL : FONT_LTR}${extra}>${esc(value)}</text>`;
}
const italic = ' font-style="italic"';

function arcPath(cx, cy, r, a0, a1) {
  const x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r, x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
  return `M${f(x0)},${f(y0)} A${f(r)},${f(r)} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} 1 ${f(x1)},${f(y1)}`;
}

/** Five slightly different glass shards; alive ones glow teal, lost ones are hollow ink. */
function shards(x, y, max, alive) {
  const shapes = [[[0, -11], [7, -2], [2, 9], [-6, 3]], [[-1, -10], [8, -4], [3, 10], [-7, 1]], [[0, -12], [6, -1], [1, 8], [-7, 4]], [[-2, -10], [7, -5], [4, 9], [-6, 2]], [[1, -11], [8, -2], [1, 10], [-6, 3]]];
  let s = '';
  for (let i = 0; i < max; i++) {
    const sx = x + i * 21, sy = y + (i % 2) * 2;
    const pts = shapes[i % 5].map(([px, py]) => `${f(sx + px)},${f(sy + py)}`).join(' ');
    if (i < alive) s += `<polygon points="${pts}" fill="${TEAL}" fill-opacity="0.9" stroke="#dff6ff" stroke-width="0.8"/><polygon points="${pts}" fill="#ffffff" fill-opacity="0.25" transform="translate(${f(sx)},${f(sy)}) scale(0.45) translate(${f(-sx)},${f(-sy)})"/>`;
    else s += `<polygon points="${pts}" fill="${INK}" fill-opacity="0.5" stroke="#4a5a60" stroke-width="0.9"/>`;
  }
  return s;
}

/** A habit the Shattered Vessel answers, as a small sign: dash, jump, guard, chant, combo, slide, down-thrust. */
function habitSign(cx, cy, h) {
  const c = '#e0b46a', st = (d, w = 1.4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const m = (x, y) => `${f(cx + x)},${f(cy + y)}`;
  const glyph = { dash: st(`M${m(-6, 4)} L${m(0, -4)} L${m(6, 4)}`), jump: st(`M${m(0, 6)} L${m(0, -6)} M${m(-4, -2)} L${m(0, -6)} L${m(4, -2)}`),
    guard: st(`M${m(-5, -5)} L${m(5, -5)} L${m(5, 0)} C${m(5, 4)} ${m(0, 6)} ${m(0, 6)} C${m(0, 6)} ${m(-5, 4)} ${m(-5, 0)} Z`), chant: st(`M${m(-2, -5)} A6,6 0 0 1 ${m(-2, 5)} M${m(2, -7)} A9,9 0 0 1 ${m(2, 7)}`),
    combo: st(`M${m(-6, 5)} L${m(-1, -5)} M${m(-2, 5)} L${m(3, -5)} M${m(2, 5)} L${m(7, -5)}`), slide: st(`M${m(-7, 4)} L${m(6, 4)} M${m(2, 1)} L${m(6, 4)} L${m(2, 7)}`),
    pogo: st(`M${m(0, -6)} L${m(0, 6)} M${m(-4, 2)} L${m(0, 6)} L${m(4, 2)}`) }[h] ?? '';
  return `<g transform="translate(${f(cx)},${f(cy)}) scale(0.8) translate(${f(-cx)},${f(-cy)})"><circle cx="${f(cx)}" cy="${f(cy)}" r="10" fill="#140d12" stroke="#7a3a2e" stroke-width="1.2"/>${glyph}</g>`;
}

/** A brass medallion with an ink cooldown wedge and a glyph. */
function medallion(cx, cy, fraction, glyph, ready) {
  let s = `<circle cx="${f(cx)}" cy="${f(cy)}" r="13" fill="#141b22" stroke="${BRASS_D}" stroke-width="1.6"/><circle cx="${f(cx)}" cy="${f(cy)}" r="10.5" fill="none" stroke="${BRASS}" stroke-width="0.6" stroke-opacity="0.6"/>`;
  if (fraction < 1) {
    const a1 = -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, 1 - fraction);
    s += `<path d="M${f(cx)},${f(cy)} L${f(cx)},${f(cy - 11)} A11,11 0 ${1 - fraction > 0.5 ? 1 : 0} 1 ${f(cx + Math.cos(a1) * 11)},${f(cy + Math.sin(a1) * 11)} Z" fill="${INK}" fill-opacity="0.75"/>`;
  }
  const col = ready ? BRASS : '#5f6a70';
  if (glyph === 'blade') s += `<line x1="${f(cx - 5)}" y1="${f(cy + 6)}" x2="${f(cx + 6)}" y2="${f(cy - 6)}" stroke="${col}" stroke-width="2" stroke-linecap="round"/><circle cx="${f(cx - 5)}" cy="${f(cy + 6)}" r="1.8" fill="${col}"/>`;
  else if (glyph === 'dash') s += `<path d="M${f(cx - 6)},${f(cy + 5)} L${f(cx)},${f(cy - 4)} L${f(cx + 6)},${f(cy + 5)}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  else if (glyph === 'glide') s += `<path d="M${f(cx - 7)},${f(cy + 2)} C${f(cx - 3)},${f(cy - 5)} ${f(cx + 3)},${f(cy - 5)} ${f(cx + 7)},${f(cy + 2)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/><line x1="${f(cx)}" y1="${f(cy - 3)}" x2="${f(cx)}" y2="${f(cy + 6)}" stroke="${col}" stroke-width="1.2"/>`;
  else if (glyph === 'step') s += `<path d="M${f(cx - 7)},${f(cy + 3)} L${f(cx - 2)},${f(cy - 1)} L${f(cx + 7)},${f(cy - 1)} L${f(cx + 2)},${f(cy + 3)} Z" fill="none" stroke="${col}" stroke-width="1.4" stroke-linejoin="round"/><path d="M${f(cx)},${f(cy - 3)} L${f(cx)},${f(cy - 8)} M${f(cx - 2.5)},${f(cy - 5.5)} L${f(cx)},${f(cy - 8)} L${f(cx + 2.5)},${f(cy - 5.5)}" fill="none" stroke="${col}" stroke-width="1.3" stroke-linecap="round"/>`; // a pane of glass and a leap off it
  else if (glyph === 'second') s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="6.5" fill="none" stroke="${col}" stroke-width="1.4"/><line x1="${f(cx)}" y1="${f(cy)}" x2="${f(cx)}" y2="${f(cy - 4.5)}" stroke="${col}" stroke-width="1.5" stroke-linecap="round"/><line x1="${f(cx)}" y1="${f(cy)}" x2="${f(cx - 3.2)}" y2="${f(cy + 1.8)}" stroke="${col}" stroke-width="1.3" stroke-linecap="round"/><path d="M${f(cx - 8.5)},${f(cy - 3)} l-1.6,-2.6 M${f(cx - 8.5)},${f(cy - 3)} l2.8,-0.6" fill="none" stroke="${col}" stroke-width="1.2" stroke-linecap="round"/>`; // a clock face, its arrow turning back
  else s += `<path d="${arcPath(cx - 3, cy, 4, -0.9, 0.9)} M${f(cx - 3)},${f(cy)} ${arcPath(cx - 3, cy, 8, -0.8, 0.8)}" fill="none" stroke="${col}" stroke-width="1.5" stroke-linecap="round"/>`;
  return s;
}

export function hudMarkup(scene, viewport, lang = 'en') {
  const p = scene.player, hud = scene.hud, rtl = isRtl(lang), T = (k, v) => t(lang, k, v);
  const scale = Math.min(Math.max(Math.min(viewport[0] / 1152, viewport[1] / 648), 0.70), 1.30);
  const W = viewport[0] / scale, H = viewport[1] / scale;
  const tx = (x, y, v, size, color, anchor = 'start', extra = '') => text(x, y, v, size, color, anchor, rtl, extra);
  let s = `<g transform="scale(${f(scale)})">`;
  // vitality shards and a hand-drawn underline
  s += shards(36, 42, p.healthMax, hud.playerHealthValue);
  s += `<path d="M24,58 C60,61 100,56 ${f(36 + p.healthMax * 21 + 8)},59" fill="none" stroke="#5a6a70" stroke-width="1" stroke-opacity="0.8"/>`;
  // medallions: blade, dash, chant
  let mx = 36 + p.healthMax * 21 + 30;
  s += medallion(mx, 44, 1 - p.attackCooldownRemaining / p.attackCooldown, 'blade', p.attackCooldownRemaining <= 0);
  if (p.abilities.dash) { mx += 34; s += medallion(mx, 44, Math.min(1, 1 - p.dashCooldownRemaining / Math.max(p.dashCooldown, 0.01)), 'dash', p.dashCooldownRemaining <= 0 && p.silkRemaining <= 0); }
  if (p.abilities.chant) { mx += 34; s += medallion(mx, 44, Math.min(1, 1 - p.chantCooldownRemaining / Math.max(p.chantCooldown, 0.01)), 'chant', p.chantCooldownRemaining <= 0); }
  if (p.abilities.glide) { mx += 34; s += medallion(mx, 44, 1, 'glide', true); }
  if (p.abilities.airJump) { mx += 34; s += medallion(mx, 44, 1, 'step', p.isOnFloor?.() || p._airJumps > 0); } // the glass step: bright while one is left
  if (p.abilities.lastSecond && p.lastSecond) { mx += 34; s += medallion(mx, 44, p.lastSecond.charge(), 'second', p.lastSecond.ready()); } // the rewind (web/game/last_second.js)
  if (p.silkRemaining > 0) s += tx(mx + 24, 48, T('hud.silk'), 12, '#b89ac8', 'start', italic);
  // boss line
  const boss = scene.boss;
  if (boss && boss.active && (boss.health > 0 || boss.state === 'dying')) {
    const bw = Math.min(380, W - 420), bx = W * 0.5 - bw * 0.5, by = 44;
    s += tx(W * 0.5, by - 10, T('hud.boss.' + (boss.type ?? 'bellknight')), 14, '#cdb384', 'middle', italic);
    // what the Shattered Vessel learned of the Shard (web/game/habits.js): a small sign for each habit it answers, either
    // side of its row of forms, so a player can see what it reads in them
    if (boss.learned?.length) { const half = (boss.form?.max ?? 4) * 6 + 16; boss.learned.forEach((h, i) => { s += habitSign(W * 0.5 + (i ? half : -half), by + 12, h); }); }
    s += `<line x1="${f(bx)}" y1="${f(by)}" x2="${f(bx + bw)}" y2="${f(by)}" stroke="#2a363d" stroke-width="3" stroke-linecap="round"/>`;
    // its ladder of forms (web/game/boss_ladder.js): the line darkens form by form, pales and flickers while nothing
    // can hurt it, marks where it will change next, and a diamond for each form shows how far it has come
    const F = boss.form, FORM_INK = ['#b58a4a', '#c9772f', '#c4472e', '#9b2334', '#76142e', '#5a1238', '#c9b8e8', '#f4f0ff'];
    const ink = F ? FORM_INK[Math.min(FORM_INK.length - 1, F.n - 1)] : boss.phase2 ? '#9b2334' : '#b58a4a';
    const immune = !!(F && boss.health > 0 && boss.formImmune?.());
    s += `<line x1="${f(bx)}" y1="${f(by)}" x2="${f(bx + bw * boss.health / boss.healthMax)}" y2="${f(by)}" stroke="${immune ? (Math.floor((scene.tickCount ?? 0) / 6) % 2 ? '#fff6e0' : '#cfc8b8') : ink}" stroke-width="3" stroke-linecap="round"/>`;
    if (F) {
      for (const t of F.cfg.forms) s += `<line x1="${f(bx + bw * t)}" y1="${f(by - 4)}" x2="${f(bx + bw * t)}" y2="${f(by + 4)}" stroke="#e8dcc0" stroke-opacity="0.75" stroke-width="1.2"/>`;
      for (let i = 0; i < F.max; i++) { const cx = W * 0.5 + (i - (F.max - 1) / 2) * 12, cy = by + 12; s += `<path d="M${f(cx)} ${f(cy - 3.5)}L${f(cx + 3.5)} ${f(cy)}L${f(cx)} ${f(cy + 3.5)}L${f(cx - 3.5)} ${f(cy)}Z" fill="${i < F.n ? FORM_INK[Math.min(FORM_INK.length - 1, i)] : 'none'}" stroke="#cdb384" stroke-width="0.9"/>`; }
    }
    s += `<circle cx="${f(bx - 6)}" cy="${f(by)}" r="2.2" fill="${BRASS}"/><circle cx="${f(bx + bw + 6)}" cy="${f(by)}" r="2.2" fill="${BRASS}"/>`;
  }
  // the message band at the bottom
  const info = hud.message ? T(hud.message, resolveVars(lang, hud.messageVars)) : '';
  if (info && lang !== 'en-touch') {
    s += `<rect x="0" y="${f(H - 90)}" width="${f(W)}" height="90" fill="url(#hud-band)"/>`;
    s += `<line x1="${f(W * 0.5 - 50)}" y1="${f(H - 58)}" x2="${f(W * 0.5 + 50)}" y2="${f(H - 58)}" stroke="${BRASS}" stroke-width="0.8" stroke-opacity="0.7"/>`;
    s += tx(W * 0.5, H - 38, info, 17, IVORY, 'middle');
  }
  // the controls line: only in the first region, only for its first ten seconds
  if (scene.data.id === 'cradle' && scene.tickCount < 600) {
    const k = scene.tickCount < 60 ? scene.tickCount / 60 : scene.tickCount > 480 ? (600 - scene.tickCount) / 120 : 1;
    s += tx(W * 0.5, H - 16, T(p.abilities.chant ? 'hud.controls_chant' : p.abilities.dash ? 'hud.controls_walk' : 'hud.controls_nodash'), 11, MUTED, 'middle', ` fill-opacity="${f(k * 0.9)}"`);
  }
  // stopped time: the world holds its breath (the Shard, a fragment of the last second, moves)
  if (scene.timeStop > 0) s += `<rect x="0" y="0" width="${f(W)}" height="${f(H)}" fill="#dff6ff" fill-opacity="${f(0.08 + 0.04 * Math.sin(scene.tickCount * 0.4))}"/>` + tx(W * 0.5, 72, T('hud.timestop'), 15, '#eaf7ff', 'middle', italic);
  // death veil
  if (hud.playerHealthValue <= 0) {
    s += `<rect x="0" y="0" width="${f(W)}" height="${f(H)}" fill="#05080c" fill-opacity="0.55"/>`;
    s += tx(W * 0.5, H * 0.46, T('hud.death_title'), 30, IVORY, 'middle', italic) + tx(W * 0.5, H * 0.46 + 30, T('hud.death_tip'), 14, BRASS, 'middle');
  }
  return s + '</g>';
}

/** Message variables may themselves be keys (waypoint titles). */
function resolveVars(lang, vars) {
  if (!vars) return null;
  const out = {};
  for (const [k, v] of Object.entries(vars)) out[k] = typeof v === 'string' ? t(lang, v) : v;
  return out;
}

/** A region title card for the first seconds. */
export function titleCardMarkup(scene, viewport, lang = 'en') {
  const tick = scene.tickCount;
  if (tick > 320) return '';
  const k = tick < 70 ? tick / 70 : tick > 250 ? (320 - tick) / 70 : 1;
  const rtl = isRtl(lang), W = viewport[0], H = viewport[1];
  const [k1, k2] = scene.data.overlayTitle ?? ['overlay.title1', 'overlay.title2'];
  return `<g fill-opacity="${f(k)}">` + text(W * 0.5, H * 0.3, t(lang, k1), 34, IVORY, 'middle', rtl, italic) + text(W * 0.5, H * 0.3 + 30, t(lang, k2), 15, '#b9a77f', 'middle', rtl)
    + `<line x1="${f(W * 0.5 - 70)}" y1="${f(H * 0.3 + 44)}" x2="${f(W * 0.5 + 70)}" y2="${f(H * 0.3 + 44)}" stroke="${BRASS}" stroke-width="0.8" stroke-opacity="${f(k * 0.8)}"/></g>`;
}

/** The route map (shown while the map key is held). */
export function regionOverlayMarkup(scene, viewport, lang = 'en') {
  const w = viewport[0], h = viewport[1], rtl = isRtl(lang), T = (k, v) => t(lang, k, v);
  const bw = 260, bh = 110, bx = w - bw - 24, by = h - bh - 110, width = scene.data.width ?? 6100;
  let s = `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="3" fill="#06090d" fill-opacity="0.82" stroke="#4a5a60" stroke-width="0.8"/>`;
  const mx = (x) => bx + 16 + Math.min(1, Math.max(0, x / width)) * (bw - 32);
  const my = (y) => by + 70 - Math.min(1, Math.max(0, (800 - y) / 650)) * 48;
  for (const t0 of scene.data.terrain) {
    if (t0.ashRim === false || t0.hidden) continue;
    const top = t0.y - t0.h / 2;
    s += `<line x1="${f(mx(t0.x - t0.w / 2))}" y1="${f(my(top))}" x2="${f(mx(t0.x + t0.w / 2))}" y2="${f(my(top))}" stroke="${t0.bronze ? '#8a6f45' : '#5f7a82'}" stroke-width="2" stroke-linecap="round"/>`;
  }
  for (const cp of scene.checkpoints ?? []) s += `<circle cx="${f(mx(cp.x))}" cy="${f(my(cp.y))}" r="3" fill="${cp.activated ? TEAL : '#44545a'}"/>`;
  if (scene.relay) s += `<circle cx="${f(mx(scene.relay.x))}" cy="${f(my(scene.relay.y))}" r="3" fill="${scene.completed ? BRASS : '#6a5a3a'}"/>`;
  // what the exit still waits for, in red: so a closed gate is never a mystery
  if (!scene.completed && scene.gateLeft) for (const e of scene.gateLeft()) s += `<circle class="gate-left" cx="${f(mx(e.x))}" cy="${f(my(e.y))}" r="2.6" fill="#c8463e"/>`;
  s += `<circle cx="${f(mx(scene.player.x))}" cy="${f(my(scene.player.y))}" r="3.2" fill="#f2e2b0"/>`;
  const relayText = T(scene.completed ? 'overlay.relay_lit' : 'overlay.seek_relay');
  s += text(bx + 14, by + bh - 12, scene.relic ? `${T('overlay.memory', { n: scene.memoryFound ? 1 : 0 })}  ·  ${relayText}` : relayText, 11, MUTED, 'start', rtl);
  return s;
}
