// Drives a story boss through its ladder of forms (web/game/boss_ladder.js) the way a fight would, for the forms test
// and the forms sheet: wake it, then bring it to each line with one landed blow (whatever lets a blade land on that
// boss: the Clockmaker cracked, the Mother Weaver low on her thread), and wait out each change.

/** The Shard kept alive and close, so the boss keeps fighting where it stands. */
export function keepAlive(s) { const p = s.player; p.health = p.healthMax; p.invulnerabilityRemaining = 1; }

/** Walk the Shard into the arena and wait until the boss is awake and past its waking. */
export function wake(s, settle = 240) {
  const b = s.boss, p = s.player;
  for (const e of s.enemies) e.aiEnabled = false;
  Object.assign(p.abilities, { dash: true, chant: true, glide: true });
  p.setPosition(b.triggerX + 40, b.floorTop - 26); p.body.vx = 0; p.body.vy = 0; p.camera.resetRequested = true;
  for (let i = 0; i < 900 && !b.active; i++) { s.frames(1); keepAlive(s); }
  for (let i = 0; i < settle; i++) { s.frames(1); keepAlive(s); }
  return b.active;
}

/** One blow that lands (retried over a few frames: the boss may be mid-dodge or behind its guard). Returns true if it took it. */
export function landBlow(s, health = null, tries = 240) {
  const b = s.boss, p = s.player;
  for (let i = 0; i < tries; i++) {
    if (health !== null) b.health = health;
    p.setPosition(b.x - 70 * (b.facing || 1), b.floorTop - 26); p.body.vx = 0; p.body.vy = 0;
    if (b.type === 'clockmaker') b.cracked = Math.max(b.cracked ?? 0, 1);
    if (b.type === 'motherweaver' && !b.phase2) b.body.cy = b.lowY;
    if (b.type === 'vessel') b._dodgeRemaining = 0;
    const before = b.health;
    if (b.receiveHit(1, [b.x - 30 * (b.facing || 1), b.y]) && b.health < before) return true;
    s.frames(1); keepAlive(s);
  }
  return false;
}

/** Frames until nothing guards it any more (its change is over); returns how many. */
export function waitOutChange(s, max = 600) {
  const b = s.boss; let i = 0;
  for (; i < max && b.formImmune(); i++) { s.frames(1); keepAlive(s); }
  return i;
}

/** Bring the boss into form n, one line at a time, each line crossed by one landed blow. */
export function fightDown(s, n) {
  const b = s.boss, F = () => b.form;
  while (F().n < n) {
    waitOutChange(s);
    const before = F().n, line = F().cfg.forms[before - 1];
    if (!landBlow(s, Math.floor(line * b.healthMax) + 1) || F().n === before) return false;
  }
  return true;
}
