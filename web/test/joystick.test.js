import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installTouchControls, joystickPosition, nearestTouchTarget, TOUCH_SLOP } from '../touch.js';
import { InputSources } from '../input_sources.js';
import { ActionInput } from '../../engine/core/input.js';
import { CryptsScene } from '../game/scene_crypts.js';

const rect={left:20,top:250,width:136,height:136};
const point=(x,y)=>({x:rect.left+rect.width/2+x*68,y:rect.top+rect.height/2+y*68});
class Element{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.events={};this.dataset={};this.hidden=false;this.attrs={};this.properties={};this.classList={add(){},toggle:(k,v)=>{this[k]=v;}};this.style={setProperty:(k,v)=>{this.properties[k]=v;}};}
  setAttribute(k,v){this.attrs[k]=v;}
  append(...nodes){this.children.push(...nodes);}
  appendChild(n){this.append(n);return n;}
  addEventListener(k,fn){(this.events[k]??=[]).push(fn);}
  fire(k,params={}){const e={target:this,pointerId:1,button:0,pointerType:'touch',preventDefault(){this.defaultPrevented=true;},...params};for(const fn of this.events[k]??[])fn(e);return e;}
  getBoundingClientRect(){return this.rect;}
  setPointerCapture(id){this.captured=id;}
  hasPointerCapture(id){return this.captured===id;}
  releasePointerCapture(id){if(this.captured===id)this.captured=null;}
}
function fixture(input,fn){
  const oldDoc=globalThis.document,oldWin=globalThis.window;
  const doc=new Element('document'),win=new Element('window');
  doc.createElement=t=>new Element(t);doc.body=new Element('body');doc.documentElement=new Element('html');
  globalThis.document=doc;globalThis.window=win;
  try{
    const sources=new InputSources(()=>input);
    const touch=installTouchControls({force:true,setSource:(id,a)=>sources.set(id,a),releaseSource:id=>sources.release(id),pause(){}});
    touch.root.rect={left:0,top:0,width:891,height:411};
    const find=key=>touch.root.children.flatMap(c=>c.children).find(n=>n.dataset.action===key);
    const stick=find('joystick');stick.rect=rect;
    function fire(type,x,y,pointerId=1,target=stick){const p=point(x,y);return target.fire(type,{pointerId,clientX:p.x,clientY:p.y});}
    return fn({touch,stick,find,fire,doc,win,sources});
  }finally{globalThis.document=oldDoc;globalThis.window=oldWin;}
}

test('joystick has a dead zone, separate horizontal hysteresis and upward rearm, diagonal and circular slop',()=>{
  const sample=(x,y,prev)=>joystickPosition(point(x,y),rect,prev);
  let s=sample(.29,-.54);assert.deepEqual(s.actions,[]);
  s=sample(.31,-.56,s);assert.deepEqual(s.actions,['move_right','jump']);
  s=sample(.20,-.35,s);assert.deepEqual(s.actions,['move_right','jump','walk']);
  s=sample(.17,-.29,s);assert.deepEqual(s.actions,[]);
  s=sample(-.45,-.56,s);assert.deepEqual(s.actions,['move_left','jump']);
  s=sample(0,.9,s);assert.deepEqual(s.actions,[],'down does not slide, guard or jump');
  const pick=(x,y)=>nearestTouchTarget(point(x,y),[{target:'stick',rect,shape:'circle'}],TOUCH_SLOP);
  assert.equal(pick(-1.1,0),'stick');assert.equal(pick(-1.16,0),null);
  assert.equal(pick(.95,.95),null,'square corners are not circular targets');
});

