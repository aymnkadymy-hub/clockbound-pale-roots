import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {MiniDocument,MiniElement} from '../../engine/render/minidom.js';

// The actual browser bootstrap with a minimal event/DOM double. This validates shell wiring,
// not browser rendering, viewport geometry, audio, or real-device interaction.
class Element extends MiniElement {
  constructor(tag) {
    super(tag);this.tagName=tag.toUpperCase();this.dataset={};this.events={};this.hidden=false;this.lookup={};
    this.classList={add(){},toggle(){}};
  }
  append(...nodes){for(const n of nodes) if(typeof n!=='string')this.appendChild(n);}
  addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
  fire(type,params={}){for(const fn of this.events[type]??[])fn({target:this,preventDefault(){},...params});}
  querySelector(q){return this.lookup[q]??=(new Element(q.startsWith('#')?'button':q));}
  querySelectorAll(){return ['#copycode','#savenow','#resetsave','#closepanel','#loadbtn'].map(id=>this.querySelector(id));}
  focus(){}
  setPointerCapture(){}
}
class Document extends MiniDocument {
  constructor(){super();this.body=new Element('body');this.documentElement=new Element('html');this.hidden=false;this.events={};this.ids={};}
  createElement(t){return new Element(t);}
  createTextNode(text){return text;}
  createElementNS(ns,t){return new Element(t);}
  getElementById(id){return this.ids[id]??null;}
  addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
  fire(type,params={}){for(const fn of this.events[type]??[])fn(params);}
}
test('actual mobile bootstrap waits for Play, routes touch, pauses and resumes original ticks', async ()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','continue','legacy-save-notice','start-sound','mobile-message','save-warning']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1&lang=ar';win.localStorage=null;
  globalThis.window=win;globalThis.document=doc;globalThis.matchMedia=()=>({matches:false});
  let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js');
  const scene=win.clockbound.scene,initial=scene.tickCount;
  let now=performance.now();
  frame(now+=100);assert.equal(scene.tickCount,initial);assert.equal(win.clockbound.renderer.lang,'en-touch');
  assert.equal(doc.ids.start.textContent,'New Game');assert.equal(doc.ids['start-sound'].checked,true);
  doc.ids['start-sound'].checked=false;doc.ids['start-sound'].fire('change');doc.ids.start.fire('click');assert.equal(win.clockbound.audio.enabled,false);
  frame(now+=100);assert.ok(scene.tickCount>initial);
  const root=doc.body.children.find(n=>n.id==='touch');assert.equal(root.hidden,false);
  const btn=root.children.flatMap(c=>c.children).find(c=>c.dataset.action==='joystick');
  btn.getBoundingClientRect=()=>({left:20,top:250,width:136,height:136});
  btn.fire('pointerdown',{pointerId:5,button:0,pointerType:'touch',clientX:28,clientY:318});assert.equal(scene.input.isPressed('move_left'),true);
  btn.fire('pointercancel',{pointerId:5});assert.equal(scene.input.isPressed('move_left'),false);
  btn.fire('pointerdown',{pointerId:5,button:0,pointerType:'touch',clientX:88,clientY:258});
  assert.equal(scene.input.justPressed('jump'),true);btn.fire('pointercancel',{pointerId:5});
  assert.equal(scene.input.justPressed('jump'),false,'cancelled stick must not trigger a future jump');
  assert.equal(scene.input.isPressed('jump'),false);
  btn.fire('pointerdown',{pointerId:5,button:0,pointerType:'touch',clientX:28,clientY:318});
  win.fire('keydown',{code:'KeyP',target:doc.body});assert.equal(root.hidden,true);assert.equal(scene.input.isPressed('move_left'),false);
  btn.fire('pointermove',{pointerId:5,clientX:100,clientY:260});assert.equal(scene.input.isPressed('jump'),false);
  const savePanel=doc.body.children.find(n=>n.id==='savepanel');
  savePanel.querySelector('#savenow').onclick();
  assert.match(savePanel.querySelector('#loadmsg').textContent,/could not save/i);
  assert.equal(doc.ids['save-warning'].hidden,false);
  const paused=scene.tickCount;frame(now+=100);assert.equal(scene.tickCount,paused);
  win.fire('keydown',{code:'Escape',target:doc.body});assert.equal(root.hidden,false);
  frame(now+=100);assert.ok(scene.tickCount>paused);
  const jump=root.children.flatMap(c=>c.children).find(c=>c.dataset.action==='jump');
  jump.fire('pointerdown',{pointerId:6,button:0,pointerType:'touch'});
  frame(now+=100);
  doc.hidden=true;doc.fire('visibilitychange');
  assert.equal(scene.input.isPressed('jump'),false);assert.equal(scene.input.justReleased('jump'),true);
  const hiddenAt=scene.tickCount;doc.hidden=false;doc.fire('visibilitychange');
  frame(now+=30000);assert.equal(scene.tickCount,hiddenAt,'hidden interval never becomes catch-up physics');
  frame(now+=100);assert.ok(scene.tickCount>hiddenAt);assert.equal(scene.input.justReleased('jump'),false);

  const originalSet=globalThis.setTimeout, originalClear=globalThis.clearTimeout;
  let timerId=0;const callbacks=new Map(),cleared=new Set();
  globalThis.setTimeout=(fn,ms)=>{assert.equal(ms,4000);callbacks.set(++timerId,fn);return timerId;};
  globalThis.clearTimeout=id=>{cleared.add(id);};
  try {
    scene.completed=true;scene.signals.emit('relay_restored');const stale=timerId;
    win.confirm=()=>true;
    win.fire('keydown',{code:'KeyP',target:doc.body});
    doc.body.children.find(n=>n.id==='savepanel').querySelector('#resetsave').onclick();
    const fresh=win.clockbound.scene;
    assert.notEqual(fresh,scene);assert.ok(cleared.has(stale));
    fresh.completed=true;fresh.signals.emit('relay_restored');const actual=timerId;
    callbacks.get(stale)();frame(now+=100);
    assert.equal(win.clockbound.scene,fresh,'stale relay cannot advance replacement scene');
    callbacks.get(actual)();frame(now+=100);
    assert.equal(win.clockbound.scene.data.id,'crypts','the replacement relay advances to original next region');
  } finally {globalThis.setTimeout=originalSet;globalThis.clearTimeout=originalClear;}
});

