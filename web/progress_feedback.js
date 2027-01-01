import {GIFTS,heroPoint,transitionVisual} from './progress_ux.js';
import {controlIcon} from './control_icons.js';

const clamp=(x)=>Math.min(1,Math.max(0,x));
const easing=x=>1-(1-x)**3;
export class ProgressFeedback {
  constructor(doc,observer,{reduced=false}={}){
    this.doc=doc;this.observer=observer;this.reduced=reduced;
    this.fx=doc.getElementById('unlock-fx');this.stars=doc.getElementById('unlock-stars');this.orb=doc.getElementById('unlock-orb');
    this.toast=doc.getElementById('unlock-toast');this.veil=doc.getElementById('transition-veil');
    this.dark=doc.getElementById('transition-dark');this.clock=doc.getElementById('transition-clock');this.bell=doc.getElementById('arrival-bell');
    this.active=null;this.bellUntil=0;this.highlight=null;
  }
  stopUnlock(){if(this.fx)this.fx.hidden=true;if(this.toast)this.toast.hidden=true;this.highlight?.classList.remove?.('unlock-glow');this.highlight=null;this.active=null;}
  begin(key,now) {
    const gift=GIFTS[key];if(!gift)return;
    this.active={key,now};
    if(this.toast){this.toast.querySelector('strong').textContent=gift.name;this.toast.querySelector('span').textContent=gift.hint;this.toast.hidden=false;}
    if(this.orb){this.orb.textContent='';this.orb.appendChild(controlIcon(this.doc,({glide:'jump',airJump:'jump',lastSecond:'rewind'}[key]??key),gift.glyph));}
  }
  update(now,{scene,renderer,touch,visible=true}){
    if(!visible){if(this.fx)this.fx.hidden=true;if(this.toast)this.toast.hidden=true;if(this.bell)this.bell.hidden=true;return;}
    if(this.bell)this.bell.hidden=now>=this.bellUntil;
    if(!this.active){const key=this.observer.shift();if(key)this.begin(key,now);}
    if(!this.active)return;
    const age=now-this.active.now,key=this.active.key;
    if(age>=1700){this.stopUnlock();return;}
    if(this.toast)this.toast.hidden=false;
    const target=touch?.getTarget(key),a=heroPoint(scene,renderer,renderer.r.root.getBoundingClientRect?.()),rect=target?.getBoundingClientRect?.();
    const valid=!!a&&rect&&rect.width>0&&rect.height>0&&!target.hidden;
    if(this.reduced||!valid){
      if(this.fx)this.fx.hidden=true;
      if(target&&!target.hidden&&this.highlight!==target){target.classList.add('unlock-glow');this.highlight=target;}
      return;
    }
    if(this.fx)this.fx.hidden=false;
    if(age<310){
      if(this.stars){this.stars.hidden=false;this.stars.style.transform=`translate(${a.x}px,${a.y}px) scale(${.35+.8*clamp(age/310)})`;this.stars.style.opacity=String(Math.sin(Math.PI*clamp(age/310)));}
      if(this.orb)this.orb.hidden=true;
    } else if(age<970) {
      if(this.stars)this.stars.hidden=true;
      const q=easing(clamp((age-310)/660)),bx=rect.left+rect.width/2,by=rect.top+rect.height/2;
      if(this.orb){this.orb.hidden=false;this.orb.style.transform=`translate(${a.x+(bx-a.x)*q}px,${a.y+(by-a.y)*q-Math.sin(q*Math.PI)*55}px) scale(${1-.18*q})`;}
    } else {
      if(this.fx)this.fx.hidden=true;
      if(this.highlight!==target){target.classList.add('unlock-glow');this.highlight=target;}
    }
  }
  updateTransition(now,token,visible=true){
    if(!this.veil)return;
    if(!token||!visible){this.veil.hidden=true;return;}
    const visual=transitionVisual(now-token.startedAt,!!token.safe,this.reduced);
    this.veil.hidden=false;this.veil.classList.toggle('unsafe',!token.safe);
    if(this.dark)this.dark.style.opacity=String(visual.opacity);
    if(this.clock)this.clock.hidden=!visual.clock;
  }
  arrive(now,{haptic=false}={}){
    this.bellUntil=now+900;
    if(this.bell)this.bell.hidden=false;
    if(haptic)try{globalThis.navigator?.vibrate?.(35);}catch{/* unsupported or denied */}
  }
  cancelScene(){this.stopUnlock();this.updateTransition(0,null,false);if(this.bell)this.bell.hidden=true;this.bellUntil=0;}
}
