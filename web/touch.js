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
// Semantic, independently captured multi-touch controls. All actions remain the existing input map.
export function installTouchControls({ setSource, releaseSource, pause, advance, force = false }) {
  const coarse = typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches);
  if (!coarse && !force) return null;

  const root = document.createElement('nav');
  root.id = 'touch'; root.setAttribute('aria-label', 'Touch game controls');
  const active = new Map();
  const buttons = new Map();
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
  function drop(id) {
    const b = active.get(id);
    if (!b) return;
    active.delete(id); releaseSource(id); sync(b);
  }
  const clear = () => { for (const id of [...active.keys()]) drop(id); };
  function actionButton(parent, key, label, symbol, actions, primary = false) {
    const b = document.createElement('button'); b.type='button'; b.className = 'touch-button' + (primary ? ' touch-primary' : '');
    b.setAttribute('aria-label',label); b.setAttribute('aria-pressed','false'); b.dataset.action=key;
    const icon = document.createElement('span'); icon.className='touch-icon'; icon.setAttribute('aria-hidden','true'); if(key.startsWith('npc-'))icon.textContent='E';else icon.appendChild(controlIcon(document,key,symbol));
    const word = document.createElement('span'); word.textContent=label; word.className='touch-label'; b.append(icon,word);
    const hold = (id) => { if (active.has(id)) drop(id); active.set(id,b); setSource(id,actions); sync(b); };
    b.addEventListener('pointerdown', e => {
      if (e.button !== 0 && e.pointerType !== 'touch') return;
      e.preventDefault();
      hold('touch:' + e.pointerId);
      try { b.setPointerCapture(e.pointerId); } catch { /* capture can fail if pointer was cancelled */ }
    });
    for (const event of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(event,e => drop('touch:' + e.pointerId));
    b.addEventListener('keydown',e => { if (e.code==='Space'||e.code==='Enter') {e.preventDefault(); if(!e.repeat)hold('touchkey:'+key);} });
    b.addEventListener('keyup',e => { if(e.code==='Space'||e.code==='Enter'){e.preventDefault();drop('touchkey:'+key);} });
    b.addEventListener('blur',()=>drop('touchkey:'+key));
    parent.append(b); buttons.set(key,b); return b;
  }
  function option(parent, label, symbol, callback, key=label.toLowerCase()) {
    const b=document.createElement('button'); b.type='button'; b.className='touch-option'; b.setAttribute('aria-label',label);
    const icon=document.createElement('span'); icon.className='touch-icon'; icon.setAttribute('aria-hidden','true');icon.appendChild(controlIcon(document,key,symbol));
    const word=document.createElement('span'); word.textContent=label; word.className='touch-option-label'; b.append(icon,word); b.addEventListener('click',callback); parent.append(b); return b;
  }
  actionButton(left,'walk','Walk','◇',['walk']);
  actionButton(left,'left','Left','◀',['move_left'],true);
  actionButton(left,'right','Right','▶',['move_right'],true);
  actionButton(right,'slide','Slide','↘',['slide']);
  actionButton(right,'guard','Guard','⬡',['guard','down']);
  const dash=actionButton(right,'dash','Dash','»',['temporal_dash']);
  const chant=actionButton(right,'chant','Chant','♪',['chant']);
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

  function update(abilities) {
    for (const [b,on] of [[dash,abilities.dash],[chant,abilities.chant],[rewind,abilities.lastSecond]]) {
      if (!on && !b.hidden) for (const [id,activeButton] of active) if (activeButton===b) drop(id);
      b.hidden=!on;
    }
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
  return { root, update, clear, setEnabled, setInteractReady, setContinue, getTarget };
}
