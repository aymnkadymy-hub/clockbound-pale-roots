// UI-only acquisition/continuation policy. It never creates an ability or edits health,
// damage, hitboxes, level geometry, time or quest requirements.
export const GIFTS=Object.freeze({
  dash:{name:'Temporal Dash',glyph:'»',hint:'Tap Dash.'},
  chant:{name:'Crystal Chant',glyph:'♪',hint:'Tap Chant. Hold for a stronger wave.'},
  glide:{name:'Silk Glide',glyph:'⌁',hint:'Hold Jump while falling.'},
  airJump:{name:'Glass Step',glyph:'↑',hint:'Jump again in the air.'},
  lastSecond:{name:'The Last Second',glyph:'◷',hint:'Tap Rewind to go back one second.'},
});
export class AcquisitionObserver {
  constructor(){this.known=new Set();this.queue=[];}
  seed(abilities={}) {this.known=new Set(Object.keys(GIFTS).filter(k=>abilities[k]===true));this.queue=[];}
  acquire(key,abilities={}) {
    if(!Object.hasOwn(GIFTS,key)||abilities[key]!==true||this.known.has(key))return false;
    this.known.add(key);this.queue.push(key);return true;
  }
  naturalCarry(abilities={}) {for(const key of Object.keys(GIFTS))this.acquire(key,abilities);}
  shift(){return this.queue.shift();}
}
export class BossClock {
  constructor(seconds=2){this.seconds=seconds;this.scene=null;this.since=null;}
  reset(scene){this.scene=scene;this.since=null;}
  ready(scene){
    if(scene!==this.scene)this.reset(scene);
    if(!scene.bossQuestComplete?.()){this.since=null;return false;}
    const now=(scene.tickCount??0)*(scene.dt??1/60);
    if(this.since===null)this.since=now;
    return now-this.since+1e-9>=this.seconds&&scene.canContinueAfterBoss();
  }
  activate(scene){if(!this.ready(scene))return false;const ok=scene.continueAfterBoss();if(ok)this.since=null;return ok;}
}
// Full darkness is allowed only after committed relay, safe grounded player, no
// nearby live attacks, and an actual boss arena. Unknown states stay visible.
export function safeCinematic(scene) {
  const p=scene.player;
  if(!scene.completed||!scene.boss||!scene.shardInArena?.()||p.health<=0||!p.isOnFloor()||scene.timeStop>0)return false;
  if((scene.enemies??[]).some(e=>e.health>0&&Math.abs(e.x-p.x)<1000))return false;
  if((scene.projectiles??[]).some(q=>q.owner!==p&&q.life>0&&Math.abs(q.x-p.x)<1000))return false;
  const b=scene.boss;
  if((b.shockwaves?.length??0)||(b.spears?.length??0)||(b.webs?.length??0))return false;
  return !(p.body.floorSolid?.thin||p.body.floorSolid?.wade||p.body.floorSolid?.slick);
}
export function worldPoint(scene,renderer,rect,x,y) {
  if(!rect||!(rect.width>0)||!(rect.height>0))return null;
  const [w,h]=renderer.r.viewport,s=Math.min(rect.width/w,rect.height/h);
  const frame=renderer.mobileFrame;const [cx,cy]=scene.camera.center(),zoom=frame?.zoom??1;
  return {x:rect.left+(rect.width-w*s)/2+(w/2+(x-(frame?.cx??cx))*zoom)*s,
    y:rect.top+(rect.height-h*s)/2+(h/2+(y-(frame?.cy??cy))*zoom)*s};
}
export function heroPoint(scene,renderer,rect){return worldPoint(scene,renderer,rect,scene.player.x,scene.player.y-24);}
// 4-second original relay handoff: darkness builds, clock glows briefly, then
// the next stage replaces it without an added stall. Unsafe scenes only show icon.
export function transitionVisual(elapsed,safe,reduced=false){
  const t=Math.max(0,Math.min(4000,elapsed));
  const fade=safe?(reduced?(t>=3200?1:0):Math.min(1,t/2850)):0;
  const clock=t>=2700&&t<4000;
  return {opacity:fade,clock};
}