test('one captured stick pointer, diagonal motion, distinct jump edges, right-hand chords and cancellation',()=>{
  const input=new ActionInput();
  fixture(input,({touch,stick,find,fire,doc,win,sources})=>{
    const sword=find('attack'),rightJump=find('jump'),guard=find('guard');
    assert.equal(fire('pointerdown',0,0).defaultPrevented,true);assert.equal(stick.captured,1);
    fire('pointermove',-.8,-.8,2);assert.deepEqual(input.frame().d,[]);
    fire('pointerdown',-.8,-.8,2);assert.equal(stick.captured,1);
    fire('pointermove',.65,-.65);assert.deepEqual(input.frame().d,['jump','move_right']);assert.equal(input.justPressed('jump'),true);
    sword.fire('pointerdown',{pointerId:3});guard.fire('pointerdown',{pointerId:4});
    assert.deepEqual(input.frame().d,['attack','down','guard','jump','move_right']);
    input.endTick();
    for(let i=0;i<180;i++){fire('pointermove',.52,-.52);assert.equal(input.justPressed('jump'),false);input.endTick();}
    fire('pointermove',.5,-.25);assert.equal(input.justReleased('jump'),true);assert.equal(input.isPressed('move_right'),true);
    input.endTick();fire('pointermove',.65,-.65);assert.equal(input.justPressed('jump'),true);
    rightJump.fire('pointerdown',{pointerId:5});input.endTick();
    fire('pointermove',0,0);assert.equal(input.isPressed('jump'),true);assert.equal(input.justReleased('jump'),false,'right Jump independently owns its action');
    rightJump.fire('pointerup',{pointerId:5});assert.equal(input.isPressed('jump'),false);
    fire('pointermove',-.65,-.65);assert.equal(input.isPressed('move_left'),true);
    doc.fire('pointercancel',{pointerId:1});assert.deepEqual(input.frame().d,['attack','down','guard']);assert.equal(stick.captured,null);
    assert.equal(stick.properties['--stick-x'],'0%');assert.equal(stick.properties['--stick-y'],'0%');
    fire('pointermove',.65,-.65);assert.equal(input.isPressed('move_right'),false);
    fire('pointerdown',.65,-.65,6);touch.setEnabled(false);assert.equal(sources.sources.size,0);
    touch.setEnabled(true);fire('pointermove',.65,-.65,6);assert.equal(input.isPressed('jump'),false);
    fire('pointerdown',.65,-.65,7);win.fire('orientationchange');assert.equal(sources.sources.size,0);
    fire('pointerdown',.65,-.65,8);stick.fire('lostpointercapture',{pointerId:8});assert.equal(sources.sources.size,0);
    fire('pointerdown',.65,-.65,9);guard.fire('pointerdown',{pointerId:10});win.fire('resize');assert.deepEqual(input.frame().d,['down','guard']);guard.fire('pointerup',{pointerId:10});
  });
});

function settled(){
  const scene=new CryptsScene();
  for(const e of scene.enemies){e.aiEnabled=false;e.findPlayer=()=>null;}
  scene.player.setPosition(500,774);scene.player.body.vx=0;scene.player.body.vy=0;scene.frames(3);
  assert.equal(scene.player.isOnFloor(),true);return scene;
}
test('actual deterministic story movement and jumping equal the original action input, with one earned air jump only after rearm',()=>{
  const scene=settled(),reference=settled();let jumps=0,airJumps=0;
  scene.player.abilities.airJump=true;reference.player.abilities.airJump=true;
  scene.player.on('effect',kind=>{if(kind==='jump')jumps++;if(kind==='air_jump')airJumps++;});
  fixture(scene.input,({fire})=>{
    fire('pointerdown',.7,-.7);
    reference.input.press('move_right');reference.input.press('jump');
    for(let i=0;i<9;i++){scene.tick();reference.tick();assert.equal(scene.checksum(),reference.checksum());}
    assert.equal(jumps,1);assert.equal(airJumps,0);assert.ok(scene.player.body.vx>0);assert.ok(scene.player.body.vy<0);
    fire('pointermove',0,0);reference.input.release('move_right');reference.input.release('jump');
    scene.tick();reference.tick();assert.equal(scene.checksum(),reference.checksum());
    fire('pointermove',0,-.9);reference.input.press('jump');
    for(let i=0;i<200;i++){scene.tick();reference.tick();assert.equal(scene.checksum(),reference.checksum());}
    assert.equal(jumps,1);assert.equal(airJumps,1);assert.equal(scene.player.isOnFloor(),true);
    fire('pointerup',0,-.9);reference.input.release('jump');scene.tick();reference.tick();
    assert.equal(scene.checksum(),reference.checksum());assert.equal(scene.input.isPressed('jump'),false);
  });
});