import {snapshot,encode} from '../game/save.js';
import {CradleScene} from '../game/scene_cradle.js';
test('explicit Continue resumes a completed legacy region and advances in memory without overwriting it',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','continue','legacy-save-notice','start-sound','mobile-message','save-warning']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const prior=new CradleScene();prior.completed=true;
  const mem=new Map([['clockbound.save.v2',encode(snapshot(prior,{build:'dev'}))]]);
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1';
  win.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  globalThis.window=win;globalThis.document=doc;
  let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?completed-save-test');
  assert.equal(doc.ids.continue.disabled,false);assert.equal(doc.ids.start.textContent,'New Game');
  assert.equal(win.clockbound.scene.data.id,'cradle');
  let now=performance.now();frame(now+=100);assert.equal(win.clockbound.scene.data.id,'cradle');
  doc.ids['start-sound'].checked=false;doc.ids.continue.fire('click');frame(now+=100);
  assert.equal(win.clockbound.scene.data.id,'crypts');
  assert.equal(win.clockbound.store.load().scene,'cradle');
  assert.equal(doc.ids['legacy-save-notice'].hidden,false);
  win.fire('keydown',{code:'KeyP',target:doc.body});
  const panel=doc.body.children.find(n=>n.id==='savepanel');
  panel.querySelector('#savenow').onclick();
  assert.equal(panel.querySelector('#loadmsg').textContent,'Saved.');
  win.clockbound.store.storage={getItem:()=>null,setItem(){}};
  panel.querySelector('#savenow').onclick();
  assert.match(panel.querySelector('#loadmsg').textContent,/could not save/i);
  assert.equal(doc.ids['save-warning'].hidden,false);
});

test('manual reset starts a fresh region, warns specifically if prior save could not clear, then hides warning on verified clear',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','continue','legacy-save-notice','start-sound','mobile-message','save-warning']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const savedCode=encode(snapshot(new CradleScene(),{build:'dev'}));
  const mem=new Map([['clockbound.save.v2',savedCode]]);
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1&scene=crypts';win.confirm=()=>true;
  win.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem(){}};
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?manual-reset-test');doc.ids['start-sound'].checked=false;doc.ids.continue.fire('click');
  win.fire('keydown',{code:'KeyP',target:doc.body});
  doc.body.children.find(n=>n.id==='savepanel').querySelector('#resetsave').onclick();
  assert.equal(win.clockbound.scene.data.id,'cradle');assert.equal(mem.get('clockbound.save.v2'),savedCode);
  assert.equal(doc.ids['save-warning'].hidden,false);assert.match(doc.ids['save-warning'].textContent,/could not clear the old save/i);
  win.fire('keydown',{code:'KeyP',target:doc.body});
  const panel=doc.body.children.find(n=>n.id==='savepanel');
  assert.match(panel.querySelector('#loadmsg').textContent,/may return when you reload/i);
  win.clockbound.store.storage.removeItem=k=>mem.delete(k);
  panel.querySelector('#resetsave').onclick();
  assert.equal(mem.has('clockbound.save.v2'),false);assert.equal(doc.ids['save-warning'].hidden,true);
});

test('ending new journey still restarts the original first region and warns when deletion is rejected',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','continue','legacy-save-notice','start-sound','mobile-message','save-warning']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const savedCode=encode(snapshot(new CradleScene(),{build:'dev'}));
  const mem=new Map([['clockbound.save.v2',savedCode]]);
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1&scene=mirror';
  win.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem(){throw Error('denied')}};
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  mem.clear();await import('../main.js?ending-reset-test');doc.ids['start-sound'].checked=false;doc.ids.start.fire('click');mem.set('clockbound.save.v2',savedCode);
  const mirror=win.clockbound.scene;mirror.startEnding({at:'card'});
  mirror.ending.t=2;mirror.ending.press();assert.equal(mirror.ending.newJourney,true);
  frame(performance.now()+100);
  assert.equal(win.clockbound.scene.data.id,'cradle');assert.equal(mem.get('clockbound.save.v2'),savedCode);
  assert.equal(doc.ids['save-warning'].hidden,false);assert.match(doc.ids['save-warning'].textContent,/could not clear the old save/i);
});

