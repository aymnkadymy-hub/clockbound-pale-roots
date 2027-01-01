// The Shattered Vessel learns the Shard (2026-10-15). «It knows every move you know.» was a line only: its memory of
// the Shard was a reaction delay. Now the Shard's moves in fights are counted over the journey (web/game/habits.js),
// and the Vessel answers the strongest one or two when they meet. Checked: the counting (fights only, story only,
// carried and saved), the reading (only real habits), and each answer, decision by decision with seeded dice; and a
// Shard with no habit meets exactly the Vessel it met before.
import { test } from 'node:test';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { MainScene } from '../game/scene_main.js';
import { countHabit, readHabits, LEARN } from '../game/habits.js';
import { VESSEL_LEARNS } from '../game/vessel.js';
import { carryOver, applyCarry } from '../game/journey.js';
import { snapshot, restore } from '../game/save.js';
import { Rng } from '../../engine/core/rng.js';
import { wake } from '../tools/ladder_drive.js';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { Checks } from './harness.js';

/** How often each plan comes out of n decisions, for a Vessel that learned `learned`, seeing the Shard as `rel` (its
 *  x and y given from the Vessel's own position). */
function decide(learned, rel, n = 400, phase = 1) {
  const s = new MirrorScene(), b = s.boss; wake(s);
  b.learned = learned; b.phase = phase; b.rng = new Rng(77);
  const seen = { ...rel, x: b.body.cx + rel.x, y: b.body.cy + rel.y };
  const out = {};
  for (let i = 0; i < n; i++) {
    b._plan = null; b._escape = false; b._punish = false; b._riposte = false; b._feint = false;
    const dx = seen.x - b.body.cx; b._view = seen;
    b._choose(seen, dx, Math.abs(dx));
    const k = b._plan?.name ?? 'none'; out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

test('The Shattered Vessel learns the Shard', () => {
  const c = new Checks('The Shattered Vessel learns the Shard');
  const check = (ok, d) => c.check(ok, d);

  // reading: only moves used often, weighed by how cheap they are; at most two; nothing for an even journey
  check(readHabits({}).length === 0 && readHabits({ dash: LEARN.min - 1 }).length === 0, 'No journey, or a move used a few times, teaches it nothing');
  check(readHabits({ dash: 60, jump: 60, guard: 10 })[0] === 'dash', 'Sixty dashes count more than sixty jumps (jumps are cheap): the dash comes first');
  check(readHabits({ guard: 80, dash: 70, chant: 40, combo: 10 }).length <= 2, 'It reads two habits at most');
  check(readHabits({ dash: 20, jump: 40, guard: 17, chant: 12, combo: 20, slide: 20, pogo: 12 }).length === 0, 'A Shard that does a little of everything has no habit to read');

  // counting: the Shard's own effects, in a fight, in the story regions
  const a = new CryptsScene(), h = a.enemies.find((e) => e.type === 'husk');
  a.player.setPosition(h.x - 120, h.y); a.frames(2);
  a.player.emit('effect', 'dash_start', [a.player.x, a.player.y], 1); a.player.emit('effect', 'chant', [a.player.x, a.player.y], 1);
  check(a.stats.habits?.dash === 1 && a.stats.habits?.chant === 1, 'A dash and a chant near a husk are counted');
  for (const e of a.enemies) { e.health = 0; } a.player.emit('effect', 'dash_start', [0, 0], 1);
  check(a.stats.habits.dash === 1, 'With no enemy near, a dash is travel, not a habit: not counted');
  const g = new MainScene(); g.player.emit('effect', 'dash_start', [0, 0], 1);
  check(g.stats.habits === undefined, 'The Godot parity scene counts nothing');
  countHabit(a.stats.habits, 'slide');
  const next = new MetropolisScene(); applyCarry(next, carryOver(a, 'metropolis'), 'metropolis');
  const back = new CryptsScene(); restore(back, snapshot(a));
  check(next.stats.habits?.slide === 1 && back.stats.habits?.chant === 1, 'The habits travel to the next region and survive a save');

  // the meeting: it reads the journey when the fight begins, a second habit from its fifth form, and keeps what it read
  const m = new MirrorScene(), v = m.boss;
  m.stats.habits = { dash: 90, jump: 60, guard: 85, combo: 5 }; wake(m); m.frames(2);
  check(v.learned.join() === 'guard', `Awake, it answers the strongest habit (${v.learned.join(', ')})`);
  v.form.n = VESSEL_LEARNS.secondFrom; m.frames(2);
  check(v.learned.join() === 'guard,dash', `From its fifth form, a second one (${v.learned.join(', ')})`);
  m.stats.habits.slide = 500; v.reset(); wake(m); m.frames(2);
  check(!v.learned.includes('slide'), 'What it took in at the first meeting stays: a retry does not teach it more');

  // each answer, when its moment comes (seeded decisions)
  const near = (o) => ({ x: -50, y: 0, vx: 0, vy: 0, onFloor: true, attacking: false, windup: false, guarding: false, low: false, dashing: false, facing: 1, health: 5, ...o });
  const dashIn = decide(['dash'], near({ x: -170, vx: 600, dashing: true })), dashPlain = decide([], near({ x: -170, vx: 600, dashing: true }));
  check((dashIn.dashcounter ?? 0) > 100 && !dashPlain.dashcounter, `A dash it learned is met by a raised guard and a blow (${dashIn.dashcounter ?? 0} of 400; never without the habit)`);
  const air = decide(['jump'], near({ x: -100, y: -70, vy: 120, onFloor: false })), airPlain = decide([], near({ x: -100, y: -70, vy: 120, onFloor: false }));
  check((air.antiair ?? 0) > 100 && !airPlain.antiair, `Jumps it learned are met by rising cuts (${air.antiair ?? 0} of 400)`);
  const low = decide(['slide'], near({ x: -150, low: true })), lowPlain = decide([], near({ x: -150, low: true }));
  check((low.pogo ?? 0) > (lowPlain.pogo ?? 0) + 60, `A Shard that slides gets down-thrusts (${low.pogo ?? 0} against ${lowPlain.pogo ?? 0})`);
  const guarded = decide(['guard'], near({ x: -80, guarding: true }), 400, 2), guardedPlain = decide([], near({ x: -80, guarding: true }), 400, 2);
  check((guarded.feint ?? 0) > (guardedPlain.feint ?? 0) + 50, `A Shard that waits on its guard is lied to: more feints (${guarded.feint ?? 0} against ${guardedPlain.feint ?? 0}), and a feint costs no health`);
  const far = decide(['chant'], near({ x: -400 })), farPlain = decide([], near({ x: -400 }));
  const chants = (o) => (o.chant ?? 0) + (o.chant_charged ?? 0);
  check(chants(far) > chants(farPlain) + 60, `A Shard that chants is answered by its own dark waves from afar (${chants(far)} against ${chants(farPlain)})`);

  // a Shard with no habit meets the same Vessel: no answer draws on its dice
  const plain = decide([], near({ x: -80 }), 300, 2), none = decide(['pogo'], near({ x: -80 }), 300, 2);
  check(JSON.stringify(plain) === JSON.stringify(decide([], near({ x: -80 }), 300, 2)), 'With nothing learned its choices are exactly repeatable');
  check(!none.antiair && !none.dashcounter && Object.keys(none).every((k) => k in plain || k === 'feint' || k === 'pogo' || k.startsWith('combo')), `And a learned habit whose moment never comes brings none of its answers (${Object.keys(none).join(', ')})`);
  // and the player can see what it reads: a sign for each answered habit beside its row of forms
  const shown = new MirrorScene(); shown.stats.habits = { dash: 90, guard: 85 }; wake(shown); shown.boss.form.n = VESSEL_LEARNS.secondFrom; shown.frames(2);
  const gr = new GameRenderer(new MiniDocument(), shown, { assetBase: '' }); gr.render();
  const hud = gr.r.layers.get('hud').dynamic.find((d) => d.node.getAttribute('id') === 'hud-panels').lastHtml;
  check((hud.match(/stroke="#7a3a2e"/g) ?? []).length === 2, `The HUD shows a sign for each of the two habits it answers (${shown.boss.learned.join(', ')})`);
  c.finish();
});
