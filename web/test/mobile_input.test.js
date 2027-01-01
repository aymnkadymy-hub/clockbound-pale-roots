import {test} from 'node:test';
import assert from 'node:assert/strict';
import {InputSources} from '../input_sources.js';
import {ActionInput} from '../../engine/core/input.js';
import {PROJECT} from '../game/project.js';
import {keyToActions} from '../game/inputmap.js';
import {STRINGS,t} from '../game/strings.js';

test('simultaneous movement, jump and blade use original actions',()=>{
  const input=new ActionInput(), mux=new InputSources(()=>input);
  mux.set('touch:1',['move_left']); mux.set('touch:2',['jump']); mux.set('touch:3',['attack']);
  assert.deepEqual(input.frame().d,['attack','jump','move_left']);
  input.endTick(); mux.release('touch:2'); assert.deepEqual(input.frame().d,['attack','move_left']);
  assert.equal(input.justReleased('jump'),true);
});
test('source ownership prevents releasing another finger or key',()=>{
  const input=new ActionInput(), mux=new InputSources(()=>input);
  mux.set('touch:1',['guard','down']); mux.set('touch:2',['guard','down']);
  mux.set('keyboard:KeyS',keyToActions('KeyS'));
  input.endTick(); mux.release('touch:1'); mux.release('touch:2');
  assert.equal(input.isPressed('guard'),true); assert.equal(input.justReleased('guard'),false);
  mux.release('keyboard:KeyS'); assert.equal(input.isPressed('guard'),false);
  assert.equal(input.justReleased('down'),true);
});
test('pointer cancel and blur/reset clear every owned action',()=>{
  const input=new ActionInput(),mux=new InputSources(()=>input);
  mux.set('touch:1',['rewind']); mux.set('pad',['jump','temporal_dash']);
  mux.release('touch:1'); mux.release('touch:1'); mux.clear();
  assert.equal(input.frame().d.length,0); assert.equal(mux.sources.size,0); assert.equal(mux.counts.size,0);
});
test('gamepad changes and source reuse do not emit duplicate edges',()=>{
  const input=new ActionInput(),mux=new InputSources(()=>input);
  mux.set('pad',['move_left','jump']);input.endTick();mux.set('pad',['move_left','jump']);
  assert.equal(input.frame().p.length,0);mux.set('pad',['move_right','jump']);
  assert.deepEqual(input.frame().p,['move_right']);assert.deepEqual(input.frame().r,['move_left']);
});
test('English touch labels preserve story strings and region ordering',()=>{
  assert.equal(t('en-touch','cradle.msg.intro'),STRINGS.en['cradle.msg.intro']);
  assert.equal(t('en-touch','ending.card'),STRINGS.en['ending.card']);
  assert.equal(t('en-touch','hud.death_tip'),'Pause, then Retry checkpoint');
  assert.equal(t('en-touch','crypt.msg.first_light').includes('Dash'),true);
  assert.deepEqual(PROJECT.order,['cradle','crypts','metropolis','theatre','garden','library','river','clockworks','mirror']);
});

