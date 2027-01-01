// Procedural sound: every effect is synthesised from parameters, no audio files. Pure and
// deterministic (seeded noise), so Node tests can render each sound and check it.
// Second pass: softer envelopes, body (a low thump under most impacts), filtered noise
// instead of raw hiss, lower peaks. The director adds reverb and per-play variation.
export const SAMPLE_RATE = 22050;

class Lcg { constructor(seed) { this.s = seed >>> 0; } next() { this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0; return this.s / 4294967296 * 2 - 1; } }
const buf = (seconds) => new Float32Array(Math.ceil(seconds * SAMPLE_RATE));
const TAU = Math.PI * 2;

function lowpass(b, cutoff) { const dt = 1 / SAMPLE_RATE, rc = 1 / (TAU * cutoff), a = dt / (rc + dt); let y = 0; for (let i = 0; i < b.length; i++) { y += a * (b[i] - y); b[i] = y; } return b; }
function highpass(b, cutoff) { const dt = 1 / SAMPLE_RATE, rc = 1 / (TAU * cutoff), a = rc / (rc + dt); let y = 0, px = 0; for (let i = 0; i < b.length; i++) { const x = b[i]; y = a * (y + x - px); px = x; b[i] = y; } return b; }
function bandpass(b, center, q = 2) {
  const w0 = TAU * center / SAMPLE_RATE, alpha = Math.sin(w0) / (2 * q), b0 = alpha, b2 = -alpha, a0 = 1 + alpha, a1 = -2 * Math.cos(w0), a2 = 1 - alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < b.length; i++) { const x = b[i]; const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; b[i] = y; }
  return b;
}
function normalize(b, peak = 0.7) { let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < b.length; i++) b[i] *= peak / m; return b; }
function fadeOut(b, seconds = 0.012) { const n = Math.min(b.length, Math.round(seconds * SAMPLE_RATE)); for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n; return b; }
function fadeIn(b, seconds = 0.004) { const n = Math.min(b.length, Math.round(seconds * SAMPLE_RATE)); for (let i = 0; i < n; i++) b[i] *= i / n; return b; }
function gen(seconds, seed, fn) { const b = buf(seconds), r = new Lcg(seed); for (let i = 0; i < b.length; i++) b[i] = fn(i / SAMPLE_RATE, i, r); return b; }
const dec = (t, tau) => Math.exp(-t / tau);
const tone = (t, hz) => Math.sin(TAU * hz * t);
const swell = (t, a) => Math.min(1, t / a);
function partials(t, list) { let v = 0; for (const [hz, amp, tau] of list) v += amp * Math.sin(TAU * hz * t) * dec(t, tau); return v; }
/** Mix two buffers (second scaled) into a new one of the longer length. */
function mix(a, b, kb = 1) { const out = new Float32Array(Math.max(a.length, b.length)); for (let i = 0; i < out.length; i++) out[i] = (a[i] ?? 0) + (b[i] ?? 0) * kb; return out; }
const thump = (hz, tau, seed, len = 0.2) => gen(len, seed, (t) => tone(t, hz * (1 + 0.6 * dec(t, 0.02))) * dec(t, tau));
const breath = (seconds, seed, low, high, tau) => lowpass(highpass(gen(seconds, seed, (t, i, r) => r.next() * dec(t, tau)), low), high);

