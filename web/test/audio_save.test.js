// Sound synthesis renders deterministically; saves round-trip and restore a region.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderSound, SOUND_NAMES, EFFECT_SOUNDS, SAMPLE_RATE, toWav } from '../audio/synth.js';
import { snapshot, restore, encode, decode, SaveStore } from '../game/save.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { ClockworksScene } from '../game/scene_clockworks.js';
import { MainScene } from '../game/scene_main.js';

test('every sound renders finite, bounded, non-silent samples, deterministically', () => {
  for (const name of SOUND_NAMES) {
    const a = renderSound(name);
    assert.ok(a.length > SAMPLE_RATE * 0.05 && a.length <= SAMPLE_RATE * 4.5, `${name}: length ${a.length}`);
    let peak = 0, energy = 0;
    for (const v of a) { assert.ok(Number.isFinite(v), `${name}: NaN sample`); peak = Math.max(peak, Math.abs(v)); energy += v * v; }
    assert.ok(peak <= 0.9001 && peak > 0.3, `${name}: peak ${peak.toFixed(3)}`);
    assert.ok(energy / a.length > 1e-4, `${name}: too quiet`);
  }
  const wav = toWav(renderSound('checkpoint'));
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  for (const kind of Object.keys(EFFECT_SOUNDS)) assert.ok(SOUND_NAMES.includes(EFFECT_SOUNDS[kind]), 'mapped sound exists: ' + kind);
});

test('a save restores checkpoint, abilities, boss defeat and region flags', () => {
  const s = new CryptsScene();
  for (const h of s.enemies) { h.aiEnabled = false; h.receiveHit(99, [h.x - 30, h.y]); }
  s.player.setPosition(2150, 774); s.player.body.vx = 0; s.frames(5);
  s.input.press('interact'); s.frames(2); s.input.release('interact');
  assert.equal(s.activeCheckpoint?.name, 'GlassAnchor');
  s.player.setPosition(3660, 574); for (let i = 0; i < 120 && s.boss.state !== 'stunned'; i++) s.frames(1);
  s.boss.health = 1; s.boss.receiveHit(1, [s.player.x, s.player.y]); s.frames(Math.round(2 / s.dt) + 2);
  s.player.setPosition(s.boss.firstLight.x, 574); s.frames(2);
  assert.ok(s.player.abilities.dash && s.boss.firstLight.collected);
  const save = snapshot(s, { lang: 'ar', now: 1234 });
  assert.deepEqual([save.scene, save.checkpoint, save.abilities.dash, save.flags.bossDefeated, save.lang], ['crypts', 'GlassAnchor', true, true, 'ar']);
  const code = encode(save);
  assert.deepEqual(decode(code), save, 'round trip');
  assert.equal(decode(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')), null, 'tampered checksum rejected');
  assert.equal(decode('garbage'), null);

  const r = new CryptsScene();
  assert.ok(restore(r, decode(code)));
  assert.ok(Math.abs(r.player.x - (2150 - 60)) < 1 && r.player.abilities.dash, 'player waits at the saved anchor with the dash');
  assert.equal(r.boss.state, 'dead');
  assert.equal(r.activeCheckpoint.name, 'GlassAnchor');
  r.frames(10);
  for (const h of r.enemies) { h.aiEnabled = false; h.receiveHit(99, [h.x - 30, h.y]); }
  r.player.setPosition(4080, 574); r.player.body.vx = 0; r.frames(5);
  assert.ok(r.interactWith(r.relay) && r.completed, 'the gate opens without fighting the knight again');
  assert.equal(r.stats.deaths, save.stats.deaths);

  const c = new ClockworksScene();
  c.player.setPosition(3960, 124); c.frames(5); c.input.press('interact'); c.frames(2); c.input.release('interact');
  const cc = new ClockworksScene();
  restore(cc, snapshot(c));
  assert.ok(cc.memoryFound && cc.solid('MemoryBridge').enabled, 'the memory and its bridge survive');
  assert.equal(restore(new MainScene(), snapshot(new MainScene())), true, 'a scene without checkpoints restores as a no-op');

  const mem = new Map();
  const store = new SaveStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) });
  assert.equal(store.load(), null);
  assert.ok(store.save(save)); assert.deepEqual(store.load(), save);
  store.clear(); assert.equal(store.load(), null);
  const broken = new SaveStore({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } });
  assert.equal(broken.load(), null); assert.equal(broken.save(save), false);
});
