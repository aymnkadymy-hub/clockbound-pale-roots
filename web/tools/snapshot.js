// Headless snapshots: run a scene to a chosen moment and write the rendered frame as SVG
// (and PNG through rsvg-convert when available). Usage:
//   node web/tools/snapshot.js [outDir]
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MiniDocument } from '../../engine/render/minidom.js';
import { ClockworksScene } from '../game/scene_clockworks.js';
import { MainScene } from '../game/scene_main.js';
import { CryptsScene } from '../game/scene_crypts.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { TheatreScene } from '../game/scene_theatre.js';
import { GameRenderer } from '../render/game_renderer.js';

const outDir = process.argv[2] ?? 'web/out/snapshots';
mkdirSync(outDir, { recursive: true });
// librsvg only loads images from the SVG's own directory tree, so the SVG is written at the
// repo root (where assets/ lives) with relative hrefs, converted, then removed.
const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

function snap(name, scene, setup, lang = 'en') {
  setup(scene);
  const gr = new GameRenderer(new MiniDocument(), scene, { assetBase: '', lang });
  gr.render();
  const svgPath = `${repoRoot}.snapshot_${name}.svg`;
  writeFileSync(svgPath, gr.toString());
  try { execFileSync('rsvg-convert', ['-w', '1152', '-h', '648', svgPath, '-o', `${outDir}/${name}.png`]); console.log('wrote', name + '.png'); }
  catch (e) { console.log(name + ': no png (' + e.message.split('\n')[0] + ')'); }
  writeFileSync(`${outDir}/${name}.svg`, gr.toString());
  rmSync(svgPath, { force: true });
}

snap('clockworks_entrance', new ClockworksScene(), (s) => { s.husk.aiEnabled = false; s.frames(30); });
snap('clockworks_atrium', new ClockworksScene(), (s) => { s.husk.aiEnabled = false; s.player.setPosition(1900, 549); s.player.camera.resetRequested = true; s.frames(20); s.input.press('move_right'); s.frames(10); });
snap('clockworks_court', new ClockworksScene(), (s) => { s.player.setPosition(3540, 624); s.player.camera.resetRequested = true; s.frames(40); s.player.tryAttack(); s.frames(6); });
snap('clockworks_reliquary', new ClockworksScene(), (s) => { s.husk.aiEnabled = false; s.player.setPosition(3960, 124); s.player.camera.resetRequested = true; s.frames(10); s.input.press('interact'); s.frames(2); s.input.release('interact'); s.frames(10); });
snap('clockworks_observatory', new ClockworksScene(), (s) => { s.husk.aiEnabled = false; s.player.setPosition(5650, 324); s.player.camera.resetRequested = true; s.frames(10); s.input.press('jump'); s.frames(12); });
snap('testroom_dash', new MainScene(), (s) => { s.husk.aiEnabled = false; s.frames(60); s.player.tryDash(); s.frames(5); });
snap('clockworks_atrium_ar', new ClockworksScene(), (s) => { s.husk.aiEnabled = false; s.player.setPosition(1900, 549); s.player.camera.resetRequested = true; s.frames(20); s.input.press('move_right'); s.frames(10); s.player.receiveDamage(1, [1950, 549]); s.frames(3); }, 'ar');
snap('crypts_start', new CryptsScene(), (s) => { s.frames(40); s.input.press('move_right'); s.frames(20); });
snap('crypts_gate_ar', new CryptsScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(3900, 574); s.player.camera.resetRequested = true; s.frames(10); s.input.press('move_right'); s.frames(10); }, 'ar');

