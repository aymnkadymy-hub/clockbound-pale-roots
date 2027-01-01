// Assembles the Clockbound scenes for the engine's SvgRenderer: static layers once,
// dynamic actors/effects/HUD per frame. Works with the browser DOM or MiniDocument.
import { SvgRenderer } from '../../engine/render/svg_renderer.js';
import { Painted, placeholderPlatform, roomArt, masonry, depthLayer, landmark, softLight, signs } from './environment.js';
import { heroParts } from '../../svg/src/hero.js';
import { heroParts2 } from '../../svg/src/hero2.js';
import { heroParts3 } from '../../svg/src/hero3.js';
import { heroParts4 } from '../../svg/src/hero4.js';
import { heroParts5 } from '../../svg/src/hero5.js';
import { huskParts } from '../../svg/src/husk.js';
import { dummyParts } from '../../svg/src/dummy.js';
import { waypoint as waypointMarkup } from '../../svg/src/props.js';
import { bellKnightParts, firstLightMarkup, shockwaveMarkup } from '../../svg/src/bellknight.js';
import { aristocratParts, houndParts, weaverParts, silkBallMarkup, silkStrandsMarkup } from '../../svg/src/metropolis_cast.js';
import { valerianParts, organMarkup, spearMarkup, echoMarkup, chantMarkup } from '../../svg/src/valerian.js';
import {chantEnergyMarkup,chantHandPoint} from '../../svg/src/chant_energy.js';
import {chantSpec} from '../game/chant_charge.js';
import { soulParts } from '../../svg/src/souls.js';
import { mothParts } from '../../svg/src/moth.js';
import { wardenParts } from '../../svg/src/warden.js';
import { wraithParts, gargoyleParts, pageMarkup, shardMarkup } from '../../svg/src/library_cast.js';
import { carapaceParts } from '../../svg/src/carapace.js';
import { miteParts, nurseParts } from '../../svg/src/swarm_cast.js';
import { clockmakerParts, gearMarkup } from '../../svg/src/clockmaker.js';
import { wormParts, vineParts, frostHuskParts, pikeParts, motherWeaverParts, webMarkup, thinIceMarkup, glideMarkup, redBroodlingMarkup } from '../../svg/src/garden_river_cast.js';
import { hudMarkup, regionOverlayMarkup, titleCardMarkup, text as svgText } from './hud_view.js';
import { endingMarkup } from './ending_view.js';
import { t, isRtl, CLOCKWORKS_SIGN_KEYS, ROOM_LABEL_KEYS } from '../game/strings.js';
import { GRAIN_TILE, GRAIN_SIZE } from './grain_tile.js';
import { backdrop, layerExtent, horizon } from './world/backdrop.js';
import { ambientMarkup, ambientFrame, lightShafts, floorProps } from './world/life.js';
import { planTerrain, terrainArt } from './world/terrain.js';
import { landmarkArt, arenaArt, arenaGlow, ARCH_P } from './world/landmarks.js';
import { biomeOf } from './world/biomes.js';
import { FORM_LOOK, formDefs, formHalo, formHaloOuter, formCocoon, formScale } from '../../svg/src/boss_forms.js';
import { TRANSFORM_SECONDS, VOLLEY_TELL, BURST } from '../game/boss_ladder.js';

import {arenaSealMarkup,weaverGateSequence} from './arena_seal_art.js';
import { MobileFraming } from './mobile_framing.js';

const f = (v) => (Math.round(v * 100) / 100).toString();
/** The Vessel's chant: a crescent of dark glass with a pale edge. */
function waveMarkup(vx, life, charged = 0) {
  const d = vx >= 0 ? 1 : -1, s = 1 + 0.5 * charged, w = Math.sin(life * 18) * 1.5;
  return `<g transform="scale(${d * s},${s})"><path d="M-6,-18 Q12,${f(-4 + w)} -6,18 Q4,0 -6,-18 Z" fill="#1a1622"/><path d="M-6,-18 Q12,${f(-4 + w)} -6,18" fill="none" stroke="#e8e2ff" stroke-width="1.4" stroke-opacity="0.85"/><path d="M-12,-12 Q0,0 -12,12" fill="none" stroke="#bfb6e8" stroke-width="1" stroke-opacity="0.5"/></g>`;
}

