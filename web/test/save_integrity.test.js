import {test} from 'node:test';
import assert from 'node:assert/strict';
import { SaveStore,snapshot,restore,encode } from '../game/save.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { TheatreScene } from '../game/scene_theatre.js';

test('local storage save reports only a verified write, including unavailable, denied and silent rejection',()=>{
  const save=snapshot(new CryptsScene());
  assert.equal(new SaveStore(null).save(save),false);
  assert.equal(new SaveStore({}).save(save),false);
  assert.equal(new SaveStore({getItem(){return null},setItem(){throw Error('quota')}}).save(save),false);
  assert.equal(new SaveStore({getItem(){throw Error('denied')},setItem(){}}).save(save),false);
  assert.equal(new SaveStore({getItem(){return null},setItem(){}}).save(save),false);
  const mem=new Map();const store=new SaveStore({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
  assert.equal(store.save(save),true);assert.deepEqual(store.load(),save);
  assert.equal(store.clear(),true);assert.equal(store.load(),null);
  assert.equal(new SaveStore(null).clear(),false);
});

test('defeated Valerian restores torn organ phase, no remaining reward or spears; alive boss state untouched',()=>{
  const scene=new TheatreScene();
  const save=snapshot(scene);
  const untouched=new TheatreScene();
  restore(untouched,save);
  assert.equal(untouched.boss.phase2,false);assert.equal(untouched.boss.health,untouched.boss.healthMax);
  // Explicitly construct the valid persisted defeated/reward-collected state.
  scene.boss.health=0;scene.boss.state='dead';scene.boss.phase2=true;
  scene.boss.echo={x:0,y:0,collected:true};scene.player.abilities.chant=true;
  const defeated=snapshot(scene);assert.equal(defeated.flags.bossDefeated,true);
  const restored=new TheatreScene();
  restored.boss.echo={x:0,y:0,collected:false};restored.boss.spears.push({x:0,t:0});
  restore(restored,defeated);
  assert.equal(restored.boss.state,'dead');assert.equal(restored.boss.phase2,true);
  assert.equal(restored.boss.echo,null);assert.equal(restored.boss.spears.length,0);
  assert.equal(restored.boss.body.enabled,false);assert.equal(restored.player.abilities.chant,true);
  assert.equal(restored.boss.pose().phase2,true,'renderer reads the torn organ flag from the restored boss');
});

test('defeated Bell-Knight restoration clears transient shockwaves; living boss does not change',()=>{
  const scene=new CryptsScene();const alive=snapshot(scene);
  const unchanged=new CryptsScene();restore(unchanged,alive);
  assert.equal(unchanged.boss.health,scene.boss.healthMax);assert.equal(unchanged.boss.state,'hanging');
  scene.boss.health=0;scene.boss.state='dead';scene.boss.firstLight={x:0,y:0,collected:true};scene.player.abilities.dash=true;
  const defeated=snapshot(scene);assert.equal(defeated.flags.bossDefeated,true);
  const restored=new CryptsScene();restored.boss.shockwaves.push({x:0,life:1});
  restore(restored,defeated);
  assert.equal(restored.boss.state,'dead');assert.equal(restored.boss.shockwaves.length,0);assert.equal(restored.boss.firstLight,null);
  assert.equal(restored.player.abilities.dash,true);
});

test('clear verifies absent, denied, silent rejection, readback failure, and effective removal',()=>{
  assert.equal(new SaveStore(null).clear(),false);
  assert.equal(new SaveStore({getItem:()=>null}).clear(),false);
  assert.equal(new SaveStore({getItem:()=>null,removeItem(){throw Error('denied')}}).clear(),false);
  assert.equal(new SaveStore({getItem:()=>{throw Error('denied')},removeItem(){}}).clear(),false);
  assert.equal(new SaveStore({getItem:()=>'old',removeItem(){}}).clear(),false);
  const mem=new Map([['clockbound.save.v2','old']]);
  const storage=new SaveStore({getItem:k=>mem.get(k)??null,removeItem:k=>mem.delete(k)});
  assert.equal(storage.clear(),true);assert.equal(mem.has('clockbound.save.v2'),false);
});
