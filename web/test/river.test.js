// The Frozen Mill-Race: thin ice that cracks under a standing Shard and heals, the water
// under it, the pikes that leap through, the frost husks that thaw, and the sluice.
import { test } from 'node:test';
import { RiverScene } from '../game/scene_river.js';
import { PROJECT } from '../game/project.js';
import { tunedHealth } from '../game/difficulty.js';
import { Checks } from './harness.js';

const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.player.attackCooldownRemaining = 0; s.player._attackVisualRemaining = 0; if (s.player.isLow) s.player._setHeight(52); s.frames(3); };
const fresh = () => { const s = new RiverScene(); for (const e of s.enemies) e.aiEnabled = false; return s; };

test('The Frozen Mill-Race', () => {
  const c = new Checks('The Frozen Mill-Race');
  const check = (ok, d) => c.check(ok, d);
  const s = fresh(), p = s.player, ice = s.solid('IceA');
  check(PROJECT.order.indexOf('river') === PROJECT.order.indexOf('library') + 1 && PROJECT.order.indexOf('clockworks') === PROJECT.order.indexOf('river') + 1, 'The river follows the library and leads to the clockworks');
  check(s.enemies.filter((e) => e.type === 'pike').length === 3 && s.enemies.filter((e) => e.type === 'frosthusk').length === 2 && s.souls[0].kind === 'osk', 'Three pikes, two frost husks and Osk the millwright');
  check(ice && ice.thin && ice.slick && ice.enabled, 'The first stretch of ice is thin');
  // standing still cracks it; the Shard drops into the water
  settle(s, 700, 674, 1);
  check(p.body.floorSolid === ice, 'The Shard stands on it');
  s.frames(50);
  check(!ice.enabled && !ice.visible, 'Standing still for a moment breaks it');
  s.frames(40);
  check(p.body.floorSolid?.wade === true && p.y > 740, 'The Shard drops into the river, waist deep');
  s.input.press('move_right'); s.frames(40);
  check(p.body.vx > 0 && p.body.vx < p.moveSpeed * 0.6, 'The water slows the run');
  settle(s, 120, 674, 1); s.frames(Math.round(4.2 / s.dt));
  check(ice.enabled && ice.visible, 'The ice heals after a few seconds');
  // under the ice: it never freezes over the Shard, and a head against it from below breaks it
  const u = fresh(); const up = u.player, iceU = u.solid('IceA');
  settle(u, 700, 674, 1); u.frames(50);
  check(!iceU.enabled, 'The ice broke under a standing Shard');
  u.frames(40); u.input.press('move_left'); u.frames(30); u.input.release('move_left'); // in the water, still under the slab
  check(up.y > 740 && Math.abs(up.x - 700) < 200, 'The Shard wades under the slab');
  u.frames(Math.round(6 / u.dt));
  check(!iceU.enabled, 'Six seconds on, the ice has not frozen over the Shard in the water');
  iceU.enabled = true; iceU.visible = true; iceU._mend = 0; // the old bug: sealed under the ice
  u.input.press('jump'); u.frames(6);
  check(!iceU.enabled, 'A head against the ice from below breaks it: nobody stays sealed under the river');
  u.input.release('jump');
  // running across never breaks it
  const r = fresh(); const rp = r.player, iceR = r.solid('IceA');
  settle(r, 520, 674, 1); r.input.press('move_right'); r.frames(90);
  check(iceR.enabled && rp.x > 850 && rp.body.floorSolid?.name !== 'Riverbed', 'Running across it is safe');
  check(r.solid('IceA')._stand < 0.7, 'A moving Shard never rests long enough to crack it');
  // the pike
  const k = fresh(); const pike = k.enemies.find((e) => e.type === 'pike'); pike.aiEnabled = true; const iceK = k.solid('IceA');
  check(pike.state === 'swim' && !pike.body.enabled && pike.receiveHit(1, [pike.x, pike.y]) === false, 'Under the ice the pike cannot be hit');
  settle(k, 700, 674, 1);
  let leap = false; for (let i = 0; i < 30 && !leap; i++) { k.frames(1); leap = pike.state === 'leap'; }
  check(leap && !iceK.enabled, 'It leaps through the ice under the Shard');
  let bitten = false, hit = false; for (let i = 0; i < 40 && !bitten; i++) { k.frames(1); if (!hit && pike.body.enabled && pike.receiveHit(1, [k.player.x, k.player.y])) hit = true; bitten = k.player.health < 5; }
  check(bitten, 'And bites');
  check(hit && pike.health === pike.healthMax - 1, 'In the air it can be hit');
  let swim = false; for (let i = 0; i < 120 && !swim; i++) { k.frames(1); swim = pike.state === 'swim'; }
  check(swim && !pike.body.enabled && pike._rest > 0, 'Then it falls back into the water and rests');
  // the frost husk
  const h = fresh(); const husks = h.enemies.filter((e) => e.type === 'frosthusk'); const fh = husks[0]; fh.aiEnabled = true;
  const F = fh.healthMax;
  check(fh.frozen && fh.health === F && F === tunedHealth('frosthusk', 4), 'The husk stands frozen on the mill floor');
  check(fh.receiveHit(1, [fh.x - 20, fh.y]) === false && fh.frozen && fh.cracks === 1 && fh.health === F, 'The first blow cracks the ice, not the husk');
  check(fh.receiveHit(1, [fh.x - 20, fh.y]) === false && !fh.frozen && fh.health === F, 'The second frees it, unhurt');
  settle(h, fh.x - 200, 594, 1); h.frames(12);
  check(fh.state === 'chase' && Math.abs(fh.body.vx) > 90, 'Free, it is quicker than its cousins');
  check(fh.receiveHit(1, [fh.x - 20, fh.y]) === true && fh.health === F - 1, 'Now the blade hurts it');
  const other = husks[1]; other.aiEnabled = true; settle(h, other.x - 80, 594, 1); fh.aiEnabled = false; h.frames(100);
  check(!other.frozen && other.cracks === 0, 'Lingering beside a frozen one thaws it');
  // the sluice waits for the frost husks only
  const g = fresh(); const gh = g.enemies.filter((e) => e.type === 'frosthusk');
  check(g.gateBlocked(), 'The sluice is frozen shut while the husks stand');
  for (const e of gh) { e._thawNow(); e.receiveHit(e.healthMax, [e.x - 30, e.y]); } // one blow as big as its health
  check(gh.every((e) => e.state === 'dead') && !g.gateBlocked(), 'Both husks down, the pikes do not matter');
  settle(g, 3450, 674, 1); g.frames(2);
  check(g.interactWith(g.relay) && g.completed && g.hud.message === 'river.msg.complete', 'The sluice opens');
  // R restores the ice and refreezes the husks
  g.solid('IceB').enabled = false; g.solid('IceB').visible = false; g.restoreAtAnchor(); g.frames(2);
  check(g.solid('IceB').enabled && gh.every((e) => e.frozen && e.health === e.healthMax), 'R mends the ice and freezes the husks again');
  c.finish();
});