test('portrait launch gate, direct Play fullscreen gesture, native exit and rotation pause on actual bootstrap',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','continue','legacy-save-notice','start-sound','mobile-message','save-warning','rotate-screen','rotate-fullscreen','rotate-status','display-notice']){doc.ids[id]=new Element(id.startsWith('start')||id==='rotate-fullscreen'?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1';win.localStorage=null;win.innerWidth=411;win.innerHeight=887;
  const orientation=new Element('orientation');orientation.type='portrait-primary';let lockCalls=0;orientation.lock=async()=>{lockCalls++;orientation.type='landscape-primary';win.innerWidth=887;win.innerHeight=411;orientation.fire('change')};orientation.unlock=()=>{};
  win.screen={orientation};let fullscreenRequests=0;doc.fullscreenEnabled=true;
  doc.documentElement.requestFullscreen=()=>{fullscreenRequests++;doc.fullscreenElement=doc.documentElement;doc.fire('fullscreenchange');return Promise.resolve();};
  doc.exitFullscreen=()=>{doc.fullscreenElement=null;doc.fire('fullscreenchange');return Promise.resolve();};
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?landscape-immersive-test');
  const scene=win.clockbound.scene,initial=scene.tickCount;let now=performance.now();
  assert.equal(doc.ids['rotate-screen'].hidden,false);frame(now+=100);assert.equal(scene.tickCount,initial);
  // Rotate manually; title remains, gameplay still hasn't started.
  orientation.type='landscape-primary';win.innerWidth=887;win.innerHeight=411;orientation.fire('change');
  assert.equal(doc.ids['rotate-screen'].hidden,true);assert.equal(fullscreenRequests,0);frame(now+=100);assert.equal(scene.tickCount,initial);
  doc.ids.start.fire('click');assert.equal(fullscreenRequests,1,'request made in synchronous Play handler');assert.equal(win.clockbound.audio.enabled,true);
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  frame(now+=100);frame(now+=100);assert.ok(scene.tickCount>initial);assert.equal(lockCalls,1);
  const root=doc.body.children.find(n=>n.id==='touch');
  win.fire('keydown',{code:'KeyP',target:doc.body});
  const settings=doc.body.children.find(n=>n.id==='savepanel');
  assert.equal(settings.querySelector('#fullscreenpanel').textContent,'Exit full screen');
  settings.querySelector('#fullscreenpanel').onclick();await Promise.resolve();assert.equal(doc.fullscreenElement,null);
  settings.querySelector('#closepanel').onclick();
  orientation.type='portrait-primary';win.innerWidth=411;win.innerHeight=887;orientation.fire('change');
  const paused=scene.tickCount;assert.equal(root.hidden,true);assert.equal(doc.ids['rotate-screen'].hidden,false);
  frame(now+=10000);assert.equal(scene.tickCount,paused);
  orientation.type='landscape-primary';win.innerWidth=887;win.innerHeight=411;orientation.fire('change');
  frame(now+=100);assert.equal(scene.tickCount,paused,'no rotated-away catch-up');frame(now+=100);assert.ok(scene.tickCount>paused);
  assert.equal(root.hidden,false);
});

test('actual boss clock after collected reward waits then safely hands off once through original relay timer',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','continue','legacy-save-notice','start-sound','mobile-message','save-warning','unlock-toast']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1&scene=crypts';const storage=new Map();
  win.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?boss-clock-test');doc.ids['start-sound'].checked=false;doc.ids.start.fire('click');
  const scene=win.clockbound.scene,b=scene.boss,p=scene.player;
  p.setPosition(b.x,b.floorTop-26);b.health=0;b.active=true;b.state='dead';b.body.enabled=false;
  for(const e of scene.enemies){e.health=0;e.body.enabled=false;scene.gateKills.add(e);}
  b.firstLight={x:b.x,y:b.floorTop-30,collected:false,clock:0};
  let now=performance.now();frame(now+=100);
  const root=doc.body.children.find(n=>n.id==='touch'),clock=root.children.flatMap(c=>c.children).find(c=>c.dataset.action==='continue');
  assert.equal(clock.hidden,true);
  // This fixture records the actual original pickup signal after the ability becomes true.
  b.firstLight.collected=true;p.abilities.dash=true;b.emit('first_light');
  frame(now+=100);assert.equal(doc.ids['unlock-toast'].querySelector('strong').textContent,'Temporal Dash');
  assert.equal(clock.hidden,true);for(let i=0;i<60&&clock.hidden;i++)frame(now+=100);
  assert.equal(clock.hidden,false);
  const oldSet=globalThis.setTimeout,oldClear=globalThis.clearTimeout;
  let callback,timers=0;
  globalThis.setTimeout=(fn,ms)=>{assert.equal(ms,4000);callback=fn;timers++;return 10};globalThis.clearTimeout=()=>{};
  try{
    clock.fire('click');assert.equal(scene.completed,true);assert.equal(timers,1);
    clock.fire('click');assert.equal(timers,1);
    assert.equal(root.hidden,true,'committed safe cinematic hides controls only during post-victory hold');
    const tick=scene.tickCount;frame(now+=100);assert.equal(scene.tickCount,tick);
    callback();frame(now+=100);
    assert.equal(win.clockbound.scene.data.id,'metropolis');assert.equal(win.clockbound.scene.player.abilities.dash,true);
    assert.equal(win.clockbound.store.load(),null,'reward and stage handoff are not explicit saves');assert.equal(root.hidden,false);
  }finally{globalThis.setTimeout=oldSet;globalThis.clearTimeout=oldClear;}
});

