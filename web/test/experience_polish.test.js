import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {installTouchControls} from '../touch.js';
import {InputSources} from '../input_sources.js';
import {CradleScene} from '../game/scene_cradle.js';
import {CryptsScene} from '../game/scene_crypts.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
import {AudioDirector} from '../audio/director.js';
import {FakeContext} from './title_audio_fixture.js';
const hero=(s)=>{s.enemies.forEach(e=>e.aiEnabled=false);s.frames(6);return s.player;};
const front=(p)=>[p.x+p.facing*40,p.y];
test('held Guard reports real unavailable state through sword commitment and becomes active without a new pointer edge',()=>{
 class El{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.attrs={};this.dataset={};this.style={setProperty:(k,v)=>this.style[k]=v};this.classList={add(){},toggle(){}};}
  setAttribute(k,v){this.attrs[k]=v;}append(...nodes){for(const n of nodes){this.children.push(n);if(typeof n==='object')n.parentNode=this;}}appendChild(n){this.append(n);return n;}addEventListener(k,f){(this.listeners[k]??=[]).push(f);}setPointerCapture(){}fire(k,id){const e={pointerId:id,button:0,pointerType:'touch',target:this,preventDefault(){}};for(const f of this.listeners[k]??[])f(e);}}
 const old=globalThis.document,doc=new El('document');doc.createElement=t=>new El(t);doc.createTextNode=t=>t;doc.body=new El('body');doc.documentElement=new El('html');globalThis.document=doc;
 try{
  const s=new CradleScene(),p=hero(s),mux=new InputSources(()=>s.input);
  const touch=installTouchControls({force:true,setSource:(id,a)=>mux.set(id,a),releaseSource:id=>mux.release(id),pause(){}});
  const find=key=>touch.root.children.flatMap(c=>c.children).find(c=>c.dataset.action===key),g=find('guard'),blade=find('attack'),dash=find('dash');
  blade.fire('pointerdown',1);s.frames(1);blade.fire('pointerup',1);g.fire('pointerdown',2);
  let inactive=0;for(let i=0;i<35;i++){s.frames(1);touch.updateCombatStatus(p);assert.equal(s.input.isPressed('guard'),true);assert.equal(s.input.isPressed('down'),true);assert.equal(mux.sources.size,1);
   if(!p.isGuarding){assert.equal(g.dataset.combatState,'queued');inactive++;}
   else {assert.equal(g.dataset.combatState,'active');break;}}
  assert.equal(inactive,13);assert.equal(g.attrs['aria-label'],'Guard: active');
  g.fire('pointerup',2);touch.updateCombatStatus(p);assert.equal(g.dataset.combatState,'idle');assert.equal(mux.sources.size,0);
  p.abilities.dash=true;touch.update(p.abilities);p.dashCooldownRemaining=p.dashCooldown/2;touch.updateCombatStatus(p);
  assert.equal(dash.dataset.combatState,'cooldown');assert.equal(dash.style['--dash-charge'],'50%');
  p.silkRemaining=1;touch.updateCombatStatus(p);assert.equal(dash.dataset.combatState,'silked');assert.notEqual(dash.disabled,true);
  dash.fire('pointerdown',3);assert.equal(s.input.isPressed('temporal_dash'),true);dash.fire('pointerup',3);
  s.input.press('jump');s.frames(3);g.fire('pointerdown',4);s.frames(1);touch.updateCombatStatus(p);assert.equal(g.dataset.combatState,'queued');
  touch.clear();assert.equal(mux.sources.size,0);
 }finally{globalThis.document=old;}
});
test('actual Valerian spear tell includes the full ±40 footprint, preserves art and base on stage/dais',()=>{
 const s=new TheatreScene(),p=hero(s),b=s.boss,r=new GameRenderer(new MiniDocument(),s);
 p.setPosition(b.triggerX+40,b.floorTop-26);s.frames(3);assert.ok(b.active);
 for(let i=0;i<120&&!b.spears.length;i++)s.frames(1);
 assert.ok(b.spears.length);const sp=b.spears[0];assert.ok(sp.t<b.telegraph);
 assert.match(r.effectsMarkup(),/data-spear-danger="true"><rect x="-40" y="-7" width="80"/);
 assert.match(r.effectsMarkup(),new RegExp(`translate\\(${sp.x},${sp.base}\\)`));
 sp.t=b.telegraph+.01; // isolate this real spear's post-tell renderer state
 b.spears=[sp];assert.doesNotMatch(r.effectsMarkup(),/data-spear-danger/);
 sp.t=.1;sp.base=b.daisTop;assert.match(r.effectsMarkup(),new RegExp(`translate\\(${sp.x},${b.daisTop}\\)`));
 assert.equal(b.telegraph,.45);
});
test('actual player guard, broken, hurt feedback is distinct, no fake guard for Vessel defense/evade; recovery mark expires and resets',()=>{
 const s=new CradleScene(),p=hero(s),r=new GameRenderer(new MiniDocument(),s);
 s.input.press('guard');s.frames(1);p.receiveDamage(1,front(p));assert.match(r.combatMarkup(),/data-combat-feedback="perfect"/);
 s.frames(16);p.receiveDamage(1,front(p));assert.match(r.combatMarkup(),/data-combat-feedback="block"/);
 p.receiveDamage(1,front(p),'guardbreak');assert.match(r.combatMarkup(),/data-combat-feedback="broken"/);
 s.input.release('guard');s.frames(1);p.receiveDamage(1,front(p));assert.match(r.combatMarkup(),/data-combat-feedback="hurt"/);
 s.frames(20);assert.equal(r.combatMarkup(),'');
 // Other/boss-origin block event is not a player success.
 s.events.emit('effect','perfectblock',[p.x,p.y],1);assert.equal(r.combatMarkup(),'');
 const c=new CryptsScene(),q=hero(c),rr=new GameRenderer(new MiniDocument(),c);
 q.setPosition(c.boss.triggerX+40,c.boss.floorTop-26);c.frames(3);q.health=4;
 c.boss.health=c.boss.healthMax*.75;c.boss.emit('damaged',c.boss.health);
 assert.equal(q.health,5);assert.match(rr.vitalityMarkup(),/\+1 HP/);
 c.boss.health=c.boss.healthMax*.5;c.boss.emit('damaged',c.boss.health);
 assert.match(rr.vitalityMarkup(),/\+1 HP/);assert.doesNotMatch(rr.vitalityMarkup(),/\+2 HP/);
 q.respawn();assert.equal(rr.vitalityMarkup(),'');
 rr.disposePresentation();c.signals.emit('boss_milestone_heal',2);assert.equal(rr.vitalityMarkup(),'');
});
test('actual accepted combat audio routes one unique cue, no activation/mute/stale fake feedback',()=>{
 mock.timers.enable({apis:['setTimeout']});const old=globalThis.AudioContext;globalThis.AudioContext=FakeContext;
 try{
  const a=new AudioDirector(),s=new CradleScene(),p=hero(s);a.attach(s);a.start();const ctx=a.ctx;
  const count=()=>ctx.sources.length;let n=count();
  s.input.press('guard');s.frames(1);p.receiveDamage(1,front(p));assert.equal(count(),n,'no new cue without activation');
  a.userActivated=true;ctx.now=.2;p.receiveDamage(1,front(p));assert.equal(count(),++n);assert.equal(ctx.sources.at(-1).buffer,a.buffers.get('guard_perfect'));
  s.frames(16);ctx.now=.5;p.receiveDamage(1,front(p));assert.equal(count(),++n);assert.equal(ctx.sources.at(-1).buffer,a.buffers.get('guard_block'));
  ctx.now=.8;p.receiveDamage(1,front(p),'guardbreak');assert.equal(count(),++n);assert.equal(ctx.sources.at(-1).buffer,a.buffers.get('guard_broken'));
  s.input.release('guard');s.frames(1);ctx.now=1.1;p.receiveDamage(1,front(p));assert.equal(count(),++n);assert.equal(ctx.sources.at(-1).buffer,a.buffers.get('hurt'));
  // Redundant Vessel impact acoustic echo is suppressed, and its own shield
  // still plays original generic parry, not a successful player shield cue.
  ctx.now=1.2;s.events.emit('effect','enemy_hit',[p.x,p.y],1,{presentation:'vessel-impact-echo'});assert.equal(count(),n);
  ctx.now=1.3;s.events.emit('effect','perfectblock',[p.x,p.y],1);assert.equal(count(),++n);assert.equal(ctx.sources.at(-1).buffer,a.buffers.get('parry'));
  const c=new CryptsScene(),q=hero(c);a.attach(c);n=count();q.setPosition(c.boss.triggerX+40,c.boss.floorTop-26);c.frames(3);n=count();
  q.health=4;ctx.now=2;c.boss.health=c.boss.healthMax*.75;c.boss.emit('damaged',c.boss.health);
  assert.equal(count(),++n);assert.equal(ctx.sources.at(-1).buffer,a.buffers.get('vitality'));
  ctx.now=2.2;c.boss.health=c.boss.healthMax*.5;c.boss.emit('damaged',c.boss.health);assert.equal(count(),n,'no sound for capped no-heal');
  s.events.emit('effect','block',[p.x,p.y],1,{source:'player'});assert.equal(count(),n,'detached scene');
  a.toggle();q.health=4;ctx.now=3;c.boss.health=c.boss.healthMax*.25;c.boss.emit('damaged',c.boss.health);assert.equal(count(),n,'muted');
  a.stop();
 }finally{globalThis.AudioContext=old;mock.timers.reset();}
});