// boss moments
const bossScene = (setup) => (s) => { for (const h of s.enemies) { h.aiEnabled = false; h.receiveHit(99, [h.x - 30, h.y]); } s.player.setPosition(3660, 574); s.player.camera.resetRequested = true; s.frames(5); for (let i = 0; i < 120 && s.boss.state !== 'stunned'; i++) s.frames(1); setup(s); };
snap('crypts_boss_drop', new CryptsScene(), bossScene((s) => { s.frames(2); }));
snap('crypts_boss_windup', new CryptsScene(), bossScene((s) => { for (let i = 0; i < 500 && s.boss.state !== 'slam_windup'; i++) s.frames(1); s.frames(40); }));
snap('crypts_boss_wave', new CryptsScene(), bossScene((s) => { for (let i = 0; i < 600 && s.boss.state !== 'slam'; i++) s.frames(1); s.frames(14); s.input.press('jump'); s.frames(6); }), 'ar');
snap('crypts_boss_phase2', new CryptsScene(), bossScene((s) => { for (let i = 0; i < 70 && s.boss.state !== 'approach'; i++) s.frames(1); s.boss.health = 11; s.boss.receiveHit(1, [s.player.x, s.player.y]); s.frames(80); s.boss._attackCount = 1; s.player.setPosition(s.boss.x - 140, 574); for (let i = 0; i < 200 && s.boss.state !== 'leap'; i++) s.frames(1); s.frames(12); }));
snap('crypts_boss_light', new CryptsScene(), bossScene((s) => { for (let i = 0; i < 70 && s.boss.state !== 'approach'; i++) s.frames(1); s.boss.health = 1; s.boss.receiveHit(1, [s.player.x, s.player.y]); s.frames(130); }));

// metropolis moments
snap('metro_plaza', new MetropolisScene(), (s) => { s.frames(40); s.input.press('move_right'); s.frames(50); s.input.release('move_right'); s.frames(30); s.player.tryAttack(); s.frames(5); });
snap('metro_hounds_ar', new MetropolisScene(), (s) => { s.player.setPosition(1780, 624); s.player.camera.resetRequested = true; s.frames(10); s.input.press('move_right'); s.frames(25); }, 'ar');
snap('metro_bridge', new MetropolisScene(), (s) => { s.player.setPosition(2760, 714); s.player.camera.resetRequested = true; s.frames(5); for (let i = 0; i < 150 && s.enemies[3].state !== 'spit'; i++) s.frames(1); s.frames(10); });

// theatre moments
snap('theatre_symphony', new TheatreScene(), (s) => { s.player.setPosition(560, 674); s.player.camera.resetRequested = true; s.frames(12); s.player.setPosition(860, 674); s.frames(58); });
snap('theatre_phase2_ar', new TheatreScene(), (s) => { s.player.setPosition(560, 674); s.frames(12); s.boss.health = 13; s.player.setPosition(1690, 634); s.frames(3); s.boss.receiveHit(1, [s.player.x, s.player.y]); s.frames(90); s.player.setPosition(900, 674); s.player.camera.resetRequested = true; for (let i = 0; i < 200 && !(s.boss.y > 660 && s.boss.x < 1500); i++) s.frames(1); s.frames(20); }, 'ar');
snap('crypts_title', new CryptsScene(), (s) => { s.frames(120); });
snap('theatre_organ', new TheatreScene(), (s) => { s.player.setPosition(560, 674); s.frames(12); s.player.setPosition(1480, 674); s.player.camera.resetRequested = true; s.frames(70); });
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
snap('crypts_maren', new CryptsScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(250, 774); s.player.camera.resetRequested = true; s.frames(40); s.player.setPosition(270, 774); s.frames(40); });
snap('story_wardens', new ClockworksStoryScene(), (s) => { s.player.setPosition(5420, 324); s.player.camera.resetRequested = true; s.frames(10); for (let i = 0; i < 90 && s.enemies[2].state !== 'wind'; i++) s.frames(1); s.frames(12); });
snap('theatre_usher_ar', new TheatreScene(), (s) => { s.player.setPosition(110, 674); s.player.camera.resetRequested = true; s.frames(20); s.interactWith(s.souls[0]); s.frames(10); }, 'ar');
snap('crypts_wallslide', new CryptsScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(2860, 700); s.player.camera.resetRequested = true; s.frames(3); s.input.press('move_right'); s.frames(9); });
snap('crypts_finisher', new CryptsScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(380, 774); s.player.camera.resetRequested = true; s.frames(3); s.player.comboIndex = 2; s.player.tryAttack(); s.frames(9); });

