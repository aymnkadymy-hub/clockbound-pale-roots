// Nothing they begin is cut short, and a change of form is no rest (owner, 2026-10-15: "monsters and bosses often cancel
// their attack; a change of phase gives the player a free hand; the immunity does not last until the change is done").
// The audit (web/tools/attack_audit.js) plays seeded fights with the Shard kept alive, every boss through every form and
// a set of regular enemies alone, and this test holds its findings: no attack begun and then dropped (not by an own
// phase change, a change of form, a perfect-block deflect, nor a feint), no enemy frozen mid-blow, no health lost while a
// change is drawn, immunity through the change and its rise, an attack at once after it; and the burst as a change
// begins: it strikes and throws a Shard that stands near, a guard blocks the blow, a dodge passes through it.
import { test } from 'node:test';
import { auditBosses, auditEnemies } from '../tools/attack_audit.js';
import { TRANSFORM_SECONDS, RISE_SECONDS, BURST } from '../game/boss_ladder.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { wake, landBlow, keepAlive } from '../tools/ladder_drive.js';
import { Checks } from './harness.js';

test('Nothing they begin is cut short; a change is no rest', () => {
  const c = new Checks('Nothing they begin is cut short; a change is no rest');
  const check = (ok, d) => c.check(ok, d);

  // the masher, and a fighter of every move (light blows, guard breaks, slide strikes, down-thrusts, chants, held chants)
  const B = auditBosses({ seeds: 1, maxSeconds: 160, rows: [[CryptsScene, ['naive', 'mixed']], [TheatreScene, ['naive', 'mixed']], [GardenScene, ['naive', 'mixed']], [ClockworksStoryScene, ['naive', 'mixed']], [MirrorScene, ['naive', 'expert', 'mixed']]] });
  const begun = Object.values(B.started).reduce((a, b) => a + b, 0), cancels = Object.entries(B.cancels);
  check(begun > 200 && cancels.length === 0, `${begun} attacks begun by the five bosses against a masher and against every move the Shard has, none dropped before its blow${cancels.length ? ': ' + cancels.map(([k, v]) => `${k} x${v}`).join('; ') : ''}`);
  check(Object.keys(B.hurtWhileChanging).length === 0, 'No boss loses health once its change is drawn');
  const ladder = B.changes.filter((x) => !x.own && x.begin != null && x.formed != null), own = B.changes.filter((x) => x.own && x.ownEnd != null);
  const covered = (x, end) => x.immuneUntil != null && x.immuneUntil >= end + RISE_SECONDS - 2 / 60;
  check(ladder.length >= 10 && ladder.every((x) => Math.abs(x.formed - x.begin - TRANSFORM_SECONDS) < 2 / 60 && covered(x, x.formed)), `Each of ${ladder.length} ladder changes lasts ${TRANSFORM_SECONDS} s, and nothing hurts the boss until it has risen ${RISE_SECONDS} s more`);
  check(own.length >= 4 && own.every((x) => covered(x, x.ownEnd)), `Each of ${own.length} of their own changes (scream, tear, shatter) is covered the same way, from the blow that crossed the line to the end of the rise`);
  const after = B.changes.filter((x) => x.nextAttack != null), quick = after.filter((x) => x.nextAttack <= 0.9);
  check(after.length >= 10 && quick.length / after.length >= 0.8, `After a change it attacks at once: ${quick.length} of ${after.length} begin a blow within 0.9 s of standing`);

  const E = auditEnemies({ seconds: 20, seeds: 1, regions: ['cradle', 'crypts', 'metropolis', 'library', 'clockworks'] }); // every move against each, alone
  const frozen = Object.entries(E.frozen), kept = Object.values(E.kept).reduce((a, b) => a + b, 0);
  check(frozen.length === 0 && Object.keys(E.cancels).length === 0, `No regular enemy is frozen or unexpectedly stopped mid-blow (${Object.keys(E.fought).join(', ')})${frozen.length ? ': ' + frozen.map(([k, v]) => `${k} x${v}`).join('; ') : ''}`);
  check(Object.entries(E.bladeRecoils).every(([k])=>k.startsWith('hound:')&&k.endsWith('-> hurt <- player blade recoil')), `Only intentional Hound sword recoils can interrupt tells (${Object.values(E.bladeRecoils).reduce((a,b)=>a+b,0)} seen)`);
  check(kept >= 1, `Their blows go on through a change of form (${kept} seen)`);
  check(Object.keys(E.hurtWhileChanging).length === 0, 'No regular enemy loses health while its change glows');

  // the burst as a change begins
  const burst = (prepare) => {
    const s = new CryptsScene(), b = s.boss, p = s.player; wake(s);
    landBlow(s, Math.floor(b.form.cfg.forms[0] * b.healthMax) + 1);
    for (let i = 0; i < 400 && !(b.form.transforming > 0); i++) { s.frames(1); keepAlive(s); }
    p.setPosition(b.x - 60, b.floorTop - 26); p.body.vx = 0; p.facing = 1; p.invulnerabilityRemaining = 0; p.health = p.healthMax; s.input.releaseAll();
    prepare?.(s, p); const x0 = p.x, hp = p.health, told = b.form.burst;
    let burst = false; b.on('form_burst', () => { burst = true; });
    for (let i = 0; i < 60 && !burst; i++) { s.frames(1); prepare?.(s, p, true); }
    const hit = p.health < hp; s.frames(24); // where it lands
    return { burst, told, hit, pushed: x0 - p.x };
  };
  const open = burst();
  check(open.burst && open.told >= 0.4 && open.hit && open.pushed > 80, `As a change begins its light gathers ${open.told.toFixed(2)} s, then bursts: a Shard standing near is struck and thrown ${Math.round(open.pushed)} px`);
  const guarded = burst((s, p) => { s.input.press('guard'); });
  check(guarded.burst && !guarded.hit && guarded.pushed > 0, 'A raised guard blocks its blow (the Shard is still pushed back)');
  const dodged = burst((s, p, later) => { if (later && s.boss.form.burst > 0 && s.boss.form.burst < 0.1 && !p.isSliding) { s.input.press('move_right'); s.input.press('slide'); } });
  check(dodged.burst && !dodged.hit, 'A slide at the last moment passes through it');
  check(BURST.radius >= 120 && BURST.gather >= 0.4, `Its reach (${BURST.radius} px) is marked on the ground for the whole gather`);
  c.finish();
});
