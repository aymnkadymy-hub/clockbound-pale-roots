import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AcquisitionObserver,BossClock,GIFTS,safeCinematic,heroPoint,transitionVisual} from '../progress_ux.js';
import {ProgressFeedback} from '../progress_feedback.js';
import {snapshot,restore} from '../game/save.js';
import {CryptsScene} from '../game/scene_crypts.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {ClockworksStoryScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {CradleScene} from '../game/scene_cradle.js';
import {MetropolisScene} from '../game/scene_metropolis.js';
import {LibraryScene} from '../game/scene_library.js';
import {RiverScene} from '../game/scene_river.js';
import {PROJECT} from '../game/project.js';
import {nextRegion,carryOver} from '../game/journey.js';

function defeated(scene,{collected=true,all=true}={}){
  const p=scene.player,b=scene.boss;
  p.setPosition(b.x,b.floorTop-26);p.body.onFloor=true;
  b.health=0;b.active=true;if('mode' in b)b.mode='dead';else b.state='dead';b.body.enabled=false;
  const gift=PROJECT.grants[scene.data.id];
  if(gift){
    p.abilities[gift]=collected;
    const reward={x:b.x,y:b.floorTop-30,collected};
    if(scene.data.id==='crypts')b.firstLight=reward;else if(scene.data.id==='theatre')b.echo=reward;else b.reward=reward;
  }
  if(all)for(const e of scene.enemies){e.health=0;e.body.enabled=false;scene.gateKills.add(e);}
}

test('five original unlocks enqueue exactly once, no restore/direct boot replay or false unlock',()=>{
  const observer=new AcquisitionObserver(),abilities={};
  observer.seed(abilities);
  assert.deepEqual(Object.keys(GIFTS),['dash','chant','glide','airJump','lastSecond']);
  assert.equal(observer.acquire('invented',{invented:true}),false);assert.equal(observer.acquire('dash',abilities),false);
  for(const key of Object.keys(GIFTS)){abilities[key]=true;assert.equal(observer.acquire(key,abilities),true);assert.equal(observer.acquire(key,abilities),false);}
  assert.deepEqual([...observer.queue],Object.keys(GIFTS));
  observer.seed(abilities);observer.naturalCarry(abilities);assert.equal(observer.shift(),undefined);
  observer.seed({dash:true});observer.naturalCarry({dash:true,chant:true});assert.equal(observer.shift(),'chant');assert.equal(observer.shift(),undefined);
});

test('boss clock waits for dying animation, actual gift, original gate enemies, ground and dwell',()=>{
  const s=new CryptsScene(),clock=new BossClock(2);
  defeated(s,{collected:false,all:false});s.boss.state='dying';assert.equal(s.canContinueAfterBoss(),false);
  s.boss.state='dead';assert.equal(s.canContinueAfterBoss(),false);
  s.boss.firstLight.collected=true;s.player.abilities.dash=true;assert.equal(s.canContinueAfterBoss(),false,'other required gate enemies remain');
  for(const e of s.enemies){e.health=0;s.gateKills.add(e);}
  s.player.body.onFloor=false;assert.equal(s.canContinueAfterBoss(),false);
  s.player.body.onFloor=true;s.player.health=0;assert.equal(s.canContinueAfterBoss(),false);
  s.player.health=1;assert.equal(s.canContinueAfterBoss(),true);
  const originalStats={...s.stats};const originalAbilities={...s.player.abilities};
  let relayCount=0,source;s.signals.on('relay_restored',e=>{relayCount++;source=e.source;});
  assert.equal(clock.activate(s),false);s.tickCount+=119;assert.equal(clock.activate(s),false);s.tickCount+=1;assert.equal(clock.activate(s),true);
  assert.equal(s.completed,true);assert.equal(s.relay.activated,true);assert.equal(source,'boss-clock');assert.equal(relayCount,1);
  assert.deepEqual(s.stats,originalStats);assert.deepEqual(s.player.abilities,originalAbilities);
  assert.equal(clock.activate(s),false);assert.equal(s.continueAfterBoss(),false);assert.equal(relayCount,1);
  assert.equal(nextRegion(s.data.id),'metropolis');
});

