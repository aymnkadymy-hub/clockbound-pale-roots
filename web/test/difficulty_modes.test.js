import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {CryptsScene} from '../game/scene_crypts.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {ClockworksStoryScene,ClockworksScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {SWING} from '../game/player.js';
import {normalizeDifficulty,setStoryDifficulty,swordDifficultyScale,SWORD_DIFFICULTY} from '../game/difficulty.js';
import {snapshot,restore,encode,decode,SaveStore} from '../game/save.js';
import {carryOver,applyCarry} from '../game/journey.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} versus ${b}`);
const modes=Object.keys(SWORD_DIFFICULTY);
function fixture(Ctor,mode){
 const s=new Ctor(),p=s.player,b=s.boss;s.enemies.forEach(e=>e.aiEnabled=false);
 setStoryDifficulty(p,mode);
 p.setPosition(b.triggerX+40,b.floorTop-p.body.hh);s.frames(2);assert.ok(s.arenaSeal.closed&&b.active);
 if(b.type==='motherweaver')b.body.cy=b.lowY;
 if(b.type==='clockmaker'){b._setState('rest',1);b.open=1;}
 if(b.type==='vessel'){b.input.releaseAll();b._dodgeRemaining=0;}
 p.setPosition(b.x-35,b.y);p.facing=1;return s;
}
test('all three modes multiply actual blade hit once after target scales, all eight variants against each of five bosses',()=>{
 for(const C of [CryptsScene,TheatreScene,GardenScene,ClockworksStoryScene,MirrorScene])for(const v of Object.values(SWING)){
  const results=[];
  for(const mode of modes){
   const s=fixture(C,mode),p=s.player,b=s.boss;
   p._startSwing(v);p.empowered=v===SWING.LIGHT_B?1:0;
   const time=[p.attackTotalTime(),p.attackCooldownRemaining,p._swingWindup,p._swingActive,p._swingRecovery],hp=b.health;
   p._queryBlade(b.x,b.y,0);
   const damage=hp-b.health;
   // Some bosses retain their original state/attack-kind vulnerability modifiers.
   // The accepted hit ratio must be exact to the measured Hard result.
   assert.ok(damage>0);
   const once=b.health;p._queryBlade(b.x,b.y,0);near(b.health,once);
   results.push({damage,time,max:b.healthMax,hp,playerMax:p.healthMax});
  }
  for(let i=1;i<results.length;i++){near(results[i].damage/results[0].damage,SWORD_DIFFICULTY[modes[i]]);for(const k of ['time','max','hp','playerMax'])assert.deepEqual(results[i][k],results[0][k]);}
 }
});
test('ordinary actual blade input scales, actual Chant independent, parity and Vessel enemy blade paths are unchanged',()=>{
 for(const mode of modes){
   const s=new CradleScene(),p=s.player,d=s.dummy;s.enemies.forEach(e=>e.aiEnabled=false);setStoryDifficulty(p,mode);
   p.setPosition(d.x-40,d.y);p.facing=1;s.frames(8);s.input.press('attack');s.frames(20);near(d.healthMax-d.health,.5*SWORD_DIFFICULTY[mode]);
   const t=fixture(TheatreScene,mode),b=t.boss,q=t.player;q.abilities.chant=true;q.setPosition(b.x-32,b.y+8);q.facing=1;const hp=b.health;
   assert.equal(q.tryChant(1),true);for(let i=0;i<15&&b.health===hp;i++)t.frames(1);near(hp-b.health,5);
   const m=new MirrorScene();setStoryDifficulty(m.player,mode);setStoryDifficulty(m.boss,mode);assert.equal(swordDifficultyScale(m.boss),1);
   const legacy=new ClockworksScene();setStoryDifficulty(legacy.player,mode);assert.equal(swordDifficultyScale(legacy.player),1);
 }
});
test('difficulty is journey choice retained across carry, real death retry, explicit save code and legacy restore',()=>{
 for(const mode of modes){
  const s=new CradleScene();setStoryDifficulty(s.player,mode);const p=s.player;
  const save=snapshot(s,{now:1}),code=encode(save);
  assert.equal(save.difficulty,mode);assert.equal(decode(code).difficulty,mode);
  const fresh=new CradleScene();assert.ok(restore(fresh,decode(code)));assert.equal(fresh.player.storyDifficulty,mode);
  const next=new CryptsScene();applyCarry(next,carryOver(s,'crypts'),'crypts');assert.equal(next.player.storyDifficulty,mode);
  p.invulnerabilityRemaining=0;p.receiveDamage(p.health,[p.x+50,p.y]);assert.equal(p.health,0);s.restoreAtAnchor();assert.equal(p.storyDifficulty,mode);
  const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};const store=new SaveStore(storage);assert.equal(store.load(),null);assert.ok(store.save(save));assert.equal(store.load().difficulty,mode);
 }
 for(const v of [2,3])for(const mode of [undefined,'unrecognized',null,{}]){
   const s=new CradleScene();setStoryDifficulty(s.player,'easy');const old={...snapshot(s),v,difficulty:mode};assert.ok(restore(s,decode(encode(old))));assert.equal(s.player.storyDifficulty,'hard');
 }
 assert.equal(normalizeDifficulty('constructor'),'hard');assert.equal(normalizeDifficulty('normal'),'normal');
});
