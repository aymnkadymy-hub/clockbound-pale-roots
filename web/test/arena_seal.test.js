import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CryptsScene} from '../game/scene_crypts.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {ClockworksStoryScene,ClockworksScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
import {arenaSealMarkup} from '../render/arena_seal_art.js';
import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
import {snapshot,restore} from '../game/save.js';
const BOSSES=[CryptsScene,TheatreScene,GardenScene,ClockworksStoryScene,MirrorScene];
function engage(scene){
  const b=scene.boss,p=scene.player; p.setPosition(b.triggerX+40,b.floorTop-p.body.hh);scene.frames(3);
  assert.equal(b.active,true,scene.data.id);assert.equal(scene.arenaSeal.closed,true,scene.data.id);
}
test('all five actual boss trigger paths close two aligned, nonclimbable, full-height world seals',()=>{
  for(const Ctor of BOSSES){
    const s=new Ctor(),seal=s.arenaSeal,b=s.boss;
    assert.ok(seal&&!seal.closed&&seal.solids.every(x=>!x.enabled),Ctor.name);
    engage(s);
    assert.deepEqual(seal.solids.map(x=>x.cx),({crypts:[3300,4150],theatre:[300,1920]})[s.data.id]??[b.arenaLeft,b.arenaRight]);
    assert.ok(seal.solids.every(x=>x.enabled&&x.noClimb&&x.arenaSeal&&x.cy-x.hh===seal.top&&x.cy+x.hh===seal.bottom));
    assert.ok(seal.top<s.player.camera.limitTop-1000&&seal.bottom>s.player.killY+1000);
    const markup=arenaSealMarkup(seal,s.data.theme,s.tickCount,s.dt);
    assert.equal((markup.match(/data-arena-seal="closed"/g)||[]).length,2);assert.match(markup,/width="32"/);
  }
  assert.equal(new ClockworksScene().arenaSeal,undefined,'Godot parity reference remains unmodified');
});
test('seal never closes on wrong side; actual swept collision, jumps above, mantle and dash cannot bypass',()=>{
  for(const Ctor of BOSSES){
    const s=new Ctor(),p=s.player,seal=s.arenaSeal,b=s.boss;
    b.active=true;p.setPosition(seal.left-60,b.floorTop-p.body.hh);
    assert.equal(seal.tryClose(),false,Ctor.name);assert.ok(seal.solids.every(x=>!x.enabled));
    p.setPosition((b.arenaLeft+b.arenaRight)/2,b.floorTop-p.body.hh);
    assert.equal(seal.tryClose(),true,Ctor.name);
    const [lo,hi]=seal.bounds();
    // Actual original swept AABB collision at extreme horizontal dash-like velocity.
    p.setPosition(lo+80,b.floorTop-140);p.body.vx=-100000;p.body.vy=0;p.body.moveAndSlide(s.world,s.dt);
    assert.ok(p.x>=lo-0.11,Ctor.name);assert.equal(p._probeWall(-1),0,Ctor.name);assert.equal(p._tryMantle(-1),false,Ctor.name);
    p.setPosition(hi-80,b.floorTop-140);p.body.vx=100000;p.body.vy=0;p.body.moveAndSlide(s.world,s.dt);
    assert.ok(p.x<=hi+0.11,Ctor.name);assert.equal(p._probeWall(1),0,Ctor.name);assert.equal(p._tryMantle(1),false,Ctor.name);
    // Defensive containment for explicit reposition/teleport beyond even the extended collision bounds.
    p.setPosition(seal.left-200,seal.top-100);seal.contain();assert.ok(p.x>=lo,Ctor.name);
    p.setPosition(seal.right+200,seal.bottom+100);seal.contain();assert.ok(p.x<=hi,Ctor.name);
    p.setPosition(lo+60,b.floorTop-120);p.abilities.lastSecond=true;
    const trail=p.lastSecond.trail;trail.length=0;for(let i=0;i<62;i++)trail.push({x:seal.left-200,y:p.y,hh:p.body.hh,facing:1});
    p.lastSecond.cooldown=0;assert.equal(p.lastSecond.rewind(),false,Ctor.name);assert.ok(p.x>=lo);
  }
});
test('dying keeps seal closed, actual defeated opens; retry or death resets and reentry can reclose',()=>{
  for(const Ctor of BOSSES){
    const s=new Ctor();engage(s);const seal=s.arenaSeal,b=s.boss,p=s.player;
    b.health=0;if('mode' in b)b.mode='dying';else b.state='dying';seal.sync();
    assert.equal(seal.closed,true,Ctor.name);
    if('mode' in b)b.mode='dead';else b.state='dead';b.emit('defeated');
    assert.equal(seal.closed,false,Ctor.name);assert.ok(seal.solids.every(x=>!x.enabled));
    const open=arenaSealMarkup(seal,s.data.theme,s.tickCount,s.dt);assert.doesNotMatch(open,/data-arena-seal="closed"/);
    const other=new Ctor();engage(other);other.restoreAtAnchor();
    assert.equal(other.arenaSeal.closed,false,Ctor.name);assert.equal(other.boss.active,false);
    engage(other);other.player.emit('died');assert.equal(other.arenaSeal.closed,false,Ctor.name);
  }
});
test('restored defeated boss and original reward/relay are not obstructed by stale gate',()=>{
  for(const Ctor of BOSSES){
    const s=new Ctor();engage(s);const b=s.boss;b.health=0;
    if('mode' in b)b.mode='dead';else b.state='dead';b.emit('defeated');
    const gift=({crypts:'dash',theatre:'chant',garden:'glide',clockworks:'lastSecond'})[s.data.id];
    if(gift){s.player.abilities[gift]=true;const reward={collected:true};if(s.data.id==='crypts')b.firstLight=reward;else if(s.data.id==='theatre')b.echo=reward;else b.reward=reward;}
    const saved=snapshot(s),copy=new Ctor();assert.equal(restore(copy,saved),true);
    assert.equal(copy.arenaSeal.closed,false,Ctor.name);assert.ok(copy.arenaSeal.solids.every(x=>!x.enabled));
    assert.equal(copy.boss.health,0,Ctor.name);assert.equal(copy.boss.state,'dead',Ctor.name);
    const renderer=new GameRenderer(new MiniDocument(),copy,{mobileFraming:true});renderer.render();
    assert.doesNotMatch(renderer.toString(),/data-arena-seal="closed"/);
  }
});