const SOUNDS = {
  // movement
  step: () => fadeOut(mix(lowpass(gen(0.09, 1, (t, i, r) => r.next() * dec(t, 0.03)), 700), thump(95, 0.03, 101, 0.09), 0.9)),
  step_ash: () => fadeOut(mix(lowpass(gen(0.12, 29, (t, i, r) => r.next() * dec(t, 0.045)), 420), thump(80, 0.035, 102, 0.1), 0.6)),
  step_glass: () => fadeOut(mix(gen(0.1, 30, (t, i, r) => (t < 0.003 ? r.next() * 0.4 : 0) + partials(t, [[2400, 0.25, 0.04], [3600, 0.15, 0.03]])), thump(140, 0.02, 103, 0.08), 0.7)),
  jump: () => fadeOut(mix(breath(0.16, 2, 300, 2400, 0.05), gen(0.14, 202, (t) => tone(t, 180 + 160 * swell(t, 0.1)) * dec(t, 0.05) * 0.5))),
  land: () => fadeOut(mix(thump(70, 0.09, 3, 0.25), lowpass(gen(0.2, 303, (t, i, r) => r.next() * dec(t, 0.04)), 500), 0.7)),
  dash: () => fadeOut(breath(0.32, 10, 200, 1800, 0.12).map((v, i) => v * Math.sin(Math.PI * Math.min(1, i / SAMPLE_RATE / 0.32))), 0.03),
  // blade and hits
  swing: () => fadeOut(breath(0.22, 4, 250, 1400, 0.09).map((v, i) => v * Math.sin(Math.PI * Math.min(1, i / SAMPLE_RATE / 0.22)))),
  hit: () => fadeOut(mix(mix(thump(110, 0.05, 5, 0.18), gen(0.2, 505, (t) => partials(t, [[1500, 0.2, 0.05], [2300, 0.12, 0.04]])), 1), lowpass(gen(0.12, 506, (t, i, r) => r.next() * dec(t, 0.02)), 1200), 0.5)),
  enemy_hit: () => fadeOut(mix(bandpass(gen(0.2, 6, (t, i, r) => r.next() * dec(t, 0.07) * (0.7 + 0.3 * Math.sin(TAU * 48 * t))), 700, 1.0), thump(90, 0.05, 606, 0.15), 0.6)),
  hurt: () => fadeOut(mix(thump(60, 0.12, 7, 0.3), lowpass(gen(0.3, 707, (t, i, r) => r.next() * dec(t, 0.08)), 900), 0.4)),
  death: () => fadeOut(mix(gen(1.1, 8, (t) => tone(t, 240 - 150 * Math.min(1, t / 0.8)) * dec(t, 0.4) * 0.6), breath(1.0, 808, 150, 1200, 0.5), 0.3), 0.05),
  enemy_death: () => fadeOut(mix(lowpass(bandpass(gen(0.6, 9, (t, i, r) => r.next() * dec(t, 0.22)), 600, 0.9), 2200), thump(55, 0.15, 909, 0.4), 0.8), 0.04),
  // interaction and story
  // Six playful nonverbal syllables, voiced by filtered harmonics with a
  // little per-syllable consonant buzz. Original, no words/recording/melody.
  npc_babble: () => {
    const raw=gen(1.38,351,(t,i,r)=>{
      const syllable=Math.floor(t/.23),local=t-syllable*.23;
      if(syllable>5||local>.181)return 0;
      const env=Math.sin(Math.PI*local/.181)**1.25;
      const hz=168*(1+[.06,-.04,.01,-.02,.04,-.05][syllable]);
      const phase=TAU*(hz*local+.8*Math.sin(TAU*4*local)+.1*Math.sin(TAU*17*local));
      const consonant=local<.025?r.next()*.24*(1-local/.025):0;
      return env*(Math.sin(phase)+.54*Math.sin(2*phase)+.28*Math.sin(3*phase)+.12*Math.sin(4*phase)+.08*r.next())+consonant;
    });
    const formantA=bandpass(new Float32Array(raw),540,1.2),formantB=bandpass(new Float32Array(raw),1150,1.2);
    return fadeOut(lowpass(mix(formantA,formantB,.68),2200),.025);
  },
  checkpoint: () => fadeOut(gen(1.8, 11, (t) => partials(t, [[659, 0.5, 0.7], [988, 0.3, 0.55], [1319, 0.18, 0.45], [330, 0.3, 0.9]]) * swell(t, 0.02) * (1 + 0.02 * Math.sin(TAU * 4 * t))), 0.08),
  relic: () => fadeOut(gen(0.9, 12, (t) => { const n = Math.min(2, Math.floor(t / 0.2)); const hz = [523, 659, 784][n]; return (tone(t, hz) + 0.3 * tone(t, hz * 2)) * swell(t - n * 0.2, 0.01) * dec(t - n * 0.2, 0.3) * 0.6; }), 0.05),
  light: () => fadeOut(gen(1.4, 13, (t) => { const n = Math.min(3, Math.floor(t / 0.18)); const hz = [659, 784, 988, 1319][n]; return (tone(t, hz) + 0.25 * tone(t, hz * 2) + 0.1 * tone(t, hz * 3)) * swell(t - n * 0.18, 0.01) * dec(t - n * 0.18, 0.45) * 0.55; }), 0.06),
  gate: () => fadeOut(gen(2.2, 14, (t) => partials(t, [[98, 0.6, 1.1], [147, 0.35, 0.9], [294, 0.25, 0.6], [220, 0.2, 0.7]]) * swell(t, 0.01)), 0.15),
  // bosses
  // Five distinct mechanical/nonverbal gate cues. No tune or spoken words;
  // short filtered noise textures fit the original procedural SFX workflow.
  gate_bellknight: () => fadeOut(mix(thump(45,0.12,701,0.65),bandpass(gen(0.65,702,(t,i,r)=>r.next()*Math.exp(-t/.21)*(0.3+0.7*Math.abs(Math.sin(TAU*17*t)))),950,0.9),0.65),0.06),
  gate_valerian: () => fadeOut(mix(bandpass(gen(0.72,703,(t,i,r)=>r.next()*Math.sin(Math.PI*t/.72)**1.5*(0.45+0.55*Math.abs(Math.sin(TAU*3.4*t)))),440,1.1),breath(0.64,704,170,1400,.25),.45),.08),
  gate_motherweaver: () => fadeOut(mix(bandpass(gen(.88,705,(t,i,r)=>r.next()*Math.sin(Math.PI*t/.88)*(0.3+0.7*Math.abs(Math.sin(TAU*9*t)))),1550,1.4),breath(.82,706,750,3400,.38),.5),.08),
  // The Weaver's decorative lattice catches after the original silk throw.
  // One short unpitched ivory/rope snap, not a new score or attack sound.
  // A brief nonlexical rough exhale/sob, unique to the Weaver tearing free.
  // Deterministic filtered breath/formant texture; no human voice sample.
  weaver_lament: () => {
    const raw=gen(.96,720,(t,i,r)=>{
      const a=t<.39?Math.sin(Math.PI*t/.39)**2:t>=.49&&t<.92?.78*Math.sin(Math.PI*(t-.49)/.43)**2:0;
      const phase=TAU*(87*t+3.2*Math.sin(TAU*2.1*t)+.1*Math.sin(TAU*19*t));
      return a*(r.next()*.70+Math.sin(phase)*.22+Math.sin(2*phase)*.11);
    });
    return fadeOut(lowpass(mix(bandpass(new Float32Array(raw),410,.9),bandpass(new Float32Array(raw),1030,1.2),.5),1750),.04);
  },
  gate_motherweaver_latch: () => fadeOut(mix(bandpass(gen(.19,718,(t,i,r)=>r.next()*(dec(t,.025)+.35*dec(Math.max(0,t-.048),.03)*(t>=.048?1:0))),1250,1.0),thump(85,.045,719,.17),.4),.025),
  gate_clockmaker: () => fadeOut(mix(gen(.83,707,(t,i,r)=>{const k=t<.24?t:t<.52?t-.24:t-.52;return r.next()*Math.exp(-k/.025)*(t<.24?.8:t<.52?.48:.36);}),lowpass(gen(.83,708,(t,i,r)=>r.next()*Math.sin(Math.PI*t/.83)*.35),620),.65),.06),
  gate_vessel: () => fadeOut(mix(highpass(gen(.72,709,(t,i,r)=>r.next()*Math.exp(-t/.09)*(Math.abs(r.next())>.82?1:.18)),1450),bandpass(gen(.72,710,(t,i,r)=>r.next()*Math.sin(Math.PI*t/.72)**2*(.55+.45*Math.abs(Math.sin(TAU*5.2*t)))),720,1.0),.46),.075),
  slam: () => fadeOut(mix(mix(thump(48, 0.3, 15, 0.7), lowpass(gen(0.5, 115, (t, i, r) => r.next() * dec(t, 0.1)), 600), 0.6), gen(0.7, 215, (t) => partials(t, [[196, 0.25, 0.35], [294, 0.15, 0.3]])), 1), 0.05),
  shockwave: () => fadeOut(lowpass(gen(0.8, 16, (t, i, r) => r.next() * dec(t, 0.35)), 110), 0.1),
  scream: () => fadeOut(mix(bandpass(gen(1.0, 17, (t, i, r) => r.next() * Math.sin(Math.PI * Math.min(1, t / 1.0))), 1200, 1.2), gen(1.0, 117, (t) => tone(t, 700 - 350 * t) * dec(t, 0.5) * 0.3), 1), 0.05),
  silk: () => fadeOut(breath(0.35, 18, 1800, 6000, 0.14), 0.03),
  organ: () => fadeOut(gen(0.6, 31, (t) => (tone(t, 110) + 0.5 * tone(t, 220) + 0.3 * tone(t, 330) + 0.2 * tone(t, 440) + 0.1 * tone(t, 660)) * (1 + 0.03 * Math.sin(TAU * 5 * t)) * swell(t, 0.04) * dec(Math.max(0, t - 0.38), 0.09) * 0.3), 0.05),
  organ_break: () => fadeOut(mix(gen(1.4, 32, (t) => (tone(t, 110) + tone(t, 116.5) + tone(t, 164) + tone(t, 174)) * dec(t, 0.55) * 0.18), mix(lowpass(gen(1.0, 132, (t, i, r) => r.next() * dec(t, 0.3)), 1800), gen(1.2, 232, (t) => partials(t, [[2000, 0.2, 0.3], [2900, 0.12, 0.25]])), 1), 0.6), 0.1),
  // A quiet seamless texture, not a tune; the live director raises its
  // playback rate and gain only while a charge genuinely accumulates.
  chant_charge: () => fadeOut(fadeIn(bandpass(gen(.48,987,(t,i,r)=>r.next()*(.72+.28*Math.sin(TAU*17*t))),1150,.8),.025),.025),
  chant: () => fadeOut(gen(0.6, 33, (t) => (tone(t, 587 + 300 * swell(t, 0.45)) + 0.35 * tone(t, 1174 + 600 * swell(t, 0.45)) + 0.15 * tone(t, 1761)) * Math.sin(Math.PI * Math.min(1, t / 0.6)) * 0.55), 0.04),
  // glass and silk creatures
  // Original nonmusical combat transients. Dull blocked contact, bright
  // perfect contact, broken shield, and a soft glass vitality latch.
  guard_block: () => fadeOut(mix(thump(105,.035,810,.12),bandpass(gen(.12,811,(t,i,r)=>r.next()*dec(t,.025)),900,1.1),.45),.01),
  guard_perfect: () => fadeOut(mix(gen(.17,812,(t,i,r)=>partials(t,[[1800,.4,.035],[3160,.22,.065],[4730,.14,.038]])+(t<.004?r.next()*.28:0)),thump(170,.023,813,.1),.4),.02),
  guard_broken: () => fadeOut(mix(bandpass(gen(.18,814,(t,i,r)=>r.next()*(dec(t,.02)+.52*dec(Math.max(0,t-.046),.026)*(t>=.046?1:0))),1600,.85),thump(80,.055,815,.18),.5),.025),
  vitality: () => fadeOut(mix(gen(.16,816,(t,i,r)=>partials(t,[[760,.4,.045],[1660,.22,.035],[2950,.13,.024]])+(t<.006?r.next()*.12:0)),thump(115,.025,817,.09),.3),.02),
  parry: () => fadeOut(mix(gen(0.25, 19, (t, i, r) => (t < 0.003 ? r.next() * 0.3 : 0) + partials(t, [[2800, 0.35, 0.07], [4200, 0.2, 0.05], [5600, 0.1, 0.04]])), thump(200, 0.03, 119, 0.08), 0.4)),
  glass_crack: () => fadeOut(highpass(gen(0.12, 20, (t, i, r) => r.next() * dec(t, 0.025) * (Math.abs(r.next()) > 0.5 ? 1.2 : 0.3)), 2000)),
  glass_shatter: () => fadeOut(mix(highpass(gen(0.6, 21, (t, i, r) => r.next() * dec(t, 0.2) * (Math.abs(r.next()) > 0.93 ? 1.8 : 0.4)), 1500), gen(0.6, 121, (t) => partials(t, [[2600, 0.15, 0.25], [3700, 0.1, 0.2]])), 1), 0.04),
  bite: () => fadeOut(mix(thump(150, 0.03, 22, 0.1), gen(0.08, 122, (t, i, r) => (t < 0.004 ? r.next() * 0.6 : 0)), 0.5)),
  spit: () => fadeOut(mix(gen(0.14, 23, (t) => tone(t, 260 - 150 * swell(t, 0.1)) * dec(t, 0.06)), breath(0.12, 123, 300, 1500, 0.03), 0.4)),
  silk_bind: () => fadeOut(mix(breath(0.5, 24, 1200, 5000, 0.2), thump(65, 0.15, 124, 0.4), 0.7), 0.04),
  weaver_death: () => fadeOut(mix(gen(0.5, 25, (t) => tone(t, 900 - 600 * swell(t, 0.4)) * dec(t, 0.18) * 0.4), breath(0.5, 125, 400, 3000, 0.2), 0.5), 0.04),
  // ambience
  tick: () => fadeOut(mix(gen(0.05, 34, (t, i, r) => (t < 0.004 ? r.next() * 0.5 : 0)), thump(620, 0.012, 134, 0.05), 0.8)),
  drip: () => fadeOut(gen(0.45, 26, (t) => tone(t, 1300 - 500 * swell(t, 0.06)) * swell(t, 0.002) * dec(t, 0.1) * 0.4)),
  piano: () => fadeOut(gen(2.6, 27, (t) => (tone(t, 220) + 0.45 * tone(t, 440) + 0.2 * tone(t, 660) + 0.08 * tone(t, 880)) * swell(t, 0.01) * dec(t, 0.8) * 0.45), 0.1),
  wind: () => { const b = lowpass(gen(4.0, 28, (t, i, r) => r.next() * (0.5 + 0.5 * Math.sin(TAU * 0.19 * t))), 260); return normalize(b, 0.35); },
};