export class GameRenderer {
  /**
   * @param {object} doc  document or MiniDocument
   * @param {import('../game/scene.js').Scene} scene
   * @param {{assetBase?:string, viewport?:number[], lang?:string}} opts
   */
  constructor(doc, scene, opts = {}) {
    this.scene = scene; this.lang = opts.lang ?? 'en'; this.rig = opts.rig ?? 'shard'; // 'shard' (the compact Mended Shard, default since 2026-10-15), 'mended' (its taller fourth design), 'vessel' (the Shattered Vessel, now the final boss), 'obsidian' or 'classic'
    this.r = new SvgRenderer(doc, { viewport: opts.viewport ?? [1152, 648], clearColor: scene.data.clearColor });
    this.painted = new Painted(opts.assetBase ?? '');
    this.reducedMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.mobileCamera = opts.mobileFraming ? new MobileFraming(this.r.viewport) : null;
    this.combatMarks=[];this.vitalityMark=null;
    this.presentationOffs=[
      scene.events.on('effect',(kind,at,dir,extra)=>{
        const mark=extra?.source!=='player'?null:kind==='block'?'block':kind==='perfectblock'?'perfect':kind==='cracked'?'broken':kind==='enemy_hit'?'hurt':null;
        if(!mark||!at||!Number.isFinite(at[0])||!Number.isFinite(at[1]))return;
        this.combatMarks.push({mark,x:at[0],y:at[1],dir:dir===-1?-1:1,tick:scene.tickCount});
        if(this.combatMarks.length>8)this.combatMarks.shift();
      }),
      scene.signals?.on('boss_milestone_heal',amount=>{
        if(!Number.isFinite(amount)||amount<=0)return;
        this.vitalityMark={amount,tick:scene.tickCount};
      }),
      scene.player.on('respawned',()=>{this.combatMarks=[];this.vitalityMark=null;})
    ];

    const r = this.r, d = scene.data, P = this.painted;
    const clockworks = !!d.depth; // region scenes share the painted environment

    if (clockworks) {
      P.theme = d.theme ?? 'clockworks';
      // the world is drawn from each region's own shapes (web/render/world/): a layered backdrop,
      // landmarks and the boss arena's set piece, supports under anything that would float, then the terrain kit
      const theme = P.theme, back = backdrop(d, theme, scene.player.camera.nodeY);
      r.addDefs(back.defs);
      for (const L of back.layers) r.layer(L.name, { parallax: L.parallax, html: L.html });
      // light shafts falling through the region's air, in front of the backdrop and behind the playfield
      r.layer('back-light', { parallax: 0.72, html: lightShafts(theme, layerExtent(d, 0.72), horizon(d, 0.72, scene.player.camera.nodeY) + 30, (d.width ?? 3000) + 5), style: { mixBlendMode: 'screen' } });
      this.terrainPlan = planTerrain(d, theme);
      const art = terrainArt(this.terrainPlan, d);
      r.addDefs(art.defs);
      // standing landmarks are background architecture: a slower layer, each placed to sit on its spot when
      // the camera stands there (layer x = world x - (1-p)(camX-576), y likewise); lamps and arenas stay in the world
      const solids = this.terrainPlan.pieces.filter((p) => !p.hidden && p.role !== 'offstage');
      const camAt = (x, y) => { const c = scene.player.camera, cx = Math.min(Math.max(x + c.nodeX, c.limitLeft + 576), Math.max(c.limitLeft + 576, c.limitRight - 576)), cy = Math.min(Math.max(y - 26 + c.nodeY, c.limitTop + 324), Math.max(c.limitTop + 324, c.limitBottom - 324)); return [cx, cy]; };
      const standing = (d.architecture ?? []).filter((a) => a.kind !== 5).map((a) => { const [cx, cy] = camAt(a.x, a.y); return landmarkArt(theme, a, [a.x - (1 - ARCH_P) * (cx - 576), a.y - (1 - ARCH_P) * (cy - 476)]); }).join('');
      r.layer('back-arch', { parallax: ARCH_P, html: standing });
      const ceilingOver = (a) => solids.filter((p) => !['glass', 'ice', 'water'].includes(p.role) && a.x > p.l + 2 && a.x < p.r - 2 && p.b <= a.y - 150).reduce((m, p) => Math.max(m, p.b), -900);
      r.layer('architecture', { html: (d.architecture ?? []).filter((a) => a.kind === 5).map((a) => landmarkArt(theme, a, null, ceilingOver(a))).join('') + arenaArt(theme, d.boss ? { ...d.boss, type: d.boss.type ?? 'bellknight' } : null, d, solids) });
      r.layer('supports', { html: art.supports });
      r.layer('terrain', { html: art.terrain + floorProps(this.terrainPlan, d, theme) });
      if(scene.arenaSeal){r.layer('arena-seals');const reduce=this.reducedMotion;r.dynamic('arena-seals','arena-seal',()=>{const html=arenaSealMarkup(scene.arenaSeal,theme,scene.tickCount,scene.dt,{reduced:reduce});return {display:!!html,html};});}
      for (const t of d.terrain.filter((t) => t.thin)) {
        const solid = scene.solid(t.name);
        r.dynamic('terrain', 'ice-' + t.name, () => {
          // cracks grow with the time the Shard has stood on it (it gives way at 0.7 s), from under its feet
          const level = solid.enabled && (solid._stand ?? 0) > 0.05 ? Math.min(4, 1 + Math.floor((solid._stand / 0.7) * 4)) : 0;
          const cx = level ? Math.round(Math.max(-t.w / 2 + 12, Math.min(t.w / 2 - 12, scene.player.x - t.x)) / 8) * 8 : 0;
          return { display: solid.visible, html: thinIceMarkup(t, level, cx), transform: `translate(${t.x},${t.y})` };
        });
      }
      for (const t of d.terrain.filter((t) => t.glass)) { const solid = scene.solid(t.name); r.dynamic('terrain', 'glass-' + t.name, () => ({ display: solid.visible, html: this.glassWall(t), transform: `translate(${t.x},${t.y})` })); }
      // a mirror floor reflects the Shard and the boss: drawn flipped under the floor line, faint, clipped to the floor
      if (d.mirrorY !== undefined) {
        const Y = d.mirrorY, W = d.width ?? 3000;
        r.addDefs(`<clipPath id="mirror-clip" clipPathUnits="userSpaceOnUse"><rect x="-200" y="${Y}" width="${W + 400}" height="130"/></clipPath>`);
        const refl = r.layer('reflections'); refl.g.setAttribute('clip-path', 'url(#mirror-clip)'); refl.g.setAttribute('opacity', '0.24');
        const flip = `matrix(1,0,0,-1,0,${2 * Y})`;
        // the reflections are live copies (<use>) of the actors' drawings, not a second build of their markup: the Shard's
        // and the Vessel's drawings (~5.5 KB each) were built and parsed twice a frame. Each copy carries the flip and the
        // actor's own transform; the copied group sits inside the actor node, under its ink filter, so the copy has none.
        r.dynamic('reflections', 'refl-player', () => ({ html: '<use href="#player-body"/>', transform: `${flip} ${this.heroFrameOnce().transform}` }));
        if (scene.boss) r.dynamic('reflections', 'refl-boss', () => { const fr = this.bossFrameOnce(); return fr.display === false ? { display: false } : { display: true, html: '<use href="#boss-body"/>', transform: `${flip} ${fr.transform}` }; });
      }
      const lightDefs = [], lightMarkup = [];
      d.lights.forEach((l, i) => { const [df, mk] = softLight('light' + i, l); lightDefs.push(df); lightMarkup.push(mk); });
      r.addDefs(lightDefs.join(''));
      r.layer('lighting', { html: lightMarkup.join(''), style: { mixBlendMode: 'screen' } });
      // the Shard carries a little light of its own, so it reads against the dark silhouettes
      r.addDefs(`<radialGradient id="shard-glow"><stop offset="0" stop-color="${biomeOf(theme).glow}" stop-opacity="0.16"/><stop offset="0.55" stop-color="${biomeOf(theme).glow}" stop-opacity="0.05"/><stop offset="1" stop-color="${biomeOf(theme).glow}" stop-opacity="0"/></radialGradient>`);
      r.dynamic('lighting', 'shard-glow', () => ({ html: '<circle r="150" fill="url(#shard-glow)"/>', transform: `translate(${f(scene.player.x)},${f(scene.player.y - 6)})` }));
      r.layer('waypoints');
      // A checkpoint clock is ~8 KB of SVG and was rebuilt every frame, off screen too (five of them in the clockworks:
      // 44 of the 67 KB parsed per frame, measured in Chromium). Off screen it is hidden; on screen its crystals bob and
      // its hand turns a few pixels a second, so its animation clock steps 15 times a second: it looks the same and
      // the markup changes a quarter as often.
      for (const w of scene.waypoints) r.dynamic('waypoints', 'wp-' + w.name, () => {
        if (!this.inView(w.x)) return { display: false };
        const q = w.pose(); q.clock = Math.floor((q.clock ?? 0) * 15) / 15;
        return { display: true, html: waypointMarkup(q) + this.prompt(w), transform: `translate(${w.x},${w.y})` };
      });
    } else {
      r.layer('backdrop', { html: roomArt() });
      r.layer('terrain', { html: d.terrain.map((t) => placeholderPlatform(t)).join('') });
    }
    r.addDefs(P.defs.join(''));
    // every character's upper-left edge catches the region's light (a rim light), so dark figures read on dark ground
    const rimColor = clockworks ? biomeOf(P.theme).rim : '#9fb4bd';
    r.addDefs(`<filter id="ink" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="rough"/>
      <feMorphology in="rough" operator="dilate" radius="0.9" result="fat"/>
      <feFlood flood-color="#07090d" flood-opacity="0.85" result="inkcol"/>
      <feComposite in="inkcol" in2="fat" operator="in" result="outline"/>
      <feOffset in="rough" dx="1.6" dy="2" result="shifted"/>
      <feComposite in="rough" in2="shifted" operator="out" result="edge"/>
      <feFlood flood-color="${rimColor}" flood-opacity="0.6" result="rimcol"/>
      <feComposite in="rimcol" in2="edge" operator="in" result="rim"/>
      <feMerge><feMergeNode in="outline"/><feMergeNode in="rough"/><feMergeNode in="rim"/></feMerge>
    </filter>
    <linearGradient id="hud-band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05080c" stop-opacity="0"/><stop offset="1" stop-color="#05080c" stop-opacity="0.85"/></linearGradient>
    <radialGradient id="vignette" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#02040a" stop-opacity="0.55"/></radialGradient>
    <pattern id="grain" patternUnits="userSpaceOnUse" width="${GRAIN_SIZE}" height="${GRAIN_SIZE}"><image href="${GRAIN_TILE}" width="${GRAIN_SIZE}" height="${GRAIN_SIZE}"/></pattern>`);
    // the ink filter goes on each actor node (small filter regions), never on the whole layer
    const ink = (node) => { node.setAttribute('filter', 'url(#ink)'); return node; };
    r.layer('actors');
    // the gradients of the enemies' stronger forms (enemyAura)
    r.addDefs('<radialGradient id="enemy-aura-2"><stop offset="0" stop-color="#ffd27a" stop-opacity="0.55"/><stop offset="0.6" stop-color="#ff9a3c" stop-opacity="0.22"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>'
      + '<radialGradient id="enemy-aura-3"><stop offset="0" stop-color="#ff8a7a" stop-opacity="0.6"/><stop offset="0.55" stop-color="#d8203c" stop-opacity="0.3"/><stop offset="1" stop-color="#9a0f2a" stop-opacity="0"/></radialGradient>'
      + '<radialGradient id="enemy-aura-change"><stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/><stop offset="0.5" stop-color="#fff1c8" stop-opacity="0.35"/><stop offset="1" stop-color="#fff1c8" stop-opacity="0"/></radialGradient>');
    ink(r.dynamic('actors', 'dummy', () => { if (!this.inView(scene.dummy.x)) return { display: false }; const q = dummyParts(scene.dummy.pose()); return { display: true, html: `<g>${q.base}</g><g transform="${q.bodyTransform}">${q.body}</g>${this.dummyLabel()}`, transform: `translate(${f(scene.dummy.x)},${f(scene.dummy.y)})` }; }));
    scene.enemies.forEach((h, i) => ink(r.dynamic('actors', 'enemy' + i, () => this.enemyFrame(h))));
    if(scene.boss?.type==='motherweaver')r.dynamic('actors','weaver-brood',()=>({html:this.broodMarkup()}));
    for (const soul of scene.souls ?? []) ink(r.dynamic('actors', 'soul-' + soul.name, () => this.inView(soul.x) ? { display: true, html: `<g transform="scale(${soul.facing},1)">${soulParts(soul.pose()).body}</g>${this.prompt(soul)}`, transform: `translate(${f(soul.x)},${f(soul.y)})` } : { display: false }));
    // Valerian's organ is a set piece, drawn behind the boss and the rings of his forms
    if (scene.boss?.type === 'valerian') ink(r.dynamic('actors', 'boss-organ', () => { const b = scene.boss; return this.inView(b.organX, 520) ? { display: true, html: organMarkup(b.phase2 || b.state === 'tear', b._clock ?? 0), transform: `translate(${f(b.organX)},${f(b.daisTop)})` } : { display: false }; }));
    const forms = scene.boss?.form && FORM_LOOK[scene.boss.type] ? scene.boss.type : null; // its ladder of forms, drawn (svg/src/boss_forms.js)
    if (forms) {
      r.addDefs(formDefs(forms));
      r.dynamic('actors', 'boss-halo-outer', () => this.formHaloFrame(true));
      r.dynamic('actors', 'boss-halo', () => this.formHaloFrame(false));
      r.dynamic('actors', 'boss-aura', () => this.formAuraFrame());
      r.dynamic('actors', 'boss-burst', () => this.formBurstFrame()); // the reach of the burst as a change begins, filling as it gathers
    }
    if (scene.boss) {
      ink(r.dynamic('actors', 'boss', () => { const fr = this.bossFrameOnce(); return fr.html === undefined ? fr : { ...fr, html: `<g id="boss-body">${fr.html}</g>` }; }));
      r.dynamic('actors', 'first-light', () => {
        const L = scene.boss.reward ?? scene.boss.firstLight;
        return { display: !!L && !L.collected, html: L ? (scene.boss.type === 'valerian' ? echoMarkup(L.clock) : firstLightMarkup(L.clock)) : '', transform: L ? `translate(${f(L.x)},${f(L.y)})` : '' };
      });
    }
    if (forms) { r.dynamic('actors', 'boss-pillar', () => this.formPillarFrame()); r.dynamic('actors', 'boss-cocoon', () => this.formCocoonFrame()); }
    // the last second (web/game/last_second.js): while a rewind is ready, a golden after-image where it would take the Shard
    if (scene.player.lastSecond) {
      r.addDefs('<filter id="rewind-gold" x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 0.86  0 0 0 0 0.5  0 0 0 1 0"/></filter>');
      r.dynamic('actors', 'rewind-ghost', () => {
        const ls = scene.player.lastSecond, g = ls.ready() ? ls.ghost() : null;
        if (!g || !this.inView(g.x)) return { display: false };
        return { display: true, html: `<g filter="url(#rewind-gold)" opacity="0.26">${this.heroFrameOnce().html}</g>`, transform: `translate(${f(g.x)},${f(g.y)}) scale(${g.facing},1)` };
      });
    }
    ink(r.dynamic('actors', 'player', () => { const fr = this.heroFrameOnce(); return { ...fr, html: `<g id="player-body">${fr.html}</g>` }; }));
    r.layer('effects');
    r.dynamic('effects', 'particles', () => ({ html: this.effectsMarkup() }));
    if (clockworks) {
      // the region's own ambient life: drawn once, moved by one transform per frame
      const theme = d.theme ?? 'clockworks', amb = ambientMarkup(theme);
      r.addDefs(amb.defs);
      r.layer('dust');
      r.dynamic('dust', 'ambient', () => ({ html: amb.base, transform: ambientFrame(theme, scene.tickCount * scene.dt, scene.camera.x, scene.camera.y).transform }));
      if (amb.shimmer) r.dynamic('dust', 'ambient-shimmer', () => { const fr = ambientFrame(theme, scene.tickCount * scene.dt * 0.8 + 3, scene.camera.x, scene.camera.y); return { html: amb.shimmer, transform: fr.transform, opacity: fr.shimmer.toFixed(2) }; });
      // the arena wakes with its fight: its glow rises while the boss lives, then settles
      if (scene.boss) { let glow = 0; const html = arenaGlow(theme, { ...d.boss, type: d.boss.type ?? 'bellknight' }, d); r.dynamic('architecture', 'arena-glow', () => { const target = scene.boss.active && scene.boss.health > 0 ? 1 : 0; glow += (target - glow) * 0.04; if (Math.abs(target - glow) < 0.005) glow = target; return { html, opacity: glow.toFixed(3) }; }); }
      this.signsLayer = r.layer('signs', { html: this.signsMarkup() });
    } else this.signsLayer = r.layer('labels', { html: this.signsMarkup() });
    const [vw, vh] = this.r.viewport;
    r.layer('veil', { screen: true, html: `<rect x="0" y="0" width="${vw}" height="${vh}" fill="url(#vignette)"/><rect x="0" y="0" width="${vw}" height="${vh}" fill="url(#grain)" opacity="0.6"/>` });
    r.layer('hud', { screen: true });
    r.dynamic('hud', 'hud-panels', () => ({ html: hudMarkup(scene, this.r.viewport, this.lang) }));
    r.dynamic('hud','vitality-recovery',()=>({html:this.vitalityMarkup()}));
    if (clockworks) {
      r.dynamic('hud', 'title-card', () => ({ html: titleCardMarkup(scene, this.r.viewport, this.lang) }));
      r.dynamic('hud', 'region-overlay', () => scene.input.isPressed('map') ? { display: true, html: regionOverlayMarkup(scene, this.r.viewport, this.lang) } : { display: false });
      r.dynamic('hud', 'ending', () => scene.ending ? { display: true, html: endingMarkup(scene, this.r.viewport, this.lang) } : { display: false }); // the journey's end, over everything
    }
    this.clock = 0;
  }

