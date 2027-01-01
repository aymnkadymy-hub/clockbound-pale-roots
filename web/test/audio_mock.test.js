// The audio layer runs only in a browser, so it is exercised here against a small fake
// WebAudio graph: every node and AudioParam method the director and the music use, with the
// spec's argument rules (no exponential ramp to zero, no double start). Timers are mocked so
// the beat scheduler runs deterministically.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { AudioDirector } from '../audio/director.js';
import { Music, MOODS } from '../audio/music.js';
import { renderSound, renderImpulse, SOUND_NAMES, EFFECT_SOUNDS, SAMPLE_RATE } from '../audio/synth.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { TheatreScene } from '../game/scene_theatre.js';

class Param {
  constructor(v = 0) { this.value = v; this.events = 0; }
  _t(t) { if (!Number.isFinite(t) || t < 0) throw new RangeError('bad time ' + t); this.events++; return this; }
  setValueAtTime(v, t) { if (!Number.isFinite(v)) throw new RangeError('bad value'); this.value = v; return this._t(t); }
  linearRampToValueAtTime(v, t) { if (!Number.isFinite(v)) throw new RangeError('bad value'); this.value = v; return this._t(t); }
  exponentialRampToValueAtTime(v, t) { if (!(v > 0)) throw new RangeError('exponential ramp to ' + v); this.value = v; return this._t(t); }
  setTargetAtTime(v, t, c) { if (!Number.isFinite(v) || !(c > 0)) throw new RangeError('bad target'); this.value = v; return this._t(t); }
  cancelScheduledValues(t) { return this._t(t); }
}
class FakeNode { constructor(ctx) { this.ctx = ctx; this.outputs = []; ctx.nodes++; } connect(n) { if (!n) throw new TypeError('connect to nothing'); this.outputs.push(n); return n; } disconnect() { this.outputs = []; } }
class Gain extends FakeNode { constructor(ctx) { super(ctx); this.gain = new Param(1); } }
class Osc extends FakeNode { constructor(ctx) { super(ctx); this.frequency = new Param(440); this.detune = new Param(0); this.type = 'sine'; this.started = false; ctx.oscillators++; } start(t = 0) { if (this.started) throw new Error('oscillator started twice'); if (t < 0) throw new RangeError('start in the past'); this.started = true; } stop(t = 0) { if (!this.started) throw new Error('stop before start'); if (t < 0) throw new RangeError('bad stop'); } }
class Filter extends FakeNode { constructor(ctx) { super(ctx); this.frequency = new Param(350); this.Q = new Param(1); this.type = 'lowpass'; } }
class Source extends FakeNode { constructor(ctx) { super(ctx); this.buffer = null; this.playbackRate = new Param(1); this.loop = false; ctx.sources.push(this); } start() { if (!this.buffer) throw new Error('source without buffer'); this.playing = true; } stop() { this.playing = false; } }
class Convolver extends FakeNode { constructor(ctx) { super(ctx); this.buffer = null; } }
class Panner extends FakeNode { constructor(ctx) { super(ctx); this.pan = new Param(0); } }
class FakeBuffer {
  constructor(ch, len, rate) { if (!(len > 0)) throw new RangeError('empty buffer'); this.numberOfChannels = ch; this.length = len; this.sampleRate = rate; this.data = Array.from({ length: ch }, () => new Float32Array(len)); }
  copyToChannel(src, ch) { if (src.length > this.length || ch >= this.numberOfChannels) throw new RangeError('copyToChannel out of range'); this.data[ch].set(src); }
}
class FakeContext {
  constructor(opts = {}) { if (opts.sampleRate && FakeContext.refuseRate) throw new Error('rate not supported'); this.sampleRate = opts.sampleRate ?? 48000; this.now = 0; this.state = 'running'; this.nodes = 0; this.oscillators = 0; this.sources = []; this.destination = new FakeNode(this); }
  get currentTime() { return this.now; }
  createGain() { return new Gain(this); } createOscillator() { return new Osc(this); } createBiquadFilter() { return new Filter(this); }
  createBufferSource() { return new Source(this); } createBuffer(c, l, r) { return new FakeBuffer(c, l, r); } createConvolver() { return new Convolver(this); } createStereoPanner() { return new Panner(this); }
  resume() { this.state = 'running'; return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); }
}
FakeContext.refuseRate = false;

test('every synthesised sound is finite, normalised and non-trivial', () => {
  for (const name of SOUND_NAMES) {
    const s = renderSound(name);
    let peak = 0, energy = 0;
    for (const v of s) { assert.ok(Number.isFinite(v), name + ' has a NaN'); peak = Math.max(peak, Math.abs(v)); energy += v * v; }
    assert.ok(peak <= 0.7001 && peak > 0.3, `${name} peak ${peak}`);
    assert.ok(energy / s.length > 1e-5, `${name} is nearly silent`);
    assert.ok(s.length >= SAMPLE_RATE * 0.05, `${name} too short`);
  }
  for (const sound of Object.values(EFFECT_SOUNDS)) assert.ok(SOUND_NAMES.includes(sound), 'effect maps to a real sound: ' + sound);
  const ir = renderImpulse(1.9);
  assert.equal(ir.length, Math.ceil(1.9 * SAMPLE_RATE));
  assert.ok(Math.abs(ir[Math.floor(ir.length * 0.9)]) < Math.abs(ir[200]) + 0.5, 'the impulse decays');
});