test('actual Vessel hit resolutions and projectile guard are attributed only to the player, no redundant echo',()=>{
 const audio=new AudioDirector(),s=new MirrorScene(),p=hero(s),b=s.boss,r=new GameRenderer(new MiniDocument(),s);
 p.setPosition(b.triggerX+40,b.floorTop-26);s.frames(3);
 // A controlled near-blade collision fixture inside the intact arena.
 p.setPosition(2310,674);b.setPosition(2360,674);p.body.onFloor=true;p.facing=1;
 const cues=[];audio.ctx={state:'running'};audio.userActivated=true;audio.play=(name)=>cues.push(name);audio.attach(s);
 p._dodgeRemaining=.2;b._hitIds.clear();b._queryBlade(p.x,p.y,0);
 assert.equal(p.health,p.healthMax);assert.deepEqual(cues,['dash']);assert.equal(r.combatMarkup(),'');cues.length=0;
 p._dodgeRemaining=0;s.input.press('guard');s.frames(1);b._hitIds.clear();b._queryBlade(p.x,p.y,0);
 assert.deepEqual(cues,['guard_perfect']);assert.match(r.combatMarkup(),/data-combat-feedback="perfect"/);
 p.respawn(); // clears renderer presentation, not boss defense
 p.setPosition(2310,674);p.body.onFloor=true;
 cues.length=0;b.active=true;b.mode='fight';b.health=b.healthMax;b.input.releaseAll();b.input.press('guard');b.facing=-1;
 b.body.onFloor=true;b._attackVisualRemaining=0;b._guardHeld=0;b._dodgeRemaining=0;
 const oldBlocks=b.blocks;b.receiveHit(.5,[b.x-40,b.y]);assert.equal(b.blocks,oldBlocks+1);assert.deepEqual(cues,['parry']);assert.equal(r.combatMarkup(),'');
 audio.detach();r.disposePresentation();
 const c=new CradleScene(),q=hero(c),rr=new GameRenderer(new MiniDocument(),c);
 audio.attach(c);cues.length=0;c.input.press('guard');c.frames(1);q.facing=1;
 c.projectiles.push({kind:'silk',x:q.x+25,y:q.y,vx:-20,vy:0,gravity:0,life:1,radius:8,damage:1});
 c._stepProjectiles(c.dt);assert.equal(q.health,q.healthMax);
 assert.deepEqual(cues,['guard_block']);assert.match(rr.combatMarkup(),/data-combat-feedback="block"/);
 audio.detach();rr.disposePresentation();
});
test('reduced-motion combat and healing marks stay static, do not change simulation effects or geometry',()=>{
 const s=new CradleScene(),p=hero(s),r=new GameRenderer(new MiniDocument(),s);r.reducedMotion=true;
 s.input.press('guard');s.frames(1);p.receiveDamage(1,front(p));
 const fixed=r.combatMarkup(),before=s.checksum();assert.match(fixed,/scale\(1,1\)/);
 r.render();r.render();assert.equal(s.checksum(),before);
 s.frames(3);assert.equal(r.combatMarkup(),fixed);s.frames(12);assert.equal(r.combatMarkup(),'');
});