test('Bell-Knight is beatable inside the lower sealed court using only earned story inputs',async()=>{
  const {fight}=await import('../tools/boss_bench.js');
  let wins=0;const outcomes=[];
  for(const seed of [1,2,3,4,5,6,7,8]){
    let sealedTicks=0;
    const r=fight(CryptsScene,'careful',seed,240,{storyOnly:true,inputOnly:true,keep:true,onTick(s){
      if(s.boss.health>0&&s.player.health>0){
        assert.equal(s.arenaSeal.closed,true);
        assert.equal(s.player.abilities.dash,false);
        assert.ok(s.arenaSeal.inside());
        sealedTicks++;
      }
    }});
    outcomes.push(seed+':'+(r.win?'win':'loss'));
    if(r.win){wins++;assert.ok(sealedTicks>100&&r.hp>0&&r.time<240);r.scene.frames(180);assert.equal(r.scene.boss.state,'dead');assert.equal(r.scene.arenaSeal.closed,false);}
  }
  console.log('Strict story-only Bell-Knight comparison: '+outcomes.join(', '));
  assert.ok(wins>=1,'at least one finite win from the original eight seeds; all outcomes retained');
});

test('all five bosses heal two points at each 75%, 50%, 25% and true defeat, without duplicates or resurrection',()=>{
  for(const Ctor of BOSSES){
    const s=new Ctor(),b=s.boss,p=s.player,events=[];
    s.signals.on('boss_milestone_heal',n=>events.push(n));
    p.health=1;b.emit('damaged',b.health);assert.equal(p.health,1);
    engage(s); p.health=1; const max=b.healthMax;
    for(const f of [.75,.5,.25]){
      p.health=1;b.health=max*f;b.emit('damaged',b.health);const result=p.health;assert.equal(result,3);
      b.emit('damaged',b.health);assert.equal(p.health,result);
    }
    assert.equal(p.health,3);b.health=0;b.emit('damaged',0);assert.equal(p.health,3);
    b.emit('defeated');assert.equal(p.health,5);b.emit('defeated');assert.equal(p.health,5);
    assert.deepEqual(events,[2,2,2,2]);
    const n=new Ctor();engage(n);const q=n.player,k=n.boss;q.health=1;
    k.health=k.healthMax*.25;k.emit('damaged',k.health);assert.equal(q.health,q.healthMax,'three crossings in one blow cap at max');
    q.health=q.healthMax;k.health=0;k.emit('damaged',0);k.emit('defeated');assert.equal(q.health,q.healthMax);
    const dead=new Ctor();engage(dead);dead.player.health=0;dead.player.emit('died');
    dead.boss.health=0;dead.boss.emit('damaged',0);dead.boss.emit('defeated');assert.equal(dead.player.health,0);
    const full=new Ctor();engage(full);full.player.health=full.player.healthMax;full.boss.health=full.boss.healthMax*.75;full.boss.emit('damaged',full.boss.health);full.player.health=1;full.boss.emit('damaged',full.boss.health);assert.equal(full.player.health,1,'threshold spent while full');
    const retry=new Ctor();engage(retry);retry.player.health=1;retry.boss.health=retry.boss.healthMax*.75;retry.boss.emit('damaged',retry.boss.health);assert.equal(retry.player.health,3);
    retry.restoreAtAnchor();engage(retry);retry.player.health=1;retry.boss.health=retry.boss.healthMax*.75;retry.boss.emit('damaged',retry.boss.health);assert.equal(retry.player.health,3);
  }
});

