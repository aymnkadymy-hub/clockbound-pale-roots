import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {MainScene} from '../game/scene_main.js';
import {MirrorScene} from '../game/scene_mirror.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
test('actual story slide stays at least 15% faster than run across its active grounded free motion, preserves duration and dash',()=>{
 const s=new CradleScene(),p=s.player;s.enemies.forEach(e=>e.aiEnabled=false);
 s.frames(6);s.input.press('move_right');s.frames(6);s.input.press('slide');
 const x=p.x,speeds=[];let ticks=0;
 do{s.frames(1);ticks++;if(p.isSliding)speeds.push(p.body.vx);}while(p.isSliding&&ticks<60);
 assert.equal(ticks,23);assert.ok(speeds.every(v=>v>=p.moveSpeed*1.15-1e-7));
 near(speeds[0],510.3);near(speeds.at(-1),414.736);
 assert.equal(p.slideDuration,.38);assert.equal(p.slideDodge,.22);assert.equal(p.slideHeight,26);near(p.dashSpeed,1041.4);
 assert.ok(p.x-x>150&&p.x-x<185);
 for(const q of [new MainScene().player,new MirrorScene().boss]){assert.equal(q.slideSpeed,430);assert.equal(q.slideMinSpeed,200);}
});