const cache = new Map();
/** @returns {Float32Array} mono samples at SAMPLE_RATE */
export function renderSound(name) {
  if (!SOUNDS[name]) throw new Error('unknown sound ' + name);
  if (!cache.has(name)) cache.set(name, fadeIn(normalize(SOUNDS[name](), name === 'wind' ? 0.35 : 0.7)));
  return cache.get(name);
}
export const SOUND_NAMES = Object.keys(SOUNDS);

/** Which effect kinds make which sounds (the rest are silent). */
export const EFFECT_SOUNDS = {
  step: 'step', jump: 'jump', land: 'land', dash_start: 'dash', hit: 'hit', enemy_hit: 'enemy_hit', death: 'death', enemy_death: 'enemy_death',
  slam: 'slam', silk: 'silk', light: 'light', parry: 'parry', glass_crack: 'glass_crack', glass_shatter: 'glass_shatter', bite: 'bite', spit: 'spit',
  silk_bind: 'silk_bind', weaver_death: 'weaver_death', chant: 'chant',
  wall_jump: 'jump', wall_slide: 'step_ash', mantle: 'land', pogo: 'hit', finisher: 'slam', tick: 'tick', clockparry: 'parry', slip: 'dash', rewind: 'light', rewind_from: 'tick', rewind_fail: 'tick', air_jump: 'glass_crack', form_burst: 'slam', scatter: 'silk', shard: 'glass_crack', screech: 'scream', slide: 'step_ash', block: 'parry', perfectblock: 'parry', cracked: 'glass_shatter', timestop: 'organ_break', glide: 'silk', ice_break: 'glass_shatter', burrow: 'step_ash', thaw: 'glass_crack',
  form_immune: 'parry', form_gather: 'scream', form_rise: 'glass_shatter', form_flare: 'tick',
};

/** A synthetic reverb impulse (stereo-friendly mono): exponentially decaying noise with a soft early tail. */
export function renderImpulse(seconds = 1.8, seed = 99) {
  const b = gen(seconds, seed, (t, i, r) => r.next() * dec(t, seconds / 4) * (t < 0.02 ? t / 0.02 : 1));
  return normalize(lowpass(b, 3500), 0.5);
}

/** 16-bit PCM WAV bytes, for exporting a sound to listen to it. */
export function toWav(samples) {
  const n = samples.length, out = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, SAMPLE_RATE, true); out.setUint32(28, SAMPLE_RATE * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return new Uint8Array(out.buffer);
}
