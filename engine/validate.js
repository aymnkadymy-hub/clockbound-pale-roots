// Scene validation with five severities (Kawn's validation.py): a level that cannot be
// played fails loud before it runs; suspicious content is reported, not blocked.
import { LAYER } from './core/physics.js';

export const SEVERITY = { FATAL: 'fatal', ERROR: 'error', WARNING: 'warning', SUGGESTION: 'suggestion', OPTIMIZATION: 'optimization' };
const BLOCKING = new Set([SEVERITY.FATAL, SEVERITY.ERROR]);

/** @typedef {{severity:string, code:string, message:string, path?:string}} Issue */

/**
 * Validate scene data (the shape of web/game/data/*.js).
 * @param {object} scene
 * @param {{bounds?:number[], jumpHeight?:number}} opts  bounds = [minX, minY, maxX, maxY]
 * @returns {Issue[]}
 */
export function validateScene(scene, opts = {}) {
  /** @type {Issue[]} */
  const issues = [];
  const add = (severity, code, message, path) => issues.push({ severity, code, message, path });
  if (!scene || typeof scene !== 'object') { add(SEVERITY.FATAL, 'no_scene', 'scene data is not an object'); return issues; }
  if (!Array.isArray(scene.terrain) || scene.terrain.length === 0) { add(SEVERITY.FATAL, 'no_terrain', 'scene has no terrain'); return issues; }
  const names = new Set();
  scene.terrain.forEach((t, i) => {
    const p = `terrain[${i}]`;
    if (!t.name) add(SEVERITY.ERROR, 'unnamed_solid', 'solid without a name', p);
    else if (names.has(t.name)) add(SEVERITY.ERROR, 'duplicate_name', `duplicate solid name "${t.name}"`, p); else names.add(t.name);
    for (const k of ['x', 'y', 'w', 'h']) if (typeof t[k] !== 'number' || !Number.isFinite(t[k])) add(SEVERITY.ERROR, 'bad_number', `${k} is not a finite number`, p + '.' + k);
    if (t.w <= 0 || t.h <= 0) add(SEVERITY.ERROR, 'empty_solid', `solid "${t.name}" has a non-positive size`, p);
    if (t.w < 8 || t.h < 8) add(SEVERITY.WARNING, 'tiny_solid', `solid "${t.name}" is smaller than 8 px on a side`, p);
    if (!Number.isInteger(t.x - t.w / 2) || !Number.isInteger(t.y - t.h / 2)) add(SEVERITY.SUGGESTION, 'fractional_edge', `solid "${t.name}" has a fractional edge`, p);
  });
  if (!scene.player || typeof scene.player.x !== 'number') add(SEVERITY.ERROR, 'no_player', 'scene has no player spawn');
  else {
    const inside = scene.terrain.some((t) => Math.abs(scene.player.x - t.x) < t.w / 2 + 14 && Math.abs(scene.player.y - t.y) < t.h / 2 + 26);
    if (inside) add(SEVERITY.ERROR, 'player_in_solid', 'player spawn overlaps a solid');
    const below = scene.terrain.some((t) => Math.abs(scene.player.x - t.x) <= t.w / 2 && t.y - t.h / 2 >= scene.player.y);
    if (!below) add(SEVERITY.ERROR, 'player_no_floor', 'nothing below the player spawn');
  }
  if (scene.husk) {
    const h = scene.husk;
    if (h.patrolLeft >= h.patrolRight) add(SEVERITY.ERROR, 'bad_patrol', 'husk patrolLeft must be less than patrolRight', 'husk');
    if (h.x < h.patrolLeft || h.x > h.patrolRight) add(SEVERITY.WARNING, 'husk_outside_patrol', 'husk spawns outside its patrol range', 'husk');
  }
  if (scene.waypoints) {
    const kinds = scene.waypoints.map((w) => w.kind);
    if (!kinds.includes(0)) add(SEVERITY.SUGGESTION, 'no_checkpoint', 'region has no checkpoint');
    if (!kinds.includes(2)) add(SEVERITY.WARNING, 'no_goal', 'region has no relay (goal)');
    scene.waypoints.forEach((w, i) => {
      const onGround = scene.terrain.some((t) => Math.abs(w.x - t.x) <= t.w / 2 && Math.abs((t.y - t.h / 2) - w.y) < 2);
      if (!onGround) add(SEVERITY.WARNING, 'floating_waypoint', `waypoint "${w.name}" does not stand on a platform top`, `waypoints[${i}]`);
    });
  }
  if (scene.camera) {
    const c = scene.camera;
    if (c.limitRight - c.limitLeft < 1152) add(SEVERITY.ERROR, 'camera_too_narrow', 'camera limits are narrower than the viewport', 'camera');
  }
  if (opts.bounds) {
    const [x0, y0, x1, y1] = opts.bounds;
    scene.terrain.forEach((t, i) => { if (t.x < x0 || t.x > x1 || t.y < y0 || t.y > y1) add(SEVERITY.WARNING, 'out_of_bounds', `solid "${t.name}" lies outside the level bounds`, `terrain[${i}]`); });
  }
  if (scene.terrain.length > 400) add(SEVERITY.OPTIMIZATION, 'many_solids', 'more than 400 solids; merge spans');
  const order = { fatal: 0, error: 1, warning: 2, suggestion: 3, optimization: 4 };
  return issues.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function isBlocking(issue) { return BLOCKING.has(issue.severity); }

/** Throws on blocking issues; returns the non-blocking ones. */
export function assertValid(scene, opts) {
  const issues = validateScene(scene, opts);
  const blocking = issues.filter(isBlocking);
  if (blocking.length) throw new Error('scene is not playable:\n' + blocking.map((i) => `  ${i.severity.toUpperCase()} ${i.code}: ${i.message}${i.path ? ' [' + i.path + ']' : ''}`).join('\n'));
  return issues;
}

export { LAYER };
