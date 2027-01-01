// Leg motion check for every rig of the Shard: run and walk on a flat floor, read each leg's
// hip, knee and foot from the rig's own drawing (the first polyline of each leg), place them in
// the world with the rig's transform, and measure what a player sees:
//   slide     mean speed (px/s) of a foot while it is planted on the floor (should be ~0)
//   pushLift  share of frames where a foot is in the air while it moves backward (it should be pushing)
//   hover     share of frames where neither foot touches the floor
//   reverse   share of frames where a knee bends backward (behind the hip-foot line)
//   stretch   how much a leg's length (hip-knee + knee-foot) changes over the cycle, in %
//   cadence   steps per second
//   node web/tools/gait_check.js            (prints a table)
import { CryptsScene } from '../game/scene_crypts.js';
import { heroParts } from '../../svg/src/hero.js';
import { heroParts2 } from '../../svg/src/hero2.js';
import { heroParts3 } from '../../svg/src/hero3.js';
import { heroParts4 } from '../../svg/src/hero4.js';
import { heroParts5 } from '../../svg/src/hero5.js';

export const RIGS = { classic: heroParts, obsidian: heroParts2, vessel: heroParts3, mended: heroParts4, shard: heroParts5 };

const legPoints = (html) => { const m = html.match(/points="([^"]+)"/); return m ? m[1].trim().split(/\s+/).map((q) => q.split(',').map(Number)) : null; };

/** One run of `seconds` at full speed (or walking) with the given rig; returns the metrics. */
export function measure(rigFn, { walk = false, seconds = 2.5 } = {}) {
  const s = new CryptsScene();
  for (const e of s.enemies) e.aiEnabled = false;
  if (s.boss) s.boss.active = false;
  s.player.setPosition(150, 774); s.player.body.vx = 0; s.player.body.vy = 0; s.frames(10);
  s.input.press('move_right'); if (walk) s.input.press('walk');
  s.frames(40); // up to speed
  const dt = s.dt, frames = Math.round(seconds / dt);
  const prev = { back: null, front: null }, stats = { slide: 0, planted: 0, pushLift: 0, moving: 0, hover: 0, frames: 0, reverse: 0, lens: { back: [], front: [] }, steps: 0 };
  let lastPlanted = { back: false, front: false };
  for (let i = 0; i < frames; i++) {
    s.frames(1);
    const p = s.player, pose = s.visual.pose(); pose.clock = s.visual.animationClock;
    if (pose.state !== 'run' || !p.isOnFloor()) continue;
    const parts = rigFn(pose), face = pose.face ?? 1, bob = pose.bob ?? 0, sq = pose.squash ?? 1, th = (pose.lean ?? 0) * face;
    const toWorld = ([x, y]) => { const lx = face * x, ly = sq * y; return [p.x + lx * Math.cos(th) - ly * Math.sin(th), p.y + bob + lx * Math.sin(th) + ly * Math.cos(th)]; };
    const floor = p.y + 26;
    let anyDown = false;
    stats.frames++;
    for (const side of ['back', 'front']) {
      const pts = legPoints(side === 'back' ? parts.legBack : parts.legFront);
      if (!pts || pts.length < 3) continue;
      const [hip, knee, foot] = pts;
      // the knee should sit on the forward side of the hip-foot line (local space faces +x)
      const cross = (foot[0] - hip[0]) * (knee[1] - hip[1]) - (foot[1] - hip[1]) * (knee[0] - hip[0]);
      if (cross > 0.5) stats.reverse++;
      stats.lens[side].push(Math.hypot(knee[0] - hip[0], knee[1] - hip[1]) + Math.hypot(foot[0] - knee[0], foot[1] - knee[1]));
      const w = toWorld(foot), down = w[1] >= floor - 2.2; // the ankle sits 1 px above the sole
      if (down) anyDown = true;
      if (prev[side]) {
        const vx = (w[0] - prev[side][0]) / dt, rel = face * ((foot[0]) - prev[side + 'Local']);
        if (down && lastPlanted[side]) { stats.slide += Math.abs(vx); stats.planted++; }
        if (rel < -0.05) { stats.moving++; if (!down) stats.pushLift++; } // moving backward relative to the body: it should be pushing
        if (down && !lastPlanted[side]) stats.steps++;
      }
      prev[side] = w; prev[side + 'Local'] = foot[0]; lastPlanted[side] = down;
    }
    if (!anyDown) stats.hover++;
  }
  s.input.releaseAll();
  const spread = (a) => a.length ? (Math.max(...a) - Math.min(...a)) / (a.reduce((x, y) => x + y, 0) / a.length) * 100 : 0;
  return {
    slide: stats.planted ? stats.slide / stats.planted : NaN, pushLift: stats.moving ? stats.pushLift / stats.moving : 0, hover: stats.frames ? stats.hover / stats.frames : 0,
    reverse: stats.frames ? stats.reverse / (stats.frames * 2) : 0, stretch: Math.max(spread(stats.lens.back), spread(stats.lens.front)), cadence: stats.steps / (stats.frames * dt),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('rig        gait    slide px/s  pushLift  hover  reverse  stretch%  steps/s');
  for (const [name, fn] of Object.entries(RIGS)) for (const walk of [false, true]) {
    const m = measure(fn, { walk });
    console.log(`${name.padEnd(10)} ${(walk ? 'walk' : 'run').padEnd(6)} ${m.slide.toFixed(1).padStart(10)}  ${(m.pushLift * 100).toFixed(0).padStart(7)}%  ${(m.hover * 100).toFixed(0).padStart(4)}%  ${(m.reverse * 100).toFixed(0).padStart(6)}%  ${m.stretch.toFixed(1).padStart(7)}  ${m.cadence.toFixed(1).padStart(7)}`);
  }
}