test('dead-player status clears stick and disallows new ownership until real respawn',()=>{
 const s=settled(),p=s.player;
 fixture(s.input,({touch,fire,sources})=>{
  fire('pointerdown',.65,-.65);assert.equal(s.input.isPressed('jump'),true);
  p.invulnerabilityRemaining=0;p.receiveDamage(p.health,[p.x+50,p.y]);assert.equal(p.health,0);
  touch.updateCombatStatus(p);assert.equal(sources.sources.size,0);assert.equal(s.input.isPressed('jump'),false);
  fire('pointerdown',.65,-.65,2);assert.equal(sources.sources.size,0);
  s.restoreAtAnchor();touch.updateCombatStatus(p);fire('pointerdown',.65,-.65,3);assert.equal(s.input.isPressed('jump'),true);
 });
});

test('inner tilt equals original Walk, outer tilt equals original Run; hysteresis, neutral and keyboard walk ownership',()=>{
 const s=settled(),ref=settled(),p=s.player,q=ref.player;let jumps=0;
 p.on('effect',kind=>{if(kind==='jump'||kind==='air_jump')jumps++;});
 fixture(s.input,({fire,doc,win,sources,find,touch})=>{
  const tick=(n)=>{for(let i=0;i<n;i++){s.tick();ref.tick();assert.equal(s.checksum(),ref.checksum());}};
  fire('pointerdown',.4,0);ref.input.press('move_right');ref.input.press('walk');
  assert.deepEqual(s.input.frame().d,['move_right','walk']);tick(20);assert.ok(p.body.vx>0);assert.ok(p.body.vx<=p.walkSpeed+1e-8);
  const walking=p.body.vx;
  fire('pointermove',.66,0);assert.equal(s.input.isPressed('walk'),true);tick(10);
  fire('pointermove',.9,0);ref.input.release('walk');assert.equal(s.input.isPressed('walk'),false);tick(20);
  assert.ok(p.body.vx>walking);assert.ok(Math.abs(p.body.vx-p.moveSpeed)<1e-8);
  fire('pointermove',.66,0);assert.equal(s.input.isPressed('walk'),false);tick(5);
  fire('pointermove',.52,0);ref.input.press('walk');assert.equal(s.input.isPressed('walk'),true);tick(20);
  fire('pointermove',0,0);ref.input.release('walk');ref.input.release('move_right');tick(5);assert.equal(s.input.isPressed('walk'),false);
  assert.equal(jumps,0);
  sources.set('keyboard:KeyC',['walk']);fire('pointermove',-.4,0);assert.equal(s.input.isPressed('walk'),true);
  doc.fire('pointercancel',{pointerId:1});assert.equal(s.input.isPressed('walk'),true,'keyboard Walk remains independently owned');
  assert.equal(s.input.isPressed('move_left'),false);sources.release('keyboard:KeyC');
  fire('pointerdown',.4,0,2);win.fire('resize');assert.equal(s.input.isPressed('walk'),false);
  fire('pointerdown',.4,0,3);touch.setEnabled(false);assert.equal(s.input.isPressed('walk'),false);touch.setEnabled(true);
  fire('pointerdown',.4,0,4);const blade=find('attack');blade.fire('pointerdown',{pointerId:5});fire('pointermove',.85,0,4);
  assert.equal(s.input.isPressed('attack'),true);assert.equal(s.input.isPressed('walk'),false);assert.equal(s.input.isPressed('jump'),false);
  fire('pointerup',.85,0,4);blade.fire('pointerup',{pointerId:5});
 });
});
