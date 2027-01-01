// The bosses' ladder of forms (owner, 2026-10-15: "more and more phases; immune while they change; a stronger look
// for every phase"; web/game/boss_ladder.js). Every story boss is fought down through every form the way a fight
// would bring it there (web/tools/ladder_drive.js): each change, its own included, refuses blows until it is through
// and then ends; a ladder change holds the boss still in light; the boss dies, leaves its reward and R brings back its
// first form; a volley comes only after its glow and lives long enough to reach the Shard; the tells keep their length
// in the last form; each form is drawn stronger than the one before.
import { test } from 'node:test';
import { CryptsScene } from '../game/scene_crypts.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { LADDER, LADDER_SWITCH, TRANSFORM_SECONDS, PENDING_MAX, PENDING_HARD, RISE_SECONDS, VOLLEY_TELL } from '../game/boss_ladder.js';
import { MIN_TELL } from '../game/difficulty.js';
import { wake, fightDown, landBlow, waitOutChange, keepAlive } from '../tools/ladder_drive.js';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { hudMarkup } from '../render/hud_view.js';
import { Checks } from './harness.js';

const BOSSES = [['bellknight', CryptsScene, 6], ['valerian', TheatreScene, 6], ['motherweaver', GardenScene, 7], ['clockmaker', ClockworksStoryScene, 7], ['vessel', MirrorScene, 8]];