import {TheatreScene} from '../game/scene_theatre.js';
test('restored completed region carries original ability without replaying acquisition',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','continue','legacy-save-notice','start-sound','mobile-message','save-warning','unlock-toast']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  doc.ids['unlock-toast'].hidden=true;
  const prior=new TheatreScene();prior.completed=true;prior.player.abilities.chant=false;
  const storage=new Map([['clockbound.save.v2',encode(snapshot(prior,{build:'dev'}))]]);
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1';win.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?restored-no-acquisition');doc.ids['start-sound'].checked=false;doc.ids.continue.fire('click');frame(performance.now()+100);
  assert.equal(win.clockbound.scene.data.id,'garden');assert.equal(win.clockbound.scene.player.abilities.chant,true);
  assert.equal(doc.ids['unlock-toast'].hidden,true);
});

import {FakeContext} from './title_audio_fixture.js';
function audioTitleFixture(storage=null){
  const doc=new Document();
  for(const id of ['stage','stats','help','start','continue','legacy-save-notice','start-sound','mobile-message','save-warning']){doc.ids[id]=new Element(id==='start'?'button':id==='start-sound'?'input':'div');doc.body.appendChild(doc.ids[id]);}
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1';win.localStorage=storage;
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  return {doc,win,frame:now=>frame(now)};
}
test('opening title initializes original score once; first genuine touch resumes that context and effects run',async()=>{
  mock.timers.enable({apis:['setTimeout']});
  const old=globalThis.AudioContext;let contexts=0,gesture=false;
  class TitleContext extends FakeContext {
    constructor(opts){super(opts);contexts++;this.state=gesture?'running':'suspended';this.resumeCalls=0;}
    resume(){this.resumeCalls++;if(!gesture)return Promise.reject(Error('autoplay blocked'));this.state='running';return Promise.resolve();}
    suspend(){this.state='suspended';return Promise.resolve();}
  }
  globalThis.AudioContext=TitleContext;
  try{
    const {doc,win,frame}=audioTitleFixture();
    await import('../main.js?title-autoplay-test');
    const {audio,scene}=win.clockbound,ctx=audio.ctx,score=audio.music._session;
    assert.equal(doc.ids.start.textContent,'New Game');assert.equal(doc.ids['start-sound'].checked,true);
    assert.equal(contexts,1);assert.equal(ctx.state,'suspended');
    assert.equal(audio.music.moodName,'crypts','original Cradle mood uses original crypts fallback');
    assert.equal(score.padVoices.length,6);assert.ok(audio.music.scheduled.beats>=1);
    doc.ids.help.fire('pointerup',{isTrusted:false});assert.equal(ctx.resumeCalls,0);
    gesture=true;doc.ids.help.fire('pointerup',{isTrusted:true});
    assert.equal(ctx.state,'running');assert.equal(contexts,1);assert.equal(audio.music._session,score);
    const before=ctx.sources.length;ctx.now=.3;scene.events.emit('effect','step',[scene.player.x,scene.player.y],1,{surface:'ash'});
    assert.ok(ctx.sources.length>before);assert.equal(ctx.sources.at(-1).playing,true);
    assert.ok(ctx.sources.some(source=>source.loop&&source.playing),'existing ambient loop is scheduled');
    doc.ids.start.fire('click');frame(performance.now()+100);
    assert.equal(audio.ctx,ctx);assert.equal(contexts,1);assert.equal(audio.enabled,true);assert.equal(audio.music._session,score);
    audio.stop();
  } finally {globalThis.AudioContext=old;mock.timers.reset();}
});

