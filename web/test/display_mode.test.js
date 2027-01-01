import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visibleViewport,fittedStage,createDisplayMode} from '../display_mode.js';

function events(obj={}) {
  const handlers={};
  return Object.assign(obj,{addEventListener(name,fn){(handlers[name]??=[]).push(fn)},emit(name){for(const f of handlers[name]??[])f()}});
}
function fixture(width=887,height=263) {
  const props=new Map();
  const orientation=events({type:height>width?'portrait-primary':'landscape-primary',locked:false,async lock(type){assert.equal(type,'landscape');this.locked=true;this.type='landscape-primary';this.emit('change')},unlock(){this.locked=false;}});
  const viewport=events({width,height,offsetLeft:0,offsetTop:0});
  const win=events({visualViewport:viewport,innerWidth:887,innerHeight:411,screen:{orientation}});
  const doc=events({documentElement:{style:{setProperty(k,v){props.set(k,v)}}},fullscreenElement:null,fullscreenEnabled:true});
  return {win,doc,orientation,viewport,props};
}

test('S24 observed chrome and proposed immersive viewport scale the same undistorted 1152×648 world',()=>{
  const imgChrome=fittedStage(887,263),imgFull=fittedStage(887,411);
  assert.ok(Math.abs(imgChrome.width-467.56)<.1);assert.ok(Math.abs(imgFull.width-730.67)<.1);
  assert.ok(Math.abs(imgFull.scale/imgChrome.scale-411/263)<.00001);
  for(const image of [imgChrome,imgFull]){assert.ok(image.left>=0&&image.top>=0);assert.ok(Math.abs(image.width/image.height-16/9)<.00001);}
  // All unlocked buttons fit within the predicted safe box on both screen heights.
  for(const [w,h,side] of [[887,263,44],[887,411,48],[667,300,44]]){
    const safeW=w-2*24,safeH=h-2*4,clusterW=3*side+2*5,topWidth=5*48+4*4;
    assert.ok(2*clusterW+10<safeW);
    assert.ok(2*side+8+5+48+5<safeH);
    assert.ok(topWidth+5<safeW);
  }
});
test('visual viewport offsets and dimensions update independently of layout viewport',()=>{
  const {win,doc,viewport,props}=fixture();
  const display=createDisplayMode(win,doc,{mobile:true});
  assert.deepEqual(visibleViewport(win),{left:0,top:0,width:887,height:263});
  viewport.height=411;viewport.offsetLeft=7;viewport.offsetTop=9;viewport.emit('resize');
  assert.equal(props.get('--view-height'),'411px');assert.equal(props.get('--view-left'),'7px');assert.equal(props.get('--view-top'),'9px');
  assert.equal(display.state.blocked,false);
});
test('fullscreen request is synchronous from click, orientation lock best-effort, exit unlocks',async()=>{
  const {win,doc,orientation,viewport}=fixture(411,887);let calls=0;
  doc.documentElement.requestFullscreen=()=>{calls++;doc.fullscreenElement=doc.documentElement;doc.emit('fullscreenchange');return Promise.resolve();};
  doc.exitFullscreen=()=>{doc.fullscreenElement=null;doc.emit('fullscreenchange');return Promise.resolve();};
  const display=createDisplayMode(win,doc,{mobile:true});
  assert.equal(display.state.portrait,true);assert.equal(display.state.blocked,true);
  const entered=display.enter();assert.equal(calls,1,'native request called before returning Promise');
  await entered;await Promise.resolve();
  viewport.width=887;viewport.height=411;viewport.emit('resize');
  assert.equal(display.state.fullscreen,true);assert.equal(orientation.locked,true);assert.equal(display.state.blocked,false);
  await display.exit();assert.equal(display.state.fullscreen,false);assert.equal(orientation.locked,false);
});
test('fullscreen denied or unavailable does not block landscape play; portrait remains paused',async()=>{
  const {win,doc,orientation,viewport}=fixture();
  doc.documentElement.requestFullscreen=()=>Promise.reject(Error('denied'));
  const display=createDisplayMode(win,doc,{mobile:true});
  const pending=display.enter();assert.equal(display.state.blocked,true);
  assert.equal(await pending,false);assert.equal(display.state.blocked,false);assert.match(display.state.message,/declined/);
  orientation.type='portrait-primary';viewport.width=411;viewport.height=887;orientation.emit('change');
  assert.equal(display.state.blocked,true);
  doc.fullscreenEnabled=false;assert.equal(await display.enter(),false);assert.equal(display.state.blocked,true);
  orientation.type='landscape-primary';viewport.width=887;viewport.height=411;orientation.emit('change');
  assert.equal(display.state.blocked,false);display.dismissNotice();assert.equal(display.state.message,'');
});
test('landscape-lock rejection permits manual rotation and native fullscreen exit',async()=>{
  const {win,doc,orientation}=fixture(411,887);
  orientation.lock=()=>Promise.reject(Error('unsupported'));
  doc.documentElement.requestFullscreen=()=>{doc.fullscreenElement=doc.documentElement;doc.emit('fullscreenchange');return Promise.resolve();};
  doc.exitFullscreen=()=>{doc.fullscreenElement=null;doc.emit('fullscreenchange');return Promise.resolve();};
  const display=createDisplayMode(win,doc,{mobile:true});
  assert.equal(await display.enter(),true);assert.equal(display.state.blocked,true);
  orientation.type='landscape-primary';orientation.emit('change');assert.equal(display.state.blocked,false);
  await display.exit();assert.equal(display.state.fullscreen,false);
});
