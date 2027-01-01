// The spiders hurt (owner's report, 2026-10-15: "the spiders and the spider monster cannot hurt me"). By design their
// silk only bound; now every ball of silk from a Weaver of Regret or the Mother Weaver stings for one health and binds,
// and, like a blow, passes through a slide or a backstep.
import { test } from 'node:test';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { GardenScene } from '../game/scene_garden.js';
import { Checks } from './harness.js';

const ball = (s, owner, dx = 60) => { const p = s.player; s.projectiles.push({ kind: 'silk', x: p.x + dx, y: p.y - 4, vx: -260, vy: 0, gravity: 0, life: 2, radius: 9, owner, damage: 1, hits: new Set() }); };
const still = (s, x, y) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = -1; s.player.invulnerabilityRemaining = 0; s.frames(2); };

test('The spiders hurt', () => {
  const c = new Checks('Spiders');
  const check = (ok, d) => c.check(ok, d);
  // a Weaver of Regret
  const m = new MetropolisScene(); for (const e of m.enemies) e.aiEnabled = false;
  const w = m.enemies.find((e) => e.type === 'weaver');
  still(m, w.x, 714); ball(m, w); for (let i = 0; i < 30; i++) m.frames(1);
  check(m.player.health === 4 && m.player.silkRemaining > 0, 'A weaver\'s silk stings for one health and binds');
  // the Mother Weaver's volley
  const g = new GardenScene(); for (const e of g.enemies) e.aiEnabled = false;
  const b = g.boss; still(g, 2700, 574); ball(g, b); for (let i = 0; i < 30; i++) g.frames(1);
  check(g.player.health === 4 && g.player.silkRemaining > 0, 'A ball of the Mother Weaver\'s volley stings for one health and binds');
  // a slide lets it pass
  const d = new GardenScene(); for (const e of d.enemies) e.aiEnabled = false;
  still(d, 2700, 574); d.player._dodgeRemaining = 0.5; ball(d, d.boss, 20); for (let i = 0; i < 6; i++) d.frames(1);
  check(d.player.health === 5 && !(d.player.silkRemaining > 0), 'Through a slide or a backstep the silk passes, neither stinging nor binding');
  c.finish();
});