  /** Switch UI language at runtime: static sign layers are rebuilt, dynamic labels refresh next frame. */
  setLanguage(lang) {
    this.lang = lang;
    this.signsLayer.g.innerHTML = this.signsMarkup();
    for (const L of this.r.layers.values()) for (const d of L.dynamic) d.lastHtml = null;
  }

  signsMarkup() {
    const d = this.scene.data, rtl = isRtl(this.lang);
    // a sign whose text looks like a string key resolves through the dictionary; the original clockworks signs map by index
    const list = d.signs ? d.signs.map((s, i) => ({ ...s, text: t(this.lang, /^[a-z]+\.[a-z_.]+$/.test(s.text) ? s.text : CLOCKWORKS_SIGN_KEYS[i]) })) : d.labels.map((l, i) => ({ ...l, text: t(this.lang, ROOM_LABEL_KEYS[i]) }));
    const color = d.signs ? 'rgba(148,171,171,0.85)' : '#8ab0b5';
    if (!rtl) return signs(list, color);
    return list.map((s) => s.text.split('\n').map((line, i) => svgText(s.x, s.y + 16 + i * (s.size + 4), line, s.size, color, 'start', true)).join('')).join('');
  }

  /** Actors farther than this from the camera centre are hidden (no markup, no filter work). */
  inView(x, margin = 420) { const centre=this.mobileCamera?this.r.cameraX:this.scene.camera.x; return Math.abs(x - centre) < this.r.viewport[0] * 0.5 + margin; }

