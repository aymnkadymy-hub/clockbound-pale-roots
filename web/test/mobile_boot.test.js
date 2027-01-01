import {test} from 'node:test';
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
  for(const id of ['stage','stats','help','start','startMuted','mobile-message','save-warning']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1&lang=ar';win.localStorage=null;
  globalThis.window=win;globalThis.document=doc;globalThis.matchMedia=()=>({matches:false});
  let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js');
  const scene=win.clockbound.scene,initial=scene.tickCount;
  let now=performance.now();
  frame(now+=100);assert.equal(scene.tickCount,initial);assert.equal(win.clockbound.renderer.lang,'en-touch');
  doc.ids.startMuted.fire('click');assert.equal(win.clockbound.audio.enabled,false);
  frame(now+=100);assert.ok(scene.tickCount>initial);
  const root=doc.body.children.find(n=>n.id==='touch');assert.equal(root.hidden,false);
  const btn=root.children.flatMap(c=>c.children).find(c=>c.dataset.action==='left');
  btn.fire('pointerdown',{pointerId:5,button:0,pointerType:'touch'});assert.equal(scene.input.isPressed('move_left'),true);
  btn.fire('pointercancel',{pointerId:5});assert.equal(scene.input.isPressed('move_left'),false);
  win.fire('keydown',{code:'KeyP',target:doc.body});assert.equal(root.hidden,true);
  const savePanel=doc.body.children.find(n=>n.id==='savepanel');
  savePanel.querySelector('#savenow').onclick();
  assert.match(savePanel.querySelector('#loadmsg').textContent,/could not be saved locally/i);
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
test('booting a completed saved region restores its original successor after Play and persists it',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','startMuted','mobile-message','save-warning']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const prior=new CradleScene();prior.completed=true;
  const mem=new Map([['clockbound.save.v2',encode(snapshot(prior,{build:'dev'}))]]);
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1';
  win.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  globalThis.window=win;globalThis.document=doc;
  let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?completed-save-test');
  assert.equal(doc.ids.start.textContent,'Continue full screen');
  assert.equal(win.clockbound.scene.data.id,'cradle');
  let now=performance.now();frame(now+=100);assert.equal(win.clockbound.scene.data.id,'cradle');
  doc.ids.startMuted.fire('click');frame(now+=100);
  assert.equal(win.clockbound.scene.data.id,'crypts');
  assert.equal(win.clockbound.store.load().scene,'crypts');
  assert.equal(doc.ids['save-warning'].hidden,true);
  win.fire('keydown',{code:'KeyP',target:doc.body});
  const panel=doc.body.children.find(n=>n.id==='savepanel');
  panel.querySelector('#savenow').onclick();
  assert.equal(panel.querySelector('#loadmsg').textContent,'Saved locally.');
  win.clockbound.store.storage={getItem:()=>null,setItem(){}};
  panel.querySelector('#savenow').onclick();
  assert.match(panel.querySelector('#loadmsg').textContent,/could not be saved locally/i);
  assert.equal(doc.ids['save-warning'].hidden,false);
});

test('manual reset starts a fresh region, warns specifically if prior save could not clear, then hides warning on verified clear',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','startMuted','mobile-message','save-warning']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const savedCode=encode(snapshot(new CradleScene(),{build:'dev'}));
  const mem=new Map([['clockbound.save.v2',savedCode]]);
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1&scene=crypts';win.confirm=()=>true;
  win.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem(){}};
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?manual-reset-test');doc.ids.startMuted.fire('click');
  win.fire('keydown',{code:'KeyP',target:doc.body});
  doc.body.children.find(n=>n.id==='savepanel').querySelector('#resetsave').onclick();
  assert.equal(win.clockbound.scene.data.id,'cradle');assert.equal(mem.get('clockbound.save.v2'),savedCode);
  assert.equal(doc.ids['save-warning'].hidden,false);assert.match(doc.ids['save-warning'].textContent,/previous local save could not be cleared/i);
  win.fire('keydown',{code:'KeyP',target:doc.body});
  const panel=doc.body.children.find(n=>n.id==='savepanel');
  assert.match(panel.querySelector('#loadmsg').textContent,/may return if you reload/i);
  win.clockbound.store.storage.removeItem=k=>mem.delete(k);
  panel.querySelector('#resetsave').onclick();
  assert.equal(mem.has('clockbound.save.v2'),false);assert.equal(doc.ids['save-warning'].hidden,true);
});

test('ending new journey still restarts the original first region and warns when deletion is rejected',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','startMuted','mobile-message','save-warning']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const savedCode=encode(snapshot(new CradleScene(),{build:'dev'}));
  const mem=new Map([['clockbound.save.v2',savedCode]]);
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1&scene=mirror';
  win.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem(){throw Error('denied')}};
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?ending-reset-test');doc.ids.startMuted.fire('click');
  const mirror=win.clockbound.scene;mirror.startEnding({at:'card'});
  mirror.ending.t=2;mirror.ending.press();assert.equal(mirror.ending.newJourney,true);
  frame(performance.now()+100);
  assert.equal(win.clockbound.scene.data.id,'cradle');assert.equal(mem.get('clockbound.save.v2'),savedCode);
  assert.equal(doc.ids['save-warning'].hidden,false);assert.match(doc.ids['save-warning'].textContent,/previous local save could not be cleared/i);
});

test('portrait launch gate, direct Play fullscreen gesture, native exit and rotation pause on actual bootstrap',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','startMuted','mobile-message','save-warning','rotate-screen','rotate-fullscreen','rotate-status','display-notice']){doc.ids[id]=new Element(id.startsWith('start')||id==='rotate-fullscreen'?'button':'div');doc.body.appendChild(doc.ids[id]);}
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
  doc.ids.start.fire('click');assert.equal(fullscreenRequests,1,'request made in synchronous Play handler');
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
  for(const id of ['stage','stats','help','start','startMuted','mobile-message','save-warning','unlock-toast']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1&scene=crypts';const storage=new Map();
  win.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?boss-clock-test');doc.ids.startMuted.fire('click');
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
    assert.equal(win.clockbound.store.load().scene,'metropolis');assert.equal(root.hidden,false);
  }finally{globalThis.setTimeout=oldSet;globalThis.clearTimeout=oldClear;}
});

import {TheatreScene} from '../game/scene_theatre.js';
test('restored completed region carries original ability without replaying acquisition',async()=>{
  const doc=new Document();
  for(const id of ['stage','stats','help','start','startMuted','mobile-message','save-warning','unlock-toast']){doc.ids[id]=new Element(id.startsWith('start')?'button':'div');doc.body.appendChild(doc.ids[id]);}
  doc.ids['unlock-toast'].hidden=true;
  const prior=new TheatreScene();prior.completed=true;prior.player.abilities.chant=false;
  const storage=new Map([['clockbound.save.v2',encode(snapshot(prior,{build:'dev'}))]]);
  const win=new Element('window');win.CLOCKBOUND_QUERY='?touch=1';win.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  globalThis.window=win;globalThis.document=doc;let frame;globalThis.requestAnimationFrame=cb=>{frame=cb;};
  await import('../main.js?restored-no-acquisition');doc.ids.startMuted.fire('click');frame(performance.now()+100);
  assert.equal(win.clockbound.scene.data.id,'garden');assert.equal(win.clockbound.scene.player.abilities.chant,true);
  assert.equal(doc.ids['unlock-toast'].hidden,true);
});
