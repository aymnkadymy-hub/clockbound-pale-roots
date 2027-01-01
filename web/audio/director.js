// Plays the synthesised sounds through WebAudio: positional (stereo pan by distance from the
// camera), softened by a shared reverb, varied per play (rate and gain jitter so nothing
// repeats identically), throttled, under a quiet ambient bed and the generative music.
// Best-effort title autoplay; native user activation resumes the original context when required. Never touches the simulation.
import { renderSound, renderImpulse, SAMPLE_RATE, EFFECT_SOUNDS } from './synth.js';
import { Music } from './music.js';
import { WEAVER_GATE_TIMING } from '../render/arena_seal_art.js';

export class AudioDirector {
  constructor() {
    this.ctx = null; this.master = null; this.sfx = null; this.ambient = null; this.reverb = null; this.music = null;
    this.buffers = new Map(); this.last = new Map();
    this.enabled = true; this.userActivated=false;this._lastSoulSpeak=-Infinity; this.volume = 0.7; this.cameraX = 0; this._timers = []; this._offs = []; this._mood = 'crypts';
  }

  /** Create the context (call from a click or keydown). Safe to call repeatedly. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') { try { this.ctx.resume()?.catch?.(()=>{}); } catch { /* autoplay can be refused until a user gesture */ } } return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC({ sampleRate: SAMPLE_RATE }); } catch { this.ctx = new AC(); } // some browsers refuse a custom rate; buffers resample
    this.master = this.ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(this.ctx.destination);
    // buses: sfx and ambient feed a shared reverb send; music has its own softer send
    this.reverb = this.ctx.createConvolver();
    const ir = renderImpulse(1.9), irBuf = this.ctx.createBuffer(2, ir.length, SAMPLE_RATE);
    irBuf.copyToChannel(ir, 0); irBuf.copyToChannel(renderImpulse(1.9, 123), 1); this.reverb.buffer = irBuf;
    const wet = this.ctx.createGain(); wet.gain.value = 0.32; this.reverb.connect(wet); wet.connect(this.master);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.85; this.sfx.connect(this.master); this.sfx.connect(this.reverb);
    this.ambient = this.ctx.createGain(); this.ambient.gain.value = 0.5; this.ambient.connect(this.master); this.ambient.connect(this.reverb);
    this.music = new Music(this.ctx, this.master); this.music.out.connect(this.reverb);
    if(this._mood==='motherweaver')this.music.setIntensity(1);
    this.music.play(this._mood,this._mood==='motherweaver'?271828:1);
    this._ambient();
  }

  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  toggle() { this.enabled = !this.enabled; if(!this.enabled)this._stopChantCharge(); if (this.master) this.master.gain.value = this.enabled ? this.volume : 0; return this.enabled; }

  _buffer(name) {
    if (!this.buffers.has(name)) {
      const s = renderSound(name), b = this.ctx.createBuffer(1, s.length, SAMPLE_RATE);
      b.copyToChannel(s, 0); this.buffers.set(name, b);
    }
    return this.buffers.get(name);
  }

  /** Play a named sound at world x (pan + distance gain), with a little natural variation. */
  play(name, x = this.cameraX, { gain = 1, rate = 1, loop = false, bus = 'sfx', jitter = true } = {}) {
    if (!this.ctx || !this.enabled) return null;
    const now = this.ctx.currentTime;
    if (!loop && now - (this.last.get(name) ?? -1) < 0.05) return null;
    this.last.set(name, now);
    const src = this.ctx.createBufferSource(); src.buffer = this._buffer(name);
    src.playbackRate.value = rate * (jitter && !loop ? 1 + (Math.random() * 2 - 1) * 0.06 : 1); src.loop = loop;
    const g = this.ctx.createGain();
    const d = Math.abs(x - this.cameraX);
    g.gain.value = gain * (jitter && !loop ? 0.85 + Math.random() * 0.3 : 1) * (1 - Math.min(0.85, Math.max(0, (d - 420) / 900)));
    src.connect(g);
    const out = bus === 'ambient' ? this.ambient : this.sfx;
    if (this.ctx.createStereoPanner) { const pan = this.ctx.createStereoPanner(); pan.pan.value = Math.max(-1, Math.min(1, (x - this.cameraX) / 700)); g.connect(pan); pan.connect(out); }
    else g.connect(out);
    src.start();
    return src;
  }

  /** Subscribe to a scene's events. Call again after a scene switch. */
  attach(scene) {
    this.detach();
    const offs = [];
    offs.push(scene.events.on('effect', (kind, at, dir, extra) => {
      // Vessel emits a redundant contact effect after the actual player
      // damage/defense resolution; retain its original particles, not a
      // second misleading sound for invulnerability or dodge.
      if(extra?.presentation==='vessel-impact-echo')return;
      let n = EFFECT_SOUNDS[kind];
      if(extra?.source==='player'){if(kind==='block')n='guard_block';if(kind==='perfectblock')n='guard_perfect';}
      if (kind === 'step' && extra?.surface === 'ash') n = 'step_ash';
      if ((kind === 'step' || kind === 'land') && extra?.surface === 'glass') n = 'step_glass';
      if(kind==='enemy_hit'&&extra?.source==='player')n='hurt';
      if(kind==='cracked'&&extra?.source==='player')n='guard_broken';
      const combatCue=['guard_block','guard_perfect','guard_broken','hurt'].includes(n);
      if(combatCue){
        // Existing accepted event, exactly one replacement sound. No new
        // cue just from a held button or when the audio context is suspended.
        if(this.userActivated&&this.enabled&&this.ctx?.state==='running')
          this.play(n,at[0],{gain:({guard_block:.5,guard_perfect:.66,guard_broken:.60,hurt:.72})[n],jitter:false});
        return;
      }
      if (n) this.play(n, at[0], { gain: kind === 'step' ? 0.45 : kind === 'wall_slide' ? 0.3 : kind === 'finisher' ? 0.6 : kind === 'tick' ? 0.35 : kind === 'screech' ? 0.5 : kind === 'block' ? 0.5 : kind === 'slide' ? 0.6 : kind === 'glide' ? 0.25 : 1, rate: kind === 'clockparry' || kind === 'perfectblock' ? 1.3 : kind === 'screech' ? 1.6 : kind === 'block' ? 0.8 : kind === 'timestop' ? 0.55 : 1 });
    }));
    offs.push(scene.events.on('organ', (pitch, beat, x) => this.play('organ', x, { rate: Math.pow(2, pitch / 12), gain: 0.8, jitter: false })));
    offs.push(scene.events.on('organ_break', (x) => this.play('organ_break', x)));
    offs.push(scene.player.on('attacked', () => this.play('swing', scene.player.x, { gain: 0.7 })));
    if (scene.signals) {
      offs.push(scene.signals.on('soul_spoke', (soul,key) => {
        if(!this.userActivated||!this.enabled||!this.ctx||this.ctx.state!=='running')return;
        const now=this.ctx.currentTime;if(now-this._lastSoulSpeak<1.55)return;
        if(!scene.souls?.includes(soul)||!soul.lines?.includes(key))return; // actual original dialogue event
        let hash=0;for(const ch of soul.name)hash=(hash*31+ch.charCodeAt(0))>>>0;
        this._lastSoulSpeak=now;
        this.play('npc_babble',soul.x,{gain:0.40,rate:0.92+(hash%7)*0.026,jitter:false});
      }));
      offs.push(scene.signals.on('boss_milestone_heal',amount=>{
        if(Number.isFinite(amount)&&amount>0&&this.userActivated&&this.enabled&&this.ctx?.state==='running')
          this.play('vitality',scene.player.x,{gain:.38,jitter:false});
      }));
      offs.push(scene.signals.on('checkpoint_activated', (cp) => this.play('checkpoint', cp.x)));
      offs.push(scene.signals.on('relic_recovered', () => this.play('relic', scene.player.x)));
      offs.push(scene.signals.on('relay_restored', () => this.play('gate', scene.player.x)));
    }
    if (scene.boss) {
      let gateCueArmed=false, gateCuePlayed=false, gateLatchPlayed=false;
      const gateSounds={bellknight:'gate_bellknight',valerian:'gate_valerian',motherweaver:'gate_motherweaver',clockmaker:'gate_clockmaker',vessel:'gate_vessel'};
      const playGate=()=>{if(gateCuePlayed)return;gateCuePlayed=true;if(this.userActivated&&this.enabled&&this.ctx?.state==='running'&&scene.boss.active&&scene.arenaSeal?.closed){
        this.play(gateSounds[scene.boss.type],scene.boss.x,{gain:0.32,jitter:false});
      }};
      let weaverLamentPlayed=false;
      const weaverMood=(fighting)=>{
        if(scene.boss.type!=='motherweaver')return;
        this._mood=fighting?'motherweaver':'garden';
        if(this.music){this.music.setIntensity(fighting?1:0);this.music.play(this._mood,fighting?271828:13);}
      };
      if(scene.boss.type==='motherweaver')this._updateGatePresentation=()=>{
        if(gateLatchPlayed||!gateCuePlayed||!scene.arenaSeal?.closed)return;
        const age=(scene.tickCount-scene.arenaSeal.closedTick)*scene.dt;
        if(age<WEAVER_GATE_TIMING.closeEnd)return;
        gateLatchPlayed=true;
        const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
        if(!reduced&&scene.boss.state==='intro'&&this.userActivated&&this.enabled&&this.ctx?.state==='running')
          this.play('gate_motherweaver_latch',scene.boss.x,{gain:.30,jitter:false});
      };
      offs.push(scene.boss.on('landed', () => {
        this.play('shockwave', scene.boss.x, { gain: 0.8 });
        if(gateCueArmed&&scene.boss.type==='bellknight'&&scene.boss.state==='stunned'){gateCueArmed=false;playGate();}
      }));
      offs.push(scene.boss.on('phase',n=>{
        if(scene.boss.type==='motherweaver'&&n===2){
          if(!weaverLamentPlayed){weaverLamentPlayed=true;
            if(this.userActivated&&this.enabled&&this.ctx?.state==='running')this.play('weaver_lament',scene.boss.x,{gain:.30,jitter:false});
          }
        }else this.play('scream',scene.boss.x);
      }));
      if(scene.arenaSeal&&gateSounds[scene.boss.type]){
        offs.push(scene.signals.on('arena_sealed',boss=>{
          if(boss!==scene.boss||gateCuePlayed)return;
          // Normal Knight entry waits for its real first landing. If the Shard
          // enters the court only after the boss has landed, close at once.
          gateCueArmed=boss.type==='bellknight'&&['hanging','drop'].includes(boss.state);
          if(!gateCueArmed)playGate();
          if(boss.type==='motherweaver')weaverMood(true);
        }));
      }
      offs.push(scene.boss.on('triggered', () => {
        if(!scene.arenaSeal||!gateSounds[scene.boss.type])this.play('silk', scene.boss.x);
        this.music?.setIntensity(1);
      }));
      offs.push(scene.player.on('respawned',()=>{gateCueArmed=false;gateCuePlayed=false;gateLatchPlayed=false;weaverLamentPlayed=false;if(scene.boss.type==='motherweaver')weaverMood(false);}));
      if(scene.boss.type==='motherweaver')offs.push(scene.player.on('died',()=>weaverMood(false)));
      offs.push(scene.boss.on('defeated', () => {this.music?.setIntensity(0);if(scene.boss.type==='motherweaver')weaverMood(false);}));
      offs.push(scene.boss.on('reward', () => this.play('light', scene.boss.x)));
    }
    this._offs = offs; this._scene = scene;
    this._mood = scene.boss?.type==='motherweaver'&&scene.boss.active&&scene.boss.health>0&&scene.arenaSeal?.closed?'motherweaver':scene.data.id ?? 'crypts';
    if (this.music) { this.music.setIntensity(0); this.music.play(this._mood, (scene.data.id ?? '').length + 7); }
  }
  detach() { this._stopChantCharge(); for (const off of this._offs ?? []) off(); this._offs = []; this._scene = null; this._updateGatePresentation=null; }

  /** Per frame: camera position for panning. */
  update(cameraX, canCharge=true) {
    this.cameraX = cameraX; this._updateGatePresentation?.();
    const p=this._scene?.player;
    if(!canCharge||!p?.chantCharging||p.health<=0||!this.userActivated||!this.enabled||this.ctx?.state!=='running'){
      this._stopChantCharge();return;
    }
    const t=p.chantChargeFraction;
    // Quick taps stay quiet; no additional sound until a real hold.
    if(t<=0){this._stopChantCharge();return;}
    if(!this._chantChargeAudio){
      const src=this.ctx.createBufferSource(),gain=this.ctx.createGain();
      src.buffer=this._buffer('chant_charge');src.loop=true;src.connect(gain);gain.connect(this.master);
      src.playbackRate.value=.8+.8*t;gain.gain.value=.025+.075*t;
      this._chantChargeAudio={src,gain};src.start();
    }else{
      this._chantChargeAudio.src.playbackRate.value=.8+.8*t;
      this._chantChargeAudio.gain.gain.value=.025+.075*t;
    }
  }

  _stopChantCharge(){
    const a=this._chantChargeAudio;if(!a)return;this._chantChargeAudio=null;
    a.gain.gain.value=0;try{a.src.stop();}catch{}a.src.disconnect?.();a.gain.disconnect?.();
  }

  _ambient() {
    this.play('wind', this.cameraX, { gain: 0.5, loop: true, bus: 'ambient', jitter: false });
    const schedule = (name, minS, maxS, gain, rateJitter) => {
      const tick = () => {
        if (!this.ctx) return;
        this.play(name, this.cameraX + (Math.random() * 2 - 1) * 500, { gain, rate: 1 + (Math.random() * 2 - 1) * rateJitter, bus: 'ambient' });
        this._timers.push(setTimeout(tick, (minS + Math.random() * (maxS - minS)) * 1000));
      };
      this._timers.push(setTimeout(tick, (minS + Math.random() * (maxS - minS)) * 1000));
    };
    schedule('drip', 4, 11, 0.18, 0.3);
  }

  stop() { for (const t of this._timers) clearTimeout(t); this._timers = []; this.detach(); this.music?.stop(0.5); if (this.ctx) { this.ctx.close(); this.ctx = null; } }
}