test('all original boss regions validate original reward/relic; final Mirror uses original ending',()=>{
  for(const Ctor of [TheatreScene,GardenScene,ClockworksStoryScene,MirrorScene]){
    const s=new Ctor();defeated(s);
    if(s.relic){assert.equal(s.canContinueAfterBoss(),false);s.memoryFound=true;s.relic.activated=true;}
    assert.equal(s.canContinueAfterBoss(),true,Ctor.name);
    const expected=nextRegion(s.data.id),carry=expected&&carryOver(s,expected);
    assert.equal(s.continueAfterBoss(),true,Ctor.name);
    if(expected)assert.ok(carry.abilities[PROJECT.grants[s.data.id]],Ctor.name);
    else {assert.equal(s.data.id,'mirror');assert.equal(s._endingIn,3.5,'original ending delay');}
  }
});
test('restored actual reward eligibility does not replay acquisition; physical nonboss relay unchanged',()=>{
  const s=new TheatreScene();defeated(s);const saved=snapshot(s);assert.ok(saved.flags.bossDefeated);
  const restored=new TheatreScene();restore(restored,saved);restored.player.body.onFloor=true;
  assert.equal(restored.canContinueAfterBoss(),true);
  const observer=new AcquisitionObserver();observer.seed(restored.player.abilities);assert.equal(observer.acquire('chant',restored.player.abilities),false);
  for(const Ctor of [CradleScene,MetropolisScene,LibraryScene,RiverScene]){
    const region=new Ctor();for(const e of region.enemies){e.health=0;region.gateKills.add(e);}
    assert.equal(region.continueAfterBoss(),false,Ctor.name);
    region.player.setPosition(region.relay.x,region.relay.y-26);region.player.body.onFloor=true;
    let source;region.signals.on('relay_restored',e=>source=e.source);
    assert.equal(region.interactWith(region.relay),true,Ctor.name);assert.equal(source,'physical');
    if(region.data.id==='library')assert.equal(region.player.abilities.airJump,true);
  }
});

test('fade only becomes dark in safe committed arena; hazards retain visible game',()=>{
  const s=new CryptsScene();defeated(s);s.completed=true;
  assert.equal(safeCinematic(s),true);s.enemies[0].health=1;s.enemies[0].body.cx=s.player.x+50;
  assert.equal(safeCinematic(s),false);s.enemies[0].health=0;
  s.projectiles.push({owner:s.boss,life:1,x:s.player.x});assert.equal(safeCinematic(s),false);
  assert.deepEqual(transitionVisual(2800,false),{opacity:0,clock:true});
  assert.ok(transitionVisual(1500,true).opacity>0&&transitionVisual(1500,true).opacity<1);
  assert.deepEqual(transitionVisual(3500,true),{opacity:1,clock:true});assert.deepEqual(transitionVisual(4000,true),{opacity:1,clock:false});
  assert.equal(transitionVisual(1500,true,true).opacity,0);
});
test('hero projection respects immutable viewbox, zoom and landscape letterboxing',()=>{
  const scene=new CradleScene(),renderer={r:{viewport:[1152,648]},mobileFrame:{cx:140,cy:750,zoom:2.2}};
  const p=heroPoint(scene,renderer,{left:0,top:0,width:887,height:411});
  assert.ok(Math.abs(p.x-443.5)<.01);assert.ok(Math.abs(p.y-205.5)<1);
  assert.equal(heroPoint(scene,renderer,null),null);
});

test('acquisition animation travels toward actual destination, adapts to viewport and reduces motion',()=>{
  class El{constructor(){this.hidden=true;this.style={};this.nodes=[];this.lookup={};this.textContent='';this.classList={add:k=>{this[k]=true},remove:k=>{this[k]=false},toggle:(k,v)=>{this[k]=v}};}setAttribute(){}appendChild(n){this.nodes.push(n);return n;}querySelector(k){return this.lookup[k]??=new El();}}
  const nodes=Object.fromEntries(['unlock-fx','unlock-stars','unlock-orb','unlock-toast','transition-veil','transition-dark','transition-clock','arrival-bell'].map(k=>[k,new El()]));
  const doc={getElementById:k=>nodes[k]??null,createElement:()=>new El(),createElementNS:()=>new El()};
  const observer=new AcquisitionObserver();observer.seed({});observer.acquire('glide',{glide:true});
  const fx=new ProgressFeedback(doc,observer),scene=new CradleScene(),target=new El();target.hidden=false;
  let rect={left:790,top:305,width:50,height:50};target.getBoundingClientRect=()=>rect;
  const renderer={r:{viewport:[1152,648],root:{getBoundingClientRect:()=>({left:0,top:0,width:887,height:411})}},mobileFrame:{cx:140,cy:750,zoom:2.2}};
  const touch={getTarget:k=>{assert.equal(k,'glide');return target;}};
  fx.update(100,{scene,renderer,touch});assert.equal(nodes['unlock-toast'].hidden,false);assert.equal(nodes['unlock-stars'].hidden,false);
  fx.update(650,{scene,renderer,touch});const old=nodes['unlock-orb'].style.transform;assert.match(old,/translate\(/);
  rect={left:700,top:270,width:50,height:50};fx.update(650,{scene,renderer,touch});assert.notEqual(nodes['unlock-orb'].style.transform,old);
  fx.update(1200,{scene,renderer,touch});assert.equal(target['unlock-glow'],true);
  fx.update(1850,{scene,renderer,touch});assert.equal(target['unlock-glow'],false);assert.equal(nodes['unlock-toast'].hidden,true);
  observer.seed({});observer.acquire('glide',{glide:true});const reduced=new ProgressFeedback(doc,observer,{reduced:true});
  reduced.update(2000,{scene,renderer,touch});assert.equal(nodes['unlock-fx'].hidden,true);assert.equal(target['unlock-glow'],true);assert.equal(nodes['unlock-toast'].hidden,false);
});
