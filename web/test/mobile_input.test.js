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
    fire(k,e={}){for(const fn of this.listeners[k]??[])fn({pointerId:1,button:0,pointerType:'touch',preventDefault(){},...e});}
  }
  const old=globalThis.document;
  globalThis.document={createElement:t=>new El(t),createTextNode:t=>t,body:new El('body'),documentElement:new El('html')};
  try {
    const input=new ActionInput(),mux=new InputSources(()=>input);
    const touch=installTouchControls({force:true,setSource:(id,a)=>mux.set(id,a),releaseSource:id=>mux.release(id),pause(){},sound:()=>true});
    const find=(key)=>touch.root.children.flatMap(c=>c.children).find(c=>c.dataset.action===key);
    const left=find('left'),attack=find('attack'),guard=find('guard'),dash=find('dash');
    const slide=find('slide'),jump=find('jump'),leftGroup=touch.root.children[0],rightGroup=touch.root.children[1];
    assert.deepEqual(leftGroup.children.map(b=>b.dataset.action),['left','right']);
    assert.ok(rightGroup.children.includes(slide)&&rightGroup.children.includes(guard)&&rightGroup.children.includes(attack)&&rightGroup.children.includes(jump));
    assert.equal(find('interact').hidden,true);touch.setInteractReady(true);assert.equal(find('interact').hidden,false);touch.setInteractReady(false);assert.equal(find('interact').hidden,true);
    assert.equal(left.tagName,'BUTTON'); assert.equal(dash.hidden,true); touch.update({dash:true}); assert.equal(dash.hidden,false);
    left.fire('pointerdown',{pointerId:4});attack.fire('pointerdown',{pointerId:5});
    assert.equal(left.captured,4); assert.equal(attack.captured,5); assert.equal(left.attrs['aria-pressed'],'true');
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
    const target=clamp(h*.134,48,55),primary=clamp(h*.139,50,57),gap=clamp(h*.017,6,7),raised=clamp(h*.035,10,16);
    const safeW=w-48,safeH=h-8,block=2*target+primary+2*gap,topTarget=clamp(h*.132,48,54);
    assert.match(css,/html\.touch \.touch-left\{bottom:calc/);assert.match(css,/\.touch-left \[data-action=left\]\{grid-column:1;grid-row:1/);assert.match(css,/\.touch-left \[data-action=right\]\{grid-column:2;grid-row:1/);assert.match(css,/html\.touch \.touch-left\{left:calc/);
    const extraUp=clamp(h*.04,10,18),extraIn=clamp(h*.035,10,16);assert.ok(extraUp>=10&&extraIn>=10);
    assert.ok(raised+extraUp+target+primary+gap<safeH); const moveWidth=clamp(h*.149,53,62),moveHeight=clamp(h*.151,54,62);assert.match(css,/html\.touch \.touch-left\{--button:clamp\(53px/);assert.ok(5+extraIn+2*moveWidth+gap<safeW);assert.ok(moveWidth/target>=1.10&&moveWidth/target<=1.13);assert.ok(moveHeight>=54&&moveHeight<=62);
    assert.ok(2*target+gap+3*target+2*gap+10<safeW);
    assert.ok(block+raised+topTarget+5<safeH,'right grid does not intersect top nav');
    assert.ok(target>=48&&primary>=50&&raised>=10);
    if(h===411){assert.equal(target,55);assert.equal(primary,57);assert.equal(topTarget,54);assert.ok(raised>14);assert.ok(target/48>=1.10&&target/48<=1.15);assert.ok(primary/50>=1.10&&primary/50<=1.15);assert.ok(topTarget/48>=1.10&&topTarget/48<=1.15);}
    else{assert.equal(target,48);assert.equal(primary,50);assert.equal(topTarget,48);assert.equal(raised,10);}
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
