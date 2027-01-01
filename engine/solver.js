// Reachability solver: proves which platforms a player can reach from which, by simulating
// the real character controller (Kawn's PlatformerAI gate, generalising the Godot tests'
// jump_link). Deterministic; no heuristics about jump arcs, only the actual physics.

/**
 * @param {() => import('../web/game/scene.js').Scene} makeScene  fresh scene factory
 * @param {{dash?:boolean, maxTicks?:number, names?:string[], breakGlass?:boolean}} opts  breakGlass: treat chant-breakable glass as gone
 * @returns {{links:Array<{from:string,to:string,dash:boolean,landed:number[]|null}>, reachable:Set<string>, unreachable:string[]}}
 */
export function solveReachability(makeScene, opts = {}) {
  const probe = makeScene();
  const names = opts.names ?? probe.data.terrain.filter((t) => t.ashRim !== false && !t.hidden).map((t) => t.name);
  const rect = (scene, name) => { const s = scene.solid(name); return { x: s.cx - s.hw, y: s.cy - s.hh, w: s.hw * 2, h: s.hh * 2, cx: s.cx, endX: s.cx + s.hw, top: s.cy - s.hh }; };
  const links = [];
  /** One attempt: run toward the destination, optionally jump at `launch` (null = never jump), optionally dash. */
  const attempt = (fromName, toName, launch, dash, dir = 0) => {
    const scene = makeScene();
    for (const e of scene.enemies) e.aiEnabled = false;
    if (scene.boss) scene.boss.active = false;
    if (opts.breakGlass) for (const s of scene.world.solidsFor(1)) if (s.glass) s.enabled = false;
    const player = scene.player, I = scene.input;
    const source = rect(scene, fromName), dest = rect(scene, toName);
    const direction = dir || Math.sign(dest.cx - source.cx) || 1;
    const startX = launch === null ? (direction > 0 ? source.endX - 60 : source.x + 60) : launch - direction * 64;
    player.respawn(); player.setPosition(Math.min(Math.max(startX, source.x + 14), source.endX - 14), source.top - 26); player.body.vx = 0; player.body.vy = 0; scene.frames(5);
    if (!player.isOnFloor()) return null;
    I.press(direction > 0 ? 'move_right' : 'move_left');
    if (launch !== null) {
      for (let i = 0; i < 30; i++) { scene.frames(1); if ((player.x - launch) * direction >= 0) break; }
      I.press('jump');
    }
    let lastX = player.x, stuck = 0;
    for (let i = 0; i < (opts.maxTicks ?? 85); i++) {
      if (dash && i === 9) I.press('temporal_dash');
      scene.frames(1);
      // stuck against something low on the floor: slide under it (feel scenes), else hop
      if (Math.abs(player.x - lastX) < 0.3 && player.isOnFloor()) { if (++stuck === 6) { if (player.feel?.slide) { I.press('slide'); scene.frames(1); I.release('slide'); } else { I.press('jump'); scene.frames(10); I.release('jump'); } stuck = 0; } } else stuck = 0;
      lastX = player.x;
      if (i > 9 && player.isOnFloor() && Math.abs(player.y - (dest.top - 26)) < 1 && player.x > dest.x - 12 && player.x < dest.endX + 12) return [player.x, player.y];
      if (player.y > 1080) return null;
    }
    return null;
  };
  /** Try a walk-off first, then jumps from the edge and from interior launch points, each without and with the dash. */
  const tryLink = (fromName, toName) => {
    const source = rect(probe, fromName), dest = rect(probe, toName);
    const direction = Math.sign(dest.cx - source.cx) || 1;
    const edge = direction > 0 ? source.endX - 18 : source.x + 18;
    /** [launch x, direction]; a null launch is a walk-off */
    const launches = [[null, 0], [edge, 0]];
    for (let back = 100; back <= 400 && back < source.w - 40; back += 100) launches.push([edge - direction * back, 0]);
    // a destination above the middle of a wide platform: run at it from either side and jump under its edge
    if (dest.top < source.top && dest.x < source.endX && dest.endX > source.x) {
      for (const k of [20, 70, 130]) { if (dest.x - k > source.x + 14) launches.push([dest.x - k, 1]); if (dest.endX + k < source.endX - 14) launches.push([dest.endX + k, -1]); }
    }
    for (const dash of opts.dash === false ? [false] : [false, true]) {
      for (const [launch, dir] of launches) {
        const landed = attempt(fromName, toName, launch, dash, dir);
        if (landed) return { landed, dash, launch, dir };
      }
    }
    return null;
  };
  // candidate pairs: destinations whose top is within jump reach horizontally/vertically
  const data = probe.data.terrain;
  for (const a of names) {
    const A = data.find((t) => t.name === a);
    for (const b of names) {
      if (a === b) continue;
      const B = data.find((t) => t.name === b);
      const gapX = Math.max(0, Math.abs(B.x - A.x) - (A.w + B.w) / 2);
      const rise = (A.y - A.h / 2) - (B.y - B.h / 2);
      if (gapX > 420 || rise > 170 || rise < -900) continue;
      const found = tryLink(a, b);
      if (found) links.push({ from: a, to: b, dash: found.dash, landed: found.landed, launch: found.launch, dir: found.dir });
    }
  }
  // reachability from the platform under the spawn (BFS also records a parent for path building)
  const spawn = probe.data.player;
  const start = data.filter((t) => Math.abs(spawn.x - t.x) <= t.w / 2 && t.y - t.h / 2 >= spawn.y).sort((p, q) => (p.y - p.h / 2) - (q.y - q.h / 2))[0];
  const reachable = new Set(start ? [start.name] : []);
  const parent = new Map();
  let grew = true;
  while (grew) { grew = false; for (const l of links) if (reachable.has(l.from) && !reachable.has(l.to)) { reachable.add(l.to); parent.set(l.to, l); grew = true; } }
  /** Chain of links from the spawn platform to `target` (shortest by BFS order), or null. */
  const pathTo = (target) => {
    if (!reachable.has(target)) return null;
    const chain = [];
    for (let n = target; n !== start.name; n = parent.get(n).from) chain.unshift(parent.get(n));
    return chain;
  };
  return { links, reachable, unreachable: names.filter((n) => !reachable.has(n)), start: start?.name ?? null, pathTo };
}