test('explicit saved mute skips title autoplay, Play still starts, Pause unmute persists and starts original audio',async()=>{
  mock.timers.enable({apis:['setTimeout']});
  const old=globalThis.AudioContext;let contexts=0;
  class TitleContext extends FakeContext {constructor(opts){super(opts);contexts++;}suspend(){this.state='suspended';return Promise.resolve();}}
  globalThis.AudioContext=TitleContext;
  try {
    const mem=new Map([['clockbound.soundPreference','off']]);
    const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
    const {doc,win,frame}=audioTitleFixture(storage);await import('../main.js?title-muted-test');
    assert.equal(doc.ids['start-sound'].checked,false);assert.equal(contexts,0);
    doc.ids.help.fire('pointerup',{isTrusted:true});doc.ids.start.fire('click');frame(performance.now()+100);
    assert.equal(contexts,0);assert.equal(win.clockbound.audio.enabled,false);
    win.fire('keydown',{code:'KeyP',target:doc.body});const panel=doc.body.children.find(n=>n.id==='savepanel');
    panel.querySelector('#soundpanel').onclick();assert.equal(mem.get('clockbound.soundPreference'),'on');assert.equal(contexts,1);
    panel.querySelector('#closepanel').onclick();assert.equal(win.clockbound.audio.ctx.state,'running');assert.equal(win.clockbound.audio.enabled,true);
    win.clockbound.audio.stop();
  }finally{globalThis.AudioContext=old;mock.timers.reset();}
});
test('invalid saved region shows Play and audio construction refusal never blocks a new journey',async()=>{
  const old=globalThis.AudioContext;globalThis.AudioContext=class {constructor(){throw Error('browser denied')}};
  const invalid=snapshot(new CradleScene(),{build:'dev'});invalid.scene='not-a-region';
  const mem=new Map([['clockbound.save.v2',encode(invalid)]]);
  const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  try{
    const {doc,win,frame}=audioTitleFixture(storage);await import('../main.js?title-audio-denied-test');
    assert.equal(doc.ids.start.textContent,'New Game');assert.equal(win.clockbound.scene.data.id,'cradle');
    doc.ids.help.fire('pointerup',{isTrusted:true});doc.ids.start.fire('click');frame(performance.now()+150);
    assert.ok(win.clockbound.scene.tickCount>0);assert.equal(win.clockbound.audio.ctx,null);
  }finally{globalThis.AudioContext=old;}
});

test('actual nearby NPC shows anchored E, tap and keyboard E speak, and prompt disappears when leaving',async()=>{
  const {doc,win,frame}=audioTitleFixture();await import('../main.js?npc-e-test');
  doc.ids['start-sound'].checked=false;doc.ids.start.fire('click');
  const scene=win.clockbound.scene,soul=scene.souls[0],root=doc.body.children.find(n=>n.id==='touch');
  root.getBoundingClientRect=()=>({left:0,top:0,width:891,height:411});
  const [left,right,top]=root.children;left.getBoundingClientRect=()=>({left:5,top:270,width:126,height:126});right.getBoundingClientRect=()=>({left:700,top:210,width:188,height:186});top.getBoundingClientRect=()=>({left:780,top:5,width:106,height:52});
  win.clockbound.renderer.r.root.getBoundingClientRect=()=>({left:0,top:0,width:891,height:411});
  const anchored=root.children.find(n=>n.dataset.action==='npc-floating'),fixed=right.children.find(n=>n.dataset.action==='npc-fixed');
  let now=performance.now();frame(now+=100);assert.ok(anchored.hidden&&fixed.hidden);
  scene.player.setPosition(soul.x,soul.y-26);for(let i=0;i<10;i++)frame(now+=100);
  assert.equal(anchored.hidden,false);assert.equal(fixed.hidden,true);assert.equal(anchored.children[0].textContent,'E');
  const before=soul.spoken;anchored.fire('pointerdown',{pointerId:19,button:0,pointerType:'touch'});frame(now+=100);anchored.fire('pointerup',{pointerId:19});assert.equal(soul.spoken,before+1);
  win.fire('keydown',{code:'KeyE',target:doc.body});frame(now+=100);win.fire('keyup',{code:'KeyE',target:doc.body});assert.equal(soul.spoken,before+2);
  scene.player.setPosition(140,774);for(let i=0;i<6;i++)frame(now+=100);assert.ok(anchored.hidden&&fixed.hidden);
});

import {readFileSync} from 'node:fs';
test('title markup presents New Game and disabled Continue with optional Settings',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const title=html.slice(html.indexOf('<section id="help"'),html.indexOf('<script type="module"'));
  assert.equal((title.match(/<button\b/g)||[]).length,2);
  assert.match(title,/<button id="start"[^>]*>New Game<\/button>/);assert.match(title,/<button id="continue"[^>]*disabled>Continue<\/button>/);
  assert.doesNotMatch(title,/startMuted|Play without sound|Play full screen|title-story|title-info/);
  assert.match(title,/<details class="title-settings">/);
  assert.match(title,/<input id="start-sound" type="checkbox" checked/);
  assert.match(title,/<summary aria-label="Settings"/);
});

