import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CradleScene} from '../game/scene_cradle.js';
import {MainScene} from '../game/scene_main.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {Solid,LAYER} from '../../engine/core/physics.js';
import {chantFraction,chantSpec,CHANT_MAX_HOLD} from '../game/chant_charge.js';
import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
import {chantEnergyMarkup} from '../../svg/src/chant_energy.js';
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
function fixture(){
  const s=new CradleScene();s.enemies.forEach(e=>e.aiEnabled=false);
  const p=s.player,e=s.enemies[0];p.setPosition(1250,774);p.facing=1;s.frames(4);
  p.abilities.chant=true;return {s,p,e};
}
function release(s,frames=0){s.input.press('chant');if(frames)s.frames(frames);s.input.release('chant');s.frames(1);}
test('actual quick, half and full releases deal exactly 1, 3 and 5 on an authored enemy with no duplicate hit',()=>{
  for(const [frames,damage,cooldown] of [[0,1,.5],[45,3,2],[90,5,5]]){
    const {s,p,e}=fixture(),hp=e.health;
    let payload=null, count=0;p.on('chant',(_at,_dir,_charge,spec)=>{payload=spec;count++;});
    release(s,frames);
    assert.equal(count,1);near(payload.damage,damage);near(p.chantCooldownRemaining,cooldown);
    assert.equal(p.chantCharging,false);
    for(let i=0;i<40&&e.health===hp;i++)s.frames(1);
    near(hp-e.health,damage);assert.equal(e.hitCount,1);
    s.frames(30);assert.equal(e.hitCount,1);
  }
});
test('tap cooldown accepts two actual distinct releases exactly thirty ticks apart, rejects earlier and held attempts',()=>{
 const {s,p}=fixture();const times=[];p.on('chant',()=>times.push(s.tickCount));
 release(s);assert.equal(times.length,1);near(p.chantCooldownRemaining,.5);assert.equal(p.chantCountdown,'0.5');
 s.frames(29);release(s);assert.equal(times.length,2);assert.equal(times[1]-times[0],30);
 s.frames(28);release(s);assert.equal(times.length,2,'one tick early rejected');
 s.input.press('chant');s.frames(10);s.input.release('chant');s.frames(1);
 assert.equal(times.length,3,'a fresh press exactly when cooldown expired is allowed');
 // While still cooling, a press that spans the ready edge must not auto-arm.
 s.frames(3);s.input.press('chant');s.frames(90);assert.equal(p.chantCharging,false);s.input.release('chant');s.frames(1);
 assert.equal(times.length,3);release(s);assert.equal(times.length,4);
});
test('hold energy grows monotonically to a maximum 94.5 world-pixel halo; core stays bounded and is distinguished',()=>{
 const {s,p}=fixture(),renderer=new GameRenderer(new MiniDocument(),s);
 s.input.press('chant');let previous=0;const radii=[];
 for(const n of [1,8,20,16,20,25,90]){
  s.frames(n);const t=p.chantChargeFraction;assert.ok(t>=previous);previous=t;
  const html=renderer.effectsMarkup();assert.match(html,/data-chant-held="true"/);
  const halo=Number(html.match(/data-chant-halo="([0-9.]+)"/)[1]);
  const core=Number(html.match(/data-chant-core="([0-9.]+)"/)[1]);
  assert.ok(core<=24&&halo>=core);radii.push(halo);
 }
 near(p._chantSeconds,CHANT_MAX_HOLD);near(radii.at(-1)*2,94.5);
 assert.ok(radii[2]>radii[0]&&radii.at(-2)>radii[2]);
 const full=chantSpec(1),art=chantEnergyMarkup(full);
 assert.match(art,/stroke-dasharray="5 5"/);assert.match(art,/r="46.5"/);
 const prev=chantSpec(0);for(let i=1;i<=100;i++){
   const t=i/100,q=chantSpec(t),last=chantSpec((i-1)/100);assert.ok(q.damage>last.damage&&q.cooldown>last.cooldown&&q.radius>last.radius&&q.haloRadius>last.haloRadius);
 }
 near(prev.damage,1);near(chantSpec(.5).damage,3);near(full.damage,5);
 near(chantFraction(.75),.5);near(chantFraction(1.5),1);
 s.input.release('chant');s.frames(1);assert.doesNotMatch(renderer.effectsMarkup(),/data-chant-held/);
});
test('locked ability and hold while unavailable never queue; cancellation, damage, retry and respawn clear held energy',()=>{
 const {s,p}=fixture();let count=0;p.on('chant',()=>count++);
 p.abilities.chant=false;s.input.press('chant');s.frames(15);p.abilities.chant=true;s.frames(90);s.input.release('chant');s.frames(1);assert.equal(count,0);
 s.input.press('chant');s.frames(40);assert.equal(p.chantCharging,true);p.cancelChantCharge();s.input.release('chant');s.frames(1);assert.equal(count,0);
 s.input.press('chant');s.frames(30);p.invulnerabilityRemaining=0;p.receiveDamage(1,[p.x-20,p.y]);s.input.release('chant');s.frames(10);assert.equal(count,0);
 s.input.press('chant');s.frames(20);p.respawn();s.input.release('chant');s.frames(1);assert.equal(count,0);
 s.input.press('chant');s.frames(25);s.restoreAtAnchor();s.input.release('chant');s.frames(1);assert.equal(count,0);
 release(s);assert.equal(count,1);
});
test('solid and sealed collision block charged core, no far-side hit or glass break through a wall',()=>{
 for(const layer of [LAYER.WORLD,8]){
  const {s,p,e}=fixture();p.body.mask|=layer;const hp=e.health;
  const wall=new Solid(p.x+48,p.y-8,6,90,{layer,name:'ControlledWall'});s.world.addSolid(wall);
  const glass=new Solid(p.x+70,p.y-8,6,90,{layer:LAYER.WORLD,name:'ControlledGlass'});glass.glass=true;s.world.addSolid(glass);
  release(s,90);s.frames(30);near(e.health,hp);assert.equal(glass.enabled,true);assert.equal(s.projectiles.filter(q=>q.kind==='chant').length,0);
 }
 const {s,p,e}=fixture(),hp=e.health;const glass=new Solid(p.x+48,p.y-8,6,90,{layer:LAYER.WORLD});glass.glass=true;s.world.addSolid(glass);
 release(s,90);s.frames(35);assert.equal(glass.enabled,false);near(hp-e.health,5);
});
test('parity and Shattered Vessel retain original binary charge values',()=>{
 const p=new MainScene().player,b=new MirrorScene().boss;
 assert.equal(p.progressiveChant,false);assert.equal(b.progressiveChant,false);
 assert.equal(p.chantCooldown,1.2);assert.equal(b.chantCooldown,1.2);
});
test('thin wall at cast origin or tied glass cannot let a halo hit the other side',()=>{
 const {s,p,e}=fixture(),hp=e.health;
 // The player body touches a wall before the nominal +18 cast origin.
 // The bounded core overlaps it at creation and must hit nobody beyond it.
 const wall=new Solid(p.x+16,p.y-8,4,90,{layer:LAYER.WORLD});
 const glass=new Solid(wall.cx,wall.cy,wall.w,wall.h,{layer:LAYER.WORLD});glass.glass=true;
 // Glass first in authored order exercises identical contact ordering.
 s.world.addSolid(glass);s.world.addSolid(wall);
 e.patrolLeft=p.x+35;e.patrolRight=p.x+35;e.setPosition(p.x+35,p.y-4);
 release(s,90);s.frames(8);near(e.health,hp);assert.equal(glass.enabled,true);
});