test('Boss forms', () => {
  const c = new Checks('Boss forms');
  const check = (ok, d) => c.check(ok, d);
  for (const [type, Ctor, forms] of BOSSES) {
    LADDER_SWITCH.on = false; const base = new Ctor().boss.healthMax; LADDER_SWITCH.on = true;
    const s = new Ctor(), b = s.boss, dt = s.dt;
    check(b.form && b.form.max === forms && b.form.n === 1 && b.healthMax === Math.round(base * LADDER[type].health), `${type}: ${forms} forms, ${b.healthMax} health (was ${base})`);
    check(wake(s), `${type}: it wakes when the Shard walks in`);
    // down through every line: the blow that crosses it lands, the next is refused, the change ends
    const refused = [], ended = [], held = [];
    let defeated = false; b.on('defeated', () => { defeated = true; });
    for (let n = 2; n <= forms; n++) {
      waitOutChange(s);
      const line = b.form.cfg.forms[n - 2], own = b.form.cfg.own.some((t) => Math.abs(t - line) < 1e-6);
      landBlow(s, Math.floor(line * b.healthMax) + 1);
      const hp = b.health;
      s.player.setPosition(b.x - 70 * (b.facing || 1), b.floorTop - 26);
      refused.push(b.form.n === n && b.receiveHit(1, [b.x - 30 * (b.facing || 1), b.y]) === false && b.health === hp && b.vulnerable === false);
      const frames = waitOutChange(s);
      // since 2026-10-15 a change waits for the blow in hand (never cut short), then the change or its own phase change,
      // then a moment of rise: bounded all the same
      ended.push(frames > 0 && frames * dt <= PENDING_HARD + Math.max(TRANSFORM_SECONDS, 1.5) + RISE_SECONDS + 0.1);
    }
    check(refused.length === forms - 1 && refused.every(Boolean), `${type}: at each of its ${forms - 1} changes, its own included, the next blow rings off (${refused.map((r) => (r ? 'yes' : 'NO')).join(' ')})`);
    check(ended.every(Boolean), `${type}: and every change ends, then it can be hurt again`);
    // the last blow
    waitOutChange(s);
    check(landBlow(s, 1) && b.health === 0, `${type}: in its last form the last blow lands`);
    for (let i = 0; i < 240 && !defeated; i++) { s.frames(1); keepAlive(s); }
    check(defeated, `${type}: it falls, as before the ladder`);
    b.reset(); s.frames(1);
    check(b.form.n === 1 && b.health === b.healthMax && !b.formImmune(), `${type}: R brings it back whole, in its first form`);
    // a ladder change holds it still, in light
    const h = new Ctor(), hb = h.boss; wake(h);
    landBlow(h, Math.floor(hb.form.cfg.forms[0] * hb.healthMax) + 1);
    for (let i = 0; i < Math.round((PENDING_MAX + 0.2) / dt) && !(hb.form.transforming > 0); i++) { h.frames(1); keepAlive(h); }
    const at = [hb.x, hb.y, hb.state ?? hb.mode]; let moved = 0, frames = 0, gathered = false;
    hb.on('effect', (k) => { if (k === 'form_rise') gathered = true; });
    while (hb.form.transforming > 0 && frames < 200) { h.frames(1); keepAlive(h); frames++; if (hb.form.transforming > 0 && (Math.abs(hb.x - at[0]) > 0.01 || Math.abs(hb.y - at[1]) > 0.01)) moved++; }
    check(frames > 0 && Math.abs(frames * dt - TRANSFORM_SECONDS) < 2 * dt && moved === 0 && gathered, `${type}: a ladder change holds it still for ${(frames * dt).toFixed(2)} s, then it bursts into its new form`);
  }

  // volleys: only after their glow; they live long enough to reach the Shard in each arena
  for (const [type, Ctor] of BOSSES) {
    const s = new Ctor(), b = s.boss; wake(s); fightDown(s, 3); waitOutChange(s);
    let told = -1, fired = -1, tick = 0; b.on('volley_tell', () => { if (told < 0) told = tick; }); b.on('volley', () => { if (fired < 0) fired = tick; });
    b.form.volley = 0.01;
    const away = () => { s.player.setPosition(b.x - 260 * (b.facing || 1), b.floorTop - 26); s.player.body.vx = 0; }; // out of its reach, where a volley is meant to find it
    for (; tick < 900 && fired < 0; tick++) { away(); s.frames(1); keepAlive(s); if (b.form.n < 3) break; }
    const shots = s.projectiles.filter((q) => q.volley), waves = (b.shockwaves ?? []).filter((w) => w.volley);
    check(fired > 0 && told >= 0 && Math.abs((fired - told) * s.dt - VOLLEY_TELL) <= 2 * s.dt, `${type}: its volley comes ${((fired - told) * s.dt).toFixed(2)} s after its glow`);
    const p = s.player;
    let deepest = -Infinity; for (let i = 0; i < 18; i++) { s.frames(1); keepAlive(s); for (const q of s.projectiles) if (q.volley) deepest = Math.max(deepest, q.y); } // the Shard stands still now
    const alive = s.projectiles.filter((q) => q.volley).length + (b.shockwaves ?? []).filter((w) => w.volley).length;
    if (type === 'motherweaver') check(b.silkSeconds === undefined && shots.every((q) => q.silkSeconds === 2.5), 'motherweaver: her silk rain binds for a shorter time, carried on its own balls; her own silk keeps its 4 s');
    check(shots.length + waves.length >= 2 && alive >= 2, `${type}: its volley (${shots.length + waves.length}) still flies after 0.3 s (${alive}), nothing in its arena stops it at birth`);
    if (type === 'motherweaver' || type === 'clockmaker') { for (let i = 0; i < 90; i++) { s.frames(1); keepAlive(s); for (const q of s.projectiles) if (q.volley) deepest = Math.max(deepest, q.y); } check(deepest >= p.y - 40, `${type}: what falls reaches the Shard's height (${Math.round(deepest)} against ${Math.round(p.y)})`); }
  }

  // the tells keep their length in the last form
  for (const [type, Ctor, forms] of BOSSES) {
    const s = new Ctor(), b = s.boss; wake(s); fightDown(s, forms); waitOutChange(s);
    const tells = []; let open = null, was = true; const spot = b.x - 120 * (b.facing || 1); // the Shard waits in one place; the boss comes to it (a tell already running when the watch begins is not counted)
    for (let i = 0; i < Math.round(12 / s.dt); i++) {
      s.player.setPosition(spot, b.floorTop - 26); s.player.body.vx = 0; s.frames(1); keepAlive(s);
      const inTell = /_wind(up)?$/.test(b.state ?? '') || b.tell > 0;
      if (inTell && !open && !was) open = { start: i, nominal: type === 'vessel' ? b._tellTotal : b._stateRemaining };
      was = inTell;
      if (!inTell && open) { tells.push({ real: (i - open.start) * s.dt, nominal: open.nominal }); open = null; }
      if (b.health <= 0) break;
    }
    const kept = tells.every((q) => q.real >= q.nominal - 1.5 * s.dt), shortest = tells.length ? Math.min(...tells.map((q) => q.real)) : 0;
    check(tells.length >= 2 && kept && (type === 'vessel' || shortest >= MIN_TELL - 0.02), `${type}: in its last form each of its ${tells.length} tells keeps its full length, the shortest ${shortest.toFixed(2)} s (the ladder hastens it only between its blows)`);
  }

  // the Bell-Knight: no parry by mashing; slams in a row in its later forms
  {
    const s = new CryptsScene(), b = s.boss; wake(s);
    b._setState('slam_windup', 0.6); b.receiveHit(1, [b.x - 30, b.y]); b._stateRemaining = 0.1;
    check(b.parryWindow && b.parry(s.player) === false, 'Bell-Knight: a blade that struck the bell earlier in the lift spends the parry');
    b._setState('approach'); b._setState('slam_windup', 0.6); b._stateRemaining = 0.1;
    check(b.parry(s.player) === true && b.state === 'stunned', 'Bell-Knight: one clean swing at the top of the lift still parries it');
    const k = new CryptsScene(), kb = k.boss; wake(k); fightDown(k, 4); waitOutChange(k);
    let combos = 0; kb.on('combo', () => combos++);
    for (let i = 0; i < 600 && !combos; i++) { k.player.setPosition(kb.x - 80 * (kb.facing || 1), kb.floorTop - 26); k.player.body.vx = 0; k.frames(1); keepAlive(k); }
    check(combos > 0 && kb.comboSlams === 1 && kb.parryLead < 0.25, `Bell-Knight: in its fourth form it slams again after a slam (${kb.comboSlams} more, a ${kb.parryLead.toFixed(2)} s parry)`);
    kb.reset();
    check(kb.comboSlams === 0 && kb.parryLead === 0.25 && kb.cleanParry === true, 'Bell-Knight: R gives it back its first form\'s ways');
  }

  // drawn: each form stronger than the one before, drawn once per form, and the change in light
  {
    const s = new MirrorScene(), b = s.boss; wake(s);
    const gr = new GameRenderer(new MiniDocument(), s, { assetBase: '' });
    const node = (id) => gr.r.layers.get('actors').dynamic.find((d) => d.node.getAttribute?.('id') === id);
    const looks = [];
    for (let n = 1; n <= 8; n++) {
      if (n > 1) { fightDown(s, n); waitOutChange(s); }
      gr.render(); const halo = node('boss-halo'), aura = node('boss-aura');
      const html = halo.lastDisplay === false ? '' : halo.lastHtml ?? '';
      looks.push({ n, size: html.length, aura: aura.lastDisplay === false ? '' : (aura.lastHtml ?? '').match(/form-aura-vessel-(\d)/)?.[1] ?? '' });
      if (n === 4) { const h0 = halo.lastHtml; let rebuilt = 0; for (let i = 0; i < 20; i++) { s.frames(1); keepAlive(s); gr.render(); if (node('boss-halo').lastHtml !== h0) rebuilt++; } check(rebuilt === 0, 'Its rings are drawn once per form; each frame only turns them'); }
    }
    check(looks[0].size === 0 && looks.slice(1).every((q, i) => q.size > looks[i].size) && looks.slice(1).every((q, i) => Number(q.aura) === i + 1), `Each form is drawn stronger than the one before (${looks.map((q) => q.size).join(' < ')}; glow ${looks.map((q) => q.aura || '-').join(' ')})`);
    const ch = new MirrorScene(), cb = ch.boss; wake(ch);
    const cg = new GameRenderer(new MiniDocument(), ch, { assetBase: '' });
    landBlow(ch, Math.floor(cb.form.cfg.forms[0] * cb.healthMax) + 1);
    for (let i = 0; i < 300 && !(cb.form.transforming > 0); i++) { ch.frames(1); keepAlive(ch); }
    cg.render(); const cn = (id) => cg.r.layers.get('actors').dynamic.find((d) => d.node.getAttribute?.('id') === id);
    check(cn('boss-cocoon').lastDisplay !== false && cn('boss-pillar').lastDisplay !== false && /form-aura-vessel-change/.test(cn('boss-aura').lastHtml), 'While it changes, rings of light close on it, a pillar of light stands through it, its outline white-hot');
    const hud = hudMarkup(ch, [1152, 648], 'en');
    check((hud.match(/stroke="#e8dcc0" stroke-opacity="0.75"/g) ?? []).length === 7 && (hud.match(/stroke="#cdb384" stroke-width="0.9"/g) ?? []).length === 8, 'Its line on the screen marks the seven places it will change, and a diamond for each of its eight forms');
  }
  c.finish();
});
