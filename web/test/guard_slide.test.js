// The Z slide and the S guard: slide speed, dodge frames, crawling under a low gap, slide
// jump, sliding sweep; guard stands fast and blocks from the front, perfect block, guard break
// (S + J) and backstep (S + Shift); the Glass Cradle teaches them and the carapace needs them.
import { test } from 'node:test';
import { CradleScene } from '../game/scene_cradle.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { PROJECT } from '../game/project.js';
import { SWING } from '../game/player.js';
import { assertValid } from '../../engine/validate.js';
import { solveReachability } from '../../engine/solver.js';
import { CRADLE } from '../game/data/cradle.js';
import { Checks } from './harness.js';

const quiet = (s) => { for (const e of s.enemies) { e.aiEnabled = false; e.findPlayer = () => null; } if (s.boss) s.boss.active = false; return s; };
const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.player.attackCooldownRemaining = 0; s.player._attackVisualRemaining = 0; s.player.comboIndex = 0; s.player.dashCooldownRemaining = 0; s.player._slideCooldown = 0; if (s.player.isCrouched) s.player._setHeight(52); s.frames(3); };
const tap = (s, action) => { s.input.press(action); s.frames(1); s.input.release(action); };

test('Slide and guard', () => {
  const c = new Checks('Slide and guard');
  const check = (ok, d) => c.check(ok, d);
  // --- the cradle is the first region and it validates
  check(PROJECT.webStart === 'cradle' && PROJECT.order[0] === 'cradle' && PROJECT.order[1] === 'crypts', 'The story starts in the Glass Cradle and goes on to the crypts');
  const rest = assertValid(CRADLE);
  check(rest.every((i) => i.severity !== 'warning'), 'Cradle data validates without warnings: ' + rest.map((i) => i.code).join(','));
  const r = solveReachability(() => new CradleScene(), { dash: false });
  check(r.unreachable.length === 0, 'Every cradle platform is reachable: unreachable=' + r.unreachable.join(','));

  // --- the slide: fast, low, with dodge frames, then back on its feet
  const s = quiet(new CradleScene()); const p = s.player;
  settle(s, 400, 774, 1); s.input.press('move_right'); s.frames(10);
  tap(s, 'slide'); s.frames(1);
  check(p.isSliding && p.body.hh * 2 === p.slideHeight && p.body.vx > 380 && p.animationState === 'slide', `Z from a run drops to ${p.slideHeight} px and shoots forward (${p.body.vx.toFixed(0)} px/s)`);
  check(p._dodgeRemaining > 0, 'The first instant of the slide is a dodge');
  s.frames(30);
  check(!p.isSliding && p.body.hh * 2 === p.standHeight && p.isOnFloor(), 'It ends standing again where there is room');
  // --- crawling under the low slab: walking is stopped by it, sliding passes it
  const w = quiet(new CradleScene()); const wp = w.player;
  settle(w, 760, 774, 1); w.input.press('move_right'); w.frames(90);
  check(wp.x < 880 - 14 + 1 && wp.isOnFloor(), 'Walking, the slab stops the Shard');
  const sl = quiet(new CradleScene()); const sp = sl.player;
  settle(sl, 700, 774, 1); sl.input.press('move_right'); sl.frames(12); sl.input.press('slide'); // held: slide, then crawl
  let through = false, lowUnder = false; for (let i = 0; i < 200; i++) { sl.frames(1); if (sp.x > 900 && sp.x < 1100 && sp.isLow) lowUnder = true; if (sp.x > 1120 + 14) { through = true; break; } }
  check(through && lowUnder, 'Holding Z, it slides into the gap and crawls on under the slab');
  sl.input.release('slide'); sl.frames(3);
  check(sp.body.hh * 2 === sp.standHeight && sp.animationState !== 'crawl', 'Released beyond the slab, it stands up');
  const held = quiet(new CradleScene()); const hp2 = held.player; settle(held, 1000, 774, 1); hp2._setHeight(26); held.input.press('move_right'); held.frames(3); held.input.release('move_right'); held.frames(20);
  check(hp2.isLow && hp2._crouched, 'Under the slab with Z released it stays low: there is no room to stand');
  check(sl.data.terrain.find((t) => t.name === 'CrawlSlab').y + 38 - 800 === -27, 'The gap under the slab is 27 px: the slide alone fits');
  // --- a slide dodges a husk's strike; a slide jump leaps far; the sliding sweep hits
  const d = quiet(new CryptsScene()); const dp = d.player, husk = d.enemies.find((e) => e.type === 'husk');
  husk.aiEnabled = true; settle(d, husk.x - 60, 770, 1); husk.facing = -1; husk._setState('strike', 0.12); husk._swingConnected = false;
  const hp0 = dp.health; d.input.press('move_right'); d.frames(2); tap(d, 'slide'); d.frames(10);
  check(dp.health === hp0 && dp.x > husk.x - 40, 'A slide through the strike takes no harm');
  const j = quiet(new CryptsScene()); const jp = j.player;
  settle(j, 400, 774, 1); j.input.press('move_right'); j.frames(12); const x0 = jp.x; tap(j, 'slide'); j.frames(4); j.input.press('jump');
  let landed = false; for (let i = 0; i < 90 && !landed; i++) { j.frames(1); if (i > 8 && jp.isOnFloor()) landed = true; }
  check(jp.x - x0 > 330, `A slide jump leaps far (${(jp.x - x0).toFixed(0)} px)`);
  const k = quiet(new CryptsScene()); const kp = k.player, kh = k.enemies.find((e) => e.type === 'husk');
  settle(k, kh.x - 120, 770, 1); k.input.press('move_right'); k.frames(8); tap(k, 'slide'); k.frames(2); tap(k, 'attack');
  let swept = false; for (let i = 0; i < 20; i++) { k.frames(1); if (kh.hitCount > 0) { swept = true; break; } }
  check(kp.swingVariant === SWING.SLIDE && swept, 'Attacking mid-slide sweeps low and lands');

  // --- the guard: stands fast, blocks a frontal blow, not one from behind
  const g = quiet(new CradleScene()); const gp = g.player;
  settle(g, 500, 774, 1); g.input.press('guard'); g.input.press('move_right'); g.frames(20);
  check(gp.isGuarding && Math.abs(gp.x - 500) < 2 && gp.animationState === 'guard', 'Holding S the Shard stands fast even with a direction held');
  g.frames(20); const blocks = []; gp.on('blocked', (perfect) => blocks.push(perfect));
  check(gp.receiveDamage(1, [gp.x + 40, gp.y]) === false && gp.health === 5 && blocks[0] === false, 'A blow from the front is blocked (held long: not perfect)');
  check(gp.receiveDamage(1, [gp.x - 40, gp.y]) === true && gp.health === 4, 'A blow from behind lands');
  const pg = quiet(new CradleScene()); const pp = pg.player;
  settle(pg, 500, 774, 1); pg.input.press('guard'); pg.frames(3);
  const perf = []; pp.on('blocked', (perfect) => perf.push(perfect));
  check(pp.receiveDamage(1, [pp.x + 40, pp.y]) === false && perf[0] === true && pp.empowered === 1 && pp.perfectBlocks === 1, 'A guard raised an instant before the blow is a perfect block and empowers the blade');
  // --- a page thrown at a guard is stopped
  const pr = quiet(new CradleScene()); const prp = pr.player; settle(pr, 500, 774, 1); pr.input.press('guard'); pr.frames(3);
  pr.projectiles.push({ kind: 'shard', x: prp.x + 60, y: prp.y - 4, vx: -300, vy: 0, gravity: 0, life: 1, radius: 6, damage: 1, owner: {} });
  pr.frames(20);
  check(prp.health === 5 && pr.projectiles.length === 0 && prp.blocks === 1, 'A raised guard stops a glass shard');

  // --- guard break (S + J): a lunging thrust that cracks the ash carapace; the blade alone rings off
  const b = quiet(new CradleScene()); const bp = b.player, car = b.enemies.find((e) => e.type === 'carapace');
  settle(b, car.x - 70, 774, 1); car.facing = -1;
  const C = car.healthMax;
  check(car.receiveHit(1, [bp.x, bp.y]) === false && car.health === C, 'A frontal blade blow rings off the iron plate');
  b.input.press('guard'); b.frames(2); tap(b, 'attack');
  let cracked = false; for (let i = 0; i < 30; i++) { b.frames(1); if (car.cracked > 0) { cracked = true; break; } }
  check(bp.swingVariant === SWING.BREAK && cracked, 'S + J lunges and cracks the plate open');
  b.input.release('guard'); settle(b, car.x - 60, 774, 1); car.cracked = 2;
  tap(b, 'attack'); b.frames(14);
  const D = b.player.damageScale;
  check(Math.abs(car.health - (C - D)) < 1e-9, 'While cracked, the blade lands from the front');
  check(car.receiveHit(1, [car.x + 40, car.y]) === true && Math.abs(car.health - (C - D - 1)) < 1e-9, 'From behind it always lands');
  const sl2 = quiet(new CradleScene()); const car2 = sl2.enemies.find((e) => e.type === 'carapace');
  check(car2.receiveHit(1, [car2.x - 40, car2.y], 'slide') === true && car2.health === car2.healthMax - 1, 'The sliding sweep finds the soft belly from the front');
  // --- the gate waits for the carapace
  const gt = quiet(new CradleScene());
  check(gt.gateBlocked(), 'The root door is shut while the carapace shambles');
  const cc = gt.enemies.find((e) => e.type === 'carapace'); cc.cracked = 9; cc.receiveHit(cc.healthMax, [cc.x - 40, cc.y]); // one blow as big as its health
  check(!gt.gateBlocked(), 'With the carapace freed the root door opens (the husk may live)');

  // --- backstep (S + Shift): a short dodge backward, guard kept
  const bs = quiet(new MetropolisScene()); const bsp = bs.player; bsp.abilities.dash = true;
  settle(bs, 600, 774, 1); bs.input.press('guard'); bs.frames(2); const bx = bsp.x; tap(bs, 'temporal_dash'); bs.frames(10);
  check(bsp.x < bx - 40 && bsp.facing === 1 && bsp.dashCooldownRemaining <= bsp.backstepCooldown, `S + Shift steps back ${(bx - bsp.x).toFixed(0)} px without turning`);
  // --- the aristocrat's umbrella breaks under S + J
  const ar = quiet(new MetropolisScene()); const a = ar.enemies.find((e) => e.type === 'aristocrat'); a.facing = 1; a._attackFacing = 1;
  check(a.receiveHit(1, [a.x + 30, a.y], 'guardbreak') === true, 'The guard break goes through the glass umbrella');
  // --- standing up beside a ledge's corner: no overlap at all (half a pixel used to let the Shard into the ledge)
  const ledgeScene = quiet(new CryptsScene()), ledgeShard = ledgeScene.player, ledge = ledgeScene.world.solids.find((q) => q.name === 'CryptLedge');
  const standAt = (dx) => { const q = ledgeShard; ledgeScene.input.releaseAll(); q._setHeight(q.slideHeight); q.setPosition(ledge.cx - ledge.hw - q.body.hw + dx, ledge.cy + ledge.hh + q.body.hh + 4); q.body.vx = 0; q.body.vy = 0; return q._tryStand(); };
  check(standAt(0.5) === false && standAt(0) === true && standAt(-1) === true, 'Under a ledge, the Shard stands up only clear of its corner: half a pixel into it stays low, touching it stands');
  c.finish();
});
