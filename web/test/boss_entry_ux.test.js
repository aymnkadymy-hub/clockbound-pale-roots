import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {CryptsScene} from '../game/scene_crypts.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {ClockworksStoryScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {arenaSealMarkup} from '../render/arena_seal_art.js';
import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
import {AudioDirector} from '../audio/director.js';
import {renderSound,SAMPLE_RATE} from '../audio/synth.js';
import {FakeContext} from './title_audio_fixture.js';
const entries=[
 [CryptsScene,'bell','bell-strike','gate_bellknight'],
 [TheatreScene,'organ','organ-shutters','gate_valerian'],
 [GardenScene,'silk','silk-spool','gate_motherweaver'],
 [ClockworksStoryScene,'gear','escapement','gate_clockmaker'],
 [MirrorScene,'glass','mirror-lock','gate_vessel']
];
function trigger(s){
  for(const e of s.enemies)e.aiEnabled=false;
  const p=s.player,b=s.boss;p.setPosition(b.triggerX+40,b.floorTop-p.body.hh);p.camera.resetRequested=true;p.body.vx=0;p.body.vy=0;s.frames(2);
  assert.equal(b.active,true);assert.equal(s.arenaSeal.closed,true);
}
test('five distinct original entry gates render aligned closed barriers immediately; only decorative parts animate',()=>{
  for(const [Ctor,theme,motion] of entries){
    const s=new Ctor();trigger(s);const seal=s.arenaSeal;
    const frame=()=>arenaSealMarkup(seal,s.data.theme,s.tickCount,s.dt);
    const first=frame(),colliders=seal.solids.map(z=>[z.cx,z.cy,z.hw,z.hh,z.enabled]);
    assert.equal((first.match(/data-arena-seal="closed"/g)||[]).length,2);
    assert.ok(first.includes('data-gate-theme="'+theme+'"')&&first.includes('data-gate-motion="'+motion+'"'));
    assert.match(first,/width="32"/);
    if(theme==='silk')assert.match(first,/silk-tether/);
    if(theme==='bell'){
      assert.equal(seal.entryImpactTick,-1);
      for(let i=0;i<120&&seal.entryImpactTick<0;i++)s.frames(1);
      assert.ok(seal.entryImpactTick>=seal.closedTick,'real landing starts the latch');
    }
    s.frames(20);assert.notEqual(frame(),first,Ctor.name);
    assert.deepEqual(seal.solids.map(z=>[z.cx,z.cy,z.hw,z.hh,z.enabled]),colliders,Ctor.name);
    const reduced=arenaSealMarkup(seal,s.data.theme,s.tickCount,s.dt,{reduced:true});
    const reducedLater=arenaSealMarkup(seal,s.data.theme,s.tickCount+120,s.dt,{reduced:true});
    assert.equal(reduced,reducedLater,Ctor.name);assert.doesNotMatch(reduced,/silk-tether/);
    const r=new GameRenderer(new MiniDocument(),s,{assetBase:'',lang:'en',mobileFraming:true});
    r.render();assert.match(r.toString(),new RegExp('data-gate-theme="'+theme+'"'));
    s.restoreAtAnchor();assert.equal(seal.closed,false);assert.doesNotMatch(frame(),/data-arena-seal="closed"/);
    assert.equal(arenaSealMarkup(seal,s.data.theme,s.tickCount,s.dt,{reduced:true}),'');
  }
});
test('five distinct nonmusical gate cues are deterministic, finite, bounded and short',()=>{
 const hashes=new Set();
 for(const [,, ,name] of entries){
   const samples=renderSound(name);assert.ok(samples.length/SAMPLE_RATE<=.9);
   let peak=0,energy=0;
   for(const x of samples){assert.ok(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));energy+=x*x;}
   assert.ok(peak<=.7001&&peak>.3&&energy/samples.length>1e-5,name);
   hashes.add(createHash('sha256').update(Buffer.from(samples.buffer)).digest('hex'));
 }
 assert.equal(hashes.size,5);
});
test('actual boss activation plays at most one themed short cue, Knight waits for first landing, mute and activation honored',()=>{
  mock.timers.enable({apis:['setTimeout']});const old=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
  try{
    for(const [Ctor,,,name] of entries){
      const a=new AudioDirector(),s=new Ctor();a.attach(s);a.start();a.userActivated=true;
      const calls=[],play=a.play.bind(a);a.play=(n,...args)=>{if(n.startsWith('gate_'))calls.push([n,args[1]]);return play(n,...args);};
      trigger(s);
      if(name==='gate_bellknight'){assert.equal(calls.length,0);for(let i=0;i<120&&!calls.length;i++)s.frames(1);}
      assert.equal(calls.length,1,Ctor.name);assert.equal(calls[0][0],name);assert.equal(calls[0][1].gain,.32);
      s.boss.emit('landed',2);s.boss.emit('triggered');assert.equal(calls.length,1,'duplicate cue suppressed');
      a.stop();
    }
    // A diagnostic reposition beyond the right door wakes the Maestro but
    // must not play the seal cue until the actual court closes around Shard.
    const deferred=new AudioDirector(),outside=new TheatreScene();deferred.attach(outside);deferred.start();deferred.userActivated=true;
    const delayed=[],dp=deferred.play.bind(deferred);deferred.play=(n,...args)=>{if(n.startsWith('gate_'))delayed.push(n);return dp(n,...args);};
    outside.player.setPosition(2300,674);outside.frames(2);assert.equal(outside.boss.active,true);assert.equal(outside.arenaSeal.closed,false);assert.deepEqual(delayed,[]);
    outside.player.setPosition(560,674);outside.frames(2);assert.equal(outside.arenaSeal.closed,true);assert.deepEqual(delayed,['gate_valerian']);deferred.stop();
    for(const muted of [false,true]){
      const a=new AudioDirector(),s=new TheatreScene();a.attach(s);a.start();a.userActivated=muted;if(muted)a.toggle();
      const calls=[],play=a.play.bind(a);a.play=(n,...args)=>{if(n.startsWith('gate_'))calls.push(n);return play(n,...args);};
      trigger(s);assert.equal(calls.length,0,muted?'muted':'no user gesture');a.stop();
    }
  }finally{globalThis.AudioContext=old;mock.timers.reset();}
});

test('Weaver uses an actual reaching limb pose only in its original safe intro',async()=>{
  const {motherWeaverParts}=await import('../../svg/src/garden_river_cast.js');
  const s=new GardenScene();trigger(s);const pose=s.boss.pose();
  assert.equal(pose.state,'intro');
  const rest=motherWeaverParts(pose).body,reach=motherWeaverParts({...pose,gatePull:1}).body;
  assert.notEqual(rest,reach);
  assert.equal(motherWeaverParts({...pose,state:'bite_wind'}).body,motherWeaverParts({...pose,state:'bite_wind',gatePull:1}).body);
  const r=new GameRenderer(new MiniDocument(),s,{assetBase:'',lang:'en'});
  r.render();const before=r.toString();s.frames(25);r.render();
  assert.notEqual(r.toString(),before);assert.match(r.toString(),/data-gate-motion="silk-tether"/);
});
