// The exits between the regions (owner's report, 2026-10-15: "the gates between the worlds do not work"). A death or R
// brings beaten enemies back; the exit waited for every required enemy to be dead at that moment, so a gate opened by
// the player's work sealed itself again, with a message that did not say why; and a required enemy knocked out of the
// world never died, so its gate stayed shut for good. Now the gate remembers every required enemy beaten (or fallen),
// keeps that memory in the save, says how many are left, and marks them on the map.
import { test } from 'node:test';
import { CradleScene } from '../game/scene_cradle.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GardenScene } from '../game/scene_garden.js';
import { LibraryScene } from '../game/scene_library.js';
import { RiverScene } from '../game/scene_river.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { snapshot, restore } from '../game/save.js';
import { regionOverlayMarkup } from '../render/hud_view.js';
import { t } from '../game/strings.js';
import { Checks } from './harness.js';

const REGIONS = { cradle: CradleScene, crypts: CryptsScene, metropolis: MetropolisScene, theatre: TheatreScene, garden: GardenScene, library: LibraryScene, river: RiverScene, clockworks: ClockworksStoryScene, mirror: MirrorScene };
const quiet = (s) => { for (const e of s.enemies) e.aiEnabled = false; return s; };
/** Beat one enemy for the gate's purposes (bosses are laid still the way their own death leaves them). */
const beat = (s, e) => { e.health = 0; if (e === s.boss) { if ('mode' in e) e.mode = 'dead'; else e.state = 'dead'; } };
const atRelay = (s) => { s.input.releaseAll(); s.player.setPosition(s.relay.x, s.relay.y - 26); s.player.body.vx = 0; s.player.body.vy = 0; s.frames(4); };

test('The exits between the regions', () => {
  const c = new Checks('Region exits');
  const check = (ok, d) => c.check(ok, d);
  for (const [id, Ctor] of Object.entries(REGIONS)) {
    const s = quiet(new Ctor());
    const required = s.gateLeft();
    check(required.length >= 1 && s.gateBlocked(), `${id}: the exit waits for ${required.length} (${[...new Set(required.map((e) => e.type ?? 'husk'))].join(', ')})`);
    // every required enemy beaten, then a death (R): the regular ones come back, the gate stays open
    for (const e of required) beat(s, e);
    s.frames(2);
    s.restoreAtAnchor(); s.frames(3);
    const back = required.filter((e) => e !== s.boss && e.health > 0).length;
    check(!s.gateBlocked(), `${id}: after a death or R the gate remembers them (${back} came back to life) and stays open`);
    atRelay(s);
    check(s.interactWith(s.relay) && s.completed, `${id}: E at the exit leads on`);
  }
  // a required enemy knocked out of the world counts as beaten
  const f = quiet(new CryptsScene()), husks = f.gateLeft().filter((e) => e !== f.boss);
  husks[0].setPosition(husks[0].x, f.player.killY + 400); for (let i = 0; i < 5; i++) f.frames(1);
  for (const e of f.gateLeft()) beat(f, e);
  f.frames(2);
  check(!f.gateBlocked() && husks[0].health > 0, 'A husk that fell out of the world never shuts the gate for good');
  // while some are left, E says how many, and the map shows them
  const m = quiet(new CryptsScene()), mh = m.gateLeft().filter((e) => e !== m.boss);
  beat(m, mh[0]); beat(m, mh[1]); m.frames(2);
  atRelay(m); m.interactWith(m.relay);
  check(m.hud.message === 'msg.gate_left' && m.hud._messageVars?.n === 3 && t('ar', 'msg.gate_left', { what: t('ar', m.hud._messageVars.what), n: 3 }) === 'البوابة مختومة. بقي منهم: 3.', 'E at a closed gate says how many are left: «البوابة مختومة. بقي منهم: 3.»');
  const map = regionOverlayMarkup(m, [1152, 648], 'ar');
  check((map.match(/class="gate-left"/g) ?? []).length === 3, 'The map (Tab) marks the three still standing');
  // the memory survives a reload
  const sv = quiet(new CryptsScene()), sh = sv.gateLeft().filter((e) => e !== sv.boss);
  for (const e of sh) beat(sv, e); sv.frames(2);
  const save = JSON.parse(JSON.stringify(snapshot(sv, { lang: 'ar' })));
  const re = quiet(new CryptsScene()); restore(re, save); re.frames(1);
  check(save.flags.gateKills.length === sh.length && re.gateLeft().length === 1 && re.gateLeft()[0] === re.boss, 'A reload keeps the beaten husks; only the Bell-Knight is left');
  c.finish();
});
