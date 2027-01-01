// The Last Second (2026-10-15). The Last Clockmaker's gift was one more blow of health and nothing else; an outside
// analysis of the story book called it the weakest reward of the journey, and the game's name promised more. The gift
// is now also a power: Q (the pad's up, the touch clock) takes the Shard back to where it stood one second ago, once
// every few seconds. Only the Shard goes back: enemies, bosses, its health and the world stay as they are. It cannot
// pass through what stands between now and then (a closed door, a wall): it settles for the oldest moment whose way
// back is clear, and when there is none it fizzles. A golden after-image shows where it would go (game_renderer.js),
// a medallion when it is ready (hud_view.js). Installed by the story scenes on their Shard only: never in the Godot
// parity scenes, never on the Shattered Vessel (a Player too, which has its own Scene-less input).
import { LAYER } from '../../engine/core/physics.js';
import { overlaps } from '../../engine/core/geom.js';

/** window: how far back (s); cooldown: between two (s); shield: no harm on arrival (s); minBack: the least it goes
 *  back (s), so a tap is never a stutter in place; step: how finely the way back is checked (px); fizzle: the pause
 *  after a rewind with nowhere to go (s); near: a fallback closer than this (px) to where the Shard stands, when a
 *  second back was further, is no rewind: it fizzles rather than spend the power on a step. */
export const LAST_SECOND = { window: 1.0, cooldown: 5, shield: 0.3, minBack: 0.25, step: 6, fizzle: 0.5, near: 40 };

export function installLastSecond(scene) {
  const p = scene.player, size = Math.round(LAST_SECOND.window / scene.dt) + 1, least = Math.round(LAST_SECOND.minBack / scene.dt);
  const ls = { trail: [], cooldown: 0, uses: 0 };
  p.lastSecond = ls;
  const owned = () => !!p.abilities?.lastSecond;
  ls.ready = () => owned() && ls.cooldown <= 0 && p.health > 0 && ls.trail.length > least;
  ls.charge = () => Math.max(0, Math.min(1, 1 - ls.cooldown / LAST_SECOND.cooldown));
  /** Where a rewind now would take the Shard (the oldest moment held), or null. */
  ls.ghost = () => ls.trail[0] ?? null;
  ls.clear = () => { ls.trail.length = 0; };
  const blocked = (x, y, hh) => scene.world.solidsFor(LAYER.WORLD).some((s) => !s.oneWay && overlaps({ cx: x, cy: y, hw: p.body.hw, hh }, s));
  /** The way from now back to then, checked every few pixels with the lower of the two bodies, and the place itself. */
  const clear = (now, then) => {
    const d = Math.hypot(then.x - now.x, then.y - now.y), n = Math.max(1, Math.ceil(d / LAST_SECOND.step)), hh = Math.min(now.hh, then.hh);
    const nowFeet = now.y + now.hh, thenFeet = then.y + then.hh; // the boxes keep their feet on the line between the two
    for (let i = 1; i < n; i++) { const t = i / n; if (blocked(now.x + (then.x - now.x) * t, nowFeet + (thenFeet - nowFeet) * t - hh, hh)) return false; }
    return !blocked(then.x, then.y, then.hh);
  };
  ls.rewind = () => {
    if (!ls.ready()) return false;
    const b = p.body, now = { x: b.cx, y: b.cy, hh: b.hh }, far = (q) => Math.hypot(q.x - now.x, q.y - now.y);
    const wanted = far(ls.trail[0]); // where a second back is: when the way is shut, a moment that is barely a step away is no rewind
    for (let i = 0; i < ls.trail.length - least; i++) {
      const then = ls.trail[i];
      if (i > 0 && wanted >= LAST_SECOND.near && far(then) < LAST_SECOND.near) break;
      if (!clear(now, then)) continue;
      p.emit('effect', 'rewind_from', [b.cx, b.cy - 16], p.facing);
      if (then.hh !== b.hh) { p._setHeight(then.hh * 2); p._crouched = then.hh * 2 < p.standHeight; }
      b.cx = then.x; b.cy = then.y; b.vx = 0; b.vy = 0; p.facing = then.facing;
      // whatever it was doing a second later is undone with it: a swing, a dash, a slide
      p.dashTimeRemaining = 0; p._slideRemaining = 0; p._dodgeRemaining = 0; p.attackTimeRemaining = 0; p._attackVisualRemaining = 0;
      p.attackPhase = 'idle'; p.attackElapsed = 0; p._previousAttackElapsed = 0; p.comboIndex = 0; p._comboQueued = false;
      p.invulnerabilityRemaining = Math.max(p.invulnerabilityRemaining, LAST_SECOND.shield);
      ls.cooldown = LAST_SECOND.cooldown; ls.uses++; ls.clear();
      p.emit('effect', 'rewind', [b.cx, b.cy - 16], p.facing); p.emit('rewound', then);
      return true;
    }
    ls.cooldown = LAST_SECOND.fizzle; // nowhere it can go: a short pause before the next try
    p.emit('effect', 'rewind_fail', [b.cx, b.cy - 16], p.facing);
    return false;
  };
  const step = p.step.bind(p);
  p.step = (dt) => {
    ls.cooldown = Math.max(0, ls.cooldown - dt);
    if (owned() && p.input.justPressed('rewind')) ls.rewind();
    step(dt);
    if (owned() && p.health > 0) { const b = p.body; ls.trail.push({ x: b.cx, y: b.cy, hh: b.hh, facing: p.facing }); if (ls.trail.length > size) ls.trail.shift(); }
    else ls.clear();
  };
  // a jump in place that is not travel (a respawn, a placement) is not a second it can go back to
  for (const name of ['setPosition', 'respawn']) { const f = p[name].bind(p); p[name] = (...args) => { ls.clear(); return f(...args); }; }
  return ls;
}
