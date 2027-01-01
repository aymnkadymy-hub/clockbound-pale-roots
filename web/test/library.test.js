// The Inverted Library: proven climbable by plain jumps, the wraiths and gargoyles behave,
// the Index waits for the wraiths, the region sits between the theatre and the clockworks.
import { test } from 'node:test';
import { LibraryScene } from '../game/scene_library.js';
import { LIBRARY } from '../game/data/library.js';
import { PROJECT, abilitiesBefore } from '../game/project.js';
import { assertValid } from '../../engine/validate.js';
import { solveReachability } from '../../engine/solver.js';
import { Checks } from './harness.js';
import { ENEMY_FORMS } from '../game/enemy_forms.js';

const quiet = (s) => { for (const e of s.enemies) { e.aiEnabled = false; e.findPlayer = () => null; } return s; };
const settle = (s, x, y, facing = 1) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.player.attackCooldownRemaining = 0; s.player._attackVisualRemaining = 0; s.player.comboIndex = 0; s.frames(3); };
const tap = (s, action) => { s.input.press(action); s.frames(1); s.input.release(action); };

test('The Inverted Library', () => {
  const c = new Checks('The Inverted Library');
  const check = (ok, d) => c.check(ok, d);
  const rest = assertValid(LIBRARY);
  check(rest.every((i) => i.severity !== 'warning'), 'Library data validates without warnings: ' + rest.map((i) => i.code).join(','));
  check(PROJECT.order.join('>') === 'cradle>crypts>metropolis>theatre>garden>library>river>clockworks>mirror', 'The story order places the library between the garden and the river');
  // opening a region directly gives what the story gave before it: the dash after the crypts, the chant after the
  // theatre, the glide after the garden; the cradle and the crypts start with nothing
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check(same(abilitiesBefore('cradle'), {}) && same(abilitiesBefore('crypts'), {}) && same(abilitiesBefore('metropolis'), { dash: true }) && same(abilitiesBefore('theatre'), { dash: true })
    && same(abilitiesBefore('garden'), { dash: true, chant: true }) && same(abilitiesBefore('library'), { dash: true, chant: true, glide: true })
    && same(abilitiesBefore('river'), { dash: true, chant: true, glide: true, airJump: true }) && same(abilitiesBefore('clockworks'), { dash: true, chant: true, glide: true, airJump: true })
    && same(abilitiesBefore('mirror'), { dash: true, chant: true, glide: true, airJump: true, lastSecond: true }) && same(abilitiesBefore('main'), {}),
    'Opened directly, a region starts with the abilities the story gave before it (the final boss with dash, chant, glide, the library\'s glass step and the Clockmaker\'s last second)');
  const r = solveReachability(() => new LibraryScene(), { dash: false });
  check(r.reachable.has('Shelf5') && r.reachable.has('Archive') && r.reachable.has('Lectern'), 'The shelf shaft and the Archive are reachable by plain jumps: unreachable=' + r.unreachable.join(','));
  const open = solveReachability(() => { const s = new LibraryScene(); for (const n of ['CaseA', 'CaseB']) s.solid(n).enabled = false; return s; }, { dash: false });
  check(open.reachable.has('Archive'), 'With the cases broken the whole Archive is open');

  // the gargoyle: screech, shards, rest; the chant is its bane
  const s = new LibraryScene(); const g = s.enemies.find((e) => e.type === 'gargoyle' && e.facing === -1), p = s.player;
  for (const e of s.enemies) if (e !== g) e.aiEnabled = false; // the west gargoyle would add its own fan p.abilities.chant = true; p.abilities.dash = true;
  settle(s, 1345, 494, -1); // on Shelf2, in the east gargoyle's clear sight (Shelf1 below is hidden behind Shelf2)
  let screeched = false; for (let i = 0; i < 90 && !screeched; i++) { s.frames(1); screeched = g.state === 'screech'; }
  check(screeched && g.facing === -1, 'In sight, the gargoyle screeches toward the Shard');
  let shards = 0; for (let i = 0; i < 60; i++) { s.frames(1); shards = Math.max(shards, s.projectiles.filter((q) => q.kind === 'shard').length); }
  check(shards === 3 && g.state === 'rest', 'Then it spits a fan of three shards and rests');
  check(g.receiveHit(1, [p.x, p.y]) === true && g.health === g.healthMax - 1, 'The blade chips it');
  check(g.receiveHit(1, [p.x, p.y], 'chant') === true && g.health === g.healthMax - 3, 'A plain chant deals two to glass');
  s.frames(Math.ceil(ENEMY_FORMS.change / s.dt) + 2); // its stronger form came with those blows: wait out the change
  check(g.receiveHit(2, [p.x, p.y], 'chant') === true && g.state === 'dead', 'A charged chant shatters it outright');
  // a shard hurts, and the blade cuts it
  const t = quiet(new LibraryScene()); const tp = t.player; settle(t, 700, 674, 1);
  t.projectiles.push({ kind: 'shard', x: tp.x + 70, y: tp.y - 4, vx: -300, vy: 0, gravity: 0, life: 1, radius: 6, damage: 1, owner: {} });
  t.frames(20);
  check(tp.health === 4, 'A glass shard costs one health');
  t.frames(Math.ceil(tp.hitAttackLock / t.dt) + 2); // a blow that lands holds the next swing for a moment
  settle(t, 700, 674, 1); t.projectiles.push({ kind: 'shard', x: tp.x + 60, y: tp.y - 8, vx: -300, vy: 0, gravity: 0, life: 1, radius: 6, damage: 1, owner: {} });
  tap(t, 'attack'); t.frames(12);
  check(tp.health === 4 && t.projectiles.length === 0, 'A swing cuts the shard out of the air');

  // the wraith: paper swallows blades until the spine is exposed
  const w = new LibraryScene(); for (const e of w.enemies) if (e.type !== 'wraith') e.aiEnabled = false;
  const wr = w.enemies.find((e) => e.type === 'wraith'), wp = w.player; wp.abilities.chant = true;
  const W = wr.healthMax;
  check(wr.receiveHit(1, [wr.x - 30, wr.y]) === false && wr.health === W, 'A light blow only scatters pages');
  check(wr.receiveHit(1, [wr.x - 30, wr.y], 'finisher') === true && wr.health === W - 1 && wr.isExposed, 'The heavy blow exposes the spine and lands');
  check(wr.receiveHit(1, [wr.x - 30, wr.y]) === true && wr.health === W - 2, 'While exposed the light blade counts');
  w.frames(Math.ceil(ENEMY_FORMS.change / w.dt) + 2); // its stronger form came with those blows: wait out the change
  wr.health = 1; // down to its last page
  wr.exposed = 0; w.frames(1);
  check(wr.receiveHit(1, [wr.x - 30, wr.y], 'chant') === true && wr.health === 0 && wr.state === 'dead', 'The chant opens it and the last blow ends it');
  const w2 = new LibraryScene(); for (const e of w2.enemies) if (e.type !== 'wraith') e.aiEnabled = false;
  const wr2 = w2.enemies.find((e) => e.type === 'wraith'); settle(w2, wr2.x - 120, 134, 1); w2.player.invulnerabilityRemaining = 0;
  let pages = 0, flutter = false; for (let i = 0; i < 240; i++) { w2.frames(1); if (wr2.state === 'flutter') flutter = true; pages = Math.max(pages, w2.projectiles.filter((q) => q.kind === 'page').length); }
  check(flutter && pages >= 3, 'Seeing the Shard it flutters and flings pages, three at a time');

  // the gate: wraiths must fall, gargoyles need not
  const gte = quiet(new LibraryScene());
  for (const e of gte.enemies) if (e.type === 'wraith') { e.exposed = 5; e.receiveHit(9, [e.x, e.y]); }
  check(!gte.gateBlocked(), 'With both wraiths down the Index opens even with gargoyles perched');
  const gte2 = quiet(new LibraryScene()); for (const e of gte2.enemies) if (e.type === 'gargoyle') e.receiveHit(9, [e.x, e.y], 'chant');
  check(gte2.gateBlocked(), 'Gargoyles alone do not open it');
  c.finish();
});
