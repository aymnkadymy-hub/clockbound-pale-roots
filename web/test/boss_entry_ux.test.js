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
    assert.ok(first.includes('data-gate-theme="'+theme+'"'));if(theme!=='silk')assert.ok(first.includes('data-gate-motion="'+motion+'"'));
    assert.match(first,/width="32"/);
    if(theme==='silk'){assert.match(first,/silk-tether/);assert.match(first,/data-gate-phase="throw"/);assert.doesNotMatch(first,/data-gate-lattice/);}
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
test('actual boss activation plays one initial themed cue, Knight waits for first landing, mute and activation honored',()=>{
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

import {weaverGateSequence,WEAVER_GATE_TIMING} from '../render/arena_seal_art.js';
test('Mother Weaver throws visible silk first, then weaves full lattice within original safe intro; collider never changes',()=>{
 const s=new GardenScene();trigger(s);const seal=s.arenaSeal,b=s.boss,r=new GameRenderer(new MiniDocument(),s);
 const initial=seal.solids.map(z=>[z.cx,z.cy,z.hw,z.hh,z.enabled]);
 const frame=()=>arenaSealMarkup(seal,s.data.theme,s.tickCount,s.dt);
 const first=frame();assert.match(first,/data-gate-phase="throw"/);assert.match(first,/data-gate-motion="silk-tether"/);
 assert.equal((first.match(/data-gate-boundary="silk-warning"/g)||[]).length,2);assert.doesNotMatch(first,/data-gate-lattice/);
 const firstLeg=r.motherWeaverFrame().html;assert.ok(weaverGateSequence((s.tickCount-seal.closedTick)*s.dt).pull>0);
 while((s.tickCount-seal.closedTick)*s.dt<.18)s.frames(1);
 assert.notEqual(r.motherWeaverFrame().html,firstLeg);
 while((s.tickCount-seal.closedTick)*s.dt<WEAVER_GATE_TIMING.throwEnd)s.frames(1);
 const weaving=frame();assert.match(weaving,/data-gate-phase="weave"/);assert.match(weaving,/silk-tether/);assert.match(weaving,/clip-path="url\(#weaver-gate-weave-clip\)"/);
 assert.equal((weaving.match(/data-gate-boundary="silk-warning"/g)||[]).length,2);
 while((s.tickCount-seal.closedTick)*s.dt<WEAVER_GATE_TIMING.closeEnd)s.frames(1);
 const closed=frame();assert.equal((closed.match(/data-gate-lattice="true"/g)||[]).length,2);assert.match(closed,/data-gate-phase="closed"/);assert.doesNotMatch(closed,/silk-tether|weave-clip|silk-warning/);
 assert.equal(b.state,'intro');assert.ok(b._stateRemaining>0);
 assert.deepEqual(seal.solids.map(z=>[z.cx,z.cy,z.hw,z.hh,z.enabled]),initial);
 const reduced=arenaSealMarkup(seal,'garden',seal.closedTick,s.dt,{reduced:true});
 assert.match(reduced,/data-gate-phase="closed"/);assert.doesNotMatch(reduced,/silk-tether|silk-warning/);
 // Full intro remains the original 1.2s; physical seal still closed when attacks commence.
 while(b.state==='intro')s.frames(1);
 assert.ok(Math.abs((s.tickCount-seal.closedTick)*s.dt-1.2)<.04);assert.equal(seal.closed,true);
});
test('Weaver initial rope cue and latch cue follow the same real seal timing exactly once; mute suppresses late playback',()=>{
 mock.timers.enable({apis:['setTimeout']});const old=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
 try{
  for(const muteLatch of [false,true]){
   const a=new AudioDirector(),s=new GardenScene();a.attach(s);a.start();a.userActivated=true;
   const calls=[],play=a.play.bind(a);a.play=(n,...args)=>{if(n.startsWith('gate_motherweaver'))calls.push([n,s.tickCount]);return play(n,...args);};
   trigger(s);const seal=s.arenaSeal;assert.equal(calls.length,1);assert.equal(calls[0][0],'gate_motherweaver');assert.equal(calls[0][1],seal.closedTick);
   while((s.tickCount-seal.closedTick)*s.dt<WEAVER_GATE_TIMING.closeEnd-.02){s.frames(1);a.update(s.camera.x);}
   assert.equal(calls.length,1);
   if(muteLatch)a.toggle();
   while((s.tickCount-seal.closedTick)*s.dt<WEAVER_GATE_TIMING.closeEnd+.05){s.frames(1);a.update(s.camera.x);}
   if(muteLatch){assert.equal(calls.length,1);a.toggle();}
   else {assert.equal(calls.length,2);assert.equal(calls[1][0],'gate_motherweaver_latch');assert.ok((calls[1][1]-seal.closedTick)*s.dt>=WEAVER_GATE_TIMING.closeEnd);}
   s.frames(20);a.update(s.camera.x);assert.equal(calls.length,muteLatch?1:2);
   a.stop();
  }
 }finally{globalThis.AudioContext=old;mock.timers.reset();}
});
