// The broken souls: quiet characters who speak when asked and never fight.
import { test } from 'node:test';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { STRINGS, t } from '../game/strings.js';
import { Checks } from './harness.js';

const settle = (s, x, y) => { s.input.releaseAll(); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.frames(4); };

test('Broken souls', () => {
  const c = new Checks('Broken souls');
  const check = (ok, d) => c.check(ok, d);
  const s = new TheatreScene();
  for (const e of s.enemies) e.aiEnabled = false;
  const usher = s.souls[0];
  check(s.souls.length === 1 && usher.name === 'usher' && usher.lines.length === 3, 'The theatre foyer has the usher with three lines');
  settle(s, 400, 674);
  check(!usher.nearby && s.interactWith(usher) === false, 'Far away the usher is not nearby and cannot be spoken to');
  settle(s, 100, 674);
  check(usher.nearby && s._nearby === usher, 'Standing beside the usher makes him the nearby interaction');
  check(t('en', usher.promptKey()) === 'E' && t('ar', usher.promptKey()) === 'E', 'The prompt is a single key cap in both languages');
  const spoken = [];
  s.signals.on('soul_spoke', (soul, key) => spoken.push(key));
  s.input.press('interact'); s.frames(1); s.input.release('interact'); s.frames(1);
  check(s.hud.message === 'soul.usher.1' && spoken[0] === 'soul.usher.1', 'E makes him speak his first line through the message band');
  check(usher.pose().speaking === true, 'He is marked speaking for the rig');
  s.frames(20);
  s.input.press('interact'); s.frames(1); s.input.release('interact'); s.frames(20); s.input.press('interact'); s.frames(1); s.input.release('interact'); s.frames(20); s.input.press('interact'); s.frames(1); s.input.release('interact');
  check(spoken.join(',') === 'soul.usher.1,soul.usher.2,soul.usher.3,soul.usher.1', 'Lines cycle in order and wrap around');
  // never a target, never an obstacle
  settle(s, 100, 674); s.player.facing = -1; s.player.tryAttack(); s.frames(12);
  check(usher.lines.length === 3 && !s.group('attack_targets').includes(usher), 'A soul is not an attack target');
  settle(s, 30, 674); s.input.press('move_right'); s.frames(60);
  check(s.player.x > 100, 'A soul has no collider; the Shard walks through');
  // every region has its soul standing on a floor with lines in both languages
  const scenes = { crypts: new CryptsScene(), metropolis: new MetropolisScene(), theatre: new TheatreScene(), clockworks: new ClockworksStoryScene() };
  for (const [id, sc] of Object.entries(scenes)) {
    const soul = sc.souls[0];
    const floor = sc.data.terrain.find((tr) => soul.x >= tr.x - tr.w / 2 && soul.x <= tr.x + tr.w / 2 && Math.abs(tr.y - tr.h / 2 - soul.y) <= 1);
    check(!!soul && !!floor, `${id}: ${soul?.name} sits on ${floor?.name}`);
    check(soul.lines.every((k) => STRINGS.en[k] && STRINGS.ar[k] && STRINGS.en[k] !== STRINGS.ar[k]), `${id}: every line of ${soul.name} exists in English and Arabic`);
  }
  // the soul yields to a waypoint when that is nearer
  const cr = scenes.crypts; for (const e of cr.enemies) e.aiEnabled = false;
  settle(cr, 880, 774);
  check(cr._nearby === cr.checkpoints[0], 'Beside the anchor, the anchor wins the prompt');
  settle(cr, 320, 774);
  check(cr._nearby === cr.souls[0], 'Beside Maren, Maren wins the prompt');
  c.finish();
});
