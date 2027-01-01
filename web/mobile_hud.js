// Presentation-only, derived from the original HUD's message key and timer.
import {t} from './game/strings.js';
export function mobileMessage(hud) {
  const key = hud?.message;
  if (!key) return {speaker:'',text:''};
  const vars = Object.fromEntries(Object.entries(hud.messageVars??{}).map(([k,v])=>[k,typeof v==='string'?t('en-touch',v):v]));
  const match = /^soul\.([a-z]+)\./.exec(key);
  const speaker = match ? match[1][0].toUpperCase()+match[1].slice(1) : '';
  return {speaker,text:t('en-touch',key,vars)};
}
