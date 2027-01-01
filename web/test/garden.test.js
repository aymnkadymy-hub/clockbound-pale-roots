// The Glass Garden: slick glass, the worm under the beds, the vine traps, the Mother Weaver,
// and the Silk Glide she leaves behind.
import { test } from 'node:test';
import { GardenScene } from '../game/scene_garden.js';
import { VineTrap } from '../game/garden_river.js';
import { PROJECT } from '../game/project.js';
import { Checks } from './harness.js';
import { LADDER } from '../game/boss_ladder.js';

const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.player.attackCooldownRemaining = 0; s.player._attackVisualRemaining = 0; s.player._slideCooldown = 0; if (s.player.isLow) s.player._setHeight(52); s.frames(3); };
const fresh = () => { const s = new GardenScene(); for (const e of s.enemies) e.aiEnabled = false; if (s.boss) s.boss.active = false; s.player.abilities.chant = true; return s; };
const stopFrames = (s, x, y) => { settle(s, x, y, 1); s.input.press('move_right'); s.frames(30); s.input.release('move_right'); let n = 0; while (Math.abs(s.player.body.vx) > 1 && n < 200) { s.frames(1); n++; } return n; };

test('The Glass Garden', () => {
  const c = new Checks('The Glass Garden');
  const check = (ok, d) => c.check(ok, d);
  const s = fresh(), p = s.player;
  check(PROJECT.order.indexOf('garden') === PROJECT.order.indexOf('theatre') + 1 && PROJECT.order.indexOf('library') === PROJECT.order.indexOf('garden') + 1, 'The garden follows the theatre and leads to the library');
  check(s.enemies.length === 6 && s.enemies.filter((e) => e.type === 'worm').length === 2 && s.enemies.filter((e) => e.type === 'vine').length === 3 && s.boss.type === 'motherweaver' && s.souls[0].kind === 'hesper', 'Two worms, three vines, a moth, the Mother Weaver and Hesper');
  // slick glass
  settle(s, 700, 674, 1); s.frames(1);
  check(p.body.floorSolid?.slick === true && p.body.floorSolid.name === 'BedA', 'The beds are paned with glass');
  const onGlass = stopFrames(s, 600, 674), onStone = stopFrames(s, 2150, 574);
  check(onGlass > onStone * 1.8, `Stopping takes longer on glass (${onGlass} frames) than on stone (${onStone})`);
  settle(s, 600, 674, 1); s.input.press('slide'); s.frames(1);
  check(p.isSliding && p._slideRemaining > 0.6, 'A slide on glass runs almost twice as long');
  // the glass worm
  const w = fresh(); const worm = w.enemies.find((e) => e.type === 'worm'); worm.aiEnabled = true;
  check(worm.state === 'lurk' && worm.receiveHit(1, [worm.x - 20, worm.y]) === false, 'Under the bed the worm cannot be hit');
  settle(w, 1000, 674, 1);
  let crack = false; for (let i = 0; i < 120 && !crack; i++) { w.frames(1); crack = worm.state === 'crack'; }
  check(crack, 'Standing over it, a crack runs under the Shard');
  let window = false; for (let i = 0; i < 40 && !window; i++) { w.frames(1); window = worm.parryWindow; }
  check(window, 'The end of the crack is the parry window');
  let out = false; for (let i = 0; i < 60 && !out; i++) { w.frames(1); out = worm.state === 'out'; }
  check(out && w.player.health === 4, 'It bursts up through the floor and bites the Shard standing there');
  check(worm.receiveHit(1, [worm.x - 30, worm.y]) === true && worm.health === worm.healthMax - 1, 'Out of the ground it can be hit');
  let back = false; for (let i = 0; i < 90 && !back; i++) { w.frames(1); back = worm.state === 'lurk'; }
  check(back && !worm.body.enabled, 'Then it sinks back under the bed');
  const w2 = fresh(); const worm2 = w2.enemies.find((e) => e.type === 'worm'); worm2.aiEnabled = true; settle(w2, 1000, 674, 1);
  for (let i = 0; i < 120 && !worm2.parryWindow; i++) w2.frames(1);
  check(worm2.parry() === true && worm2.state === 'lurk' && worm2._rest > 0, 'A clock parry at the end of the crack sends it back down');
  // the vine trap
  const v = fresh(); const vine = v.enemies.find((e) => e.type === 'vine'); vine.aiEnabled = true;
  settle(v, vine.x, 674, 1);
  let quiver = false; for (let i = 0; i < 10 && !quiver; i++) { v.frames(1); quiver = vine.state === 'quiver'; }
  check(quiver, 'Passing under the vine makes it quiver');
  let whipped = false; for (let i = 0; i < 60 && !whipped; i++) { v.frames(1); whipped = v.player.health < 5; }
  check(whipped && vine.extend > 60, 'Then it whips down and bites a standing Shard');
  let hang = false; for (let i = 0; i < 200 && !hang; i++) { v.frames(1); hang = vine.state === 'hang'; }
  check(hang && vine.extend === 0, 'And draws back up to the trellis');
  // the whip passes over a low Shard: the geometry of the slide height
  const lowShard = { x: 760, y: 687, body: { hh: 13 }, health: 5, isDashing: () => false, receiveDamage() { this.health--; } };
  const vt = new VineTrap(v.world, { x: 760, y: 544, reach: 110 }); vt.findPlayer = () => lowShard;
  for (let i = 0; i < 80; i++) vt.step(1 / 60);
  check(vt.state !== 'hang' && lowShard.health === 5, 'A Shard at slide height passes under the whip');
  const tallShard = { x: 760, y: 674, body: { hh: 26 }, health: 5, isDashing: () => false, receiveDamage() { this.health--; } };
  const vt2 = new VineTrap(v.world, { x: 760, y: 544, reach: 110 }); vt2.findPlayer = () => tallShard;
  for (let i = 0; i < 80; i++) vt2.step(1 / 60);
  check(tallShard.health === 4, 'A standing one is bitten');
  check(vine.receiveHit(1, [vine.x - 30, vine.y]) === true && vine.health === vine.healthMax - 1 && vine.state === 'retract', 'A blow while it hangs makes it retract');
  vine.health = 1; vine._setState?.('hang'); if (vine.state !== 'hang') vine.state = 'hang';
  check(vine.receiveHit(1, [vine.x - 30, vine.y]) === true && vine.state === 'dead', 'At its last hit, the next cuts it');
  // the Mother Weaver
  const m = fresh(); const b = m.boss, mp = m.player;
  check(b.state === 'roost' && !b.active && b.healthMax === Math.round(24 * LADDER.motherweaver.health) && b.y < 300, 'She roosts under the conservatory roof');
  settle(m, 2620, 574, 1); for (let i = 0; i < 10 && b.state === 'roost'; i++) m.frames(1);
  check(b.active && b.state === 'intro' && m.hud.message === 'garden.msg.boss_intro', 'Walking in under her wakes her');
  for (let i = 0; i < 100 && b.state === 'intro'; i++) m.frames(1);
  check(b.state === 'spin_wind', 'She begins with a fan of silk');
  for (let i = 0; i < 60 && b.state === 'spin_wind'; i++) m.frames(1);
  check(m.projectiles.filter((q) => q.kind === 'silk' && q.owner === b).length === 3, 'Three balls of silk fall toward the Shard');
  check(b.receiveHit(1, [mp.x, mp.y]) === false && b.health === b.healthMax, 'Up there the blade cannot reach her');
  check(b.receiveHit(1, [mp.x, mp.y], 'chant') === true && b.health === b.healthMax && b.state === 'descend', 'The chant does not hurt her either: it stings her into coming down');
  settle(m, 2900, 574, -1);
  let low = false; for (let i = 0; i < 120 && !low; i++) { m.frames(1); low = b.lowered; }
  check(low && b.vulnerable, 'She descends on her thread and is open');
  const beforeLinger=mp.health;for(let i=0;i<60&&b.state==='linger';i++)m.frames(1);
  check(mp.health===beforeLinger, 'Approaching her low landing/linger is intentionally safe from contact or automatic bite');
  check(b.receiveHit(1, [mp.x, mp.y]) === true && b.health === b.healthMax - 1, 'While she lingers low the blade lands');
  b.health = b.healthMax / 2 + 1; b.body.cy = b.lowY; const was = b.state; b.receiveHit(1, [mp.x, mp.y]); m.frames(1);
  // since 2026-10-15 her tear waits for the blow she is in (a bite, here) to land: nothing she begins is cut short
  const seen = [was]; for (let i = 0; i < 360 && b.state !== 'tear'; i++) { if (seen.at(-1) !== b.state) seen.push(b.state); m.frames(1); mp.health = mp.healthMax; }
  check(b.state === 'tear' && !b.attacking && !['bite_wind', 'bite', 'lunge_wind', 'lunge', 'spin_wind', 'web_wind', 'descend'].includes(seen.at(-1)), `At half health she tears free of the roof, once the blow in hand has landed (${seen.join(' > ')} > tear)`);
  for (let i = 0; i < 90 && b.state === 'tear'; i++) m.frames(1);
  for (let i = 0; i < 60 && b.formImmune?.(); i++) m.frames(1); // the moment she rises (boss_ladder.js RISE_SECONDS)
  check(b.phase2 && b.y > 550 && ['crawl', 'bite_wind', 'lunge_wind', 'bite', 'lunge', 'recover'].includes(b.state) && m.hud.message === 'garden.msg.boss_phase', `And crawls the floor, rising into a bite or a lunge (${b.state})`);
  settle(m, 2620, 574, 1); b._setState('web_wind', 0.5); m.frames(40);
  check(b.webs.length === 1 && Math.abs(b.webs[0].x - 2620) < 1, 'She spins a web where the Shard stands');
  m.frames(2);
  check(mp.silkRemaining > 0, 'Standing in it binds the Shard in silk');
  b.health = 1; b.receiveHit(1, [mp.x, mp.y]); m.frames(Math.round(2 / m.dt) + 2);
  check(b.state === 'dead' && b.reward && !b.reward.collected && m.hud.message === 'garden.msg.boss_dead', 'Dead, she leaves a light on the floor');
  settle(m, b.reward.x, 574, 1); m.frames(2);
  check(b.reward.collected && mp.abilities.glide && m.hud.message === 'garden.msg.glide', 'Taking it grants the Silk Glide');
  check(!m.gateBlocked(), 'The cellar door no longer waits');
  settle(m, 3300, 574, 1); m.frames(2);
  check(m.interactWith(m.relay) && m.completed && m.hud.message === 'garden.msg.complete', 'The relay lights and the garden is done');
  // the Silk Glide: holding jump while falling
  const g = fresh(); const gp = g.player; gp.abilities.glide = true;
  g.input.releaseAll(); gp.setPosition(2950, 300); gp.body.vx = 0; gp.body.vy = 200; g.input.press('jump'); g.frames(30);
  check(gp._gliding && gp.animationState === 'glide' && gp.body.vy <= gp.glideFall + 0.01 && gp.y < 360, 'With jump held the fall slows to a glide');
  const g2 = fresh(); const gp2 = g2.player; gp2.abilities.glide = true;
  g2.input.releaseAll(); gp2.setPosition(2950, 300); gp2.body.vx = 0; gp2.body.vy = 200; g2.frames(30);
  check(!gp2._gliding && gp2.y > 440, 'Without it the Shard drops');
  const g3 = fresh(); const gp3 = g3.player; gp3.abilities.glide = false;
  g3.input.releaseAll(); gp3.setPosition(2950, 300); gp3.body.vx = 0; gp3.body.vy = 200; g3.input.press('jump'); g3.frames(30);
  check(!gp3._gliding && gp3.y > 440, 'Before the Mother Weaver falls there is no glide');
  c.finish();
});
