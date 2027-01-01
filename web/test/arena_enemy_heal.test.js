import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CryptsScene} from '../game/scene_crypts.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {ClockworksStoryScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';

function engage(s){
  s.enemies.forEach(e=>e.aiEnabled=false);
  const p=s.player,b=s.boss;p.setPosition(b.triggerX+40,b.floorTop-p.body.hh);s.frames(3);
  assert.ok(b.active&&s.arenaSeal.closed);
}
function bladeFinish(s,e,hp=1){
  const p=s.player;p.health=hp;p.invulnerabilityRemaining=8;
  p.setPosition(e.x-36,e.y);p.facing=1;p.body.vx=p.body.vy=0;e.health=.5;
  s.input.releaseAll();s.frames(1);s.input.press('attack');
  for(let i=0;i<60&&e.health>0;i++)s.frames(1);
  s.input.releaseAll();assert.equal(e.health,0,'actual finishing blade input defeated authored enemy');
}
test('actual existing Bell-Knight arena husk lethal sword hit restores two HP exactly once per attempt',()=>{
 const s=new CryptsScene();engage(s);
 const e=s.enemies.find(e=>e.type==='husk'&&e.x>3700),p=s.player;
 assert.ok(e&&e.x>s.arenaSeal.left&&e.x<s.arenaSeal.right);
 const count=s.enemies.length,kill0=s.stats.kills;
 bladeFinish(s,e);assert.equal(p.health,3);assert.equal(s.stats.kills,kill0+1);
 assert.equal(s.enemies.length,count,'no enemy spawn/count changes');
 p.health=1;p.emit('enemy_defeated_by_player',e);assert.equal(p.health,1,'duplicate event cannot farm');
 s.restoreAtAnchor();engage(s);assert.ok(e.health>0);
 bladeFinish(s,e,p.healthMax-1);assert.equal(p.health,p.healthMax,'new attempt, capped at max');
});
test('only actual player lethal hit inside sealed active court; outside, ambient, boss and dead-player cases never heal',()=>{
 const s=new CryptsScene(),p=s.player;
 s.enemies.forEach(e=>e.aiEnabled=false);
 const outside=s.enemies[0];bladeFinish(s,outside);assert.equal(p.health,1,'before boss entry, no bonus');
 engage(s);const e=s.enemies.find(e=>e.type==='husk'&&e.x>3700);e.health=.5;
 p.health=1;e.receiveHit(10,[e.x-10,e.y]);assert.equal(e.health,0);assert.equal(p.health,1,'ambient/non-player direct damage no bonus');
 p.emit('enemy_defeated_by_player',outside);assert.equal(p.health,1,'outside authored enemy no bonus');
 s.boss.health=0;p.emit('enemy_defeated_by_player',s.boss);assert.equal(p.health,1,'boss is not an ordinary enemy');
 p.health=0;p.emit('enemy_defeated_by_player',e);assert.equal(p.health,0,'no resurrection');
 for(const C of [GardenScene,ClockworksStoryScene,MirrorScene]){
   const n=new C(),count=n.enemies.length;engage(n);
   assert.equal(n.enemies.length,count);assert.ok(n.enemies.every(e=>e.x<n.arenaSeal.left||e.x>n.arenaSeal.right),C.name+' has no existing ordinary in-court enemy');
 }
});
test('player-owned genuine chant hit can grant ordinary arena heal, not enemy projectile (controlled ability fixture)',()=>{
 const s=new TheatreScene();engage(s);const p=s.player,e=s.enemies[0];
 assert.equal(e.type,'moth');p.abilities.chant=true; // diagnostic only; no new story unlock
 p.health=1;p.invulnerabilityRemaining=8;e.health=1;
 p.setPosition(e.x-32,e.y+6);p.facing=1;s.frames(1);
 assert.equal(p.tryChant(1),true);
 for(let i=0;i<60&&e.health>0;i++)s.frames(1);
 assert.equal(e.health,0);assert.equal(p.health,3);
 // A controlled non-player-owned projectile exercising the same collision
 // path is a negative control; it is not a newly spawned game enemy/attack.
 const n=new TheatreScene();engage(n);const target=n.enemies[0],shard=n.player;
 shard.health=1;shard.invulnerabilityRemaining=8;target.health=1;
 n.projectiles.push({kind:'chant',x:target.x-20,y:target.y,vx:420,vy:0,gravity:0,life:1,radius:16,damage:2,owner:n.boss,hits:new Set()});
 for(let i=0;i<20&&target.health>0;i++)n.frames(1);
 assert.equal(target.health,0);assert.equal(shard.health,1,'non-player projectile does not grant heal');
});