  prompt(w) {
    if (!w.nearby) return '';
    if(this.lang==='en-touch'&&w.promptKey()==='soul.prompt')return ''; // contextual accessible E button is screen-space
    const label = t(this.lang, w.promptKey()), rtl = isRtl(this.lang);
    if (!label) return '';
    // a small key cap, nothing more
    const uses=w.kind===0?this.scene.checkpointHealRemaining?.(w):null;
    const heal=uses==null?'':uses===0?'No healing left':`Heal: ${uses}/2`;
    const width=Math.max(this.lang==='en-touch'?Math.max(22,label.length*8+12):22,heal?heal.length*7+12:0);
    return `<rect x="${-width/2}" y="20" width="${width}" height="${heal?38:22}" rx="4" fill="rgba(5,9,14,0.7)" stroke="#9c8552" stroke-width="0.9"/>` + svgText(0, 36, label, 13, '#d9c391', 'middle', rtl)+(heal?svgText(0,51,heal,11,'#e4e9dd','middle',false):'');
  }

  dummyLabel() {
    const d = this.scene.dummy;
    if (d.health >= d.healthMax) return '';
    return pips(d.health, d.healthMax, -48);
  }

  heroFrame() {
    const s = this.scene, v = s.visual, p = v.pose();
    p.clock = v.animationClock;
    p.bladeLengthScale=s.player.bladeLengthScale;
    const parts = this.rig === 'classic' ? heroParts(p) : this.rig === 'obsidian' ? heroParts2(p) : this.rig === 'vessel' ? heroParts3(p) : this.rig === 'mended' ? heroParts4(p) : heroParts5(p);
    const silk = s.player.silkRemaining > 0 ? `<g id="silk">${silkStrandsMarkup(v.animationClock)}</g>` : s.player._gliding ? `<g id="glide">${glideMarkup(1, v.animationClock)}</g>` : '';
    const html = `<g id="cape">${parts.cape}</g><g id="leg-back">${parts.legBack}</g><g id="leg-front">${parts.legFront}</g><g id="torso">${parts.torso}</g><g id="hood">${parts.hood}</g><g id="mask">${parts.mask}</g><g id="arm">${parts.arm}</g>${parts.sweep}${parts.weapon}${silk}`;
    const tr = `translate(${f(s.player.x)},${f(s.player.y)}) translate(0,${f(p.bob)}) rotate(${f(p.lean * p.face * 180 / Math.PI)}) scale(${p.face},${f(p.squash)})`;
    return { html, transform: tr, opacity: p.alpha };
  }

  /** Dispatch by enemy type; every rig returns {shadow, legs?, body, bodyTransform?, ashes}. */
  enemyFrame(h) {
    if (!this.inView(h.x)) return { display: false };
    if (!h.type || h.type === 'husk') return this.huskFrame(h);
    const q = h.type === 'aristocrat' ? aristocratParts(h.pose()) : h.type === 'hound' ? houndParts(h.pose()) : h.type === 'moth' ? mothParts(h.pose()) : h.type === 'warden' ? wardenParts(h.pose()) : h.type === 'wraith' ? wraithParts(h.pose()) : h.type === 'gargoyle' ? gargoyleParts(h.pose()) : h.type === 'carapace' ? carapaceParts(h.pose()) : h.type === 'mite' ? miteParts(h.pose()) : h.type === 'nurse' ? nurseParts(h.pose()) : h.type === 'worm' ? wormParts(h.pose()) : h.type === 'vine' ? vineParts(h.pose()) : h.type === 'frosthusk' ? frostHuskParts(h.pose()) : h.type === 'pike' ? pikeParts(h.pose()) : weaverParts(h.pose());
    const inner = q.ashes ? `<g>${q.ashes}</g>` : `${q.legs ? `<g>${q.legs}</g>` : ''}<g transform="${q.bodyTransform ?? ''}">${q.body}</g>`;
    return { display: true, html: `${this.enemyAura(h)}<g transform="scale(${h.facing},1)">${q.shadow}${inner}</g>${this.enemyLabel(h)}`, transform: `translate(${f(h.x)},${f(h.y)})` };
  }

