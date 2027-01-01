import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {CryptsScene} from '../game/scene_crypts.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {ClockworksStoryScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {SWING} from '../game/player.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} versus ${b}`);
function fixture(Ctor){
 const s=new Ctor(),p=s.player,b=s.boss;s.enemies.forEach(e=>e.aiEnabled=false);
 p.setPosition(b.triggerX+40,b.floorTop-p.body.hh);s.frames(2);assert.ok(s.arenaSeal.closed&&b.active);
 if(b.type==='motherweaver')b.body.cy=b.lowY;
 if(b.type==='clockmaker'){b._setState('rest',1);b.open=1;}
 if(b.type==='vessel'){b.input.releaseAll();b._dodgeRemaining=0;}
 p.setPosition(b.x-35,b.y);p.facing=1;return s;
}
test('actual blade hit pipeline applies the exact boss-only scale, with Valerian-specific bonus, not twice',()=>{
 for(const C of [CryptsScene,TheatreScene,GardenScene,ClockworksStoryScene,MirrorScene]){
  const s=fixture(C),p=s.player,b=s.boss;
  p._startSwing(SWING.LIGHT_A);const before=b.health;p._queryBlade(b.x,b.y,0);
  near(before-b.health,b.type==='valerian'?.71875:.575);const hp=b.health;p._queryBlade(b.x,b.y,0);
  near(b.health,hp); // original one-hit-per-swing identity gate unchanged
  assert.equal(p.damageScale,.5);assert.equal(p.bossBladeScale,1.15);
 }
});
test('normal, finisher, empowered, slide, rising, thrust, pogo and break retain timing and receive boss-only scale',()=>{
 for(const variant of Object.values(SWING)){
  const s=fixture(CryptsScene),p=s.player,b=s.boss;
  p._startSwing(variant);p.empowered=variant===SWING.LIGHT_B?1:0;
  const timing=[p.attackTotalTime(),p.attackCooldownRemaining,p._swingWindup,p._swingActive,p._swingRecovery];
  const expected=(p.swingDamage+p.empowered)*.5*1.15,old=b.health;
  p._queryBlade(b.x,b.y,0);near(old-b.health,expected);
  // Original pogo hit refreshes cooldown; all other swing timings are unchanged.
  if(variant===SWING.POGO)timing[1]=0;
  assert.deepEqual([p.attackTotalTime(),p.attackCooldownRemaining,p._swingWindup,p._swingActive,p._swingRecovery],timing);
 }
});
test('actual ordinary sword input and ordinary finishing strike stay at original damage; boss chant obeys its independent charge curve',()=>{
 const s=new CradleScene();s.enemies.forEach(e=>e.aiEnabled=false);const p=s.player,d=s.dummy;
 p.setPosition(d.x-40,d.y);p.facing=1;s.frames(8);s.input.press('attack');s.frames(20);
 near(d.healthMax-d.health,.5);assert.equal(d.hitCount,1);
 const t=fixture(TheatreScene),b=t.boss,q=t.player;
 q.abilities.chant=true; // controlled test only, no story unlock changes
 q.setPosition(b.x-32,b.y+8);q.facing=1;const hp=b.health;
 assert.equal(q.tryChant(1),true);for(let i=0;i<15&&b.health===hp;i++)t.frames(1);
 near(hp-b.health,5); // full progressive charge, not blade multiplier
});

test('Valerian alone receives an additional exact 25% of current sword damage, all variants, no change to HP or timing',()=>{
 for(const variant of Object.values(SWING)){
  const s=fixture(TheatreScene),p=s.player,b=s.boss;assert.equal(b.healthMax,42);assert.equal(b.health,42);
  p._startSwing(variant);p.empowered=variant===SWING.LIGHT_B?1:0;
  const timing=[p.attackTotalTime(),p.attackCooldownRemaining,p._swingWindup,p._swingActive,p._swingRecovery];
  const expected=(p.swingDamage+p.empowered)*.5*1.15*1.25,old=b.health;
  p._queryBlade(b.x,b.y,0);near(old-b.health,expected);
  if(variant===SWING.POGO)timing[1]=0;
  assert.deepEqual([p.attackTotalTime(),p.attackCooldownRemaining,p._swingWindup,p._swingActive,p._swingRecovery],timing);
  const hp=b.health;p._queryBlade(b.x,b.y,0);near(b.health,hp);
 }
});
