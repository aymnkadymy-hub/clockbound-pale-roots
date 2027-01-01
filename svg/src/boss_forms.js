// The bosses' forms, drawn (owner, 2026-10-15: "every phase gives them a stronger look"). Each form of the ladder
// (web/game/boss_ladder.js) adds to the boss's own drawing, in its own colours and with its own sign:
//   form 2  a glow that clings to its outline, and a broken ring of light behind it;
//   form 3  the glow brightens, and its sign (bells, masks, eyes, cogs, glass) circles the ring;
//   form 4  a crown of rays, the ring doubled;
//   form 5  a second ring of signs, turning the other way;
//   form 6  a dark ring round a white-hot core;
//   form 7  a white-hot corona outside everything;
//   form 8  the Vessel's last: a second crown of long rays through it.
// It also grows a little with each form. While it changes, rings of light close on it and a pillar of light stands
// through it. Everything here is drawn once per form; the renderer only moves, turns and fades it.
const f = (v) => Math.round(v * 100) / 100;

export const FORM_LOOK = {
  bellknight: { glow: '#ffae45', core: '#fff1cc', deep: '#6b2a0c', r: 76, cy: -8, feet: 55, sign: 'bell' },
  valerian: { glow: '#ff5b3a', core: '#ffe4cc', deep: '#4f0c12', r: 70, cy: -10, feet: 45, sign: 'mask' },
  motherweaver: { glow: '#c39cff', core: '#f5eeff', deep: '#26103f', r: 86, cy: 0, feet: 35, sign: 'eye' },
  clockmaker: { glow: '#ffd35c', core: '#fff8dc', deep: '#4f3306', r: 142, cy: -40, feet: 75, sign: 'cog' }, // round his whole dial
  vessel: { glow: '#8ee5ff', core: '#ffffff', deep: '#071a26', r: 52, cy: -10, feet: 26, sign: 'glass' },
};

/** How much bigger the boss stands in form n. */
export function formScale(n) { return 1 + Math.min(0.15, 0.025 * Math.max(0, n - 1)); }

/** Filters and gradients for one boss (its outline glow at each strength, the white-hot change, its backdrop). */
export function formDefs(type) {
  const L = FORM_LOOK[type]; if (!L) return '';
  let s = '';
  const glow = (id, k, outer, inner) => {
    const r1 = f(1 + k * 0.9), b1 = f(1.8 + k * 1.25), r2 = f(0.4 + k * 0.35), b2 = f(0.8 + k * 0.45);
    s += `<filter id="${id}" x="-80%" y="-80%" width="260%" height="260%" color-interpolation-filters="sRGB">`
      + `<feMorphology in="SourceAlpha" operator="dilate" radius="${r1}" result="d1"/><feGaussianBlur in="d1" stdDeviation="${b1}" result="b1"/>`
      + `<feFlood flood-color="${outer}" flood-opacity="${f(Math.min(1, 0.5 + k * 0.1))}"/><feComposite in2="b1" operator="in" result="g1"/>`
      + (inner ? `<feMorphology in="SourceAlpha" operator="dilate" radius="${r2}" result="d2"/><feGaussianBlur in="d2" stdDeviation="${b2}" result="b2"/>`
        + `<feFlood flood-color="${inner}" flood-opacity="${f(Math.min(1, 0.35 + k * 0.12))}"/><feComposite in2="b2" operator="in" result="g2"/>`
        + `<feMerge><feMergeNode in="g1"/><feMergeNode in="g2"/></feMerge>` : '')
      + `</filter>`;
  };
  for (let k = 1; k <= 7; k++) glow(`form-aura-${type}-${k}`, k, k === 5 ? L.deep : k >= 7 ? L.core : L.glow, k >= 2 ? (k >= 6 ? L.glow : L.core) : null);
  glow(`form-aura-${type}-change`, 4, L.core, L.core);
  s += `<radialGradient id="form-disc-${type}"><stop offset="0" stop-color="${L.core}" stop-opacity="0.5"/><stop offset="0.45" stop-color="${L.glow}" stop-opacity="0.22"/><stop offset="1" stop-color="${L.glow}" stop-opacity="0"/></radialGradient>`;
  return s;
}

function sign(kind, L) {
  switch (kind) {
    case 'bell': return `<path d="M-5 4Q-5.5-6 0-7.5Q5.5-6 5 4Z" fill="${L.glow}"/><path d="M-6.5 4H6.5" stroke="${L.core}" stroke-width="1.4"/><circle cy="6" r="1.7" fill="${L.core}"/>`;
    case 'mask': return `<path d="M-6.5-3Q0-9 6.5-3Q5 5 0 6.5Q-5 5-6.5-3Z" fill="${L.core}" fill-opacity="0.9"/><path d="M-4-1.5L-1-0.8M4-1.5L1-0.8" stroke="${L.deep}" stroke-width="1.5" stroke-linecap="round"/><path d="M-2 3Q0 1.8 2 3" stroke="${L.glow}" stroke-width="1.1" fill="none"/>`;
    case 'eye': return `<ellipse rx="6" ry="3.4" fill="${L.core}"/><circle r="2.4" fill="${L.glow}"/><ellipse rx="0.9" ry="2" fill="${L.deep}"/>`;
    case 'cog': return `<circle r="5.2" fill="none" stroke="${L.glow}" stroke-width="2.8" stroke-dasharray="2.2 1.9"/><circle r="2.6" fill="none" stroke="${L.core}" stroke-width="1.2"/><circle r="0.9" fill="${L.core}"/>`;
    case 'glass': return `<path d="M0-9L3.4 1.5L0 8L-3.4 1.5Z" fill="${L.core}" fill-opacity="0.92" stroke="${L.glow}" stroke-width="0.9"/><path d="M0-6L0 5" stroke="${L.glow}" stroke-width="0.6"/>`;
  }
  return '';
}
function ringOf(count, radius, kind, L, scale = 1) {
  let s = '';
  for (let i = 0; i < count; i++) { const a = (i / count) * 360; s += `<g transform="rotate(${f(a)}) translate(0,${f(-radius)}) scale(${f(scale)})">${sign(kind, L)}</g>`; }
  return s;
}