import { LibraryScene } from '../game/scene_library.js';
import { GardenScene } from '../game/scene_garden.js';
import { RiverScene } from '../game/scene_river.js';
snap('library_hall', new LibraryScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(400, 674); s.player.camera.resetRequested = true; s.frames(130); });
snap('library_shaft', new LibraryScene(), (s) => { s.player.setPosition(1250, 598); s.player.camera.resetRequested = true; s.frames(40); });
snap('library_archive_ar', new LibraryScene(), (s) => { s.player.setPosition(1800, 134); s.player.camera.resetRequested = true; s.frames(60); }, 'ar');
import { CradleScene } from '../game/scene_cradle.js';
snap('cradle_wake', new CradleScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(420, 774); s.player.camera.resetRequested = true; s.frames(130); });
snap('cradle_slide', new CradleScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(700, 774); s.player.camera.resetRequested = true; s.frames(3); s.input.press('move_right'); s.frames(12); s.input.press('slide'); s.frames(1); s.input.release('slide'); s.frames(14); });
snap('cradle_carapace_ar', new CradleScene(), (s) => { s.player.setPosition(1800, 774); s.player.camera.resetRequested = true; s.frames(3); s.input.press('guard'); for (let i = 0; i < 120 && s.enemies[1].state !== 'charge'; i++) s.frames(1); s.frames(4); }, 'ar');
snap('theatre_dissonance_dais', new TheatreScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.abilities.chant = true; s.player.setPosition(560, 674); s.frames(10); s.player.setPosition(1700, 634); s.player.camera.resetRequested = true; for (let i = 0; i < 300 && !s.boss.spears.some((sp) => sp.lane === -1 && sp.t > s.boss.telegraph + 0.05); i++) s.frames(1); });
snap('garden_weaver_drop', new GardenScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(2620, 574); s.frames(10); s.player.setPosition(3300, 574); s.player.camera.resetRequested = true; s.boss._setState('descend', 3); for (let i = 0; i < 400 && s.boss.state !== 'bite_wind'; i++) s.frames(1); s.frames(10); });
snap('garden_beds', new GardenScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(700, 674); s.player.camera.resetRequested = true; s.frames(60); });
snap('garden_conservatory_ar', new GardenScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(2620, 574); s.player.camera.resetRequested = true; s.frames(12); for (let i = 0; i < 400 && s.boss.state !== 'bite_wind'; i++) s.frames(1); s.frames(4); }, 'ar');
snap('garden_glide', new GardenScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.boss.active = false; s.player.abilities.glide = true; s.player.setPosition(2950, 300); s.player.body.vy = 200; s.player.camera.resetRequested = true; s.input.press('jump'); s.frames(20); });
snap('river_ice', new RiverScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(560, 674); s.player.camera.resetRequested = true; s.frames(30); });
snap('river_mill', new RiverScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(1800, 594); s.player.camera.resetRequested = true; s.frames(60); });
snap('story_clockmaker', new ClockworksStoryScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(5330, 324); s.player.camera.resetRequested = true; s.frames(12); for (let i = 0; i < 120 && s.boss.state !== 'sweep'; i++) s.frames(1); s.frames(8); });
snap('story_clockmaker_p2_ar', new ClockworksStoryScene(), (s) => { for (const h of s.enemies) h.aiEnabled = false; s.player.setPosition(5330, 324); s.player.camera.resetRequested = true; s.frames(12); for (let i = 0; i < 100 && s.boss.state === 'intro'; i++) s.frames(1); s.boss.health = 15; s.boss.open = 1; s.boss.receiveHit(1, [s.player.x, s.player.y]); s.frames(100); s.player.setPosition(5420, 324); for (let i = 0; i < 90 && s.boss.state !== 'pull'; i++) s.frames(1); s.frames(10); }, 'ar');
