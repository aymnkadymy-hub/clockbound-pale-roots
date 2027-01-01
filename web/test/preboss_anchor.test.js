import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CryptsScene} from '../game/scene_crypts.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {ClockworksStoryScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {snapshot,restore,encode,decode} from '../game/save.js';
import {healRemaining} from '../game/checkpoint_state.js';
const cases=[
 [CryptsScene,'BellCourtAnchor',2950,560],
 [TheatreScene,'FoyerAnchor',80,700],
 [GardenScene,'TerraceAnchor',2160,600],
 [ClockworksStoryScene,'ObservatoryThresholdAnchor',4830,425],
 [MirrorScene,'ThresholdAnchor',1000,700]
];
const tap=(s,key)=>{s.input.press(key);s.frames(1);s.input.release(key);s.frames(1);};
function approach(s,cp,start,ground){
 const p=s.player;p.setPosition(start,ground-26);p.body.vx=0;p.body.vy=0;s.frames(4);
 s.input.press('move_right');
 for(let i=0;i<120&&Math.abs(p.x-cp.x)>20;i++)s.frames(1);
 s.input.release('move_right');s.frames(12);
 assert.ok(Math.abs(p.x-cp.x)<86&&p.isOnFloor(),s.data.id+' reachable checkpoint');
 assert.ok(!s.boss.active&&!s.arenaSeal.closed,s.data.id+' before boss');
}
function enter(s){
 const p=s.player;s.input.press('move_right');
 let jumped=false;
 for(let i=0;i<300&&!s.arenaSeal.closed;i++){
  // The Clockmaker's authored entrance has a 75px upward step.
  if(s.data.id==='clockworks'&&!jumped&&p.x>=5100&&p.isOnFloor()){s.input.press('jump');jumped=true;}
  s.frames(1);
  if(jumped&&p.body.vy>0)s.input.release('jump');
 }
 s.input.release('move_right');s.input.release('jump');
 assert.ok(s.boss.active&&s.arenaSeal.closed,s.data.id+' reachable sealed fight');
}
test('all five preboss checkpoints reachable via ordinary input, save, two heals, death full HP, then re-enter',()=>{
 for(const [Ctor,name,start,ground] of cases){
  const s=new Ctor(),p=s.player;s.enemies.forEach(e=>e.aiEnabled=false);
  const cp=s.checkpoints.find(q=>q.name===name);assert.ok(cp,s.data.id);
  assert.ok(s.arenaSeal.left-cp.x>=100&&s.arenaSeal.left-cp.x<=300);
  const support=s.data.terrain.find(q=>q.y-q.h/2===cp.y&&q.x-q.w/2<=cp.x-60-14&&q.x+q.w/2>=cp.x+14);
  assert.ok(support,s.data.id+' stable respawn platform');
  approach(s,cp,start,ground);
  tap(s,'interact');assert.equal(s.activeCheckpoint,cp);assert.equal(healRemaining(s,cp),2);
  p.health=p.healthMax-1;tap(s,'interact');assert.equal(healRemaining(s,cp),1);assert.equal(p.health,p.healthMax);
  p.health=1;tap(s,'interact');assert.equal(healRemaining(s,cp),0);assert.equal(p.health,p.healthMax);
  p.health=2;tap(s,'interact');assert.equal(p.health,2);assert.equal(s.checkpointState.health,2);
  const saved=decode(encode(snapshot(s))), copy=new Ctor();restore(copy,saved);
  assert.equal(copy.activeCheckpoint.name,name);assert.equal(copy.player.health,2);assert.equal(healRemaining(copy,copy.activeCheckpoint),0);
  enter(s);p.body.cx=s.arenaSeal.bounds(p)[0];p.body.cy=cp.y-26;p.body.onFloor=true;
  assert.equal(s.interactWith(cp),false,s.data.id+' cannot use clock from inside seal');
  p.invulnerabilityRemaining=0;p.receiveDamage(p.health,[p.x-30,p.y]);
  for(let i=0;i<100&&p.health===0;i++)s.frames(1);
  assert.equal(p.health,p.healthMax);assert.ok(!s.arenaSeal.closed&&!s.boss.active);assert.equal(healRemaining(s,cp),2);
  assert.ok(Math.abs(p.x-(cp.x-60))<2,s.data.id+' checkpoint respawn');
  enter(s);
 }
});
test('legacy pre-existing anchors still restore by stable name and unchanged IDs',()=>{
 for(const [Ctor,name] of cases){
  const s=new Ctor(),cp=s.checkpoints[0];const save=snapshot(s);save.checkpoint=cp.name;save.v=2;delete save.checkpointState;
  const copy=new Ctor();assert.ok(restore(copy,save));assert.equal(copy.activeCheckpoint.name,cp.name);
 }
});
