import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GardenScene} from '../game/scene_garden.js';
import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
import {BROOD} from '../game/garden_river.js';
import {snapshot,restore} from '../game/save.js';
import {SWING} from '../game/player.js';
const engage=s=>{s.enemies.forEach(e=>e.aiEnabled=false);const p=s.player,b=s.boss;p.setPosition(b.triggerX+40,b.floorTop-p.body.hh);s.frames(2);assert.ok(s.arenaSeal.closed);};
const runUntil=(s,fn,n=900)=>{for(let i=0;i<n&&!fn();i++)s.frames(1);assert.ok(fn());};
function throwFixture(s){
 const b=s.boss,p=s.player;
 s.projectiles=[];b._setState('recover',.01);b._step=b.phase2?2:2; // actual authored selection
 s.frames(1);assert.equal(b.state,'brood_wind');assert.ok(Math.abs(b.broodTarget-p.x)>=100);
 runUntil(s,()=>b.broodlings.length===1,60);return b.broodlings[0];
}
test('real Weaver choice visibly throws one harmless red spider to a separated fixed target, after full tell',()=>{
 const s=new GardenScene(),b=s.boss,p=s.player,r=new GameRenderer(new MiniDocument(),s);engage(s);
 s.projectiles=[];b._setState('recover',.01);b._step=2;s.frames(1);
 assert.equal(b.state,'brood_wind');const target=b.broodTarget;
 assert.ok(target>=b.arenaLeft+80&&target<=b.arenaRight-80&&Math.abs(target-p.x)>=100);
 assert.match(r.broodMarkup(),/data-brood-throw-tell="true"/);
 const start=s.tickCount;runUntil(s,()=>b.broodlings.length===1,90);assert.ok(Math.abs((s.tickCount-start)*s.dt-BROOD.tell)<.04);
 const m=b.broodlings[0];assert.equal(m.target,target);assert.equal(m.state,'flying');assert.equal(m.body.layer,0);assert.equal(m.receiveHit(.5,[p.x,p.y]),false);
 const hp=p.health;assert.match(r.broodMarkup(),/data-red-broodling="flying"/);
 runUntil(s,()=>m.state==='landing',60);assert.equal(m.x,target);assert.equal(p.health,hp);
 assert.equal(m.body.layer,4);assert.equal(m.health,1);assert.equal(s.enemies.length,6);
 runUntil(s,()=>m.state==='chase',60);assert.equal(p.health,hp);assert.match(r.broodMarkup(),/data-red-broodling="chase"/);
});
test('two actual normal sword hits kill landed red spider; no ordinary checkpoint entry, no heal farm, no spawn leaks',()=>{
 const s=new GardenScene(),p=s.player,b=s.boss;engage(s);const m=throwFixture(s);
 runUntil(s,()=>m.state==='chase',90);
 b._setState('brood_recover',10); // controlled interaction fixture
 p.health=2;
 const initial=s.world.bodies.length;
 for(let i=0;i<2;i++){
   p.setPosition(m.x-38,b.floorTop-26);p.facing=1;p.body.vx=0;p.body.vy=0;
   p._attackVisualRemaining=0;p.attackCooldownRemaining=0;p._attackLock=0;p.comboIndex=0;
   s.input.press('attack');s.frames(1);s.input.release('attack');runUntil(s,()=>m.hitCount===i+1,20);
   assert.equal(m.health,1-.5*(i+1));
 }
 assert.equal(p.health,2,'summon never grants authored enemy milestone heal');assert.ok(!s.enemies.includes(m));
 s.frames(1);assert.equal(b.broodlings.length,0);assert.equal(s.world.bodies.length,initial-1);
 const save=snapshot(s);assert.ok(!JSON.stringify(save).includes('redbroodling'));const copy=new GardenScene();restore(copy,save);assert.equal(copy.boss.broodlings.length,0);
});
test('limited brood count, no overlapping damaging projectile selection, actual player death and boss reset remove temporary bodies',()=>{
 const s=new GardenScene(),b=s.boss,p=s.player;engage(s);const first=throwFixture(s);
 // Currently one can be alive; cap prevents a third simultaneously.
 runUntil(s,()=>first.state==='chase',90);
 b._setState('recover',.01);b._step=2;s.frames(1);assert.equal(b.state,'brood_wind');runUntil(s,()=>b.broodlings.length===2,90);
 b._setState('recover',.01);b._step=2;s.frames(1);assert.notEqual(b.state,'brood_wind');
 assert.equal(b.broodlings.length,2);const bodies=b.broodlings.map(m=>m.body);
 p.invulnerabilityRemaining=0;p.receiveDamage(p.health,[p.x+40,p.y]);assert.equal(p.health,0);assert.equal(b.broodlings.length,0);assert.ok(bodies.every(body=>!s.world.bodies.includes(body)));
 s.restoreAtAnchor();assert.equal(b.broodThrows,0);engage(s);
 b.broodThrows=BROOD.maxThrows;b._setState('recover',.01);b._step=2;s.frames(1);assert.notEqual(b.state,'brood_wind');
 b.broodThrows=0;s.projectiles.push({kind:'silk',x:b.x,y:b.y,vx:0,vy:0,gravity:0,life:1,damage:1,radius:9,owner:b});
 b._setState('recover',.01);b._step=2;s.frames(1);assert.notEqual(b.state,'brood_wind');
});
test('actual low descent is safe from proximity/contact; separate intentional phase-two bite and summoned bite have real tell and damage',()=>{
 const s=new GardenScene(),b=s.boss,p=s.player;engage(s);
 s.projectiles=[];b._setState('descend',3);p.setPosition(b.x,b.floorTop-26);p.body.vx=0;p.body.vy=0;
 runUntil(s,()=>b.state==='linger',120);const hp=p.health;
 s.frames(54);assert.equal(b.state,'linger');assert.equal(p.health,hp);
 // Distinct original phase-two bite remains telegraphed and meaningful.
 b.phase2=true;b.body.cy=b.floorTop-35;b._setState('bite_wind',.4);p.setPosition(b.x,b.floorTop-26);p.invulnerabilityRemaining=0;
 s.frames(12);assert.equal(p.health,hp);runUntil(s,()=>p.health<hp,25);
 assert.equal(p.health,hp-1);
 // New minion bite cannot damage through a freshly raised guard and is
 // telegraphed when it has a legitimate free boss window.
 const u=new GardenScene(),q=u.player,c=u.boss;engage(u);const m=throwFixture(u);
 runUntil(u,()=>m.state==='chase',90);c._setState('brood_recover',8);q.setPosition(m.x-20,c.floorTop-26);q.facing=1;
 runUntil(u,()=>m.state==='wind',60);const health=q.health;
 u.frames(10);assert.equal(q.health,health);runUntil(u,()=>m.state==='recover',30);assert.equal(q.health,health-1);
});

