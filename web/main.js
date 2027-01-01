// Browser bootstrap: fixed-step simulation (60 Hz) + SVG DOM renderer + keyboard input,
// procedural audio, saves (localStorage + portable code) and story progression between
// regions. Open through an HTTP server from the repository root: /web/?scene=crypts&stats=1
import { FixedTimestep } from '../engine/core/timestep.js';
import { GameRenderer } from './render/game_renderer.js';
import { ClockworksStoryScene } from './game/scene_clockworks.js';
import { CryptsScene } from './game/scene_crypts.js';
import { MetropolisScene } from './game/scene_metropolis.js';
import { TheatreScene } from './game/scene_theatre.js';
import { LibraryScene } from './game/scene_library.js';
import { GardenScene } from './game/scene_garden.js';
import { RiverScene } from './game/scene_river.js';
import { MirrorScene } from './game/scene_mirror.js';
import { CradleScene } from './game/scene_cradle.js';
import { MainScene } from './game/scene_main.js';
import { keyToActions, isGameKey } from './game/inputmap.js';
import { PROJECT } from './game/project.js';
import { nextRegion, endsTheStory, carryOver, applyCarry } from './game/journey.js';
import { AudioDirector } from './audio/director.js';
import { SaveStore, snapshot, restore, encode, decode } from './game/save.js';
import { t } from './game/strings.js';
import { installTouchControls } from './touch.js';
import { InputSources } from './input_sources.js';
import { mobileMessage } from './mobile_hud.js';
import { createDisplayMode } from './display_mode.js';
import {controlIcon,LEGEND} from './control_icons.js';
import {AcquisitionObserver,BossClock,safeCinematic,worldPoint} from './progress_ux.js';
import {ProgressFeedback} from './progress_feedback.js';

// A host that only passes a bare #token (the artifact viewer) sets window.CLOCKBOUND_QUERY instead.
const params = new URLSearchParams(window.CLOCKBOUND_QUERY ?? location.search);
const SCENES = { main: MainScene, clockworks: ClockworksStoryScene, crypts: CryptsScene, metropolis: MetropolisScene, theatre: TheatreScene, library: LibraryScene, cradle: CradleScene, garden: GardenScene, river: RiverScene, mirror: MirrorScene };
// Served from the repo (/web/) the assets live one level up; a single-file build sets its own base.
const assetBase = window.CLOCKBOUND_ASSET_BASE ?? '../';
const store = new SaveStore((() => { try { return window.localStorage; } catch { return null; } })());
// Every published build starts the story from the beginning: a save from another build is dropped.
const BUILD = window.CLOCKBOUND_BUILD ?? 'dev';
if (params.has('reset')) store.clear();
const saved = (() => { const s = store.load(); if (s && s.build && s.build !== BUILD) { store.clear(); return null; } return s && Object.hasOwn(SCENES,s.scene)?s:null; })();
let resumedSave=false;
// English is the presentation language of the mobile web edition. Existing translated source remains intact.
const lang = 'en';
const mobile = params.has('touch') || (typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches));
const displayLang = mobile ? 'en-touch' : 'en';
const rig = ['classic', 'obsidian', 'vessel', 'mended'].includes(params.get('hero')) ? params.get('hero') : 'shard'; // ?hero=mended, vessel, obsidian or classic bring back the earlier designs
const stage = document.getElementById('stage');
const stats = document.getElementById('stats');
const showStats = params.has('stats');
if (showStats) stats.style.display = 'block';
const audio = new AudioDirector();
let scene, renderer, step;
const mobileBand = document.getElementById('mobile-message');
const saveWarning = document.getElementById('save-warning');
let localSaveOK = store.storage ? null : false;
let localWarningText = '';
let display = null, priorBlocked = false;
let touch = null, menu = document.getElementById('help'), panel = null;
const inputs = new InputSources(() => scene?.input);
let transitionTimer = null, transitionPending = null;
let finalTransition = null;
const acquisition=new AcquisitionObserver(), bossClock=new BossClock(2);
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const feedback=new ProgressFeedback(document,acquisition,{reduced});
let discardNextElapsed = false;
function clearInputs() {
  const input = scene?.input;
  // The original player shortens a rising jump on its release edge. Clear stale
  // presses, but retain this one real release until the next simulation tick.
  const jumpReleased = input?.isPressed('jump') || input?.justReleased('jump');
  touch?.clear(); inputs.clear(); input?.releaseAll(); input?.endTick();
  if (jumpReleased) input.releasedThisTick.add('jump');
}
const SAVE_FAILURE = 'Could not save. Copy your save code in Pause.';
const RESET_FAILURE = 'New journey started. Could not clear the old save. It may return when you reload.';
function describeSave(ok, failure = SAVE_FAILURE) {
  localSaveOK = ok;
  localWarningText = ok ? '' : failure;
  if (saveWarning) { saveWarning.hidden = ok; saveWarning.textContent = localWarningText; }
}
function clearForNewJourney() {
  const ok = store.clear();
  if (ok) { describeSave(true); localSaveOK = null; }
  else describeSave(false, RESET_FAILURE);
  return ok;
}
function saveProgress(save) {
  const ok = store.save(save); describeSave(ok); return ok;
}
if (localSaveOK === false) describeSave(false);
function canPlay() { return !menu && !panel && !document.hidden && !display?.state.blocked; }
function isTransitionHold(){return !!((transitionTimer??transitionPending)?.safe);}
function inputAllowed(){return canPlay()&&!isTransitionHold();}
function attemptBossContinue(){if(inputAllowed())bossClock.activate(scene);}
const rotateScreen = document.getElementById('rotate-screen');
const rotateButton = document.getElementById('rotate-fullscreen');
const rotateStatus = document.getElementById('rotate-status');
const displayNotice = document.getElementById('display-notice');
function syncDisplay(state) {
  if (state.blocked !== priorBlocked) {
    priorBlocked = state.blocked;
    discardNextElapsed = true;
    clearInputs();
    if (!menu && audio.ctx) { if (state.blocked) audio.ctx.suspend?.(); else if (!panel && !document.hidden) audio.ctx.resume?.(); }
  }
  if (rotateScreen) rotateScreen.hidden = !state.portrait;
  if (rotateButton) {
    rotateButton.textContent = state.fullscreen ? 'Exit full screen' : 'Full screen';
    rotateButton.disabled = state.pending;
  }
  if (rotateStatus) rotateStatus.textContent = state.message;
  if (displayNotice) { displayNotice.textContent = state.message; displayNotice.hidden = !state.message || state.portrait || !!menu; }
  touch?.setEnabled(!menu && !panel && !state.blocked && !isTransitionHold());
}
display = createDisplayMode(window,document,{mobile,onChange:syncDisplay});
rotateButton?.addEventListener('click',()=>{void display.toggle();});
function refreshDisplay() { display?.sync(); }