  enemyLabel(h) {
    if (h.health <= 0 || h.health >= h.healthMax) return '';
    return pips(h.health, h.healthMax, h.type === 'aristocrat' ? -104 : h.type === 'hound' ? -44 : h.type === 'moth' ? -28 : h.type === 'warden' ? -72 : h.type === 'wraith' ? -48 : h.type === 'gargoyle' ? -40 : h.type === 'carapace' ? -50 : h.type === 'mite' ? -14 : h.type === 'nurse' ? -66 : h.type === 'worm' ? -60 : h.type === 'vine' ? -46 : h.type === 'pike' ? -24 : -54);
  }

  huskFrame(h) {
    const q = huskParts(h.pose());
    const inner = q.ashes ? `<g>${q.ashes}</g>` : `<g>${q.legs}</g><g transform="${q.bodyTransform}">${q.body}</g>`;
    return { display: true, html: `${this.enemyAura(h)}<g transform="scale(${h.facing},1)">${q.shadow}${inner}</g>${this.huskLabel(h)}`, transform: `translate(${f(h.x)},${f(h.y)})` };
  }

  /** An enemy's stronger forms (web/game/enemy_forms.js): a warm glow behind it in its second form, a crimson one with a
   *  ring in its third, and a white pulse while it changes. Drawn behind the body, from shared gradients. */
  enemyAura(h) {
    const F = h.form; if (!F || h.health <= 0 || (F.n < 2 && !(F.change > 0))) return '';
    const w = h.body?.w ?? 30, hh = h.body?.h ?? 50, rx = f(Math.max(22, w * 0.95)), ry = f(Math.max(26, hh * 0.8));
    if (F.change > 0) { const k = Math.min(1, F.t / 0.5); return `<ellipse rx="${f(rx * (1.5 - 0.4 * k))}" ry="${f(ry * (1.5 - 0.4 * k))}" fill="url(#enemy-aura-change)" opacity="${f(0.5 + 0.5 * Math.abs(Math.sin(F.t * 25)))}"/>`; }
    const t = this.scene.tickCount * this.scene.dt, pulse = f(0.75 + 0.25 * Math.sin(t * 4));
    return F.n >= 3 ? `<ellipse rx="${rx}" ry="${ry}" fill="url(#enemy-aura-3)" opacity="${pulse}"/><ellipse rx="${f(rx * 0.92)}" ry="${f(ry * 0.92)}" fill="none" stroke="#ff6a5a" stroke-width="1.2" stroke-opacity="0.55" stroke-dasharray="5 4"/>`
      : `<ellipse rx="${rx}" ry="${ry}" fill="url(#enemy-aura-2)" opacity="${pulse}"/>`;
  }

  /** A crystal wall the chant can shatter. */
  /** Dark water standing over a wading floor, up to the ice: a surface line and slow ripples. */
  water(t) {
    const hw = t.w / 2, top = t.y - t.h / 2, depth = 68;
    let s = `<rect x="${f(t.x - hw)}" y="${f(top - depth)}" width="${f(t.w)}" height="${f(depth)}" fill="#0b1c2c" fill-opacity="0.82"/><rect x="${f(t.x - hw)}" y="${f(top - depth)}" width="${f(t.w)}" height="3" fill="#9cc3dc" fill-opacity="0.35"/>`;
    for (let i = 0; i < Math.floor(t.w / 70); i++) s += `<path d="M${f(t.x - hw + 12 + i * 70)},${f(top - depth + 14 + (i % 3) * 16)} q10,-3 20,0 t20,0" fill="none" stroke="#9cc3dc" stroke-opacity="0.18" stroke-width="1"/>`;
    return s;
  }

  /** A sheet of glass laid over a slick floor: a pale sheen along its top. */
  glassPane(t) {
    const hw = t.w / 2, top = t.y - t.h / 2;
    let s = `<rect x="${f(t.x - hw)}" y="${f(top)}" width="${f(t.w)}" height="10" fill="#dffcf2" fill-opacity="0.22"/><rect x="${f(t.x - hw)}" y="${f(top)}" width="${f(t.w)}" height="2" fill="#dffcf2" fill-opacity="0.6"/>`;
    for (let i = 0; i < Math.floor(t.w / 90); i++) s += `<line x1="${f(t.x - hw + 30 + i * 90)}" y1="${f(top + 3)}" x2="${f(t.x - hw + 54 + i * 90)}" y2="${f(top + 8)}" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1"/>`;
    return s;
  }

  glassWall(t) {
    const hw = t.w / 2, hh = t.h / 2;
    let s = `<rect x="${f(-hw)}" y="${f(-hh)}" width="${f(t.w)}" height="${f(t.h)}" fill="rgba(159,211,230,0.35)" stroke="#dff6ff" stroke-width="1.5"/>`;
    for (let i = 0; i < 5; i++) s += `<line x1="${f(-hw)}" y1="${f(-hh + i * t.h / 5 + 8)}" x2="${f(hw)}" y2="${f(-hh + i * t.h / 5 + 20)}" stroke="#dff6ff" stroke-opacity="0.5" stroke-width="1"/>`;
    return s;
  }

  /** One build of each actor's drawing per render, shared by the actor and its reflection. */
  heroFrameOnce() { if (this._heroPass !== this._pass) { this._hero = this.heroFrame(); this._heroPass = this._pass; } return this._hero; }
  bossFrameOnce() { if (this._bossPass !== this._pass) { this._boss = this.bossFrame(); this._bossPass = this._pass; } return this._boss; }

  bossFrame() {
    if (this.scene.boss.type === 'valerian') return this.valerianFrame();
    if (this.scene.boss.type === 'clockmaker') return this.clockmakerFrame();
    if (this.scene.boss.type === 'motherweaver') return this.motherWeaverFrame();
    if (this.scene.boss.type === 'vessel') return this.vesselFrame();
    const b = this.scene.boss;
    if (!this.inView(b.x, 520)) return { display: false };
    const q = bellKnightParts(b.pose());
    const inner = q.ashes ? `<g>${q.ashes}</g>` : `<g>${q.legs}</g><g transform="${q.bodyTransform}">${q.body}</g>`;
    return { display: true, html: `<g transform="scale(${b.facing},1)">${q.threads}${q.shadow}${this.formBody(b, inner)}</g>`, transform: `translate(${f(b.x)},${f(b.y)})` };
  }