test('Weaver-only Chant initial upward assistance is bounded, fixed after cast, same speed/damage/cooldown; other target/facing unchanged',async()=>{
 const {TheatreScene}=await import('../game/scene_theatre.js');
 for(const dir of [-1,1]){
  const s=new GardenScene(),b=s.boss,p=s.player;engage(s);p.abilities.chant=true;
  p.setPosition(2950-dir*240,574);p.facing=dir;b.setPosition(2950,440);b.state='linger';
  const at=[p.x+dir*18,p.y-8];p.tryChant(1);const q=s.projectiles.at(-1);
  assert.ok(q.vy<0&&Math.sign(q.vx)===dir);assert.ok(Math.abs(Math.hypot(q.vx,q.vy)-420)<1e-8);
  assert.ok(Math.abs(Math.atan2(q.vy,Math.abs(q.vx))*180/Math.PI)<=38);
  assert.equal(q.damage,5);assert.equal(q.radius,24);assert.equal(q.life,2);assert.equal(p.chantCooldownRemaining,5);
  const [vx,vy]=[q.vx,q.vy],r=new GameRenderer(new MiniDocument(),s);
  assert.match(r.effectsMarkup(),/data-chant-core="24"[^>]*transform="rotate\(/);
  b.setPosition(2950,240);s._stepProjectiles(s.dt);assert.equal(q.vx,vx);assert.equal(q.vy,vy);
  // Changed target position is not followed; fixed vector misses.
  const hp=b.health;for(let i=0;i<90&&s.projectiles.includes(q);i++)s._stepProjectiles(s.dt);assert.equal(b.health,hp);
  p.chantCooldownRemaining=0;p.facing=-dir;p.tryChant();const wrong=s.projectiles.at(-1);assert.equal(wrong.vy,0);assert.equal(wrong.vx,-dir*420);
  // A low stationary Weaver in front can actually be hit by the partial cast.
  p.chantCooldownRemaining=0;p.facing=dir;b.setPosition(2950,545);b.state='linger';p.tryChant(1);const hit=s.projectiles.at(-1);
  for(let i=0;i<70&&s.projectiles.includes(hit);i++)s._stepProjectiles(s.dt);assert.ok(b.health<hp);
 }
 const t=new TheatreScene(),p=t.player;p.abilities.chant=true;p.facing=1;p.tryChant();assert.equal(t.projectiles.at(-1).vx,420);assert.equal(t.projectiles.at(-1).vy,0);
});

test('true lethal Weaver hit immediately removes live and in-flight brood before defeat reward',()=>{
 const s=new GardenScene(),b=s.boss,p=s.player;engage(s);
 const baby=throwFixture(s);assert.equal(baby.state,'flying');
 b.health=.5;b.body.cy=b.floorTop-35;b._setState('linger',1);b.receiveHit(.575,[p.x,p.y],'sword');
 assert.equal(b.health,0);assert.equal(b.state,'dying');assert.equal(b.broodlings.length,0);
 assert.ok(!s.world.bodies.includes(baby.body));assert.ok(!s.enemies.includes(baby));
});