const SOUND_KEY='clockbound.soundPreference';
function readSoundPreference(){try{return store.storage?.getItem(SOUND_KEY)!=='off';}catch{return true;}}
function writeSoundPreference(enabled){try{store.storage?.setItem(SOUND_KEY,enabled?'on':'off');}catch{/* optional local preference */}}
function startAudioSafely() {
  try { audio.start(); return true; }
  catch (error) {
    console.warn('Sound unavailable; game continues',error);
    try { audio.ctx?.close?.()?.catch?.(()=>{}); } catch {}
    for(const timer of audio._timers??[])clearTimeout(timer);audio._timers=[];
    audio.ctx=null;audio.master=null;audio.music=null;audio.sfx=null;audio.ambient=null;audio.reverb=null;audio.enabled=false;
    return false;
  }
}
function applySoundChoice(enabled) {
  if(!enabled){if(audio.enabled)audio.toggle();return false;}
  if(!audio.enabled)audio.toggle();
  return startAudioSafely();
}
function toggleSound() { if (!canPlay()) return audio.enabled;const desired=!audio.enabled;writeSoundPreference(desired);applySoundChoice(desired);return audio.enabled; }
let carried = null; // what one region hands to the next: abilities and the journey's numbers (game/journey.js)

function startScene(id, options = {}) {
  clearInputs();
  if (transitionTimer !== null) clearTimeout(transitionTimer.handle);
  transitionTimer = null; transitionPending = null; finalTransition=null;
  feedback.cancelScene();
  const Ctor = SCENES[id] ?? CryptsScene;
  if (renderer) renderer.r.root.remove();
  scene = new Ctor();
  if (carried) applyCarry(scene, carried, id); else if (!options.save) applyCarry(scene, null, id); // opened directly: what the story gave before it
  if (options.save) { try { if(!restore(scene,options.save))throw Error('Invalid save version'); resumedSave=(scene.data.id??scene.data.name)===options.save.scene; } catch (err) { resumedSave=false; console.error('save could not be restored; starting fresh', err); store.clear(); carried = null; scene = new Ctor(); } }
  if (options.save && scene.completed && endsTheStory(id)) scene.startEnding?.({ at: 'card' }); // a reload after the end: the card, and a new journey
  if(options.natural)acquisition.naturalCarry(scene.player.abilities);else acquisition.seed(scene.player.abilities);
  bossClock.reset(scene);
  if (scene.player.abilities.lastSecond) { scene.player.healthMax = Math.max(scene.player.healthMax, 6); if(!options.save||!resumedSave)scene.player.health=scene.player.healthMax; } // the Clockmaker's last second
  renderer = new GameRenderer(document, scene, { assetBase, viewport: PROJECT.viewport, lang: displayLang, rig, mobileFraming: mobile });
  stage.appendChild(renderer.r.root);
  step = new FixedTimestep(scene.dt, 0.25);
  audio.attach(scene);
  armHitStop(scene);
  // auto-save at every milestone
  const sceneRef = scene;
  const persist = () => scene === sceneRef && saveProgress(snapshot(sceneRef, { lang, now: Date.now(), build: BUILD }));
  if (scene.signals) {
    scene.signals.on('checkpoint_activated', (_point,details={})=>{if(scene!==sceneRef)return;const ok=persist();sceneRef.hud.showMessage(details.healed?(ok?'Health restored. Progress saved.':'Health restored. Could not save.'):(ok?'Progress saved.':'Could not save.'),5);});
    scene.signals.on('relic_recovered', persist);
    scene.signals.on('ability_granted',gift=>{if(scene===sceneRef)acquisition.acquire(gift,sceneRef.player.abilities);});
    scene.signals.on('relay_restored', ({source}={}) => {
      persist(); const next = nextRegion(id);
      if(next)scheduleTransition(sceneRef,next,source==='boss-clock');
      else if(source==='boss-clock')finalTransition={ref:sceneRef,startedAt:performance.now(),safe:false};
    }); // the last region's relay plays the ending instead (scene_mirror.js)
  }
  if (scene.boss) { const received=()=>{if(scene===sceneRef)acquisition.acquire(PROJECT.grants[id],sceneRef.player.abilities);persist();};scene.boss.on('first_light',received);scene.boss.on('reward',received); }
  window.clockbound = { scene, renderer, audio, store };
  if (options.save && scene.completed && nextRegion(id)) transitionPending = { ref: scene, next: nextRegion(id), restored:true };
}

