import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {AudioDirector} from '../audio/director.js';
import {GardenScene} from '../game/scene_garden.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {FakeContext} from './title_audio_fixture.js';
import {renderSound,SAMPLE_RATE} from '../audio/synth.js';
import {WEAVER_VOICINGS,weaverBeatPlan,WEAVER_BPM} from '../audio/music.js';
const engage=s=>{s.enemies.forEach(e=>e.aiEnabled=false);const p=s.player,b=s.boss;p.setPosition(b.triggerX+40,b.floorTop-p.body.hh);s.frames(2);assert.ok(s.arenaSeal.closed);};
test('original Silk Lament plan is sparse, distinct from Garden, finite deterministic nonverbal cue',()=>{
 assert.equal(WEAVER_BPM,64);assert.deepEqual(WEAVER_VOICINGS[0],[-12,-5,3]);
 const phrase=Array.from({length:32},(_,i)=>weaverBeatPlan(i));assert.equal(phrase.flat().filter(e=>e.kind==='pulse').length,8);
 assert.ok(phrase.flat().length<32);
 assert.deepEqual(phrase,Array.from({length:32},(_,i)=>weaverBeatPlan(i)));
 const s=renderSound('weaver_lament');assert.ok(s.length/SAMPLE_RATE>.7&&s.length/SAMPLE_RATE<1.1);
 let peak=0,energy=0;for(const v of s){assert.ok(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));energy+=v*v;}
 assert.ok(peak<=.701&&energy/s.length>1e-5);
});
test('actual Weaver seal selects original boss-only score, phase cue once, defeat/retry restore Garden, same audio context',()=>{
 mock.timers.enable({apis:['setTimeout']});const old=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
 try{
  const d=new AudioDirector(),s=new GardenScene();d.attach(s);d.start();d.userActivated=true;
  const ctx=d.ctx,m=d.music;assert.equal(m.moodName,'garden');assert.equal(m.mood.bpm,44);
  engage(s);assert.equal(m.moodName,'motherweaver');assert.equal(m.mood.bpm,64);
  const session=m._session;d.update(s.camera.x);s.boss.emit('triggered');assert.equal(m._session,session);
  for(let i=0;i<100;i++){ctx.now+=.12;mock.timers.tick(120);}
  assert.ok(m.scheduled.pulses>0&&m.scheduled.notes>0);
  // Controlled real phase transition fixture: unchanged original state machine
  // emits phase 2 after tear, rather than faking an audio event.
  s.boss.state='tear';s.boss._stateRemaining=s.dt;s.frames(2);
  assert.ok(s.boss.phase2);assert.ok(d.buffers.has('weaver_lament'));
  const n=ctx.sources.filter(x=>x.buffer===d.buffers.get('weaver_lament')).length;
  assert.equal(n,1);s.boss.emit('phase',2);assert.equal(ctx.sources.filter(x=>x.buffer===d.buffers.get('weaver_lament')).length,n);
  s.player.invulnerabilityRemaining=0;s.player.receiveDamage(s.player.health,[s.player.x+40,s.player.y]);assert.equal(m.moodName,'garden');
  s.restoreAtAnchor();assert.equal(m.moodName,'garden');assert.equal(d.ctx,ctx);assert.equal(d.music,m);
  engage(s);assert.equal(m.moodName,'motherweaver');
  s.boss.health=0;s.boss.state='dying';s.boss._stateRemaining=s.dt;s.frames(2);assert.equal(s.boss.state,'dead');assert.equal(m.moodName,'garden');
  const t=new TheatreScene();d.attach(t);assert.equal(m.moodName,'theatre');assert.equal(d.ctx,ctx);assert.equal(d.music,m);
  d.stop();
 }finally{globalThis.AudioContext=old;mock.timers.reset();}
});
test('late sound activation uses current Weaver mood, muted nonverbal phase cue does not replay',()=>{
 mock.timers.enable({apis:['setTimeout']});const old=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
 try{
  const d=new AudioDirector(),s=new GardenScene();d.attach(s);d.toggle();engage(s);
  assert.equal(d.ctx,null);assert.equal(d._mood,'motherweaver');
  s.boss.state='tear';s.boss._stateRemaining=s.dt;s.frames(2);assert.equal(s.boss.phase2,true);
  d.toggle();d.userActivated=true;d.start();assert.equal(d.music.moodName,'motherweaver');assert.equal(d.buffers.has('weaver_lament'),false);
  s.boss.emit('phase',2);assert.equal(d.buffers.has('weaver_lament'),false);
  s.restoreAtAnchor();assert.equal(d.music.moodName,'garden');d.stop();
 }finally{globalThis.AudioContext=old;mock.timers.reset();}
});