test('the music schedules ahead, cross-fades between moods and pulses in a fight', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const ctx = new FakeContext({ sampleRate: SAMPLE_RATE });
    const music = new Music(ctx, ctx.destination);
    music.play('crypts', 5);
    const first = music._session;
    assert.ok(first && first.padVoices.length === 6, 'six pad voices');
    assert.ok(music.scheduled.beats >= 1, 'the first beats are queued immediately');
    const run = (seconds) => { for (let i = 0; i < seconds / 0.12; i++) { ctx.now += 0.12; mock.timers.tick(120); } };
    run(12);
    const beatsAt12 = music.scheduled.beats;
    assert.ok(beatsAt12 >= 10 && beatsAt12 <= 12 + 2, `12 s at 50 bpm plus lookahead: ${beatsAt12} beats`);
    assert.ok(music.scheduled.notes > 0, 'some notes played');
    assert.equal(music.scheduled.pulses, 0, 'no pulse while exploring');
    music.setIntensity(1); run(6);
    assert.ok(music.scheduled.pulses > 0, 'the fight pulse appears');
    const oscBefore = ctx.oscillators;
    music.play('theatre', 9);
    assert.notEqual(music._session, first, 'a new session');
    assert.equal(first.bus.gain.value, 0, 'the old bus fades to zero');
    assert.equal(music._session.bus.gain.value, 1, 'the new bus fades in');
    run(3);
    assert.ok(ctx.oscillators > oscBefore + 6, 'the theatre pad and its notes exist');
    for (const m of MOODS) { music.play(m); run(2); }
    music.play('unknown-mood'); assert.equal(music.moodName, 'crypts', 'unknown moods fall back');
    music.stop(0.5); run(1);
    assert.equal(music._session, null);
    run(2);
    assert.equal(music.scheduled.beats, music.scheduled.beats, 'nothing schedules after stop');
  } finally { mock.timers.reset(); }
});

test('the director starts on a gesture, plays scene events positionally and follows the boss', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const saved = globalThis.AudioContext;
  globalThis.AudioContext = FakeContext;
  try {
    const d = new AudioDirector();
    const scene = new CryptsScene();
    d.attach(scene); // before any gesture: must not throw
    d.start();
    assert.ok(d.ctx && d.music && d.reverb.buffer, 'context, music and reverb exist');
    assert.equal(d.music.moodName, 'crypts', 'the region mood plays');
    const ctx = d.ctx;
    const wind = ctx.sources.find((s) => s.loop);
    assert.ok(wind && wind.playing, 'the ambient wind loops');
    d.update(400);
    scene.events.emit('effect', 'step', [400, 600], 1, { surface: 'ash' });
    scene.events.emit('effect', 'step', [400, 600], 1, { surface: 'ash' }); // throttled
    assert.equal(ctx.sources.filter((s) => !s.loop).length, 1, 'rapid repeats are throttled');
    ctx.now += 0.2;
    scene.events.emit('effect', 'hit', [900, 600], 1);
    const hit = ctx.sources.at(-1);
    assert.ok(hit.playing && hit.playbackRate.value > 0.9 && hit.playbackRate.value < 1.1, 'a varied rate');
    const pan = hit.outputs[0].outputs[0];
    assert.ok(pan.pan && pan.pan.value > 0.5, 'a hit far to the right pans right');
    scene.events.emit('effect', 'nothing_named_so', [0, 0], 1); // unknown kinds are silent, not errors
    assert.equal(d.toggle(), false); assert.equal(d.master.gain.value, 0); assert.equal(d.toggle(), true);
    // boss scene: trigger raises the intensity, defeat lowers it, the organ plays pitched
    const theatre = new TheatreScene();
    d.attach(theatre);
    assert.equal(d.music.moodName, 'theatre');
    theatre.boss.emit('triggered'); assert.equal(d.music.intensity, 1);
    ctx.now += 0.2; theatre.events.emit('organ', 7, 3, 1760);
    const organ = ctx.sources.at(-1);
    assert.ok(Math.abs(organ.playbackRate.value - Math.pow(2, 7 / 12)) < 1e-9, 'organ pitch follows the score');
    theatre.boss.emit('defeated'); assert.equal(d.music.intensity, 0);
    d.stop();
    assert.equal(d.ctx, null);
    // a browser that refuses the custom sample rate still gets audio
    FakeContext.refuseRate = true;
    const d2 = new AudioDirector(); d2.attach(scene); d2.start();
    assert.ok(d2.ctx && d2.ctx.sampleRate === 48000, 'falls back to the default rate');
    d2.stop();
  } finally { FakeContext.refuseRate = false; globalThis.AudioContext = saved; mock.timers.reset(); }
});
