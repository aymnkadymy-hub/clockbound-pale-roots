import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
import {heroParts5} from '../../svg/src/hero5.js';
test('owner-requested original leaning compressed slide and slide-strike pose, with unchanged low collision and attack wrist',()=>{
 const s=new CradleScene(),r=new GameRenderer(new MiniDocument(),s),p=s.player;
 s.frames(6);s.input.press('move_right');s.frames(6);s.input.press('slide');s.frames(1);
 const f=x=>String(Math.round(x*100)/100);
 const verify=()=>{
  const frame=r.heroFrame(),pose=s.visual.pose();assert.equal(p.body.hh,13);
  assert.doesNotMatch(frame.html,/data-low-articulation|shard-low-body-floor/);
  assert.ok(frame.transform.includes('rotate('+f(pose.lean*pose.face*180/Math.PI)+') scale('+pose.face+','+f(pose.squash)+')'));
  if(p.animationState==='attack'){
   const a=p.getAttackPose();
   assert.ok(frame.html.includes('translate('+f(a.wrist[0])+','+f(a.wrist[1])+') rotate('+f(a.angle*180/Math.PI)+')'));
  }
  return pose;
 };
 let first=verify();assert.ok(first.squash<1&&first.lean>0);
 s.frames(3);const fourth=verify();assert.ok(fourth.squash<first.squash&&fourth.lean>first.lean);
 s.input.press('attack');let attackFrames=0,lowFrames=0;
 for(let i=0;i<50;i++){s.frames(1);if(!p.isLow)break;verify();lowFrames++;if(p.animationState==='attack')attackFrames++;}
 assert.ok(attackFrames>5&&lowFrames>=16);
 s.input.release('slide');s.input.release('attack');s.frames(35);
 assert.equal(p.body.hh,26);assert.equal(p.slideHeight,26);assert.equal(p.slideDuration,.38);assert.equal(p.slideDodge,.22);
});
test('original crouch/crawl drawing, normal states and Dash have no new low articulation',()=>{
 const s=new CradleScene(),r=new GameRenderer(new MiniDocument(),s);
 s.player.setPosition(150,774);s.frames(4);s.input.press('move_right');s.input.press('slide');s.frames(1);
 assert.ok(s.player.isLow);s.frames(30);assert.ok(s.player.isLow);
 assert.doesNotMatch(r.heroFrame().html,/data-low-articulation/);
 for(const state of ['idle','run','jump','fall','guard','dash','attack','slide','crawl']){
  const q=heroParts5({state});assert.doesNotMatch(q.mask,/data-low-articulation/);assert.match(q.weapon,/id="weapon"/);
 }
});