  /** The Shattered Vessel: the Shard's earlier look on the Shard's own animator; its cracks flare through a tell. */
  vesselFrame() {
    const b = this.scene.boss;
    if (b.mode === 'dead' || !this.inView(b.x, 620)) return { display: false };
    const p = b.pose(), parts = heroParts3(p);
    const tell = p.tell > 0 ? `<g opacity="${f(0.35 + 0.65 * (1 - p.tell))}"><ellipse cx="5" cy="-38" rx="11" ry="17" fill="#fff6e6" fill-opacity="0.32"/><ellipse cx="1" cy="-11" rx="8" ry="9" fill="#fff6e6" fill-opacity="0.3"/></g>` : '';
    const html = this.formBody(b, `<g id="cape">${parts.cape}</g><g id="leg-back">${parts.legBack}</g><g id="leg-front">${parts.legFront}</g><g id="torso">${parts.torso}</g><g id="hood">${parts.hood}</g><g id="mask">${parts.mask}</g><g id="arm">${parts.arm}</g>${parts.sweep}${parts.weapon}${tell}`);
    return { display: true, html, transform: `translate(${f(b.x)},${f(b.y)}) translate(0,${f(p.bob)}) rotate(${f(p.lean * p.face * 180 / Math.PI)}) scale(${p.face},${f(p.squash)})`, opacity: p.flash ? 0.55 : 1 };
  }

  broodMarkup(){
    const b=this.scene.boss;if(!b||!b.broodlings)return '';
    let s='';
    if(b.state==='brood_wind'&&b.broodTarget!==null){
      const x=b.x+b.facing*34,y=b.y+24;
      s+=`<g data-brood-throw-tell="true"><path d="M${f(x)},${f(y)} Q${f((x+b.broodTarget)/2)},${f(y-24)} ${f(b.broodTarget)},${f(b.floorTop-12)}" stroke="#ee8a93" stroke-dasharray="5 6" opacity=".68" fill="none"/><ellipse cx="${f(b.broodTarget)}" cy="${f(b.floorTop-3)}" rx="22" ry="6" fill="none" stroke="#f3a5a1" stroke-width="2"/><g transform="translate(${f(x)} ${f(y)})">${redBroodlingMarkup({state:'landing',facing:b.facing})}</g></g>`;
    }
    for(const m of b.broodlings){
      if(m.health<=0)continue;
      if(m.state==='flying')s+=`<ellipse data-brood-landing="true" cx="${f(m.target)}" cy="${f(b.floorTop-3)}" rx="22" ry="5" fill="#a62b46" fill-opacity=".22" stroke="#f3a5a1"/>`;
      s+=`<g transform="translate(${f(m.x)} ${f(m.y)})">${redBroodlingMarkup({state:m.state,clock:m.age,facing:m.facing})}</g>`;
    }
    return s;
  }

  motherWeaverFrame() {
    const b = this.scene.boss;
    if (!this.inView(b.x, 700) && !b.webs.length) return { display: false };
    const pose=b.pose(),seal=this.scene.arenaSeal;
    const reduced=this.reducedMotion;
    if(!reduced&&seal?.closed&&b.state==='intro'){
      pose.gatePull=weaverGateSequence((this.scene.tickCount-seal.closedTick)*this.scene.dt).pull;
    }
    const q = motherWeaverParts(pose);
    const webs = b.webs.map((w) => `<g transform="translate(${f(w.x - b.x)},${f(b.floorTop - b.y)})">${webMarkup(w.w, w.life)}</g>`).join('');
    const reward = b.reward && !b.reward.collected ? `<g transform="translate(${f(b.reward.x - b.x)},${f(b.reward.y - b.y)})"><circle r="${f(10 + Math.sin(b.reward.clock * 0.15) * 3)}" fill="#b9a9c8" fill-opacity="0.5"/><circle r="4" fill="#fff"/></g>` : '';
    const inner = q.ashes ? `<g>${q.ashes}</g>` : `<g transform="${q.bodyTransform}">${q.body}</g>`;
    return { display: true, html: `${webs}${q.shadow}<g transform="scale(${b.facing},1)">${this.formBody(b, inner)}</g>${reward}`, transform: `translate(${f(b.x)},${f(b.y)})` };
  }

  clockmakerFrame() {
    const b = this.scene.boss;
    if (!this.inView(b.x, 700)) return { display: false };
    const q = clockmakerParts(b.pose());
    const inner = q.ashes ? `<g>${q.ashes}</g>` : `<g transform="${q.bodyTransform}">${q.body}</g>`;
    return { display: true, html: `${q.shadow}<g transform="scale(${b.facing},1)">${this.formBody(b, inner)}</g>`, transform: `translate(${f(b.x)},${f(b.y)})` };
  }

  valerianFrame() {
    const b = this.scene.boss;
    if (!this.inView(b.x, 620)) return { display: false };
    const p = b.pose(), q = valerianParts(p);
    const inner = q.ashes ? `<g>${q.ashes}</g>` : `<g transform="${q.bodyTransform}">${q.body}</g>`;
    return { display: true, html: `<g transform="scale(${b.facing},1)">${q.shadow}${this.formBody(b, inner)}</g>`, transform: `translate(${f(b.x)},${f(b.y)})` };
  }

