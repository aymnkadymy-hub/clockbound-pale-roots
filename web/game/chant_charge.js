// Story-player Crystal Chant rule. The halo is visual only; radius is the
// bounded collision core. Enemy and parity waves keep their original values.
import { capsuleHitsRect } from '../../engine/core/geom.js';
export const CHANT_MAX_HOLD = 1.5;
export const CHANT_TAP_WINDOW = 0.10;
export const CHANT_HALF_HOLD = 0.75;
export const CHANT_HERO_HEIGHT = 63;
const clamp01 = n => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

export function chantFraction(seconds) {
  if (!(seconds > CHANT_TAP_WINDOW)) return 0;
  if (seconds >= CHANT_MAX_HOLD - 1e-9) return 1;
  if (Math.abs(seconds - CHANT_HALF_HOLD) < 1e-9) return 0.5;
  return seconds < CHANT_HALF_HOLD
    ? 0.5 * (seconds - CHANT_TAP_WINDOW) / (CHANT_HALF_HOLD - CHANT_TAP_WINDOW)
    : 0.5 + 0.5 * (seconds - CHANT_HALF_HOLD) / (CHANT_MAX_HOLD - CHANT_HALF_HOLD);
}

export function chantSpec(fraction = 0) {
  const t = clamp01(fraction);
  return { progressive:true, fraction:t, damage:1+4*t, radius:16+8*t,
    haloRadius:20+(CHANT_HERO_HEIGHT*1.5/2-20)*t, life:1.25+0.75*t,
    cooldown:t<=0.5 ? 0.5+3*t : 2+6*(t-0.5) };
}

export function createChantProjectile(at, dir, charged = 0, payload, owner) {
  const spec = payload?.progressive ? chantSpec(payload.fraction) : {life:1.25+0.75*charged,radius:16+8*charged,damage:1+charged};
  return {kind:'chant',x:at[0],y:at[1],vx:dir*420,vy:0,gravity:0,...spec,
    charged:payload?.progressive?spec.fraction:charged,owner,hits:new Set()};
}

// A swept core stops at the first non-glass solid. Sort actual capsule
// contacts by first overlap; never shatter glass hidden behind a nearer wall.
export function chantSolidContacts(world, x0, y0, x1, y1, radius, mask) {
  const contacts=[];
  const left=Math.min(x0,x1)-radius,right=Math.max(x0,x1)+radius,top=Math.min(y0,y1)-radius,bottom=Math.max(y0,y1)+radius;
  for(const solid of world.solidsFor(mask)) {
    if(solid.cx+solid.hw<left||solid.cx-solid.hw>right||solid.cy+solid.hh<top||solid.cy-solid.hh>bottom)continue;
    if(!capsuleHitsRect(x0,y0,x1,y1,radius,solid)) continue;
    let lo=0,hi=1;
    if(capsuleHitsRect(x0,y0,x0,y0,radius,solid)) hi=0;
    else for(let i=0;i<18;i++){
      const t=(lo+hi)/2;
      if(capsuleHitsRect(x0,y0,x0+(x1-x0)*t,y0+(y1-y0)*t,radius,solid)) hi=t;
      else lo=t;
    }
    contacts.push({solid,t:hi});
  }
  return contacts.sort((a,b)=>a.t-b.t || Number(!!a.solid.glass)-Number(!!b.solid.glass));
}
