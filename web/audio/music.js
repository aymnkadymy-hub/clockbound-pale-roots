// Calm generative music: a slow pad of detuned voices moving through a minor progression,
// sparse piano-like notes on a pentatonic scale, a far bell now and then, all through the
// director's soft reverb. Each region sets a mood; boss fights add a low pulse.
// Every `play` opens a session with its own gain bus, so a region change cross-fades instead
// of cutting. Beats are scheduled ahead on the audio clock (a timer only tops up the queue),
// so tempo never drifts with setTimeout and a throttled tab does not stutter.
// Runs only in the browser (WebAudio); the simulation never hears it.
const SCALES = {
  crypts: { root: 146.83, mode: [0, 2, 3, 5, 7, 8, 10], pent: [0, 3, 5, 7, 10], bpm: 50, pad: 'sine' },          // D minor, slow
  metropolis: { root: 110.0, mode: [0, 2, 3, 5, 7, 8, 10], pent: [0, 3, 5, 7, 10], bpm: 56, pad: 'triangle' },   // A minor
  theatre: { root: 130.81, mode: [0, 2, 3, 5, 7, 8, 11], pent: [0, 2, 3, 7, 8], bpm: 48, pad: 'organ' },           // C harmonic minor, organ-ish
  clockworks: { root: 123.47, mode: [0, 2, 3, 5, 7, 9, 10], pent: [0, 3, 5, 7, 10], bpm: 54, pad: 'sine', tick: true }, // B dorian with a clock tick
  library: { root: 164.81, mode: [0, 2, 3, 5, 7, 9, 10], pent: [0, 2, 5, 7, 9], bpm: 46, pad: 'triangle' },  // E dorian, slow, paper-quiet
  garden: { root: 174.61, mode: [0, 2, 4, 5, 7, 9, 11], pent: [0, 2, 4, 7, 9], bpm: 44, pad: 'triangle' },  // F major, glassy and still
  // Original 'Silk Lament' only while the Mother Weaver arena is active.
  motherweaver: { root:174.61,mode:[0,1,3,5,7,8,10],pent:[0,1,3,7,8],bpm:64,pad:'triangle',weaver:true },
  river: { root: 98.0, mode: [0, 2, 3, 5, 7, 8, 10], pent: [0, 3, 5, 7, 10], bpm: 42, pad: 'sine' },           // G minor, low and slow, under ice
  mirror: { root: 116.54, mode: [0, 1, 3, 5, 7, 8, 10], pent: [0, 3, 5, 7, 10], bpm: 50, pad: 'organ' },          // A# phrygian: the last room, low and uneasy
  main: { root: 146.83, mode: [0, 2, 3, 5, 7, 8, 10], pent: [0, 3, 5, 7, 10], bpm: 50, pad: 'sine' },
};
const PROGRESSION = [0, 5, 2, 6];
export const WEAVER_VOICINGS=Object.freeze([[-12,-5,3],[-12,-4,8],[-12,-7,5],[-12,-5,0]].map(Object.freeze));
export const WEAVER_BPM=64,WEAVER_ROOT=174.61;
// One deliberately irregular 5+3 phrase. Offbeats are independent of
// simulation events and not attack cues; sparse, original glass tones.
export function weaverBeatPlan(n){
  const beat=n%8,bar=Math.floor(n/8)%4,offsets=[1,3,8,0],events=[];
  if(beat===0||beat===5)events.push({kind:'pulse',offset:.04,gain:.065});
  if(beat===1||beat===6)events.push({kind:'tick',offset:.68});
  if(beat===2||beat===7)events.push({kind:'thread',offset:beat===2?.42:.24,semitones:beat===2?offsets[bar]:[8,5,3,1][bar],gain:.075,decay:.85});
  if(beat===4&&bar%2===0)events.push({kind:'droplet',offset:.72,semitones:12+[3,1,8,5][bar],gain:.052,decay:1.65});
  return events;
}
 // i, VI, III, VII (scale degrees)
export const MOODS = Object.keys(SCALES);
const LOOKAHEAD = 1.5, TOPUP_MS = 120;