test('actual clock saves distinguish healing and storage failure; same clock saves after two heals',async()=>{
  const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  const {doc,win}=audioTitleFixture(storage);await import('../main.js?two-clock-heals-test');doc.ids['start-sound'].checked=false;doc.ids.start.fire('click');
  const scene=win.clockbound.scene,cp=scene.checkpoints[0],p=scene.player;
  const visit=hp=>{p.health=hp;scene._lastHp=hp;p.setPosition(cp.x,cp.y-26);p.body.onFloor=true;assert.equal(scene.interactWith(cp),true);};
  visit(2);assert.equal(scene.hud.message,'Health restored. Progress saved. Heal: 1/2.');assert.equal(p.health,p.healthMax);assert.equal(scene.checkpointHealRemaining(cp),1);
  win.clockbound.store.storage={getItem:storage.getItem,setItem(){}};
  visit(2);assert.equal(scene.hud.message,'Health restored. Could not save. Heal: 0/2.');assert.equal(scene.checkpointHealRemaining(cp),0);assert.equal(doc.ids['save-warning'].hidden,false);
  win.clockbound.store.storage=storage;visit(1);
  assert.equal(p.health,1);assert.equal(scene.hud.message,'No healing left. Progress saved. Heal: 0/2.');assert.equal(win.clockbound.store.load().checkpointState.health,1);assert.equal(doc.ids['save-warning'].hidden,true);
});

import {ClockworksStoryScene} from '../game/scene_clockworks.js';
test('completed saved stage does not heal before Play; genuine next region enters full max health including Last Second',async()=>{
  const prior=new ClockworksStoryScene();prior.completed=true;prior.player.abilities.lastSecond=true;prior.player.healthMax=6;prior.player.health=1;
  prior.clockHealUses['clockworks:WestRuin']=2;
  const mem=new Map([['clockbound.save.v2',encode(snapshot(prior,{build:'dev'}))]]);
  const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  const {doc,win,frame}=audioTitleFixture(storage);await import('../main.js?stage-health-test');
  assert.equal(doc.ids.continue.disabled,false);assert.equal(doc.ids.start.textContent,'New Game');assert.equal(win.clockbound.scene.data.id,'cradle');
  doc.ids['start-sound'].checked=false;doc.ids.continue.fire('click');frame(performance.now()+100);
  assert.equal(win.clockbound.scene.data.id,'mirror');assert.equal(win.clockbound.scene.player.health,6);assert.equal(win.clockbound.scene.player.healthMax,6);
  assert.equal(win.clockbound.scene.clockHealUses['clockworks:WestRuin'],2);
});

test('manual clock saves survive reload, but a genuine death renews two heals without writing a save',async()=>{
  const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  let env=audioTitleFixture(storage);
  await import('../main.js?natural-clock-input-261');
  let {doc,win,frame}=env;const key='clockbound.save.v2';
  assert.equal(doc.ids.continue.disabled,true);assert.equal(mem.has(key),false);
  const initial=win.clockbound.scene;
  doc.ids['start-sound'].checked=false;doc.ids.start.fire('click');
  assert.equal(mem.has(key),false);let now=performance.now();
  const tick=(n=1)=>{for(let i=0;i<n;i++)frame(now+=100);};
  const down=code=>win.fire('keydown',{code,target:doc.body});
  const up=code=>win.fire('keyup',{code,target:doc.body});
  const walkNear=cp=>{
    const p=win.clockbound.scene.player;
    for(let i=0;i<60&&Math.abs(p.x-cp.x)>32;i++){const k=p.x<cp.x?'KeyD':'KeyA';down(k);tick();up(k);}
    tick(3);assert.ok(Math.hypot(p.x-cp.x,p.y-(cp.y-26))<86);
  };
  const cp=initial.checkpoints[0],p=initial.player;
  walkNear(cp);assert.equal(mem.has(key),false);
  const interact=()=>{down('KeyE');tick();up('KeyE');tick();};
  // Actual player damage method, actual keyboard interaction, real RAF ticks.
  for(let i=0;i<3;i++){
    tick(15);p.receiveDamage(1,[p.x+45,p.y]);tick(5);walkNear(cp);
    const hurt=p.health;assert.ok(hurt<p.healthMax);interact();
    assert.equal(initial.checkpointHealRemaining(cp),Math.max(0,1-i));
    assert.equal(p.health,i<2?p.healthMax:hurt);
  }
  const raw=mem.get(key),save=win.clockbound.store.load();assert.equal(save.intent,'manual');
  assert.equal(save.clockHealUses['cradle:CradleAnchor'],2);assert.equal(save.checkpointState.health,p.health);
  assert.match(initial.hud.message,/No healing left/);
  env=audioTitleFixture(storage);await import('../main.js?natural-clock-reload-261');({doc,win,frame}=env);
  assert.equal(doc.ids.continue.disabled,false);assert.equal(mem.get(key),raw);assert.equal(win.clockbound.scene.activeCheckpoint,null,'no automatic restore on opening');
  doc.ids['start-sound'].checked=false;doc.ids.continue.fire('click');assert.equal(win.clockbound.scene.activeCheckpoint.name,cp.name);
  assert.equal(win.clockbound.scene.checkpointHealRemaining(win.clockbound.scene.activeCheckpoint),0);
  assert.equal(win.clockbound.scene.player.health,save.checkpointState.health);assert.equal(mem.get(key),raw);
  // Genuine damage death while playing, not a new title/load. Renewed attempt
  // state must not silently overwrite the previous manual save.
  const alive=win.clockbound.scene,q=alive.player,anchor=alive.activeCheckpoint;
  q.invulnerabilityRemaining=0;q.receiveDamage(q.health,[q.x+45,q.y]);assert.equal(q.health,0);
  tick(18);assert.equal(q.health,q.healthMax);assert.equal(alive.checkpointHealRemaining(anchor),2);
  assert.equal(mem.get(key),raw);
  for(let i=0;i<3;i++){
    tick(15);q.receiveDamage(1,[q.x+45,q.y]);tick(5);walkNear(anchor);
    const hurt=q.health;interact();assert.equal(alive.checkpointHealRemaining(anchor),Math.max(0,1-i));
    assert.equal(q.health,i<2?q.healthMax:hurt);
  }
  assert.equal(win.clockbound.store.load().clockHealUses['cradle:CradleAnchor'],2);
});

