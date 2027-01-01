// The Obsidian Metropolis: the three story enemies and the theatre doors.
import { test } from 'node:test';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { METROPOLIS } from '../game/data/metropolis.js';
import { assertValid } from '../../engine/validate.js';
import { solveReachability } from '../../engine/solver.js';
import { tunedHealth } from '../game/difficulty.js';
import { Checks, releaseInputs } from './harness.js';

function fresh(disableAll = true) {
  const s = new MetropolisScene();
  if (disableAll) for (const e of s.enemies) e.aiEnabled = false;
  s.frames(5);
  return s;
}
const byType = (s, type) => s.enemies.filter((e) => e.type === type);
const settle = (s, x, y, facing = 1) => { releaseInputs(s); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.frames(3); };
const waitState = (e, s, state, max) => { for (let i = 0; i < max; i++) { if (e.state === state) return true; s.frames(1); } return false; };

test('Obsidian Metropolis: aristocrats, hounds, weavers', () => {
  const c = new Checks('Obsidian Metropolis');
  const check = (ok, d) => c.check(ok, d);
  const rest = assertValid(METROPOLIS);
  check(rest.every((i) => i.severity !== 'error'), 'Metropolis data validates');
  const r = solveReachability(() => new MetropolisScene());
  check(r.unreachable.length === 0 && !!r.pathTo('PlazaB'), 'Every platform is reachable and a path reaches Plaza B: unreachable=' + r.unreachable.join(','));

  // --- Hollowed Aristocrat: parry in front, double damage from behind, slow turn
  let s = fresh(); let a = byType(s, 'aristocrat')[0]; a.aiEnabled = true;
  check(a.state === 'patrol' && a.healthMax === tunedHealth('aristocrat', 5) && a.facing === -1, 'The aristocrat patrols the plaza, facing left');
  let parried = false; a.on('parried', () => { parried = true; });
  settle(s, a.x - 50, 758, 1);
  s.player.tryAttack(); s.frames(20);
  check(parried && a.health === a.healthMax && a.hitCount === 0, 'A frontal blade hit is parried by the glass umbrella');
  check(waitState(a, s, 'strike', 40), 'The parry is answered by a riposte');
  s = fresh(); a = byType(s, 'aristocrat')[0]; a.aiEnabled = false; a.facing = -1; a._wantFacing = -1;
  settle(s, a.x + 50, 758, -1);
  s.player.tryAttack(); s.frames(20);
  check(Math.abs(a.health - (a.healthMax - 2 * s.player.damageScale)) < 1e-9 && a.hitCount === 1, 'A stab in the back deals double damage');
  check(a.facing === -1, 'He has not turned yet');
  a.aiEnabled = true;
  let turned = false;
  for (let i = 0; i < 50 && !turned; i++) { s.frames(1); turned = a.facing === 1; }
  check(turned, 'He turns toward the attacker only after a deliberate delay');
  check(!a.receiveHit(1, [a.x + 40, a.y]) && Math.abs(a.health - (a.healthMax - 2 * s.player.damageScale)) < 1e-9, 'Once turned, the same side is parried again');

  // --- Glass Hounds: walking is silent, running and jumping wake them
  s = fresh(); let h = byType(s, 'hound')[0]; h.aiEnabled = true;
  check(h.state === 'sleep' && h.y === 632, 'The hound sleeps on the gallery');
  settle(s, 1720, 624, 1);
  s.input.press('walk'); s.input.press('move_right'); s.frames(150); releaseInputs(s);
  check(h.state === 'sleep' && s.player.x > h.x + 60 && s.player.health === 5, 'Walking (hold S) past the sleeping hound leaves it asleep and the Shard unharmed');
  s = fresh(); h = byType(s, 'hound')[0]; h.aiEnabled = true;
  settle(s, 1720, 624, 1);
  s.input.press('move_right'); s.frames(25);
  check(h.state !== 'sleep', 'Running near the hound wakes it (' + h.state + ')');
  releaseInputs(s);
  let bitten = false;
  for (let i = 0; i < 240 && !bitten; i++) { s.frames(1); bitten = s.player.health < 5; }
  check(bitten, 'The woken hound charges and bites');
  s = fresh(); h = byType(s, 'hound')[0]; h.aiEnabled = true;
  settle(s, 1780, 624, 1);
  s.input.press('jump'); s.frames(12); releaseInputs(s);
  check(h.state !== 'sleep', 'A jump next to a sleeping hound wakes it');
  check(h.receiveHit(1, [h.x - 40, h.y]) && h.health === h.healthMax - 1, 'Glass hounds can be cracked by the blade');

  // --- Weavers of Regret: descend, spit silk that slows and blocks the dash
  s = fresh(); let w = byType(s, 'weaver')[0]; w.aiEnabled = true;
  check(w.state === 'hang' && !w.receiveHit(1, [w.x, w.y + 40]), 'A hanging weaver is out of reach');
  settle(s, w.x + 70, 714, 1);
  check(waitState(w, s, 'aim', 80), 'Seeing the Shard below, the weaver lowers itself');
  waitState(w, s, 'spit', 60); s.frames(8);
  check(w.state === 'spit' && s.projectiles.length === 1, 'At the bottom it spits a silk ball');
  let bound = false;
  for (let i = 0; i < 120 && !bound; i++) { s.frames(1); bound = s.player.silkRemaining > 0; }
  check(bound && s.player.health === 4, 'The silk stings (one health) and binds the Shard');
  check(!s.player.tryDash(), 'No dash while bound');
  w.aiEnabled = false; s.projectiles.length = 0; // one lesson at a time
  s.input.press('move_right'); s.frames(30);
  check(Math.abs(s.player.body.vx) <= s.player.moveSpeed / 2 + 1, 'Bound movement is halved (' + s.player.body.vx.toFixed(0) + ' px/s)');
  releaseInputs(s);
  s.frames(260);
  check(s.player.silkRemaining === 0 && s.player.abilities.dash && s.player.tryDash(), 'The silk wears off and the dash returns');
  // right under it, it shudders and drops to bite
  s = fresh(); w = byType(s, 'weaver')[0]; w.aiEnabled = true;
  settle(s, w.x, 714, 1);
  check(waitState(w, s, 'bite_wind', 60), 'A Shard right under it: it shudders (the tell)');
  for (let i = 0; i < 40 && s.player.health === 5; i++) s.frames(1);
  check(s.player.health === 4, 'Then drops and bites');
  s = fresh(); w = byType(s, 'weaver')[0]; w.aiEnabled = true;
  settle(s, w.x - 48, 714, 1);
  waitState(w, s, 'spit', 150);
  s.player.tryAttack(); s.frames(12);
  check(Math.abs(w.health - (w.healthMax - s.player.damageScale)) < 1e-9 && w.hitCount === 1, 'A lowered weaver can be struck from the bridge');

  // --- the theatre doors need only the aristocrats gone
  s = fresh();
  for (const ar of byType(s, 'aristocrat')) ar.receiveHit(99, [ar.x - ar.facing * 10, ar.y]);
  check(byType(s, 'aristocrat').every((ar) => ar.health === 0), 'Both aristocrats shattered from behind');
  settle(s, 4080, 724, 1);
  check(byType(s, 'hound').every((e) => e.health > 0) && s.interactWith(s.relay) && s.completed, 'The Crystal Theatre opens although hounds and weavers still live');
  c.finish();
});
