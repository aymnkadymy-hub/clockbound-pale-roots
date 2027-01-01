import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {CryptsScene} from '../game/scene_crypts.js';
import {MetropolisScene} from '../game/scene_metropolis.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {LibraryScene} from '../game/scene_library.js';
import {RiverScene} from '../game/scene_river.js';
import {ClockworksStoryScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {ENEMY_TUNING,tunedHealth} from '../game/difficulty.js';
import {enemyIds} from '../game/checkpoint_state.js';
import {snapshot,restore,encode,decode} from '../game/save.js';
const scenes=[CradleScene,CryptsScene,MetropolisScene,TheatreScene,GardenScene,LibraryScene,RiverScene,ClockworksStoryScene,MirrorScene];
test('both existing authored Glass Hounds, and only that type, have half their former maximum and initial HP',()=>{
 let count=0;
 for(const C of scenes){
  const s=new C();for(const [i,e] of s.enemies.entries()){
   if(e.type!=='hound')continue;
   count++;assert.equal(s.data.id,'metropolis');assert.equal(s.data.enemies[i].health,4);
   assert.equal(e.healthMax,4);assert.equal(e.health,4);assert.equal(e.chargeSpeed,360);assert.equal(e.returnSpeed,96);
   assert.equal(e.hearing,416);assert.equal(e.biteReach,48);assert.equal(e.superArmor,true);assert.equal(e.form.max,3);
   e.health=1;e.resetEnemy();assert.equal(e.health,4);
  }
 }
 assert.equal(count,2);assert.equal(tunedHealth('hound',4),4);
 assert.equal(ENEMY_TUNING.hound.speed,1.2);assert.equal(ENEMY_TUNING.hound.sight,1.3);
 assert.equal(tunedHealth('husk',3),6);assert.equal(tunedHealth('aristocrat',5),9);assert.equal(tunedHealth('weaver',3),6);
});
test('a saved defeated hound remains defeated while a later-killed hound resets to 4 HP',()=>{
 const s=new MetropolisScene(),cp=s.checkpoints[0],[a,b]=s.enemies.filter(e=>e.type==='hound'),p=s.player;
 a.health=1;a.receiveHit(1,[a.x-40,a.y]);assert.equal(a.health,0);
 p.setPosition(cp.x,cp.y-26);p.body.onFloor=true;assert.ok(s.interactWith(cp));
 assert.ok(s.checkpointState.defeated.includes(enemyIds(s).get(a)));
 const saved=decode(encode(snapshot(s)));b.health=1;b.receiveHit(1,[b.x-40,b.y]);assert.equal(b.health,0);
 s.restoreAtAnchor();assert.equal(a.health,0);assert.equal(b.health,4);
 const copy=new MetropolisScene();restore(copy,saved);const [c,d]=copy.enemies.filter(e=>e.type==='hound');
 assert.equal(c.health,0);assert.equal(d.health,4);assert.equal(c.healthMax,4);
});

import {Solid} from '../../engine/core/physics.js';
test('actual sword input recoils both hounds away from either side, recovers, and cannot indefinitely refresh recoil',()=>{
 for(const dir of [-1,1]){
  const s=new MetropolisScene(),h=s.enemies.filter(e=>e.type==='hound')[dir===1?0:1],p=s.player;
  s.enemies.forEach(e=>e.aiEnabled=false);s.frames(5);
  p.setPosition(h.x-dir*39,h.y-8);p.facing=dir;s.frames(4);
  const x=h.x,before=h.health;
  s.input.press('attack');for(let i=0;i<30&&h.health===before;i++)s.frames(1);s.input.release('attack');
  assert.equal(before-h.health,.5);assert.equal(h.state,'hurt');
  assert.ok(dir*h.body.vx>0);const remaining=h._hurtRemaining;
  assert.equal(h.onPlayerBladeHit([p.x,p.y]),false);assert.equal(h._hurtRemaining,remaining);
  s.frames(14);assert.ok((h.x-x)*dir>20&&(h.x-x)*dir<60);
  s.frames(7);assert.notEqual(h.state,'hurt');h.aiEnabled=true;
  s.noise(p.x,p.y,1);s.frames(12);assert.ok(['charge','bite','listen'].includes(h.state));
  s.frames(40);assert.equal(h._bladeRecoilCooldown,0);
 }
});
test('hound sword recoil respects solid wall and Chant is not given recoil',()=>{
 const s=new MetropolisScene(),h=s.enemies.find(e=>e.type==='hound'),p=s.player;
 s.enemies.forEach(e=>e.aiEnabled=false);s.frames(6);
 const x=h.x;s.world.addSolid(new Solid(x+44,h.y,10,150));
 p.setPosition(x-39,h.y-8);p.facing=1;s.frames(4);
 s.input.press('attack');s.frames(20);s.input.release('attack');
 assert.ok(h.x<=x+9+1e-7&&h.x>=x);assert.equal(h.health,3.5);
 h.resetEnemy();assert.equal(h.receiveHit(.5,[h.x-40,h.y],'chant'),true);
 assert.equal(h.state,'sleep');assert.equal(h._bladeRecoilCooldown,0);
});