test('New Game confirmation preserves an older compatible save until explicit acceptance, then clears without autosaving',async()=>{
  const prior=new TheatreScene(),raw=encode(snapshot(prior,{build:'different-old-build'}));
  const mem=new Map([['clockbound.save.v2',raw]]),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  const {doc,win}=audioTitleFixture(storage);await import('../main.js?new-game-confirm-261');
  assert.equal(win.clockbound.scene.data.id,'cradle');assert.equal(doc.ids.continue.disabled,false);
  assert.equal(doc.ids['legacy-save-notice'].hidden,false);assert.equal(mem.get('clockbound.save.v2'),raw);
  let prompts=0;win.confirm=()=>{prompts++;return false;};doc.ids.start.fire('click');
  assert.equal(prompts,1);assert.equal(mem.get('clockbound.save.v2'),raw);
  win.confirm=()=>true;doc.ids['start-sound'].checked=false;doc.ids.start.fire('click');
  assert.equal(mem.has('clockbound.save.v2'),false);assert.equal(win.clockbound.scene.data.id,'cradle');
});

test('release entry versions all browser imports and the title settings expose the actual build',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/Version 2\.11\.1/);assert.match(html,/main\.js\?v=2\.11\.1/);assert.match(html,/mobile\.css\?v=2\.11\.1/);
  const map=JSON.parse(html.match(/<script type="importmap" id="release-import-map">([\s\S]*?)<\/script>/)[1]).imports;
  for(const path of ['./game/scene_clockworks.js','./game/checkpoint_state.js','./game/arena_seal.js','./render/arena_seal_art.js','./audio/synth.js','./audio/director.js','./game/save.js','./touch.js','./game/chant_charge.js','../svg/src/chant_energy.js'])assert.equal(map[path],path+'?v=2.11.1');
});

test('actual boss wake visibly announces sealed arena only while colliders are closed',async()=>{
  const {doc,win,frame}=audioTitleFixture();doc.ids['arena-notice']=new Element('p');
  win.CLOCKBOUND_QUERY='?touch=1&scene=crypts';
  await import('../main.js?arena-notice-261');doc.ids['start-sound'].checked=false;doc.ids.start.fire('click');
  const s=win.clockbound.scene,p=s.player,b=s.boss;let now=performance.now();
  p.setPosition(b.triggerX+40,b.floorTop-p.body.hh);frame(now+=100);
  assert.equal(s.arenaSeal.closed,true);assert.equal(doc.ids['arena-notice'].hidden,false);assert.equal(doc.ids['arena-notice'].textContent,'Arena sealed');
  assert.match(win.clockbound.renderer.toString(),/data-gate-trim="decorative"/);
  s.restoreAtAnchor();frame(now+=100);assert.equal(doc.ids['arena-notice'].hidden,true);
});

