import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {CryptsScene} from '../game/scene_crypts.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {ClockworksStoryScene,ClockworksScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {MainScene} from '../game/scene_main.js';
import {Solid} from '../../engine/core/physics.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
function dash(s){
 const p=s.player,x=p.x;s.input.press('temporal_dash');s.frames(1);s.input.release('temporal_dash');
 let ticks=1;while(p.isDashing()&&ticks<30){s.frames(1);ticks++;}
 return {travel:Math.abs(p.x-x),ticks};
}
test('earned player Temporal Dash covers exactly 27% more distance, same duration and cooldown, locked before pickup',()=>{
 const fresh=new CradleScene();fresh.frames(6);assert.equal(fresh.player.abilities.dash,false);
 assert.equal(fresh.player.tryDash(),false);
 const s=new CryptsScene(),p=s.player,b=s.boss;s.enemies.forEach(e=>e.aiEnabled=false);
 s.frames(6);assert.equal(p.abilities.dash,false);assert.equal(p.tryDash(),false);
 // Controlled defeated-state fixture drives the original actual pickup routine.
 b.health=0;b.state='dead';b.firstLight={x:p.x,y:p.y,collected:false,clock:0};
 b._stepFirstLight(p);assert.ok(b.firstLight.collected&&p.abilities.dash);
 p.setPosition(200,774);s.frames(5);let a=dash(s);
 near(a.travel,820*.14*1.27);assert.equal(a.ticks,9);near(p.dashSpeed,1041.4);
 assert.equal(p.dashDuration,.14);near(p.dashCooldown,.65*.75);
 assert.equal(p.invulnerabilityDuration,.85);assert.equal(p.backstepSpeed,520);
 for(const q of [new MainScene().player,new ClockworksScene().player,new MirrorScene().boss])assert.equal(q.dashSpeed,820);
});
test('new actual Temporal Dash is stopped by a thin ordinary solid and every actual sealed arena wall',()=>{
 const s=new CradleScene(),p=s.player;
 s.enemies.forEach(e=>e.aiEnabled=false);p.abilities.dash=true;p.setPosition(200,774);s.frames(5);
 s.world.addSolid(new Solid(260,740,1,180));dash(s);assert.ok(p.x<=245.5+1e-7);assert.equal(p.isDashing(),false);
 for(const C of [CryptsScene,TheatreScene,GardenScene,ClockworksStoryScene,MirrorScene]){
  for(const dir of [-1,1]){
   const q=new C(),h=q.player,b=q.boss,seal=q.arenaSeal;q.enemies.forEach(e=>e.aiEnabled=false);
   h.setPosition(b.triggerX+40,b.floorTop-h.body.hh);q.frames(3);assert.ok(seal.closed);
   const [lo,hi]=seal.bounds();h.abilities.dash=true;h.facing=dir;
   h.setPosition(dir<0?lo+48:hi-48,b.floorTop-140);h.body.vx=0;h.body.vy=0;
   q.input.press(dir<0?'move_left':'move_right');dash(q);
   assert.ok(h.x>=lo-.11&&h.x<=hi+.11,q.data.id);assert.ok(seal.closed);
   assert.equal(h._probeWall(dir),0);assert.equal(h._tryMantle(dir),false);
  }
 }
});
