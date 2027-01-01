// Determinism gate: a random-input tape replayed in a second game instance must reproduce
// every per-tick checksum; a different seed of inputs must not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClockworksScene } from '../game/scene_clockworks.js';
import { Rng } from '../../engine/core/rng.js';
import { Replay } from '../../engine/core/input.js';
import { ACTIONS } from '../game/inputmap.js';

function drive(scene, rng, ticks, replay = null, playback = null) {
  const checks = [];
  for (let t = 0; t < ticks; t++) {
    if (playback) scene.input.applyFrame(playback.frameAt(t));
    else {
      // bot: flip a random action with probability 0.08 per tick
      if (rng.randf() < 0.08) { const a = ACTIONS[rng.randiRange(0, ACTIONS.length - 1)]; scene.input.isPressed(a) ? scene.input.release(a) : scene.input.press(a); }
    }
    const frame = scene.input.frame();
    scene.tick();
    const c = scene.checksum();
    checks.push(c);
    if (replay) replay.record(frame, c);
  }
  return checks;
}

test('a recorded tape replays bit-for-bit in a fresh instance', () => {
  const tape = new Replay();
  const a = new ClockworksScene();
  const checksA = drive(a, new Rng(7), 900, tape);
  const b = new ClockworksScene();
  const checksB = drive(b, null, 900, null, tape);
  assert.deepEqual(checksB, checksA);
  assert.ok(a.player.x !== 200 || a.player.health < 5, 'the bot actually did something');
  const json = JSON.stringify(tape.toJSON());
  const c = new ClockworksScene();
  const checksC = drive(c, null, 900, null, Replay.fromJSON(JSON.parse(json)));
  assert.deepEqual(checksC, checksA, 'tape survives JSON round trip');
});

test('different inputs give different checksums', () => {
  const a = new ClockworksScene(), b = new ClockworksScene();
  const ca = drive(a, new Rng(1), 300), cb = drive(b, new Rng(2), 300);
  assert.notDeepEqual(ca, cb);
});
