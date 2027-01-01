import {controlIcon} from './control_icons.js';
// Project a 48px contextual E into a safe visible rectangle, avoiding permanent controls.
export function placeNpcPrompt(point,rect,obstacles=[],size=48){
  if(!point||!rect||!Number.isFinite(point.x)||!Number.isFinite(point.y)||!(rect.width>=size&&rect.height>=size))return null;
  const half=size/2,margin=4,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const overlaps=(x,y,b)=>b&&b.width>0&&b.height>0&&x+half+margin>b.left&&x-half-margin<b.left+b.width&&y+half+margin>b.top&&y-half-margin<b.top+b.height;
  for(const [dx,dy] of [[0,0],[0,-52],[-52,0],[52,0],[0,-104],[-52,-52],[52,-52]]){
    const x=clamp(point.x+dx,rect.left+half+margin,rect.left+rect.width-half-margin);
    const y=clamp(point.y+dy,rect.top+half+margin,rect.top+rect.height-half-margin);
    if(Math.hypot(x-point.x,y-point.y)>120||obstacles.some(b=>overlaps(x,y,b)))continue;
    return {x:x-rect.left,y:y-rect.top};
  }
  return null;
}
// A small CSS-pixel margin for fresh near-misses, not a screen-wide catch.
// Rank by distance to the actual target rectangle, then its center; stable
// list order breaks exact ties. One eligible control, never two.
export const TOUCH_SLOP=10;
export function nearestTouchTarget(point,candidates,slop=TOUCH_SLOP,clip=null){
  if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y)||slop<0)return null;
  if(clip&&(point.x<clip.left||point.x>clip.left+clip.width||point.y<clip.top||point.y>clip.top+clip.height))return null;
  let best=null;
  for(const c of candidates){
    const r=c.rect;if(c.hidden||c.disabled||!r||!(r.width>0&&r.height>0)||!Number.isFinite(r.left)||!Number.isFinite(r.top))continue;
    const dx=Math.max(r.left-point.x,0,point.x-(r.left+r.width)),dy=Math.max(r.top-point.y,0,point.y-(r.top+r.height));
    const center=Math.hypot(point.x-(r.left+r.width/2),point.y-(r.top+r.height/2));
    const distance=c.shape==='circle'?Math.max(0,center-Math.min(r.width,r.height)/2):Math.hypot(dx,dy);if(distance>slop)continue;
    if(!best||distance<best.distance-1e-7||(Math.abs(distance-best.distance)<=1e-7&&center<best.center-1e-7))best={target:c.target,distance,center};
  }
  return best?.target??null;
}
// Normalize a fixed-center stick against its visible circle. Hysteresis avoids
// flickering at the dead zone; a held upward direction is still one action.
export function joystickPosition(point,rect,previous={horizontal:0,jump:false,walk:false}){
  if(!rect||!(rect.width>0&&rect.height>0)||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return null;
  const radius=Math.min(rect.width,rect.height)/2;
  let x=(point.x-rect.left-rect.width/2)/radius,y=(point.y-rect.top-rect.height/2)/radius;
  const magnitude=Math.max(1,Math.hypot(x,y));x/=magnitude;y/=magnitude;
  const horizontal=x>=.30?1:x<=-.30?-1:previous.horizontal*x>.18?previous.horizontal:0;
  const jump=previous.jump?y<-.30:y<=-.55;
  // Small deflection invokes the original stealth/slow Walk action. A
  // separate radial hysteresis avoids toggling speed near the transition.
  const magnitude01=Math.hypot(x,y);
  const walk=!!horizontal&&magnitude01<=(previous.walk&&previous.horizontal===horizontal ? .70 : .62);
  const actions=[];
  if(horizontal)actions.push(horizontal<0?'move_left':'move_right');
  if(jump)actions.push('jump');
  if(walk)actions.push('walk');
  return {horizontal,jump,walk,x,y,actions};
}
// Semantic, independently captured multi-touch controls. All actions remain the existing input map.
export function installTouchControls({ setSource, releaseSource, pause, advance, force = false }) {
  const coarse = typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches);
  if (!coarse && !force) return null;

  const root = document.createElement('nav');
  root.id = 'touch'; root.setAttribute('aria-label', 'Touch game controls');
  const active = new Map();
  let joystick=null, stickOwner=null, stickEnabled=true, stickState={horizontal:0,jump:false,walk:false};
  const buttons = new Map(), nearPressers=new Map();
  const group = (className, label) => {
    const node = document.createElement('div'); node.className = className; node.setAttribute('role','group'); node.setAttribute('aria-label',label); root.append(node); return node;
  };
  const left = group('touch-cluster touch-left','Movement');
  const right = group('touch-cluster touch-right','Combat and interaction');
  const top = group('touch-top','Game options');
  function sync(b) {
    const held = [...active.values()].some(v => v === b);
    b.classList.toggle('held', held); b.setAttribute('aria-pressed', String(held));
  }
  function drop(id,cancelled=false) {
    const b = active.get(id);
    if (!b) return;
    active.delete(id); releaseSource(id,cancelled,b===joystick);
    if(b===joystick){
      stickOwner=null;stickState={horizontal:0,jump:false,walk:false};paintStick(0,0);
      joystick.classList.toggle('held',false);
      const pointerId=Number(id.slice(6));
      try{if(joystick.hasPointerCapture?.(pointerId))joystick.releasePointerCapture?.(pointerId);}catch{/* already released */}
    }else sync(b);
  }
  const clear = () => { for (const id of [...active.keys()]) drop(id,true); };
  function actionButton(parent, key, label, symbol, actions, primary = false) {
    const b = document.createElement('button'); b.type='button'; b.className = 'touch-button' + (primary ? ' touch-primary' : '');
    b.setAttribute('aria-label',label); b.setAttribute('aria-pressed','false'); b.dataset.action=key;
    const icon = document.createElement('span'); icon.className='touch-icon'; icon.setAttribute('aria-hidden','true'); if(key.startsWith('npc-'))icon.textContent='E';else icon.appendChild(controlIcon(document,key,symbol));
    const word = document.createElement('span'); word.textContent=label; word.className='touch-label'; b.append(icon,word);
    const hold = (id) => { if(root.hidden||b.hidden||b.disabled)return false;if (active.has(id)) drop(id,true); active.set(id,b); setSource(id,actions); sync(b);return true; };
    const pressPointer=e=>{
      if(e.button!==0&&e.pointerType!=='touch')return false;
      if(!hold('touch:'+e.pointerId))return false;e.preventDefault();
      try{b.setPointerCapture(e.pointerId);}catch{/* capture can fail if pointer was cancelled */}
      return true;
    };
    b.addEventListener('pointerdown',pressPointer);
    // Only holdable actions on the thumb clusters are forgiving. The
    // one-shot Continue/Pause buttons and floating NPC target require direct hits.
    if(parent===right)nearPressers.set(b,pressPointer);
    for (const event of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(event,e => drop('touch:' + e.pointerId,event!=='pointerup'));
    b.addEventListener('keydown',e => { if (e.code==='Space'||e.code==='Enter') {e.preventDefault(); if(!e.repeat)hold('touchkey:'+key);} });
    b.addEventListener('keyup',e => { if(e.code==='Space'||e.code==='Enter'){e.preventDefault();drop('touchkey:'+key);} });
    b.addEventListener('blur',()=>drop('touchkey:'+key,true));
    parent.append(b); buttons.set(key,b); return b;
  }
  function option(parent, label, symbol, callback, key=label.toLowerCase()) {
    const b=document.createElement('button'); b.type='button'; b.className='touch-option'; b.setAttribute('aria-label',label);
    const icon=document.createElement('span'); icon.className='touch-icon'; icon.setAttribute('aria-hidden','true');icon.appendChild(controlIcon(document,key,symbol));
    const word=document.createElement('span'); word.textContent=label; word.className='touch-option-label'; b.append(icon,word); b.addEventListener('click',callback); parent.append(b); return b;
  }
  joystick=document.createElement('div');joystick.className='touch-joystick';joystick.dataset.action='joystick';
  joystick.setAttribute('role','group');joystick.setAttribute('aria-label','Joystick: tilt gently to walk, farther to run; push up to jump');
  const stickKnob=document.createElement('span');stickKnob.className='joystick-knob';stickKnob.setAttribute('aria-hidden','true');
  stickKnob.appendChild(controlIcon(document,'joystick'));joystick.append(stickKnob);left.append(joystick);
  function paintStick(x,y){
    joystick.style?.setProperty?.('--stick-x',(x*100*0.60)+'%');
    joystick.style?.setProperty?.('--stick-y',(y*100*0.60)+'%');
  }
  function moveStick(e){
    const id='touch:'+e.pointerId;
    if(stickOwner!==id||root.hidden)return;
    const position=joystickPosition({x:e.clientX,y:e.clientY},joystick.getBoundingClientRect?.(),stickState);
    if(!position)return;
    stickState=position;paintStick(position.x,position.y);setSource(id,position.actions);e.preventDefault();
  }
  function pressStick(e){
    const id='touch:'+e.pointerId,rect=joystick.getBoundingClientRect?.();
    if(root.hidden||document.hidden||!stickEnabled||stickOwner!==null||active.has(id)||(e.button!==0&&e.pointerType!=='touch'))return false;
    if(!nearestTouchTarget({x:e.clientX,y:e.clientY},[{target:joystick,rect,shape:'circle'}],TOUCH_SLOP,root.getBoundingClientRect?.()))return false;
    stickOwner=id;active.set(id,joystick);stickState={horizontal:0,jump:false,walk:false};
    joystick.classList.toggle('held',true);moveStick(e);
    try{joystick.setPointerCapture(e.pointerId);}catch{/* document move/release fallback */}
    return true;
  }
  joystick.addEventListener('pointerdown',pressStick);
  joystick.addEventListener('pointermove',moveStick);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,e=>{
    const id='touch:'+e.pointerId;if(stickOwner===id)drop(id,event!=='pointerup');
  });
  nearPressers.set(joystick,pressStick);
  actionButton(right,'slide','Slide','↘',['slide']);
  const guard=actionButton(right,'guard','Guard','⬡',['guard','down']);
  const dash=actionButton(right,'dash','Dash','»',['temporal_dash']);
  const chant=actionButton(right,'chant','Chant','♪',['chant']);
  const chantTimer=document.createElement('span');chantTimer.className='chant-countdown';chantTimer.hidden=true;chantTimer.setAttribute('aria-hidden','true');chant.appendChild(chantTimer);
  const interact=actionButton(right,'interact','Interact','✦',['interact']);
  const npcFixed=actionButton(right,'npc-fixed','Talk','E',['interact']);
  const clockButton=option(right,'Continue','◷',()=>advance?.(),'continue'); clockButton.dataset.action='continue';clockButton.hidden=true;
  const rewind=actionButton(right,'rewind','Rewind','◷',['rewind']);
  actionButton(right,'attack','Blade','╱',['attack'],true);
  actionButton(right,'jump','Jump','↑',['jump'],true);
  actionButton(top,'map','Map','⌑',['map']);
  option(top,'Pause','Ⅱ',pause);
  const npcFloating=actionButton(root,'npc-floating','Talk','E',['interact']);
  document.body.appendChild(root); document.documentElement.classList.add('touch');

  function interactiveTarget(target){
    for(let node=target;node;node=node.parentElement??node.parentNode){
      if(['BUTTON','INPUT','TEXTAREA','SELECT','A','SUMMARY'].includes(node.tagName?.toUpperCase())||node.isContentEditable)return true;
      if(node===root)break;
    }
    return false;
  }
  // Document bubbling sees near misses just OUTSIDE a cluster too. The
  // nearest-rect slop and safe visible rectangle strictly bound what it can
  // capture; direct button events already own their pointer and are ignored.
  document.addEventListener?.('pointerdown',e=>{
    const id='touch:'+e.pointerId;
    if(root.hidden||document.hidden||e.pointerType!=='touch'||active.has(id)||e.defaultPrevented||interactiveTarget(e.target))return;
    const point={x:e.clientX,y:e.clientY},rect=root.getBoundingClientRect?.();
    if(!rect||!(rect.width>0&&rect.height>0))return;
    // A nearby menu/Map group, floating NPC, or deliberate Continue target
    // must never be mistaken for a thumb attack. Their direct hits own UI.
    const protectedButtons=[top,npcFloating,clockButton];
    if(nearestTouchTarget(point,protectedButtons.map(b=>({target:b,rect:b.getBoundingClientRect?.(),hidden:b.hidden,disabled:b.disabled})),4,rect))return;
    const candidates=[...nearPressers.keys()].map(b=>({target:b,rect:b.getBoundingClientRect?.(),hidden:b.hidden||(b===joystick&&stickOwner!==null),disabled:b.disabled,shape:b===joystick?'circle':undefined}));
    const target=nearestTouchTarget(point,candidates,TOUCH_SLOP,rect);
    if(target)nearPressers.get(target)(e);
  });
  // Capture normally routes release to the original button. Document-level
  // idempotent release also clears ownership if capture was refused.
  // Do not clear on a global lostpointercapture: transferring implicit
  // touch capture from the stage can emit a lost event for the old target.
  // The selected button's own listener handles its actual capture loss.
  document.addEventListener?.('pointermove',moveStick);
  for(const event of ['pointerup','pointercancel'])document.addEventListener?.(event,e=>drop('touch:'+e.pointerId,event!=='pointerup'));
  globalThis.window?.addEventListener?.('orientationchange',clear);
  globalThis.window?.addEventListener?.('resize',()=>{if(stickOwner!==null)drop(stickOwner,true);});


  function update(abilities) {
    for (const [b,on] of [[dash,abilities.dash],[chant,abilities.chant],[rewind,abilities.lastSecond]]) {
      if (!on && !b.hidden) for (const [id,activeButton] of active) if (activeButton===b) drop(id,true);
      b.hidden=!on;
    }
  }
  // Contact ownership is not proof of a successful guard. Read-only status
  // must never disable the button or drop its Guard+Down chord.
  function updateCombatStatus(player){
    if(!player)return;
    stickEnabled=player.health>0;if(!stickEnabled&&stickOwner!==null)drop(stickOwner,true);
    const requested=!!player.input?.isPressed('guard');
    const activeGuard=player.health>0&&player.isGuarding;
    const guardState=activeGuard?'active':requested?'queued':'idle';
    if(guard.dataset.combatState!==guardState){guard.dataset.combatState=guardState;
      guard.setAttribute('aria-label',guardState==='active'?'Guard: active':guardState==='queued'?'Guard: held, not active':'Guard');}
    const dashState=player.silkRemaining>0?'silked':player.dashCooldownRemaining>0?'cooldown':player.health<=0||player._hurtRemaining>0||player.isDashing()?'busy':'ready';
    if(dash.dataset.combatState!==dashState){dash.dataset.combatState=dashState;dash.setAttribute('aria-label',dashState==='silked'?'Dash: silk bound':dashState==='cooldown'?'Dash: recharging':dashState==='busy'?'Dash: temporarily unavailable':'Dash');}
    const ratio=Math.max(0,Math.min(1,1-player.dashCooldownRemaining/Math.max(.01,player.dashCooldown)));
    dash.style?.setProperty?.('--dash-charge',Math.round(ratio*100)+'%');
    const chantState=player.chantCharging?'charging':player.chantCooldownRemaining>0?'cooldown':player.health<=0||player._hurtRemaining>0?'busy':'ready';
    const label=chantState==='cooldown'?String(player.chantCountdown??Math.ceil(player.chantCooldownRemaining)):'';
    chant.dataset.combatState=chantState;chantTimer.hidden=!label;chantTimer.textContent=label;
    chant.setAttribute('aria-label',chantState==='cooldown'?'Chant: '+label+' seconds':chantState==='charging'?'Chant: charging':chantState==='busy'?'Chant: temporarily unavailable':'Chant: ready');
    chant.style?.setProperty?.('--chant-charge',Math.round((player.chantChargeFraction??0)*100)+'%');
  }
  update({});
  function setEnabled(enabled) { if(!enabled)clear(); root.hidden=!enabled; }
  let near=false,nearRelay=false,nearNpc=false,npcPoint=null,canAdvance=false;
  function context() {
    const rootRect=root.getBoundingClientRect?.(),size=Math.min(56,Math.max(48,(rootRect?.height??0)*.135));
    const anchored=near&&nearNpc?placeNpcPrompt(npcPoint,rootRect,[left,right,top].map(g=>g.getBoundingClientRect?.()),size):null;
    if(anchored){npcFloating.style.left=anchored.x+'px';npcFloating.style.top=anchored.y+'px';npcFloating.style.width=size+'px';npcFloating.style.height=size+'px';}
    npcFloating.hidden=!anchored;
    npcFixed.hidden=!(near&&nearNpc&&!anchored);
    const clock=canAdvance&&(!near||nearRelay||!!anchored);
    clockButton.hidden=!clock;
    interact.hidden=!near||nearNpc||clock;
    for(const [id,b] of active)if((b===interact||b===npcFixed||b===npcFloating)&&b.hidden)drop(id);
    interact.classList.toggle('ready',!interact.hidden);
  }
  function setInteractReady(ready,relay=false,npc=false,point=null) { near=!!ready;nearRelay=!!relay;nearNpc=!!npc;npcPoint=point;context(); }
  function setContinue(ready,final=false) {
    canAdvance=!!ready;clockButton.children[1].textContent=final?'Finish':'Continue';
    clockButton.setAttribute('aria-label',final?'Finish the journey':'Continue to the next region');context();
  }
  context();
  function getTarget(key) {return buttons.get({dash:'dash',chant:'chant',glide:'jump',airJump:'jump',lastSecond:'rewind'}[key]);}
  return { root, update, updateCombatStatus, clear, setEnabled, setInteractReady, setContinue, getTarget };
}
