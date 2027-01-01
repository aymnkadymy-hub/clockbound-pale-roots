import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
import {heroParts5} from '../../svg/src/hero5.js';

test('low Shard uses articulated pose on first slide and every slide-strike frame, with original attack wrist and angle',()=>{
  const s=new CradleScene(),r=new GameRenderer(new MiniDocument(),s),p=s.player;
  s.frames(6);s.input.press('move_right');s.frames(6);s.input.press('slide');s.frames(1);
  const verify=()=>{const frame=r.heroFrame();assert.equal(p.body.hh,13);
    assert.match(frame.transform,/translate\(0,0\) rotate\(0\) scale\(1,1\)/);
    assert.match(frame.html,/data-low-articulation="true"/);assert.match(frame.html,/shard-low-body-floor/);
    if(p.animationState==='attack'){
      const pose=p.getAttackPose(),f=x=>String(Math.round(x*100)/100);
      assert.ok(frame.html.includes('translate('+f(pose.wrist[0])+','+f(pose.wrist[1])+') rotate('+f(pose.angle*180/Math.PI)+')'));
    }};
  verify();s.frames(3);s.input.press('attack');
  let attackFrames=0,lowFrames=0;
  for(let i=0;i<50;i++){s.frames(1);if(!p.isLow)break;verify();lowFrames++;if(p.animationState==='attack')attackFrames++;}
  assert.ok(attackFrames>5&&lowFrames>=16);
  s.input.release('slide');s.input.release('attack');s.frames(35);
  assert.equal(p.body.hh,26);assert.doesNotMatch(r.heroFrame().html,/data-low-articulation/);
  assert.equal(p.slideHeight,26);assert.equal(p.slideDuration,.38);assert.equal(p.slideDodge,.22);
});

test('articulated stance also applies to physically low crawl, without changing normal weapon or body drawing structure',()=>{
  const s=new CradleScene(),r=new GameRenderer(new MiniDocument(),s);
  s.player.setPosition(150,774);s.frames(4);s.input.press('move_right');s.input.press('slide');s.frames(1);
  assert.ok(s.player.isLow);s.frames(30);
  assert.ok(s.player.isLow);assert.match(r.heroFrame().html,/data-low-articulation/);
  for(const state of ['idle','run','jump','fall','guard','dash','attack']){
    const q=heroParts5({state});assert.doesNotMatch(q.mask,/data-low-articulation/);assert.match(q.weapon,/id="weapon"/);
  }
});
