// Render-only framing. The deterministic scene camera, level, hitboxes, AI and timers
// remain untouched. Close exploration uses a smaller visible world rectangle, not
// resized character geometry. Keep ordinary traversal and fights close at the owner's request; widen only for boss presentation and explicit full-view UI.
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const finite=(n,fallback)=>Number.isFinite(n)?n:fallback;
const lerp=(a,b,t)=>a+(b-a)*t;

export const MOBILE_CAMERA = Object.freeze({
  explorationZoom:2.2, // compact hero ~60 world units => ~20% of 648px logical view
  stableSeconds:.35,
  trackRate:14, widenRate:13, approachRate:7,
});

export function framingPolicy(scene) {
  const p=scene.player,x=p.x;
  if(p.health<=0||scene.ending||scene.timeStop>0||scene.input?.isPressed('map'))return 'critical';
  const boss=scene.boss,d=scene.data?.boss;
  // Bosses deliberately retain the original readable framing, including death and
  // actual reward pickup. Ordinary foes, shots, jumps and terrain never zoom out.
  if(boss && (boss.state==='dying' || (boss.health<=0 && (scene.data?.id==='mirror' || (boss.reward??boss.firstLight) && !(boss.reward??boss.firstLight).collected))))return 'wide';
  if(boss?.health>0 && (boss.active || (d&&x>=d.arenaLeft-650&&x<=d.arenaRight+500)))return 'wide';
  return 'close';
}
export class MobileFraming {
  constructor(viewport=[1152,648]) { this.viewport=viewport;this.zoom=1;this.safeTime=0;this.lastTick=null;this.focus=null; }
  step(scene) {
    const tick=scene.tickCount??0,dt=this.lastTick===null?0:clamp((tick-this.lastTick)*(scene.dt??1/60),0,.25);
    const first=this.lastTick===null;this.lastTick=tick;
    const original=scene.camera.center(),p=scene.player,policy=framingPolicy(scene);
    if(first&&policy==='close'){this.zoom=MOBILE_CAMERA.explorationZoom;this.safeTime=MOBILE_CAMERA.stableSeconds;}
    this.safeTime=policy==='close'?this.safeTime+dt:0;
    const target=this.safeTime>=MOBILE_CAMERA.stableSeconds?MOBILE_CAMERA.explorationZoom:1;
    if(policy==='critical'){this.zoom=1;this.focus=null;}
    else {
      const rate=target<this.zoom?MOBILE_CAMERA.widenRate:MOBILE_CAMERA.approachRate;
      this.zoom=lerp(this.zoom,target,1-Math.exp(-rate*dt));
      if(Math.abs(this.zoom-target)<.008)this.zoom=target;
    }
    if(this.zoom===1)return {cx:original[0],cy:original[1],zoom:1,policy};
    const [w,h]=this.viewport,hw=w/(2*this.zoom),hh=h/(2*this.zoom);
    const cfg=p.camera??{};
    const limits={l:finite(cfg.limitLeft,-Infinity),r:finite(cfg.limitRight,Infinity),t:finite(cfg.limitTop,-Infinity),b:finite(cfg.limitBottom,Infinity)};
    const bound=(v,lo,hi,half)=>clamp(v,lo+half,Math.max(lo+half,hi-half));
    const wantX=bound(p.x+(p.facing<0?-55:55),limits.l,limits.r,hw);
    const wantY=bound(p.y-48,limits.t,limits.b,hh);
    if(!this.focus)this.focus=[wantX,wantY];
    else { const a=1-Math.exp(-MOBILE_CAMERA.trackRate*dt);this.focus=[lerp(this.focus[0],wantX,a),lerp(this.focus[1],wantY,a)]; }
    const blend=(this.zoom-1)/(MOBILE_CAMERA.explorationZoom-1);
    let cx=lerp(original[0],this.focus[0],blend),cy=lerp(original[1],this.focus[1],blend);
    // Keep the complete original hero and its immediate footing on-screen even
    // during fast movement or after a checkpoint. Clamp only render centre.
    cx=clamp(cx,p.x-hw+90,p.x+hw-90);cy=clamp(cy,p.y-hh+72,p.y+hh-72);
    cx=bound(cx,limits.l,limits.r,hw);cy=bound(cy,limits.t,limits.b,hh);
    return {cx,cy,zoom:this.zoom,policy};
  }
}