/**
 * Play a proven link inside a LIVE scene (the player must already stand on `link.from`).
 * Returns true when the player lands on `link.to`. Used to let the engine play a level.
 */
export function playLink(scene, link, maxTicks = 85) {
  const player = scene.player, I = scene.input;
  for (const e of scene.enemies) e.aiEnabled = false;
  const S = scene.solid(link.from), D = scene.solid(link.to);
  const direction = link.dir || Math.sign(D.cx - S.cx) || 1;
  const action = direction > 0 ? 'move_right' : 'move_left';
  const release = () => { I.release(action); I.release('jump'); I.release('temporal_dash'); };
  const dest = { top: D.cy - D.hh, x: D.cx - D.hw, endX: D.cx + D.hw };
  // walk to the launch point (or, for a walk-off, toward the edge) then act
  if (link.launch !== null) {
    I.press(direction > 0 ? (player.x < link.launch - 64 ? 'move_right' : 'move_left') : (player.x > link.launch + 64 ? 'move_left' : 'move_right'));
    const budget = Math.ceil(Math.abs(player.x - (link.launch - direction * 64)) / 100 * 60) + 240; // ticks to walk there at run speed, plus slack
    let lastX = player.x, stuck = 0;
    for (let i = 0; i < budget; i++) {
      scene.frames(1);
      if (Math.abs(player.x - (link.launch - direction * 64)) < 6) break;
      // a step in the way: hop over it (the solver proved the link from the launch, not the whole platform)
      if (Math.abs(player.x - lastX) < 0.3 && player.isOnFloor()) { if (++stuck > 6) { I.press('jump'); scene.frames(14); I.release('jump'); stuck = 0; } } else stuck = 0;
      lastX = player.x;
    }
    release(); scene.frames(6);
    I.press(action);
    for (let i = 0; i < 30; i++) { scene.frames(1); if ((player.x - link.launch) * direction >= 0) break; }
    I.press('jump');
  } else I.press(action);
  for (let i = 0; i < maxTicks + 400; i++) {
    if (link.dash && i === 9) I.press('temporal_dash');
    scene.frames(1);
    if (i > 9 && player.isOnFloor() && Math.abs(player.y - (dest.top - 26)) < 1 && player.x > dest.x - 12 && player.x < dest.endX + 12) { release(); return true; }
    if (link.launch !== null && i > maxTicks) break;
  }
  release();
  return false;
}
