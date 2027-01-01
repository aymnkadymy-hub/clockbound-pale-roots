import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {CryptsScene} from '../game/scene_crypts.js';
import {MetropolisScene} from '../game/scene_metropolis.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {LibraryScene} from '../game/scene_library.js';
import {RiverScene} from '../game/scene_river.js';
import {ClockworksStoryScene,ClockworksScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {MainScene} from '../game/scene_main.js';
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`);
test('all nine original story scenes have 15% faster run and jump launch, same attacks and original parity/boss physics',()=>{
 for(const C of [CradleScene,CryptsScene,MetropolisScene,TheatreScene,GardenScene,LibraryScene,RiverScene,ClockworksStoryScene,MirrorScene]){
  const p=new C().player;
  near(p.moveSpeed,313.6*1.15);near(p.acceleration,1900*1.3*1.15);near(p.braking,2400*1.25*1.15);
  near(p.walkSpeed,110*1.15);near(p.jumpVelocity,-560*1.15);near(p.gravity,1500*1.15**2);
  near(p.wallJumpVx,330*1.15);near(p.wallJumpVy,-545*1.15);near(p.dashJumpSpeed,430*1.15);near(p.pogoBounce,-440*1.15);
  assert.equal(p.airJumpScale,.86);assert.equal(p.glideFall,95);assert.equal(p.wallSlideSpeed,140);
  assert.equal(p.attackDuration,.14);assert.equal(p.attackWindup,.05);assert.equal(p.attackRecovery,.12);assert.equal(p.attackCooldown,.38);
  assert.equal(p.swingTime,.7);assert.equal(p.damageScale,.5);assert.equal(p.bossBladeScale,1.15);assert.equal(p.hitAttackLock,.35);
  assert.equal(p.attackShapeRadius,4);assert.equal(p.attackShapeHeight,38);assert.equal(p.slideDuration,.38);assert.equal(p.slideHeight,26);assert.equal(p.slideDodge,.22);assert.equal(p.dashSpeed,820);
 }
 for(const p of [new MainScene().player,new ClockworksScene().player,new MirrorScene().boss]){
  assert.equal(p.moveSpeed,280);assert.equal(p.jumpVelocity,-560);assert.equal(p.gravity,1500);assert.equal(p.walkSpeed,110);
 }
});
test('actual Cradle input: 15% faster travel and jump arc, original nominal apex and running range',()=>{
 const s=new CradleScene(),p=s.player;s.enemies.forEach(e=>e.aiEnabled=false);
 s.frames(6);s.input.press('move_right');s.frames(20);
 near(p.body.vx,360.64,1e-6);const x=p.x,y=p.y;
 s.input.press('jump');let apex=p.y,ticks=0;
 do{s.frames(1);ticks++;apex=Math.min(apex,p.y);}while(!p.body.onFloor&&ticks<120);
 // V2.7 actual same input measured 46 ticks, 109.25px apex, 240.42667px horizontal reach.
 assert.equal(ticks,40);near(y-apex,109.25,1);near(p.x-x,240.42667,.1);
});
