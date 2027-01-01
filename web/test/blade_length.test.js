import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {MainScene} from '../game/scene_main.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {SWING} from '../game/player.js';
import {Body,LAYER} from '../../engine/core/physics.js';
import {heroParts5} from '../../svg/src/hero5.js';
import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`);
test('actual story renderer extends intrinsic 34.5px blade by exactly 10%, not the hilt, arm or Vessel',()=>{
 const p=new CradleScene().player;
 near(p.bladeExtension,3.45);near(p.attackShapeHeight,41.45);
 const pose={state:'attack',weaponAngle:0,wrist:[12,0],sweep:true};
 const original=heroParts5(pose),extended=heroParts5({...pose,bladeLengthScale:p.bladeLengthScale});
 assert.equal(original.arm,extended.arm);assert.equal(original.mask,extended.mask);
 assert.match(extended.weapon,/translate\(5.5 0\) scale\(1.1 1\) translate\(-5.5 0\)/);
 assert.doesNotMatch(original.weapon,/data-extended-blade/);
 assert.ok(original.weapon.includes('40,0'));
 const s=new CradleScene(),r=new GameRenderer(new MiniDocument(),s);
 assert.match(r.heroFrame().html,/data-extended-blade="true"/);
 for(const q of [new MainScene().player,new MirrorScene().boss]){
  assert.equal(q.bladeLengthScale,1);assert.equal(q.bladeExtension,0);assert.equal(q.attackShapeHeight,38);
 }
});
test('actual blade sweep extends only its distal endpoint by 3.45px on all eight variants',()=>{
 for(const variant of Object.values(SWING)){
  const s=new CradleScene(),p=s.player;p._startSwing(variant);
  p._previousAttackElapsed=p._swingWindup;p.attackElapsed=p._swingWindup+p._swingActive*.25;
  let a,b,log=[];s.world.capsuleOverlaps=(...args)=>{log.push(args.slice(0,5));return[];};
  p._checkAttackHits();a=log;log=[];
  p.attackShapeHeight=38;p.bladeExtension=0;p._checkAttackHits();b=log;
  assert.equal(a.length,b.length);assert.ok(a.length>0);
  for(let k=0;k<a.length;k++){
   near(a[k][0],b[k][0]);near(a[k][1],b[k][1]);near(Math.hypot(a[k][2]-b[k][2],a[k][3]-b[k][3]),3.45);near(a[k][4],b[k][4]);
  }
 }
});
test('actual target just beyond former tip is hit for unchanged ordinary damage',()=>{
 for(const extended of [false,true]){
  const s=new CradleScene(),p=s.player;s.enemies.forEach(e=>e.aiEnabled=false);
  const x=p.x+42,y=p.y-100;
  const owner={groups:new Set(['attack_targets','enemies']),health:2,receiveHit(d){this.health-=d;return true;}};
  s.world.addBody(new Body(x,y,1,1,{layer:LAYER.TARGETS,mask:0,owner}));
  p.setPosition(p.x,y);p._startSwing(SWING.LIGHT_A);
  if(!extended){p.attackShapeHeight=38;p.bladeExtension=0;}
  // Existing capsule tip including radius is 40 from wrist.  New tip 43.45.
  p._queryBlade(p.x+21+p.bladeExtension/2,y,0);
  near(owner.health,extended?1.5:2);
 }
});