  // ---- a boss's ladder of forms (web/game/boss_ladder.js, svg/src/boss_forms.js) ----
  /** The form the player sees: a change still waiting for its moment shows the form before it. */
  shownForm(F) { return F.pending > 0 ? Math.max(1, F.n - 1) : F.n; }
  /** Its own body, grown a little each form (from its feet), in the group its outline glow copies. */
  formBody(b, inner) {
    const L = b.form && FORM_LOOK[b.type]; if (!L) return inner;
    const s = formScale(this.shownForm(b.form)), grow = s > 1 ? `translate(0,${f(L.feet)}) scale(${f(s)}) translate(0,${f(-L.feet)})` : '';
    return `<g id="boss-form"${grow ? ` transform="${grow}"` : ''}>${inner}</g>`;
  }
  /** Behind it, turning: its ring, its signs, its crown; a glow before a volley swells them. */
  formHaloFrame(outer) {
    const b = this.scene.boss, F = b.form, L = FORM_LOOK[b.type], n = this.shownForm(F);
    if (n < 2 || b.health <= 0 || !b.active || !this.inView(b.x, 760)) return { display: false };
    const html = outer ? formHaloOuter(b.type, n) : formHalo(b.type, n);
    if (!html) return { display: false };
    const t = this.scene.tickCount * this.scene.dt, flare = F.flare > 0 ? 1 - F.flare / VOLLEY_TELL : 0, change = F.transforming > 0 ? Math.min(1, F.t / TRANSFORM_SECONDS) : 1;
    const spin = ((outer ? -1 : 1) * t * (18 + 7 * n)) % 360, sc = (1 + 0.32 * flare + 0.03 * Math.sin(t * 2.6)) * (0.6 + 0.4 * change);
    return { display: true, html, transform: `translate(${f(b.x)},${f(b.y + L.cy)}) rotate(${f(spin)}) scale(${f(sc)})`, opacity: f(Math.min(1, (0.78 + 0.22 * flare) * change)) };
  }
  /** Its outline aglow in its colour, stronger each form; white-hot while it changes; flickering while a change waits. */
  formAuraFrame() {
    const b = this.scene.boss, F = b.form, fr = this.bossFrameOnce(), n = this.shownForm(F);
    const changing = F.transforming > 0, waiting = F.pending > 0 || F.ownWait > 0;
    if (fr.display === false || b.health <= 0 || (n < 2 && !changing && !waiting)) return { display: false };
    const t = this.scene.tickCount * this.scene.dt, flick = Math.floor(t * 14) % 2 === 0;
    const level = changing ? 'change' : String(Math.min(7, Math.max(1, n - 1 + (waiting && flick ? 1 : 0))));
    const pulse = changing ? 0.7 + 0.3 * Math.sin(t * 30) : waiting ? (flick ? 1 : 0.55) : 0.8 + 0.2 * Math.sin(t * 3.2) + (F.flare > 0 ? 0.2 : 0);
    // the copy sits where the body does: under the boss's own turn (the Vessel turns with its whole frame)
    const use = `<use href="#boss-form" filter="url(#form-aura-${b.type}-${level})"/>`;
    return { display: true, html: b.type === 'vessel' ? use : `<g transform="scale(${b.facing},1)">${use}</g>`, transform: fr.transform, opacity: f(Math.min(1, pulse)) };
  }
  /** While it changes, a pillar of light stands through it, upright, swelling as the change completes. */
  formPillarFrame() {
    const b = this.scene.boss, F = b.form, L = FORM_LOOK[b.type];
    if (!(F.transforming > 0) || !this.inView(b.x, 760)) return { display: false };
    const k = Math.min(1, F.t / TRANSFORM_SECONDS), R = L.r;
    this._pillarHtml ??= `<rect x="-9" y="${f(-R * 2.6)}" width="18" height="${f(R * 4.8)}" rx="9" fill="${L.core}" fill-opacity="0.34"/><rect x="-3" y="${f(-R * 2.6)}" width="6" height="${f(R * 4.8)}" rx="3" fill="${L.core}" fill-opacity="0.6"/>`;
    return { display: true, html: this._pillarHtml, transform: `translate(${f(b.x)},${f(b.y + L.cy)}) scale(${f(0.4 + 1.6 * k)},1)`, opacity: f(0.35 + 0.65 * k) };
  }
  /** The gather before a change's burst (boss_ladder.js BURST): its whole reach marked on the ground and in the air,
   *  brightening until it bursts, so a player can step clear, guard or dodge. */
  formBurstFrame() {
    const b = this.scene.boss, F = b.form, L = FORM_LOOK[b.type];
    if (!(F.burst > 0) || b.health <= 0 || !this.inView(b.x, 760)) return { display: false };
    const k = 1 - F.burst / BURST.gather, R = F.cfg.burst ?? BURST.radius;
    return { display: true, html: `<ellipse cx="0" cy="0" rx="${f(R)}" ry="${f(R * 0.9)}" fill="${L.glow}" fill-opacity="${f(0.06 + 0.16 * k)}" stroke="${L.core}" stroke-width="${f(2 + 3 * k)}" stroke-opacity="${f(0.35 + 0.6 * k)}" stroke-dasharray="${f(10 + 30 * k)} 8"/>` + `<ellipse cx="0" cy="0" rx="${f(R * (1 - 0.8 * k))}" ry="${f(R * 0.9 * (1 - 0.8 * k))}" fill="none" stroke="${L.core}" stroke-width="2" stroke-opacity="${f(0.8 * k)}"/>`, transform: `translate(${f(b.x)},${f(b.y)})` };
  }
  /** In front while it changes: rings of light close on it; smaller and quicker, before a volley. */
  formCocoonFrame() {
    const b = this.scene.boss, F = b.form, L = FORM_LOOK[b.type];
    const changing = F.transforming > 0, flare = F.flare > 0 && b.health > 0;
    if ((!changing && !flare) || !this.inView(b.x, 760)) return { display: false };
    this._cocoonHtml ??= formCocoon(b.type);
    const k = changing ? Math.min(1, F.t / TRANSFORM_SECONDS) : 1 - F.flare / VOLLEY_TELL;
    const sc = changing ? 2.3 - 1.6 * k : 1.5 - 0.9 * k, op = changing ? Math.min(1, 0.3 + k) * (0.78 + 0.22 * Math.sin(k * 42)) : 0.25 + 0.5 * k;
    return { display: true, html: this._cocoonHtml, transform: `translate(${f(b.x)},${f(b.y + L.cy)}) rotate(${f(k * (changing ? 240 : 120))}) scale(${f(sc)})`, opacity: f(op) };
  }

  huskLabel(h) {
    if (h.state === 'dead' || h.health >= h.healthMax) return '';
    return pips(h.health, h.healthMax, -70);
  }


  // Renderer-local state never changes physics, particles or the scene checksum.
  combatMarkup(){
    const now=this.scene.tickCount;
    this.combatMarks=this.combatMarks.filter(m=>now-m.tick<12);
    return this.combatMarks.map(m=>{
      const a=this.reducedMotion?.78:Math.max(0,1-(now-m.tick)/12);
      const k=this.reducedMotion?1:1+(now-m.tick)/40;
      const tr=`translate(${f(m.x)},${f(m.y)}) scale(${f(m.dir*k)},${f(k)})`;
      if(m.mark==='hurt')return `<g data-combat-feedback="hurt" transform="${tr}" opacity="${f(a)}"><path d="M-11,-19l-6,11 5,7 M8,-13l7,4 -2,10" fill="none" stroke="#dc8b80" stroke-width="2" stroke-linecap="round"/></g>`;
      if(m.mark==='broken')return `<g data-combat-feedback="broken" transform="${tr}" opacity="${f(a)}"><path d="M-7,-17Q8,-12 8,-1L2,2L9,8Q3,15 -7,17 M1,-9l-6,7 6,6" stroke="#e9b17e" fill="none" stroke-width="2.5"/></g>`;
      const perfect=m.mark==='perfect',color=perfect?'#fff1bb':'#a9d8d4';
      return `<g data-combat-feedback="${m.mark}" transform="${tr}" opacity="${f(a)}"><path d="M-5,-17Q16,-12 16,0Q16,12 -5,17" fill="none" stroke="${color}" stroke-width="${perfect?3:2.1}" stroke-linecap="round"/>${perfect?'<path d="M0,-20Q22,-15 22,0Q22,15 0,20 M18,0h9M23,-4v8" fill="none" stroke="#fff1bb" stroke-width="1.3"/>':''}</g>`;
    }).join('');
  }
  vitalityMarkup(){
    const m=this.vitalityMark;if(!m)return '';
    const age=this.scene.tickCount-m.tick;if(age>=60){this.vitalityMark=null;return '';}
    const a=this.reducedMotion?1:Math.min(1,(60-age)/12);
    return `<g data-vitality-recovery="true" opacity="${f(a)}"><text x="36" y="80" fill="#e9f6c1" stroke="#151a20" stroke-width="2.5" paint-order="stroke" font-family="Georgia,serif" font-size="20">+${f(m.amount)} HP</text></g>`;
  }
  disposePresentation(){for(const off of this.presentationOffs??[])off?.();this.presentationOffs=[];this.combatMarks=[];this.vitalityMark=null;}

