import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MobileFraming,MOBILE_CAMERA,framingPolicy} from '../render/mobile_framing.js';
import {GameRenderer} from '../render/game_renderer.js';
import {MiniDocument} from '../../engine/render/minidom.js';
import {CradleScene} from '../game/scene_cradle.js';
import {CryptsScene} from '../game/scene_crypts.js';
import {MetropolisScene} from '../game/scene_metropolis.js';
import {TheatreScene} from '../game/scene_theatre.js';
import {GardenScene} from '../game/scene_garden.js';
import {LibraryScene} from '../game/scene_library.js';
import {RiverScene} from '../game/scene_river.js';
import {ClockworksStoryScene} from '../game/scene_clockworks.js';
import {MirrorScene} from '../game/scene_mirror.js';
function stepN(scene,camera,n=90){let frame;for(let i=0;i<n;i++){scene.tick();frame=camera.step(scene);}return frame;}
test('cradle starts and stays at 2.2x while keeping hero within world crop',()=>{
  const scene=new CradleScene(),camera=new MobileFraming();
  const first=stepN(scene,camera,1);assert.equal(first.zoom,2.2);
  const frame=stepN(scene,camera,100);assert.equal(frame.zoom,MOBILE_CAMERA.explorationZoom);assert.equal(frame.policy,'close');
  const hw=576/frame.zoom,hh=324/frame.zoom;
  assert.ok(frame.cx-hw>=scene.player.camera.limitLeft-1e-6);assert.ok(frame.cx+hw<=scene.player.camera.limitRight+1e-6);
  assert.ok(Math.abs(scene.player.x-frame.cx)+60<hw);assert.ok(Math.abs(scene.player.y-frame.cy)+63<hh);
  const screenFraction=63*frame.zoom/648;assert.ok(screenFraction>.20&&screenFraction<.24);
});
test('ordinary foes, hostile projectiles and airborne traversal retain close view; map and bosses widen',()=>{
  const scene=new CradleScene(),camera=new MobileFraming();stepN(scene,camera,100);
  scene.enemies[0].body.cx=scene.player.x+30;scene.player.body.onFloor=false;
  scene.projectiles.push({owner:scene.enemies[0],x:scene.player.x+20,life:1});
  for(let i=0;i<120;i++){scene.tickCount++;const close=camera.step(scene);assert.equal(close.policy,'close');assert.equal(close.zoom,2.2);}
  scene.input.press('map');scene.tickCount++;assert.equal(camera.step(scene).zoom,1);
  const crypts=new CryptsScene(),fightCamera=new MobileFraming();crypts.frames(1);assert.equal(fightCamera.step(crypts).zoom,2.2);
  crypts.boss.active=true;crypts.tickCount++;
  const widening=fightCamera.step(crypts);assert.equal(widening.policy,'wide');assert.ok(widening.zoom<2.2&&widening.zoom>1);
  let fight;for(let i=0;i<90;i++){crypts.tickCount++;fight=fightCamera.step(crypts);}
  assert.equal(fight.zoom,1);assert.deepEqual([fight.cx,fight.cy],crypts.camera.center());
});
test('all original regions retain bounds; each live boss forces original 1152×648 framing',()=>{
  for(const Ctor of [CradleScene,CryptsScene,MetropolisScene,TheatreScene,GardenScene,LibraryScene,RiverScene,ClockworksStoryScene,MirrorScene]){
    const scene=new Ctor(),camera=new MobileFraming();const frame=stepN(scene,camera,70);
    assert.ok(Number.isFinite(frame.cx)&&Number.isFinite(frame.cy)&&frame.zoom>=1&&frame.zoom<=2.2,Ctor.name);
    if(frame.zoom>1){
      const hw=576/frame.zoom,hh=324/frame.zoom,c=scene.player.camera;
      assert.ok(frame.cx-hw>=c.limitLeft-1e-6&&frame.cx+hw<=c.limitRight+1e-6,Ctor.name);
      assert.ok(frame.cy-hh>=c.limitTop-1e-6&&frame.cy+hh<=c.limitBottom+1e-6,Ctor.name);
      assert.ok(Math.abs(scene.player.x-frame.cx)<hw&&Math.abs(scene.player.y-frame.cy)<hh,Ctor.name);
    }
    if(scene.boss){scene.boss.active=true;let wide;for(let i=0;i<90;i++){scene.tickCount++;wide=camera.step(scene);}assert.equal(wide.zoom,1,Ctor.name);assert.deepEqual([wide.cx,wide.cy],scene.camera.center());}
  }
});
test('actual rendered SVG scales only world; identical simulation checksums vs original camera',()=>{
  const base=new CradleScene(),mobile=new CradleScene();
  const r=new GameRenderer(new MiniDocument(),mobile,{mobileFraming:true});
  for(let i=0;i<100;i++){base.tick();mobile.tick();if(i%4===0)r.render();}
  r.render();
  assert.equal(mobile.checksum(),base.checksum());assert.deepEqual(mobile.camera.center(),base.camera.center());
  assert.equal(r.r.root.getAttribute('viewBox'),'0 0 1152 648');assert.equal(r.r.root.getAttribute('preserveAspectRatio'),'xMidYMid meet');
  assert.match(r.r.world.getAttribute('transform'),/scale\(2\.2\)/);assert.equal(r.r.screen.getAttribute('transform'),null);
  assert.equal(r.r.screen.children.some(n=>n.getAttribute('id')==='hud'),true);
  mobile.enemies[0].body.cx=mobile.player.x+500;r.render();
  assert.match(r.r.world.getAttribute('transform'),/scale\(2\.2\)/);assert.equal(r.r.screen.getAttribute('transform'),null);
  const desktop=new GameRenderer(new MiniDocument(),base);desktop.render();assert.equal(desktop.mobileFrame,undefined);
});

test('boss death animation and outstanding original reward retain wide presentation',()=>{
  for(const Ctor of [CryptsScene,TheatreScene,GardenScene,ClockworksStoryScene,MirrorScene]){
    const scene=new Ctor(),boss=scene.boss,camera=new MobileFraming();
    boss.health=0;boss.active=true;if('mode' in boss)boss.mode='dying';else boss.state='dying';
    assert.equal(camera.step(scene).policy,'wide',Ctor.name);
    if('mode' in boss)boss.mode='dead';else boss.state='dead';
    if(scene.data.id==='crypts')boss.firstLight={collected:false};else if(scene.data.id==='theatre')boss.echo={collected:false};else if(scene.data.id!=='mirror')boss.reward={collected:false};
    assert.equal(camera.step(scene).policy,'wide',Ctor.name);
  }
});

test('sustained real movement, jump and blade near a normal foe stay 2.2x without simulation divergence',()=>{
  const a=new CradleScene(),b=new CradleScene(),camera=new MobileFraming();
  for(const scene of [a,b])scene.enemies[0].body.cx=scene.player.x+250;
  for(let i=0;i<80;i++){
    for(const scene of [a,b]){
      if(i===0)scene.input.press('move_right');
      if(i===12)scene.input.press('jump');if(i===22)scene.input.release('jump');
      if(i===30)scene.input.press('attack');if(i===31)scene.input.release('attack');
      scene.tick();
    }
    const frame=camera.step(b);assert.equal(a.checksum(),b.checksum());
    if(b.player.health>0)assert.equal(frame.zoom,2.2);
  }
  assert.ok(b.player.x>140,'actual movement occurred');
});
