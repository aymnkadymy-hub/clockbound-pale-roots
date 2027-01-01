// Existing test WebAudio graph fixture, reused for actual title bootstrap autoplay regression.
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
export class FakeContext {
  constructor(opts = {}) { if (opts.sampleRate && FakeContext.refuseRate) throw new Error('rate not supported'); this.sampleRate = opts.sampleRate ?? 48000; this.now = 0; this.state = 'running'; this.nodes = 0; this.oscillators = 0; this.sources = []; this.destination = new FakeNode(this); }
  get currentTime() { return this.now; }
  createGain() { return new Gain(this); } createOscillator() { return new Osc(this); } createBiquadFilter() { return new Filter(this); }
  createBufferSource() { return new Source(this); } createBuffer(c, l, r) { return new FakeBuffer(c, l, r); } createConvolver() { return new Convolver(this); } createStereoPanner() { return new Panner(this); }
  resume() { this.state = 'running'; return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); }
}
FakeContext.refuseRate = false;