// Exercise the actual control installer using a minimal DOM event/capture double; no browser claimed.
import { installTouchControls } from '../touch.js';
test('touch DOM handlers capture pointers, cancel independently, gate abilities and reset',()=>{
  class El {
    constructor(tag){ this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.attrs={};this.dataset={};this.hidden=false;this.classList={add(){},toggle:(k,v)=>{this[k]=v;}}; }
    setAttribute(k,v){this.attrs[k]=v;}
    append(...nodes){this.children.push(...nodes);}
    appendChild(n){this.append(n);return n;}
    addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
    setPointerCapture(id){this.captured=id;}
    getBoundingClientRect(){return this.rect;}
    fire(k,e={}){for(const fn of this.listeners[k]??[])fn({pointerId:1,button:0,pointerType:'touch',preventDefault(){},...e});}
  }
  const old=globalThis.document;
  globalThis.document={createElement:t=>new El(t),createTextNode:t=>t,body:new El('body'),documentElement:new El('html')};
  try {
    const input=new ActionInput(),mux=new InputSources(()=>input);
    const touch=installTouchControls({force:true,setSource:(id,a)=>mux.set(id,a),releaseSource:id=>mux.release(id),pause(){},sound:()=>true});
    const find=(key)=>touch.root.children.flatMap(c=>c.children).find(c=>c.dataset.action===key);
    const left=find('joystick'),attack=find('attack'),guard=find('guard'),dash=find('dash');
    const slide=find('slide'),jump=find('jump'),leftGroup=touch.root.children[0],rightGroup=touch.root.children[1];
    assert.deepEqual(leftGroup.children.map(b=>b.dataset.action),['joystick']);
    left.rect={left:20,top:250,width:136,height:136};
    assert.ok(rightGroup.children.includes(slide)&&rightGroup.children.includes(guard)&&rightGroup.children.includes(attack)&&rightGroup.children.includes(jump));
    assert.equal(find('interact').hidden,true);touch.setInteractReady(true);assert.equal(find('interact').hidden,false);touch.setInteractReady(false);assert.equal(find('interact').hidden,true);
    assert.equal(left.tagName,'DIV'); assert.equal(dash.hidden,true); touch.update({dash:true}); assert.equal(dash.hidden,false);
    left.fire('pointerdown',{pointerId:4,clientX:28,clientY:318});attack.fire('pointerdown',{pointerId:5});
    assert.equal(left.captured,4); assert.equal(attack.captured,5); assert.equal(left.held,true);
    assert.deepEqual(input.frame().d,['attack','move_left']);
    attack.fire('pointercancel',{pointerId:5});assert.deepEqual(input.frame().d,['move_left']);
    slide.fire('pointerdown',{pointerId:6});assert.deepEqual(input.frame().d,['move_left','slide']);slide.fire('pointerup',{pointerId:6});
    guard.fire('pointerdown',{pointerId:7});attack.fire('pointerdown',{pointerId:5});assert.deepEqual(input.frame().d,['attack','down','guard','move_left']);attack.fire('pointerup',{pointerId:5});guard.fire('pointerup',{pointerId:7});
    guard.fire('pointerdown',{pointerId:7});guard.fire('pointerdown',{pointerId:8});
    guard.fire('lostpointercapture',{pointerId:7});assert.equal(input.isPressed('guard'),true);
    dash.fire('pointerdown',{pointerId:9});touch.update({});assert.equal(input.isPressed('temporal_dash'),false);
    touch.setEnabled(false);assert.equal(touch.root.hidden,true);assert.equal(input.frame().d.length,0);
  } finally {globalThis.document=old;}
});

import {mobileMessage} from '../mobile_hud.js';
test('touch dialogue preserves the original HUD timer, words, and speaker derivation',()=>{
  assert.deepEqual(mobileMessage({message:'soul.nell.1'}),{speaker:'Nell',text:STRINGS.en['soul.nell.1']});
  assert.deepEqual(mobileMessage({message:'msg.anchored',messageVars:{title:'wp.title.CradleAnchor'}}),{speaker:'',text:'The Glass Cradle'});
  assert.deepEqual(mobileMessage({message:''}),{speaker:'',text:''});
});

import {controlIcon,ICON_PATHS,LEGEND} from '../control_icons.js';
test('actual touch buttons use the same SVG paths as the matching onboarding legend',()=>{
  class El {
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.dataset={};this.hidden=false;this.classList={add(){},toggle(){}};}
    setAttribute(k,v){this.attrs[k]=v;}
    append(...nodes){this.children.push(...nodes);}
    appendChild(n){this.append(n);return n;}
    addEventListener(){}
  }
  const old=globalThis.document,doc={createElement:t=>new El(t),createElementNS:(_ns,t)=>new El(t),body:new El('body'),documentElement:new El('html')};
  globalThis.document=doc;
  try{
    const touch=installTouchControls({force:true,setSource(){},releaseSource(){},pause(){}});
    const all=touch.root.children.flatMap(c=>c.children);
    const path=button=>button.children[0].children[0].children[0].attrs.d;
    for(const [key] of LEGEND){
      const button=key==='pause'?all.find(b=>b.attrs['aria-label']==='Pause'):all.find(b=>b.dataset.action===(key==='blade'?'attack':key));
      assert.ok(button,key);const actual=path(button),legend=controlIcon(doc,key).children[0].attrs.d;
      assert.equal(actual,legend,key);assert.equal(actual,ICON_PATHS[key],key);
    }
    assert.notEqual(path(all.find(b=>b.dataset.action==='attack')),ICON_PATHS.continue);
  } finally {globalThis.document=old;}
});