export class Music {
  constructor(ctx, destination) {
    this.ctx = ctx; this.out = ctx.createGain(); this.out.gain.value = 0.5; this.out.connect(destination);
    this.mood = null; this.moodName = null; this._session = null; this._timer = null; this._seed = 1; this.intensity = 0; this.volume = 0.5;
    this._beat = 0; this._chord = 0; this._nextBeat = 0;
    /** counters for tests and the stats line */ this.scheduled = { beats: 0, notes: 0, bells: 0, pulses: 0 };
  }
  _rand() { this._seed = (Math.imul(this._seed, 1664525) + 1013904223) >>> 0; return this._seed / 4294967296; }

  /** Start (or cross-fade to) a region mood. */
  play(moodName, seed = 1) {
    const name = SCALES[moodName] ? moodName : 'crypts';
    if (this.moodName === name && this._session) return;
    this.stop(1.2);
    this.mood = SCALES[name]; this.moodName = name; this._seed = seed; this._beat = 0; this._chord = 0;
    const ctx = this.ctx, t = ctx.currentTime;
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1, t + (this.mood.weaver?1.7:3)); bus.connect(this.out);
    this._session = { bus, voices: [], padVoices: [] };
    this._pad(this._session, t);
    this._nextBeat = t + 0.2;
    this._schedule(this._session);
  }
  setVolume(v) { this.volume = v; this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }
  /** 0 = exploring, 1 = boss fight (a slow low pulse and more notes). */
  setIntensity(k) { this.intensity = k; }

  /** Fade the current session out and forget it. */
  stop(fade = 1.5) {
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    const s = this._session;
    this._session = null; this.mood = null; this.moodName = null;
    if (!s) return;
    const t = this.ctx.currentTime;
    s.bus.gain.cancelScheduledValues(t); s.bus.gain.setValueAtTime(s.bus.gain.value, t); s.bus.gain.linearRampToValueAtTime(0, t + fade);
    for (const v of s.voices) { try { v.stop(t + fade + 0.05); } catch { /* already stopped */ } }
    setTimeout(() => { try { s.bus.disconnect(); } catch { /* gone */ } }, (fade + 0.3) * 1000);
  }

  _freq(degree, octave = 0) { const m = this.mood.mode; const d = ((degree % m.length) + m.length) % m.length; const o = Math.floor(degree / m.length) + octave; return this.mood.root * Math.pow(2, (m[d] + 12 * o) / 12); }

  /** Two detuned voices per chord tone, low-passed with a slow filter sweep, swelling in. */
  _pad(session, now) {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = this.mood.weaver?380:420; lp.Q.value = 0.6; lp.connect(session.bus);
    const lfo = ctx.createOscillator(); lfo.frequency.value = this.mood.weaver?.055:0.07; const lfoGain = ctx.createGain(); lfoGain.gain.value = this.mood.weaver?90:140; lfo.connect(lfoGain); lfoGain.connect(lp.frequency); lfo.start();
    session.voices.push(lfo);
    for (let i = 0; i < 3; i++) {
      for (const detune of (this.mood.weaver?[-8,8]:[-6,6])) {
        const o = ctx.createOscillator(); o.type = this.mood.pad === 'organ' ? 'sawtooth' : this.mood.pad; o.detune.value = detune;
        const g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(lp); o.start();
        session.padVoices.push({ o, g, tone: i }); session.voices.push(o);
      }
    }
    this._voiceChord(session, now, 3);
  }
  _voiceChord(session, at, swell) {
    const degree = PROGRESSION[this._chord % PROGRESSION.length];
    for (const { o, g, tone } of session.padVoices) {
      const hz=this.mood.weaver?this.mood.root*Math.pow(2,WEAVER_VOICINGS[this._chord%4][tone]/12):this._freq(degree + [0, 2, 4][tone], tone === 0 ? -1 : 0);
      o.frequency.setTargetAtTime(hz, at, 0.5);
      g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime((this.mood.weaver?.033:0.045) * (tone === 0 ? 1.2 : 0.8) * (this.mood.pad === 'organ' ? 0.5 : 1), at, swell);
    }
  }

  /** One short piano-like note: a few harmonics with a soft attack and a long decay. */
  _note(bus, freq, at, gain = 0.16, decay = 2.4) {
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, at + decay);
    g.connect(bus);
    for (const [h, a] of [[1, 1], [2, 0.42], [3, 0.2], [4.01, 0.08]]) { const o = ctx.createOscillator(); o.frequency.value = freq * h; o.detune.value = (this._rand() - 0.5) * 6; const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(at); o.stop(at + decay + 0.1); }
    this.scheduled.notes++;
  }
  _bell(bus, freq, at) {
    const ctx = this.ctx, g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.09, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, at + 5); g.connect(bus);
    for (const [h, a] of [[1, 1], [2.76, 0.5], [5.4, 0.25]]) { const o = ctx.createOscillator(); o.frequency.value = freq * h; const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g); o.start(at); o.stop(at + 5.2); }
    this.scheduled.bells++;
  }
  _tick(bus, at) {
    // a soft wooden tick, well under the pad, every other beat
    const ctx = this.ctx, o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 900; const g = ctx.createGain(); g.gain.setValueAtTime(0.012, at); g.gain.exponentialRampToValueAtTime(0.0004, at + 0.04); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200; o.connect(lp); lp.connect(g); g.connect(bus); o.start(at); o.stop(at + 0.06);
  }
  _pulse(bus, at, gain = 0.12 * this.intensity) {
    const ctx = this.ctx, o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = this.mood.root / 2; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + 0.05); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.6); o.connect(g); g.connect(bus); o.start(at); o.stop(at + 0.7);
    this.scheduled.pulses++;
  }

  /** Everything that happens on one beat, scheduled at audio time `at`. */
  _weaverBeatEvents(session,at,beat){
    if(this._beat%8===0&&this._beat>0){this._chord++;this._voiceChord(session,at,2.2);}
    for(const ev of weaverBeatPlan(this._beat)){
      const when=at+ev.offset*beat;
      if(ev.kind==='pulse')this._pulse(session.bus,when,ev.gain);
      else if(ev.kind==='tick')this._tick(session.bus,when);
      else this._note(session.bus,this.mood.root*2*Math.pow(2,ev.semitones/12),when,ev.gain,ev.decay);
    }
    this._beat++;this.scheduled.beats++;
  }
  _beatEvents(session, at, beat) {
    if(this.mood.weaver){this._weaverBeatEvents(session,at,beat);return;}
    const bus = session.bus;
    if (this._beat % 8 === 0 && this._beat > 0) { this._chord++; this._voiceChord(session, at, 2.2); }
    // sparse melody: a note on some beats, mostly rests; more often in a fight
    if (this._rand() < 0.28 + this.intensity * 0.3) {
      const pent = this.mood.pent, deg = pent[Math.floor(this._rand() * pent.length)] + (this._rand() < 0.3 ? 12 : 0);
      this._note(bus, this.mood.root * 2 * Math.pow(2, deg / 12), at + (this._rand() < 0.5 ? 0 : beat * 0.5), 0.12 + this._rand() * 0.06, 2 + this._rand() * 1.5);
    }
    if (this._beat % 16 === 7 && this._rand() < 0.6) this._bell(bus, this.mood.root * (this._rand() < 0.5 ? 1 : 1.5), at + beat * 0.25);
    if (this.mood.tick && this._beat % 2 === 0) this._tick(bus, at);
    if (this.intensity > 0 && this._beat % 2 === 0) this._pulse(bus, at);
    this._beat++; this.scheduled.beats++;
  }

  /** Top up the queue: schedule every beat that falls inside the lookahead window. */
  _schedule(session) {
    const beat = 60 / this.mood.bpm, ctx = this.ctx;
    const topUp = () => {
      if (this._session !== session || !this.mood) return;
      while (this._nextBeat < ctx.currentTime + LOOKAHEAD) { this._beatEvents(session, this._nextBeat, beat); this._nextBeat += beat; }
      this._timer = setTimeout(topUp, TOPUP_MS);
    };
    topUp();
  }
}