const startId = params.get('scene') ?? saved?.scene ?? PROJECT.webStart;
try { startScene(startId, { save: !params.has('scene') && saved && saved.scene === startId ? saved : null }); }
catch (err) { resumedSave=false; console.error('boot failed with the saved progress; starting from the beginning', err); store.clear(); carried = null; startScene(PROJECT.webStart); }
document.getElementById('hint')?.remove();

// Transition timer is tied to its originating scene. A reset/load cannot advance a different scene.
function scheduleTransition(ref, next, cinematic=false) {
  if (transitionTimer !== null || scene !== ref) return;
  const token = { ref, next, handle: null, cinematic, startedAt:performance.now(),safe:cinematic&&safeCinematic(ref) };
  transitionTimer = token;
  if(token.safe){clearInputs();refreshDisplay();}
  token.handle = setTimeout(() => {
    if (transitionTimer !== token || scene !== ref) return;
    transitionTimer = null;
    transitionPending = token;
  }, 4000);
}
function finishTransition() {
  if (!transitionPending || !canPlay()) return;
  const {ref,next,cinematic,restored} = transitionPending; transitionPending = null;
  if (scene !== ref) return;
  carried = carryOver(ref,next); startScene(next,{natural:!restored});
  saveProgress(snapshot(scene,{lang,now:Date.now(),build:BUILD}));
  refreshDisplay();
  if(cinematic)feedback.arrive(performance.now(),{haptic:audio.enabled&&!reduced});
}