  effectsMarkup() {
    const e = this.scene.effects;
    let s = '';
    if (this.scene.boss?.shockwaves) for (const w of this.scene.boss.shockwaves) s += `<g transform="translate(${f(w.x)},${f(this.scene.boss.floorTop)})">${shockwaveMarkup(w.dir, w.life)}</g>`;
    if(this.scene.player.chantCharging){const p=this.scene.player,point=chantHandPoint(p,this.scene.visual.pose());s+=`<g data-chant-held="true" transform="translate(${f(point.x)},${f(point.y)})">${chantEnergyMarkup(chantSpec(p.chantChargeFraction),0,true)}</g>`;}
    for (const q of this.scene.projectiles) s += `<g transform="translate(${f(q.x)},${f(q.y)})${q.kind==='chant'&&!q.progressive&&q.vy?' rotate('+f(Math.atan2(q.vy,Math.abs(q.vx))*Math.sign(q.vx)*180/Math.PI)+')':''}">${q.kind === 'chant' ? (q.progressive?chantEnergyMarkup(q,Math.atan2(q.vy,q.vx)):chantMarkup(q.vx, q.life)) : q.kind === 'page' ? pageMarkup(q.vx, q.vy, q.life) : q.kind === 'shard' ? shardMarkup(q.vx, q.vy) : q.kind === 'gear' ? gearMarkup(q.life) : q.kind === 'wave' ? waveMarkup(q.vx, q.life, q.charged) : silkBallMarkup(q.vx, q.vy)}</g>`;
    if (this.scene.boss?.spears) for (const sp of this.scene.boss.spears) s += `<g transform="translate(${f(sp.x)},${f(sp.base ?? this.scene.boss.floorTop)})">${spearMarkup(this.scene.boss.spearHeight(sp), sp.t < this.scene.boss.telegraph, true)}</g>`;
    for (const p of e.particles) {
      const remaining = Math.min(1, Math.max(0, p.life / p.total)), size = p.size * (0.5 + remaining * 0.5), a = f(remaining * 0.9);
      const col = p.color;
      if (p.dashStreak) {
        const tx = -p.direction * size * 4;
        s += `<line x1="${f(p.x)}" y1="${f(p.y)}" x2="${f(p.x + tx)}" y2="${f(p.y)}" stroke="${col}" stroke-opacity="${a}" stroke-width="1.4"/>`;
      } else if (p.shard) {
        const len = Math.hypot(p.vx, p.vy) || 1, ax = p.vx / len * size, ay = p.vy / len * size;
        s += `<line x1="${f(p.x - ax)}" y1="${f(p.y - ay)}" x2="${f(p.x + ax)}" y2="${f(p.y + ay)}" stroke="${col}" stroke-opacity="${a}" stroke-width="1.5"/>`;
        if (p.timeSpark) s += `<line x1="${f(p.x - ay * 0.45)}" y1="${f(p.y + ax * 0.45)}" x2="${f(p.x + ay * 0.45)}" y2="${f(p.y - ax * 0.45)}" stroke="${col}" stroke-opacity="${a}" stroke-width="0.8"/>`;
      } else s += `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(size)}" fill="${col}" fill-opacity="${a}"/>`;
    }
    for (const ring of e.rings) {
      const progress = 1 - ring.life / ring.total, a = f((1 - progress) * 0.68), radius = ring.radius * (0.25 + progress * 0.75);
      s += `<g transform="translate(${f(ring.x)},${f(ring.y)}) scale(1,${f(ring.vertical)})">`;
      if (ring.clock) {
        const turn = progress * 0.55, hand = (1 - progress) * 9;
        s += arcPath(radius, turn, turn + Math.PI * 0.72, ring.color, a) + arcPath(radius, turn + Math.PI, turn + Math.PI * 1.72, ring.color, a);
        for (let t = 0; t < 8; t++) { const an = t * Math.PI / 4 + turn, cx = Math.cos(an), cy = Math.sin(an); s += `<line x1="${f(cx * (radius - 2.8))}" y1="${f(cy * (radius - 2.8))}" x2="${f(cx * radius)}" y2="${f(cy * radius)}" stroke="${ring.color}" stroke-opacity="${a}" stroke-width="1"/>`; }
        s += `<line x1="${f(-hand)}" y1="0" x2="${f(hand)}" y2="0" stroke="${ring.color}" stroke-opacity="${a}" stroke-width="1.2"/><line x1="0" y1="${f(-hand * 0.65)}" x2="0" y2="${f(hand * 0.65)}" stroke="${ring.color}" stroke-opacity="${a}" stroke-width="0.9"/>`;
      } else s += `<circle cx="0" cy="0" r="${f(radius)}" fill="none" stroke="${ring.color}" stroke-opacity="${a}" stroke-width="1.4"/>`;
      s += '</g>';
    }
    s += this.combatMarkup();
    return s;
  }


  /** Render one frame of the current scene state. */
  render() {
    this._pass = (this._pass ?? 0) + 1;
    const [cx, cy] = this.scene.camera.center();
    const frame=this.mobileCamera?.step(this.scene);
    this.mobileFrame=frame;
    this.r.setCamera(frame?.cx??cx,frame?.cy??cy);
    const bridge = this.scene.solidsByName.get('MemoryBridge');
    if (bridge) {
      const g = this.r.layers.get('terrain').g;
      // toggle visibility of the hidden bridge through the terrain markup once revealed
      if (bridge.visible && !this._bridgeShown) { g.innerHTML = g.innerHTML.replace('id="terrain-MemoryBridge" display="none"', 'id="terrain-MemoryBridge"'); this._bridgeShown = true; }
    }
    this.r.render(this.scene);
    if(frame) {
      const [w,h]=this.r.viewport;
      // Apply camera zoom to the world group only. Screen-space HUD, title cards,
      // map and ending are a sibling group and never scaled/cropped.
      this.r.world.setAttribute('transform',`translate(${f(w/2)} ${f(h/2)}) scale(${f(frame.zoom)}) translate(${f(-frame.cx)} ${f(-frame.cy)})`);
    }
    return this.r;
  }

  toString() { return this.r.toString(); }
}

/** Small hollow/filled pips above a damaged target: no text, no box. */
function pips(hp, max, y) {
  let s = '';
  for (let i = 0; i < max; i++) { const x = (i - (max - 1) * 0.5) * 9; s += `<polygon points="${f(x)},${f(y - 4)} ${f(x + 3)},${f(y)} ${f(x)},${f(y + 4)} ${f(x - 3)},${f(y)}" fill="${i < hp ? '#d5b97c' : '#0b0f14'}" stroke="#8a6f45" stroke-width="0.8"/>`; }
  return s;
}

function arcPath(r, a0, a1, color, alpha) {
  const x0 = Math.cos(a0) * r, y0 = Math.sin(a0) * r, x1 = Math.cos(a1) * r, y1 = Math.sin(a1) * r;
  return `<path d="M${f(x0)},${f(y0)} A${f(r)},${f(r)} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} 1 ${f(x1)},${f(y1)}" fill="none" stroke="${color}" stroke-opacity="${alpha}" stroke-width="1"/>`;
}