import {readFileSync} from 'node:fs';
test('right thumb grid preserves requested exact neighbours and fits both observed visible viewports',()=>{
  const css=readFileSync(new URL('../mobile.css',import.meta.url),'utf8');
  const pos=k=>{const match=css.match(new RegExp('\\.touch-right \\[data-action='+k+'\\]\\{grid-row:(\\d+);grid-column:(\\d+)'));assert.ok(match,k);return [Number(match[1]),Number(match[2])];};
  assert.deepEqual(pos('slide'),[3,1]);assert.deepEqual(pos('attack'),[3,3]);assert.deepEqual(pos('jump'),[3,2]);assert.deepEqual(pos('guard'),[2,3]);
  assert.deepEqual(pos('dash'),[2,1]);assert.deepEqual(pos('chant'),[2,2]);assert.deepEqual(pos('rewind'),[1,1]);assert.deepEqual(pos('interact'),[1,2]);assert.deepEqual(pos('continue'),[1,2]);
  function clamp(x,min,max){return Math.min(max,Math.max(min,x));}
  for(const [w,h] of [[891,411],[855,253]]){
    const target=clamp(h*.161,54,66),primary=clamp(h*.164,56,67),gap=clamp(h*.017,6,7),raised=clamp(h*.035,10,16)+clamp((h-253)*.032+3,3,8);
    const safeW=w-48,safeH=h-8,block=2*target+primary+2*gap,topTarget=clamp(h*.132,48,54);
    assert.match(css,/html\.touch \.touch-left\{bottom:calc/);assert.match(css,/\.touch-joystick\{[\s\S]*?border-radius:50%/);assert.match(css,/html\.touch \.touch-left\{left:calc/);
    const extraUp=clamp(h*.04,10,18),extraIn=clamp(h*.035,10,16);assert.ok(extraUp>=10&&extraIn>=10);
    const diameter=clamp(h*.33,108,142);assert.match(css,/--stick-size:clamp\(108px,calc\(var\(--view-height\)\*\.33\),142px\)/);assert.ok(raised+extraUp+diameter<safeH);assert.ok(5+extraIn+diameter<safeW);if(h===411)assert.ok(diameter>=132&&diameter<=142);else assert.ok(diameter>=104&&diameter<=112);
    assert.ok(5+extraIn+diameter+3*target+2*gap+5<safeW);assert.match(css,/html\.touch \.touch-right\{[\s\S]*?--button:clamp\(54px/);
    assert.ok(block+raised+topTarget+5<safeH,'right grid does not intersect top nav');
    assert.ok(target>=48&&primary>=50&&raised>=10);
    if(h===411){assert.equal(target,66);assert.equal(primary,67);assert.equal(topTarget,54);assert.ok(raised>22);assert.ok(target/61>=1.07&&target/61<=1.10);assert.ok(primary/63>=1.06&&primary/63<=1.10);}
    else{assert.equal(target,54);assert.equal(primary,56);assert.equal(topTarget,48);assert.equal(raised,13);}
  }
});

import {placeNpcPrompt} from '../touch.js';
test('contextual NPC E projects within the visible rectangle and avoids controls, or falls back safely',()=>{
  const rect={left:10,top:5,width:891,height:411};
  const left={left:10,top:280,width:126,height:126},right={left:705,top:210,width:188,height:191},top={left:785,top:5,width:110,height:52};
  assert.deepEqual(placeNpcPrompt({x:440,y:200},rect,[left,right,top],48),{x:430,y:195});
  const moved=placeNpcPrompt({x:800,y:250},rect,[left,right,top],48);
  assert.ok(moved&&(moved.y+rect.top+24+4<=right.top||moved.x+rect.left+24+4<=right.left));
  assert.equal(placeNpcPrompt({x:-500,y:-500},rect,[left,right,top],48),null);
  assert.equal(placeNpcPrompt({x:440,y:200},rect,[{left:0,top:0,width:1000,height:1000}],48),null);
});

import {nearestTouchTarget,TOUCH_SLOP} from '../touch.js';
test('nearest touch slop picks one eligible action on edges and gaps, capped within safe view',()=>{
 const rect=(left,top,width=66,height=67)=>({left,top,width,height});
 const c=[{target:'jump',rect:rect(720,290)},{target:'sword',rect:rect(793,290)},{target:'locked',rect:rect(720,217),hidden:true},{target:'disabled',rect:rect(793,217),disabled:true}];
 const clip=rect(0,0,891,411),pick=(x,y)=>nearestTouchTarget({x,y},c,TOUCH_SLOP,clip);
 assert.equal(pick(786,325),'jump');assert.equal(pick(793,325),'sword');
 assert.equal(pick(789,325),'jump');assert.equal(pick(790,325),'sword');
 assert.equal(pick(789.5,325),'jump','stable tie');
 assert.equal(pick(710,325),'jump');assert.equal(pick(709,325),null);
 assert.equal(pick(745,240),null,'locked target ignored');assert.equal(pick(820,240),null,'disabled target ignored');
 assert.equal(pick(450,200),null,'gameplay center never captured');assert.equal(pick(900,325),null,'outside safe rectangle');
});

test('actual touch installer catches near misses, preserves independent capture, ignores direct and hidden actions',()=>{
 class El{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.attrs={};this.dataset={};this.hidden=false;this.classList={add(){},toggle(){}};}
  setAttribute(k,v){this.attrs[k]=v;}append(...nodes){for(const n of nodes){this.children.push(n);if(typeof n==='object')n.parentNode=this;}}
  appendChild(n){this.append(n);return n;}addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
  setPointerCapture(id){this.captured=id;}getBoundingClientRect(){return this.rect;}
  fire(k,e={}){let prevented=false;const event={pointerId:1,button:0,pointerType:'touch',target:this,preventDefault(){prevented=true;},get defaultPrevented(){return prevented;},...e};for(const fn of this.listeners[k]??[])fn(event);return event;}
 }
 const old=globalThis.document,doc=new El('document');doc.createElement=t=>new El(t);doc.createTextNode=t=>t;doc.body=new El('body');doc.documentElement=new El('html');globalThis.document=doc;
 try{
  const input=new ActionInput(),mux=new InputSources(()=>input);
  const touch=installTouchControls({force:true,setSource:(id,a)=>mux.set(id,a),releaseSource:id=>mux.release(id),pause(){}});
  touch.root.rect={left:0,top:0,width:891,height:411};
  const find=key=>touch.root.children.flatMap(c=>c.children).find(c=>c.dataset.action===key);
  const left=find('joystick'),attack=find('attack'),jump=find('jump'),dash=find('dash');
  const rect=(left,top)=>({left,top,width:66,height:67});
  left.rect={left:20,top:285,width:124,height:124};jump.rect=rect(720,300);attack.rect=rect(793,300);dash.rect=rect(650,227);
  const world=new El('svg');
  doc.fire('pointerdown',{pointerId:7,target:world,clientX:13,clientY:347});
  assert.equal(input.isPressed('move_left'),true);assert.equal(left.captured,7);
  doc.fire('lostpointercapture',{pointerId:7,target:world});assert.equal(input.isPressed('move_left'),true,'old stage implicit capture loss is not the button losing ownership');
  doc.fire('pointerdown',{pointerId:8,target:world,clientX:789,clientY:332});
  assert.equal(input.isPressed('jump'),true);assert.equal(jump.captured,8);
  // Same physical event bubbling after a direct press cannot reroute/retrigger.
  const direct=attack.fire('pointerdown',{pointerId:9,target:attack,clientX:820,clientY:330});
  doc.fire('pointerdown',direct);assert.equal(input.isPressed('attack'),true);
  doc.fire('pointerdown',{pointerId:10,target:world,clientX:655,clientY:230});assert.equal(input.isPressed('temporal_dash'),false);
  doc.fire('pointerdown',{pointerId:11,target:world,clientX:450,clientY:200});assert.equal(mux.sources.size,3);
  doc.fire('pointermove',{pointerId:7,target:world,clientX:820,clientY:347});assert.equal(input.isPressed('move_right'),true);assert.equal(input.isPressed('move_left'),false);assert.equal(input.isPressed('slide'),false);
  doc.fire('pointercancel',{pointerId:8});assert.equal(input.isPressed('jump'),false);assert.equal(input.isPressed('attack'),true);
  touch.setEnabled(false);assert.equal(mux.sources.size,0);
  doc.fire('pointerdown',{pointerId:12,target:world,clientX:13,clientY:347});assert.equal(mux.sources.size,0,'menu/rotation disabled');
  touch.setEnabled(true);
  doc.fire('pointerdown',{pointerId:13,target:world,clientX:13,clientY:347,pointerType:'mouse'});assert.equal(mux.sources.size,0);
  const modalButton=new El('button');doc.fire('pointerdown',{pointerId:14,target:modalButton,clientX:13,clientY:347});assert.equal(mux.sources.size,0);
  // Nearby deliberate menu/context/ending actions remain protected from
  // an adjacent sword/jump slop region even on a dense short landscape.
  touch.root.children[2].rect={left:793,top:248,width:90,height:46};
  doc.fire('pointerdown',{pointerId:15,target:world,clientX:820,clientY:297});assert.equal(mux.sources.size,0);
  touch.setContinue(true);const clock=find('continue');clock.rect={left:720,top:233,width:66,height:66};
  doc.fire('pointerdown',{pointerId:16,target:world,clientX:750,clientY:299});assert.equal(mux.sources.size,0,'visible Continue protected');
 }finally{globalThis.document=old;}
});