test('actual mobile Chant ownership, quick tap, cooldown label, cancellation and gamepad re-arm',async()=>{
  const {doc,win,frame}=audioTitleFixture();await import('../main.js?progressive-chant-bootstrap');
  doc.ids['start-sound'].checked=false;doc.ids.start.fire('click');const s=win.clockbound.scene,p=s.player;
  const root=doc.body.children.find(n=>n.id==='touch'),chant=root.children.flatMap(c=>c.children).find(c=>c.dataset.action==='chant');
  let now=performance.now(),count=0;p.on('chant',()=>{count++;});const tick=(n=1)=>{for(let i=0;i<n;i++)frame(now+=17);};
  assert.equal(chant.hidden,true);p.abilities.chant=true;tick(5);assert.equal(chant.hidden,false);
  const down=id=>chant.fire('pointerdown',{pointerId:id,button:0,pointerType:'touch'});const up=id=>chant.fire('pointerup',{pointerId:id});const cancel=id=>chant.fire('pointercancel',{pointerId:id});
  // Cancelled before first physics step never becomes a same-tick tap.
  down(1);cancel(1);tick();assert.equal(count,0);
  down(2);tick(8);down(3);cancel(2);tick(5);assert.equal(p.chantCharging,true);
  assert.equal(s.input.isPressed('chant'),true);up(3);tick();assert.equal(count,1);
  const timer=chant.children[2];assert.equal(timer.hidden,false);assert.equal(timer.textContent,p.chantCountdown);
  const old=p.chantCooldownRemaining;win.fire('keydown',{code:'KeyP',target:doc.body});tick(60);assert.equal(p.chantCooldownRemaining,old);
  win.fire('keydown',{code:'Escape',target:doc.body});tick(100);assert.equal(timer.hidden,true);
  // Clearing a held charge on pause never casts it on resume.
  down(4);tick(30);assert.ok(p.chantCharging);win.fire('keydown',{code:'KeyP',target:doc.body});assert.equal(p.chantCharging,false);
  win.fire('keydown',{code:'Escape',target:doc.body});tick(5);up(4);tick();assert.equal(count,1);
  // Real keyboard same-tick press/release uses no extra simulation step.
  win.fire('keydown',{code:'KeyK',target:doc.body});win.fire('keyup',{code:'KeyK',target:doc.body});tick();assert.equal(count,2);assert.equal(timer.textContent,'0.5');
  tick(40);assert.equal(timer.hidden,true);
  const pad={connected:true,buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]};
  const descriptor=Object.getOwnPropertyDescriptor(globalThis.navigator,'getGamepads');
  Object.defineProperty(globalThis.navigator,'getGamepads',{configurable:true,value:()=>[pad]});
  try{
    pad.buttons[5].pressed=true;tick(15);assert.equal(p.chantCharging,true);
    win.fire('keydown',{code:'KeyP',target:doc.body});tick(10);assert.equal(p.chantCharging,false);
    win.fire('keydown',{code:'Escape',target:doc.body});tick(10);assert.equal(p.chantCharging,false,'held pad does not rearm after pause');
    pad.buttons[5].pressed=false;tick();assert.equal(count,2);
    pad.buttons[5].pressed=true;tick();pad.buttons[5].pressed=false;tick();assert.equal(count,3);
  }finally{if(descriptor)Object.defineProperty(globalThis.navigator,'getGamepads',descriptor);else delete globalThis.navigator.getGamepads;}
});

test('New Game difficulty is chosen only for the new journey, Continue uses saved mode, no automatic save',async()=>{
 const old=globalThis.AudioContext;delete globalThis.AudioContext;
 try {
  const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
  const {decode,encode,snapshot}=await import('../game/save.js');
  const installChoice=doc=>{doc.ids['difficulty-choice']=new Element('select');doc.ids['difficulty-choice'].value='normal';doc.ids['continue-difficulty']=new Element('p');};
  const first=audioTitleFixture(storage);installChoice(first.doc);await import('../main.js?difficulty-new');first.doc.ids['start-sound'].checked=false;
  assert.equal(memory.size,0);assert.equal(first.doc.ids.continue.disabled,true);
  first.doc.ids['difficulty-choice'].value='easy';first.doc.ids.start.fire('click');
  assert.equal(first.win.clockbound.scene.player.storyDifficulty,'easy');assert.equal(memory.has('clockbound.save.v2'),false);
  first.win.fire('keydown',{code:'KeyP',target:first.doc.body});const panel=first.doc.body.children.find(x=>x.id==='savepanel');
  panel.querySelector('#savenow').onclick();assert.equal(decode(memory.get('clockbound.save.v2')).difficulty,'easy');
  const previous=memory.get('clockbound.save.v2');
  const second=audioTitleFixture(storage);installChoice(second.doc);await import('../main.js?difficulty-continue');second.doc.ids['start-sound'].checked=false;
  assert.equal(second.doc.ids['continue-difficulty'].textContent,'Saved journey: Easy');
  second.doc.ids['difficulty-choice'].value='normal';second.win.confirm=()=>false;second.doc.ids.start.fire('click');
  assert.equal(memory.get('clockbound.save.v2'),previous);
  second.doc.ids.continue.fire('click');assert.equal(second.win.clockbound.scene.player.storyDifficulty,'easy');
  assert.equal(memory.get('clockbound.save.v2'),previous);
  const legacy=decode(previous);delete legacy.difficulty;memory.set('clockbound.save.v2',encode(legacy));
  const third=audioTitleFixture(storage);installChoice(third.doc);await import('../main.js?difficulty-legacy');third.doc.ids['start-sound'].checked=false;
  assert.equal(third.doc.ids['continue-difficulty'].textContent,'Saved journey: Hard');
  third.doc.ids.continue.fire('click');assert.equal(third.win.clockbound.scene.player.storyDifficulty,'hard');
  const fourth=audioTitleFixture(storage);installChoice(fourth.doc);await import('../main.js?difficulty-new-replace');fourth.doc.ids['start-sound'].checked=false;
  fourth.win.confirm=()=>true;fourth.doc.ids.start.fire('click');assert.equal(fourth.win.clockbound.scene.player.storyDifficulty,'normal');assert.equal(memory.has('clockbound.save.v2'),false);
 }finally{if(old)globalThis.AudioContext=old;}
});