// --- start and input
const startButton = document.getElementById('start');
const startSound=document.getElementById('start-sound');
if(startSound){startSound.checked=readSoundPreference();startSound.addEventListener('change',()=>{writeSoundPreference(startSound.checked);applySoundChoice(startSound.checked);});}
// Browser autoplay policy may leave the original AudioContext suspended or refuse it.
// Best effort at URL open; the first real title gesture and Play retry the SAME context.
const requestedTitleSound=()=>startSound?startSound.checked:readSoundPreference();
if(menu)applySoundChoice(requestedTitleSound());
function unlockTitleAudio(e){if(menu&&e?.isTrusted!==false){audio.userActivated=true;if(requestedTitleSound())applySoundChoice(true);}}
// Touch activation may arrive on pointerup/touchend rather than pointerdown.
for(const event of ['pointerdown','pointerup','touchend','click','keydown']){menu?.addEventListener(event,unlockTitleAudio);rotateScreen?.addEventListener(event,unlockTitleAudio);}
const legend=document.getElementById('touch-legend');
if(mobile&&legend){legend.hidden=false;for(const [key,label] of LEGEND){const item=document.createElement('span');item.className='legend-item';item.append(controlIcon(document,key),document.createTextNode(label));legend.appendChild(item);}}
if (startButton) {
  startButton.textContent = resumedSave && !params.has('scene') ? 'Continue' : 'Play';
}
function begin(e) {
  if (!menu) return;
  if(e?.isTrusted!==false)audio.userActivated=true;
  // The original AudioDirector and composition are unchanged. Start after explicit Play.
  if (mobile) void display.enter();
  applySoundChoice(requestedTitleSound());
  menu.remove(); menu = null;
  clearInputs(); refreshDisplay(); window.focus();
}
startButton?.addEventListener('click',begin);
window.addEventListener('keydown', (e) => {
  const tag=e.target?.tagName;
  if (panel && (e.code==='Escape'||(e.code==='KeyP' && !['TEXTAREA','INPUT'].includes(tag)))) { e.preventDefault(); togglePanel(); return; }
  if (['TEXTAREA','INPUT','BUTTON','SUMMARY'].includes(tag) || !inputAllowed()) return;
  if (isGameKey(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyL') return; // English-only presentation.
  if (e.code === 'KeyM') { toggleSound(); return; }
  if (e.code === 'KeyP' || e.code === 'Escape') { togglePanel(); return; }
  const actions=keyToActions(e.code); inputs.set('keyboard:'+e.code,actions); if(actions.length)display.dismissNotice();
});
window.addEventListener('keyup', (e) => inputs.release('keyboard:'+e.code));
window.addEventListener('blur', clearInputs);
document.addEventListener('visibilitychange', () => { discardNextElapsed = true; clearInputs(); if(document.hidden && audio.ctx) audio.ctx.suspend?.(); else if(canPlay() && audio.ctx) audio.ctx.resume?.(); });
touch = installTouchControls({
  setSource: (id,actions) => { if(inputAllowed()) { inputs.set(id,actions); display.dismissNotice(); } },
  releaseSource: id => inputs.release(id),
  pause: () => togglePanel(), advance:()=>attemptBossContinue(), force: params.has('touch')
});
refreshDisplay();

// --- gamepad (standard mapping): edges are turned into the same action presses
const PAD = { 0: 'jump', 2: 'attack', 1: 'slide', 7: 'temporal_dash', 3: 'interact', 4: 'walk', 5: 'chant', 6: 'guard', 8: 'map', 12: 'rewind', 14: 'move_left', 15: 'move_right' }; // 12, the pad's up: the last second
let padPause = false;
function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const pad = pads && [...pads].find((g) => g && g.connected);
  if (!pad) { inputs.release('pad'); padPause = false; return; }
  if (pad.buttons[9]?.pressed && !padPause && !menu && !isTransitionHold()) togglePanel();
  padPause = !!pad.buttons[9]?.pressed;
  if (!inputAllowed()) { inputs.release('pad'); return; }
  const held = new Set();
  for (const [i, action] of Object.entries(PAD)) if (pad.buttons[i]?.pressed) held.add(action);
  if (pad.axes[0] < -0.4) held.add('move_left'); if (pad.axes[0] > 0.4) held.add('move_right');
  if (pad.axes[1] > 0.5 || pad.buttons[13]?.pressed || pad.buttons[6]?.pressed) held.add('down');
  inputs.set('pad',held);
}

// --- hit-stop: a short presentation freeze on impacts (the simulation itself is untouched)
let freezeUntil = 0;
function armHitStop(sceneRef) {
  sceneRef.events.on('effect', (kind) => {
    const ms = kind === 'hit' ? 40 : kind === 'enemy_death' || kind === 'glass_shatter' || kind === 'weaver_death' ? 90 : kind === 'slam' || kind === 'form_burst' ? 70 : kind === 'clockparry' || kind === 'perfectblock' ? 130 : kind === 'rewind' ? 110 : kind === 'timestop' ? 220 : kind === 'cracked' ? 90 : kind === 'finisher' ? 60 : kind === 'pogo' ? 30 : kind === 'slip' ? 70 : 0;
    if (ms) freezeUntil = Math.max(freezeUntil, performance.now() + ms);
  });
}

// --- save panel (P): progress, portable save code, load, reset
function togglePanel() {
  if(menu) return;
  if (panel) { panel.remove(); panel = null; clearInputs(); refreshDisplay(); if(canPlay())audio.ctx?.resume?.(); window.focus(); return; }
  clearInputs(); touch?.setEnabled(false); audio.ctx?.suspend?.();
  const save = snapshot(scene, { lang, now: Date.now(), build: BUILD });
  panel = document.createElement('div');
  panel.id = 'savepanel'; panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','true'); panel.setAttribute('aria-label','Paused: save and progress');
  Object.assign(panel.style, { position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: 'min(34rem, calc(100% - 32px))', boxSizing: 'border-box', padding: '1rem 1.25rem', background: 'rgba(5,9,15,.94)', border: '1px solid #334b58', color: '#e4e9dd', font: '14px/1.6 system-ui, sans-serif', zIndex: 10 });
  const mins = Math.floor(save.stats.ticks / 3600), secs = Math.floor(save.stats.ticks / 60) % 60;
  const region = t(lang, scene.data.overlayTitle ? scene.data.overlayTitle[0] : 'overlay.title1');
  panel.innerHTML = `<b style="color:#d8b77a">Paused</b><br>`
    + `Region: ${region} · Anchor: ${save.checkpoint ? t(lang, 'wp.title.' + save.checkpoint) : ('none')}<br>`
    + `Time ${mins}:${String(secs).padStart(2, '0')} · Deaths ${save.stats.deaths} · Kills ${save.stats.kills} · Dash: ${save.abilities.dash ? '✓' : '✗'} · Chant: ${save.abilities.chant ? '✓' : '✗'}<br>`
    + `<label>Save code<br><textarea id="savecode" readonly style="width:100%;height:4.5em;font:11px monospace;background:#0b1118;color:#9fb4bd;border:1px solid #334b58">${encode(save)}</textarea></label>`
    + `<div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.5rem"><button id="copycode">Copy</button><button id="savenow">Save</button><button id="resetsave">Reset save</button><button id="closepanel">Resume</button><button id="fullscreenpanel">Full screen</button><button id="soundpanel">Sound</button><button id="retryanchor">Retry checkpoint</button></div>`
    + `<label style="display:block;margin-top:.6rem">Load save code<br><textarea id="loadcode" style="width:100%;height:3em;font:11px monospace;background:#0b1118;color:#9fb4bd;border:1px solid #334b58"></textarea></label><button id="loadbtn">Load</button> <span id="loadmsg" role="status" aria-live="polite" style="color:#e3c388"></span>`;
  document.body.appendChild(panel);
  for (const b of panel.querySelectorAll('button')) Object.assign(b.style, { padding: '.3rem .8rem', background: '#d8b77a', border: 0, color: '#05090f', fontWeight: 600, cursor: 'pointer' });
  panel.querySelector('#closepanel').onclick = togglePanel;
  if(mobile){const f=panel.querySelector('#fullscreenpanel');f.textContent=display.state.fullscreen?'Exit full screen':'Full screen';f.onclick=()=>{void display.toggle().then(()=>{if(panel)f.textContent=display.state.fullscreen?'Exit full screen':'Full screen';});};} else panel.querySelector('#fullscreenpanel').hidden=true;
  const soundPanel=panel.querySelector('#soundpanel');
  const refreshSound=()=>{soundPanel.textContent=audio.enabled?'Mute':'Unmute';};
  refreshSound();soundPanel.onclick=()=>{const desired=!audio.enabled;writeSoundPreference(desired);applySoundChoice(desired);if(desired&&!canPlay())audio.ctx?.suspend?.();refreshSound();};
  panel.querySelector('#retryanchor').onclick=()=>{togglePanel();inputs.set('menu:retry',['restart']);inputs.release('menu:retry');};
  panel.querySelector('#closepanel').focus();
  if (localSaveOK === false) panel.querySelector('#loadmsg').textContent = localWarningText;
  panel.querySelector('#savenow').onclick = () => { const ok = saveProgress(save); panel.querySelector('#loadmsg').textContent = ok ? 'Saved.' : SAVE_FAILURE; };
  panel.querySelector('#resetsave').onclick = () => { if (!window.confirm('Reset your save and start over?')) return; clearForNewJourney(); carried = null; togglePanel(); startScene(PROJECT.webStart); };
  panel.querySelector('#copycode').onclick = () => {
    const panelRef = panel;
    const ta = panelRef.querySelector('#savecode'); ta.select();
    const report = (ok) => { if (panel !== panelRef) return; panelRef.querySelector('#loadmsg').textContent = ok ? 'Copied.' : 'Select and copy the save code.'; };
    const fallback = () => { try { report(document.execCommand?.('copy') === true); } catch { report(false); } };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(ta.value).then(() => report(true)).catch(fallback);
    else fallback();
  };
  panel.querySelector('#loadbtn').onclick = () => {
    const s = decode(panel.querySelector('#loadcode').value);
    if (!s) { panel.querySelector('#loadmsg').textContent = 'Invalid code.'; return; }
    saveProgress(s); carried = { abilities: { ...s.abilities }, stats: s.stats, clockHealUses:s.clockHealUses }; togglePanel(); startScene(s.scene, { save: s });
  };
}

// --- loop
let last = performance.now(), simMs = 0, drawMs = 0, frames = 0, fpsTimer = 0, fps = 0;
function frame(now) {
  const elapsed = discardNextElapsed ? 0 : (now - last) / 1000;
  discardNextElapsed = false; last = now;
  const t0 = performance.now();
  pollGamepad();
  finishTransition();
  const steps = !canPlay() || isTransitionHold() || now < freezeUntil ? 0 : step.advance(elapsed);
  for (let i = 0; i < steps; i++) scene.tick();
  touch?.update(scene.player.abilities);
  if (canPlay() && scene.ending?.newJourney) { clearForNewJourney(); carried = null; startScene(PROJECT.webStart); } // the ending's card: a new journey, as the reset button does
  const t1 = performance.now();
  renderer.render();
  if (touch && mobileBand) {
    const message = mobileMessage(scene.hud);
    mobileBand.hidden = !canPlay() || !message.text;
    const speaker = mobileBand.querySelector('strong'), words = mobileBand.querySelector('span');
    if (speaker.textContent !== message.speaker) speaker.textContent = message.speaker;
    speaker.hidden = !message.speaker;
    if (words.textContent !== message.text) words.textContent = message.text;
    const nearby=scene._nearby,npc=!!nearby&&scene.souls?.includes(nearby);
    const point=npc?worldPoint(scene,renderer,renderer.r.root.getBoundingClientRect?.(),nearby.x,nearby.y-74):null;
    touch.setInteractReady(!!nearby,nearby===scene.relay,npc,point);
    touch.setContinue(inputAllowed()&&bossClock.ready(scene),endsTheStory(scene.data.id));
  }
  if(finalTransition&&scene.ending)finalTransition=null;
  const token=transitionTimer??transitionPending;
  feedback.updateTransition(now,token?.cinematic?token:finalTransition,canPlay());
  feedback.update(now,{scene,renderer,touch,visible:canPlay()&&!isTransitionHold()});
  audio.update(scene.camera.x);
  const t2 = performance.now();
  simMs = simMs * 0.9 + (t1 - t0) * 0.1; drawMs = drawMs * 0.9 + (t2 - t1) * 0.1;
  frames++; fpsTimer += elapsed;
  if (fpsTimer >= 1) { fps = frames / fpsTimer; frames = 0; fpsTimer = 0; }
  if (showStats) stats.textContent = `fps ${fps.toFixed(0)}  sim ${simMs.toFixed(2)} ms  draw ${drawMs.toFixed(2)} ms  tick ${scene.tickCount}\nplayer ${scene.player.x.toFixed(0)},${scene.player.y.toFixed(0)} ${scene.player.animationState}  checksum ${scene.checksum().slice(0, 8)}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