test('sealed final Vessel can be defeated with earned Rewind and movement-key turning',async()=>{
  const {fight}=await import('../tools/boss_bench.js');
  const result=fight(MirrorScene,'expert',14,240,{storyOnly:true,inputOnly:true,rewind:true,keep:true,
    onTick(s){if(s.boss.health>0&&s.player.health>0)assert.equal(s.arenaSeal.closed,true);}});
  assert.equal(result.win,true);assert.ok(result.hp>0&&result.time<240);
});

test('all five sealed courts have continuous solid authored floors, so normal play cannot fall past the kill plane',()=>{
  for(const Ctor of BOSSES){
    const s=new Ctor(),p=s.player,b=s.boss,[lo,hi]=s.arenaSeal.bounds();
    for(let x=Math.ceil(lo);x<=hi;x++){
      assert.ok(s.world.solids.some(z=>z.enabled&&z.layer===1&&!z.oneWay&&!z.thin&&x+p.body.hw>=z.cx-z.hw&&x-p.body.hw<=z.cx+z.hw&&z.cy-z.hh<=p.killY&&z.cy+z.hh>=b.floorTop-200&&z.cy-z.hh>=b.floorTop-200),Ctor.name+': floor at '+x);
    }
  }
});


test('formerly safe Bell upper path and Theatre apron are physically outside the sealed court; three Mirror standoffs are reached',()=>{
  // The original safe ledges are excluded by actual new collision bounds.
  const crypt=new CryptsScene(),theatre=new TheatreScene();
  for(const s of [crypt,theatre])engage(s);
  assert.ok(crypt.arenaSeal.bounds()[0]>3300);assert.ok(theatre.arenaSeal.bounds()[1]<1920);
  const cases=[[CryptsScene,3331,600],[CryptsScene,3450,600],[TheatreScene,1889,660],
    [MirrorScene,1471,700],[MirrorScene,1650,600],[MirrorScene,2010,700]];
  for(const [Ctor,x,floor] of cases){
    const s=new Ctor();s.enemies.forEach(e=>e.aiEnabled=false);engage(s);
    // Diagnostic stationary fixture on an authored solid, with original
    // boss AI/timing, no attack, guard or artificial damage to either actor.
    s.player.setPosition(x,floor-s.player.body.hh);s.player.body.vx=0;s.player.body.vy=0;
    const before=s.stats.damageTaken;
    for(let i=0;i<1800&&s.stats.damageTaken===before;i++)s.frames(1);
    assert.ok(s.stats.damageTaken>before,Ctor.name+' stationary x='+x+' reached within 30s');
  }
});
