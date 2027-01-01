// The end of the journey (2026-10-15): the story used to stop at the Still Heart with nothing after it. Checked here
// the way a player gets there: the Shattered Vessel beaten in a real fight (the bench's expert bot), a walk to the
// Still Heart, E; then the ending's shots over a world that holds still, its card with the journey's numbers, and a
// new journey. Also: the journey's numbers now travel between regions, and a reload after the end opens on the card.
import { test } from 'node:test';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { MainScene } from '../game/scene_main.js';
import { Ending, ENDING } from '../game/ending.js';
import { nextRegion, endsTheStory, carryOver, applyCarry } from '../game/journey.js';
import { PROJECT } from '../game/project.js';
import { STRINGS } from '../game/strings.js';
import { snapshot, restore } from '../game/save.js';
import { fight } from '../tools/boss_bench.js';
import { Checks } from './harness.js';

const endingNode = (gr) => gr.r.layers.get('hud').dynamic.find((d) => d.node.getAttribute('id') === 'ending');
const press = (s, a) => { s.input.press(a); s.frames(1); s.input.release(a); s.frames(1); };

test('The end of the journey', () => {
  const c = new Checks('The end of the journey');
  const check = (ok, d) => c.check(ok, d);

  // the order of the story: every region opens onto the next, the last one onto the ending
  const order = PROJECT.order;
  check(order.slice(0, -1).every((id, i) => nextRegion(id) === order[i + 1]) && nextRegion('mirror') === null && endsTheStory('mirror') && !endsTheStory('clockworks'),
    'Every region opens onto the next; the Still Mirror, the last, opens onto nothing but the ending');

  // the journey's numbers travel with the Shard (they used to begin again at every gate)
  const a = new CryptsScene(); Object.assign(a.stats, { deaths: 3, kills: 9, ticks: 600 });
  const carry = carryOver(a, 'metropolis'), b = new MetropolisScene(); applyCarry(b, carry, 'metropolis');
  carry.stats.deaths = 99;
  check(b.stats.deaths === 3 && b.stats.kills === 9 && b.stats.ticks === 600 && b.player.abilities.dash === true, 'The next region starts with the journey\'s time, deaths and kills, and the dash the Bell-Knight gave');
  const fresh = new MetropolisScene(); applyCarry(fresh, null, 'metropolis');
  check(fresh.player.abilities.dash === true && fresh.stats.deaths === 0, 'Opened directly, a region has what the story gave before it and a fresh count');

  // the ending's own timing
  const e = new Ending({ deaths: 2, kills: 40, ticks: 60 * 3725 });
  const shots = []; for (let i = 0; i < 60 * 30 && !e.onCard; i++) { if (shots.at(-1) !== e.shot) shots.push(e.shot); e.step(1 / 60); }
  shots.push(e.shot);
  check(shots.join(',') === 'reflection,root,lamp,card', `It plays its shots in order: ${shots.join(', ')}`);
  check(e.time === '1:02:05', `The card counts the journey's time (${e.time})`);
  const k = new Ending(); k.step(0.5); k.press();
  check(k.shot === 'reflection', 'A key in the first instant of a shot does not skip it');
  k.step(ENDING.skipAfter); k.press();
  check(k.shot === 'root', 'A key once the shot has been seen moves on to the next');
  const cardEnding = new Ending({}, { at: 'card' }); cardEnding.press();
  check(!cardEnding.newJourney, 'On the card, a key before it settles does nothing');
  cardEnding.step(ENDING.cardReady); cardEnding.press();
  check(cardEnding.newJourney, 'Then it begins a new journey');

  // its words: three short lines and the card's labels, in both languages, without the dash the owner reads as a machine's
  const keys = ['ending.root', 'ending.lamp', 'ending.card', 'ending.time', 'ending.deaths', 'ending.kills', 'ending.new'];
  check(keys.every((key) => STRINGS.en[key] && STRINGS.ar[key] && !/[—–]/.test(STRINGS.en[key] + STRINGS.ar[key])), 'Every line of the ending is there in English and Arabic, with no long dash');
  const lines = ['ending.root', 'ending.lamp', 'ending.card'].map((key) => STRINGS.ar[key].split(/\s+/).length);
  check(lines.every((n) => n <= 6), `Its three lines stay short (${lines.join(', ')} words)`);

  // the real path: the Vessel beaten in a fight, a walk to the Still Heart, E
  let won = null;
  for (let seed = 1; seed <= 8 && !won; seed++) { const r = fight(MirrorScene, 'expert', seed, 240, { keep: true, storyOnly:true, rewind:true }); if (r.win) won = r; }
  check(!!won, 'The expert bot beats the Shattered Vessel in one of eight seeded fights');
  if (!won) { c.finish(); return; }
  const s = won.scene, p = s.player;
  s.frames(60); // its fall
  const dir = s.relay.x > p.x ? 'move_right' : 'move_left';
  s.input.press(dir); for (let i = 0; i < 60 * 25 && Math.abs(p.x - s.relay.x) > 30; i++) s.frames(1);
  s.input.release(dir); s.frames(30);
  let restored = 0; s.signals.on('relay_restored', () => restored++);
  press(s, 'interact');
  check(restored === 1 && s.completed, `Walked to the Still Heart (${Math.round(Math.abs(p.x - s.relay.x))} px from it), E restores it`);
  check(!s.ending, 'For a moment nothing else: «The last second is yours.» is read first');
  s.frames(Math.ceil(ENDING.delay / s.dt) + 2);
  check(s.ending && s.ending.shot === 'reflection', 'Then the ending begins');
  const x0 = p.x, ticks0 = s.tickCount;
  s.input.press('move_right'); s.frames(90); s.input.release('move_right');
  check(p.x === x0 && s.tickCount === ticks0 + 90, 'The world holds still under it, and the Shard does not move');

  // drawn over everything, shot after shot
  const gr = new GameRenderer(new MiniDocument(), s, { assetBase: '' }); gr.render();
  check(endingNode(gr)?.lastHtml.includes('data-shot="reflection"'), 'The renderer draws it over the HUD');
  press(s, 'interact'); gr.render();
  check(s.ending.shot === 'root' && endingNode(gr).lastHtml.includes(STRINGS.en['ending.root']), 'A key moves on: the white root, and its line');
  for (let i = 0; i < 60 * 20 && !s.ending.onCard; i++) s.frames(1);
  gr.render();
  const html = endingNode(gr).lastHtml;
  check(s.ending.onCard && html.includes('Clockbound') && html.includes(STRINGS.en['ending.card']) && html.includes(`${STRINGS.en['ending.deaths']} ${s.stats.deaths}`),
    `The card: the name, its line, and the journey's numbers (deaths ${s.stats.deaths}, kills ${s.stats.kills}, ${s.ending.time})`);
  s.frames(Math.ceil(ENDING.cardReady / s.dt) + 1); press(s, 'interact');
  check(s.ending.newJourney, 'E on the card asks the page for a new journey (main.js clears the save and opens the first region)');

  // a reload after the end opens on the card
  const save = snapshot(s, { build: 'test' }), again = new MirrorScene(); restore(again, save);
  if (again.completed && endsTheStory('mirror')) again.startEnding({ at: 'card' });
  check(again.ending?.onCard, 'A reload after the end opens on the card, so a new journey is one key away');

  // nothing of this in the Godot parity scene
  const g = new MainScene(); g.frames(10);
  check(g.ending === undefined, 'The Godot parity scene has no ending');
  c.finish();
});
