// Browser presentation only. Never changes the logical game/camera viewport (1152×648).
export function visibleViewport(win) {
  const v=win.visualViewport;
  const positive=(n,fallback)=>Number.isFinite(n)&&n>0?n:fallback;
  const offset=n=>Number.isFinite(n)?Math.max(0,n):0;
  return {
    left:offset(v?.offsetLeft), top:offset(v?.offsetTop),
    width:positive(v?.width,positive(win.innerWidth,1152)),
    height:positive(v?.height,positive(win.innerHeight,648))
  };
}

export function fittedStage(width,height,[worldW,worldH]=[1152,648]) {
  const scale=Math.min(width/worldW,height/worldH);
  return {scale,width:worldW*scale,height:worldH*scale,left:(width-worldW*scale)/2,top:(height-worldH*scale)/2};
}

export function createDisplayMode(win,doc,{mobile=false,onChange=()=>{}}={}) {
  const state={mobile,fullscreen:false,portrait:false,pending:false,blocked:false,message:''};
  let orientationLocked=false, lockPending=false;
  const hasFullscreen=()=>!!(doc.fullscreenElement||doc.webkitFullscreenElement);
  const orientation=()=>win.screen?.orientation;
  const unlock=()=>{ if(orientationLocked){ try{ orientation()?.unlock?.(); }catch{/* optional */} orientationLocked=false; } };
  function sync() {
    const box=visibleViewport(win);
    const full=hasFullscreen(), becameFull=full&&!state.fullscreen;
    if (state.fullscreen&&!full) unlock();
    state.fullscreen=full; if(full && state.message.startsWith('Full screen'))state.message='';
    // Physical orientation if exposed; viewport ratio otherwise. No CSS rotation trick.
    const type=orientation()?.type;
    state.portrait=mobile && (typeof type==='string' && /^(portrait|landscape)/.test(type) ? type.startsWith('portrait') : box.height>box.width);
    state.blocked=state.portrait||state.pending;
    for (const [key,value] of Object.entries(box)) doc.documentElement.style?.setProperty?.('--view-'+key,value+'px');
    onChange({...state,box});
    if(becameFull) void attemptLandscape();
  }
  async function attemptLandscape() {
    if(!mobile||!hasFullscreen()||!orientation()?.lock||orientationLocked||lockPending)return;
    lockPending=true;
    try{ await orientation().lock('landscape'); if(hasFullscreen())orientationLocked=true; else orientation()?.unlock?.(); }
    catch{/* rotate manually if lock is refused */}
    finally{lockPending=false;}
  }
  // The native request MUST be invoked synchronously in the real click handler.
  // API absence or refusal never prevents normal landscape browser play.
  function enter() {
    if(hasFullscreen()){void attemptLandscape();sync();return Promise.resolve(true);}
    if(state.pending)return Promise.resolve(false);
    const root=doc.documentElement, request=root.requestFullscreen||root.webkitRequestFullscreen;
    if(typeof request!=='function'||doc.fullscreenEnabled===false){
      state.message='Full screen is unavailable in this browser. Rotate to landscape and continue in the browser.';sync();return Promise.resolve(false);
    }
    state.pending=true;state.message='';sync();
    let result;
    try{result=request.call(root);}catch{state.pending=false;state.message='Full screen was declined. Rotate to landscape and continue in the browser.';sync();return Promise.resolve(false);}
    return Promise.resolve(result).then(()=>{
      if(hasFullscreen())return true;
      state.message='Full screen is unavailable in this browser. Continue in landscape.';
      return false;
    }).catch(()=>{state.message='Full screen was declined. Rotate to landscape and continue in the browser.';return false;})
      .finally(()=>{state.pending=false;sync();});
  }
  function exit() {
    if(!hasFullscreen()){unlock();sync();return Promise.resolve(true);}
    const close=doc.exitFullscreen||doc.webkitExitFullscreen;
    if(typeof close!=='function'){state.message='Use the browser or system Back control to leave full screen.';sync();return Promise.resolve(false);}
    state.message='';
    try{return Promise.resolve(close.call(doc)).then(()=>{unlock();sync();return true;}).catch(()=>{state.message='Use the browser or system Back control to leave full screen.';sync();return false;});}
    catch{state.message='Use the browser or system Back control to leave full screen.';sync();return Promise.resolve(false);}
  }
  const toggle=()=>hasFullscreen()?exit():enter();
  for(const event of ['resize','orientationchange'])win.addEventListener?.(event,sync);
  for(const event of ['resize','scroll'])win.visualViewport?.addEventListener?.(event,sync);
  orientation()?.addEventListener?.('change',sync);
  for(const event of ['fullscreenchange','webkitfullscreenchange'])doc.addEventListener?.(event,sync);
  sync();
  function dismissNotice(){if(state.message){state.message='';sync();}}
  return {state,sync,enter,exit,toggle,dismissNotice};
}