/** Behind the boss, turning with time: the ring, its signs and its crown, for form n of a ladder of max forms. */
export function formHalo(type, n) {
  const L = FORM_LOOK[type]; if (!L || n < 2) return '';
  const R = L.r, k = n - 1;
  let s = `<circle r="${f(R * (1.05 + 0.08 * k))}" fill="url(#form-disc-${type})" opacity="${f(Math.min(1, 0.45 + 0.14 * k))}"/>`;
  s += `<circle r="${f(R)}" fill="none" stroke="${L.glow}" stroke-width="${f(1.4 + 0.3 * k)}" stroke-opacity="${f(Math.min(0.95, 0.5 + 0.1 * k))}" stroke-dasharray="${n >= 4 ? '' : '11 7'}"/>`;
  if (n >= 3) s += ringOf(n >= 5 ? 8 : 6, R, L.sign, L, n >= 4 ? 1.2 : 1);
  if (n >= 4) {
    s += `<circle r="${f(R * 0.86)}" fill="none" stroke="${L.core}" stroke-width="1.1" stroke-opacity="0.7" stroke-dasharray="3 5"/>`;
    let rays = ''; const m = n >= 5 ? 20 : 14;
    for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2, r0 = R * 1.1, r1 = R * (i % 2 ? 1.26 : 1.42); rays += `M${f(Math.cos(a) * r0)} ${f(Math.sin(a) * r0)}L${f(Math.cos(a) * r1)} ${f(Math.sin(a) * r1)}`; }
    s += `<path d="${rays}" stroke="${L.glow}" stroke-width="${n >= 5 ? 2.2 : 1.7}" stroke-linecap="round" stroke-opacity="0.85"/>`;
  }
  if (n >= 6) s += `<circle r="${f(R * 1.55)}" fill="none" stroke="${L.deep}" stroke-width="7" stroke-opacity="0.75"/><circle r="${f(R * 1.55)}" fill="none" stroke="${L.core}" stroke-width="1.2" stroke-dasharray="2 9"/>`;
  // form 7: a white-hot corona outside everything; form 8: a second crown of long rays through it
  if (n >= 7) s += `<circle r="${f(R * 1.72)}" fill="none" stroke="${L.core}" stroke-width="3" stroke-opacity="0.55"/><circle r="${f(R * 1.8)}" fill="none" stroke="${L.glow}" stroke-width="1.4" stroke-dasharray="9 6"/>`;
  if (n >= 8) { let rays = ''; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + 0.13, r0 = R * 1.6, r1 = R * (i % 3 ? 1.9 : 2.15); rays += `M${f(Math.cos(a) * r0)} ${f(Math.sin(a) * r0)}L${f(Math.cos(a) * r1)} ${f(Math.sin(a) * r1)}`; } s += `<path d="${rays}" stroke="${L.core}" stroke-width="1.6" stroke-linecap="round" stroke-opacity="0.8"/>`; }
  return s;
}

/** A second ring of signs from form 5, turning the other way. */
export function formHaloOuter(type, n) {
  const L = FORM_LOOK[type]; if (!L || n < 5) return '';
  return `<circle r="${f(L.r * 1.32)}" fill="none" stroke="${L.core}" stroke-width="1" stroke-opacity="0.55"/>` + ringOf(n >= 8 ? 16 : n >= 7 ? 14 : n >= 6 ? 12 : 10, L.r * 1.32, L.sign, L, 0.9) + (n >= 8 ? `<circle r="${f(L.r * 1.45)}" fill="none" stroke="${L.glow}" stroke-width="1" stroke-dasharray="4 4"/>` : '');
}

/** In front of the boss while it changes: rings of light that close on it (the renderer stands a pillar of light through it). */
export function formCocoon(type) {
  const L = FORM_LOOK[type]; if (!L) return '';
  const R = L.r;
  let rays = '';
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; rays += `M${f(Math.cos(a) * R * 0.35)} ${f(Math.sin(a) * R * 0.35)}L${f(Math.cos(a) * R * 1.05)} ${f(Math.sin(a) * R * 1.05)}`; }
  return `<circle r="${f(R)}" fill="none" stroke="${L.core}" stroke-width="2.6"/>`
    + `<circle r="${f(R * 0.74)}" fill="none" stroke="${L.glow}" stroke-width="2" stroke-dasharray="7 5"/>`
    + `<circle r="${f(R * 0.5)}" fill="none" stroke="${L.core}" stroke-width="1.6" stroke-dasharray="3 6"/>`
    + `<path d="${rays}" stroke="${L.core}" stroke-width="1.3" stroke-opacity="0.8" stroke-linecap="round"/>`;
}
