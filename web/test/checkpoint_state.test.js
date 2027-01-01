import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CryptsScene} from '../game/scene_crypts.js';
import {CradleScene} from '../game/scene_cradle.js';
import {MetropolisScene} from '../game/scene_metropolis.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {LibraryScene} from '../game/scene_library.js';
import {RiverScene} from '../game/scene_river.js';
import {ClockworksStoryScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {snapshot,restore,encode,decode,SAVE_VERSION} from '../game/save.js';
import {clockId,enemyIds,healRemaining} from '../game/checkpoint_state.js';
import {carryOver,applyCarry,nextRegion} from '../game/journey.js';

function visit(s,cp){s.player.setPosition(cp.x,cp.y-26);s.player.body.onFloor=true;assert.equal(s.interactWith(cp),true);}
function kill(e){e.health=1;assert.equal(e.receiveHit(1,[e.x-20,e.y]),true);assert.equal(e.health,0);}
function damage(s,hp){s.player.health=hp;s._lastHp=hp;}

test('each distinct clock has exactly two actual heals; full HP and later saves do not spend/refill',()=>{
  const s=new CryptsScene(),[first,second]=s.checkpoints;let details;
  s.signals.on('checkpoint_activated',(_cp,d)=>details=d);
  visit(s,first);assert.deepEqual(details,{healed:false,remaining:2});
  damage(s,2);visit(s,first);assert.deepEqual(details,{healed:true,remaining:1});assert.equal(s.player.health,5);
  damage(s,1);visit(s,first);assert.deepEqual(details,{healed:true,remaining:0});assert.equal(s.player.health,5);
  damage(s,2);visit(s,first);assert.deepEqual(details,{healed:false,remaining:0});assert.equal(s.player.health,2);
  assert.equal(s.checkpointState.health,2);assert.equal(s.clockHealUses[clockId(s,first)],2);
  visit(s,second);assert.deepEqual(details,{healed:true,remaining:1});assert.equal(s.player.health,5);
  assert.equal(healRemaining(s,first),0);assert.equal(healRemaining(s,second),1);
});

test('checkpoint ordinary defeated set is exact across death, retry, reload; post-save kills respawn',()=>{
  const s=new CryptsScene(),[a,b,c]=s.enemies,cp=s.checkpoints[0];
  kill(a);visit(s,cp);const ids=enemyIds(s);
  assert.deepEqual(s.checkpointState.defeated,[ids.get(a)]);
  kill(b);const kills=s.stats.kills;
  s.restoreAtAnchor();assert.equal(a.health,0);assert.equal(b.health,b.healthMax);assert.equal(s.stats.kills,kills);
  kill(b);visit(s,cp);const code=encode(snapshot(s));assert.equal(decode(code).v,SAVE_VERSION);
  kill(c);s.player.body.cy=s.player.killY+10;s.frames(1);
  assert.equal(a.health,0);assert.equal(b.health,0);assert.equal(c.health,c.healthMax,'fall restore resets post-checkpoint enemy');
  const restored=new CryptsScene();restore(restored,decode(code));
  assert.equal(restored.enemies[0].health,0);assert.equal(restored.enemies[1].health,0);assert.equal(restored.enemies[2].health,restored.enemies[2].healthMax);
  assert.equal(restored.enemies[0].body.enabled,false);assert.equal(restored.enemies[0].body.layer,0);
  assert.deepEqual([...enemyIds(restored).values()],[...ids.values()]);
  assert.notEqual([...enemyIds(new CradleScene()).values()][0],[...ids.values()][0]);
});

test('spent clock budget and low saved checkpoint health survive death/retry and reload; no damage or kill inflation',()=>{
  const s=new CryptsScene(),cp=s.checkpoints[0];
  damage(s,2);visit(s,cp);damage(s,2);visit(s,cp);damage(s,1);visit(s,cp);
  assert.equal(healRemaining(s,cp),0);const d=s.stats.damageTaken,k=s.stats.kills;
  s.restoreAtAnchor();assert.equal(s.player.health,1);assert.equal(s.stats.damageTaken,d);assert.equal(s.stats.kills,k);
  const reload=new CryptsScene();restore(reload,snapshot(s));assert.equal(reload.player.health,1);
  assert.equal(healRemaining(reload,reload.checkpoints[0]),0);visit(reload,reload.checkpoints[0]);assert.equal(reload.player.health,1);
  reload.restoreAtAnchor();assert.equal(reload.player.health,1);
});

test('all nine regions restore stable ordinary identities without extra defeat events',()=>{
  for(const Ctor of [CradleScene,CryptsScene,MetropolisScene,TheatreScene,GardenScene,LibraryScene,RiverScene,ClockworksStoryScene,MirrorScene]){
    const s=new Ctor(),cp=s.checkpoints[0];for(const e of s.enemies){e.health=0;e.state='dead';e.body.enabled=false;e.body.layer=0;}
    visit(s,cp);const persisted=snapshot(s),copy=new Ctor();restore(copy,persisted);
    assert.equal(copy.enemies.filter(e=>e.health===0).length,s.enemies.length,Ctor.name);
    assert.equal(copy.stats.kills,persisted.stats.kills,Ctor.name);
    copy.frames(1);assert.ok(copy.enemies.every(e=>e.health===0&&!e.body.enabled),Ctor.name);
  }
});

test('legacy v2 preserves original gate/boss state, does not infer ordinary dead or consumed heal counters',()=>{
  const s=new CryptsScene(),cp=s.checkpoints[0];kill(s.enemies[0]);visit(s,cp);
  s._rememberGateKills();const legacy=snapshot(s);legacy.v=2;delete legacy.checkpointState;delete legacy.clockHealUses;delete legacy.health;
  const decoded=decode(encode(legacy));assert.equal(decoded.v,2);
  const r=new CryptsScene();assert.equal(restore(r,decoded),true);assert.equal(r.activeCheckpoint.name,cp.name);
  assert.equal(r.enemies[0].health,r.enemies[0].healthMax);assert.ok(r.gateKills.has(r.enemies[0]));
  assert.equal(healRemaining(r,r.checkpoints[0]),2);assert.equal(r.player.health,r.player.healthMax);
});

test('genuine next stage is full as before, carries consumed clock keys but never previous region defeat set; no-anchor reload preserves saved HP',()=>{
  const s=new CradleScene(),cp=s.checkpoints[0];damage(s,2);visit(s,cp);damage(s,1);visit(s,cp);damage(s,2);
  const carry=carryOver(s,nextRegion(s.data.id)),fresh=new CryptsScene();applyCarry(fresh,carry,'crypts');
  assert.equal(fresh.player.health,fresh.player.healthMax);assert.equal(fresh.clockHealUses[clockId(s,cp)],2);
  assert.equal(healRemaining(fresh,fresh.checkpoints[0]),2);assert.equal(fresh.checkpointState,null);
  assert.ok(fresh.enemies.every(e=>e.health>0));
  damage(fresh,2);const reload=new CryptsScene();restore(reload,snapshot(fresh));assert.equal(reload.player.health,2);
});

import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
test('nearby clock actually renders remaining use counter at 2/2, 1/2 and zero',()=>{
  const s=new CradleScene(),cp=s.checkpoints[0],renderer=new GameRenderer(new MiniDocument(),s,{lang:'en-touch'});
  cp.nearby=true;assert.match(renderer.prompt(cp),/Heal: 2\/2/);
  damage(s,2);visit(s,cp);assert.match(renderer.prompt(cp),/Heal: 1\/2/);
  damage(s,1);visit(s,cp);assert.match(renderer.prompt(cp),/No healing left/);
  damage(s,1);visit(s,cp);assert.equal(s.player.health,1);assert.match(renderer.prompt(cp),/No healing left/);
});
