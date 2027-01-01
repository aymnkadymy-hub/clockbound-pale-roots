// Export the whole cast to svg/out and print the list (run: node svg/src/export_cast.js)
import { writeFileSync, mkdirSync } from 'node:fs';
import { heroSvg } from './hero.js';
import { huskSvg } from './husk.js';
import { dummySvg } from './dummy.js';
import { heroSvg2 } from './hero2.js';
import { heroSvg3 } from './hero3.js';
import { heroSvg4 } from './hero4.js';
import { heroSvg5 } from './hero5.js';
import { bellKnightSvg } from './bellknight.js';
import { aristocratParts, houndParts, weaverParts } from './metropolis_cast.js';
import { valerianParts, organMarkup } from './valerian.js';
import { soulParts } from './souls.js';
import { mothParts } from './moth.js';
import { wardenParts } from './warden.js';
import { carapaceParts } from './carapace.js';
import { miteParts, nurseParts } from './swarm_cast.js';
import { clockmakerParts } from './clockmaker.js';
import { wormParts, vineParts, frostHuskParts, pikeParts, motherWeaverParts } from './garden_river_cast.js';
const wrapParts = (q, vb, w, h, title, face = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}"><title>${title}</title><g transform="scale(${face},1)">${q.shadow ?? ''}${q.ashes ? `<g>${q.ashes}</g>` : `${q.legs ? `<g>${q.legs}</g>` : ''}<g transform="${q.bodyTransform ?? ''}">${q.body}</g>`}</g></svg>`;

const out = new URL('../out/', import.meta.url);
mkdirSync(out, { recursive: true });
const files = {
  hero_idle: heroSvg({}),
  hero_run: heroSvg({ state: 'run', stride: 0.9, speedRatio: 1, lift: 10, flutter: 1.0, bob: -1.9, lean: 0.10 }),
  hero_jump: heroSvg({ state: 'jump', airborne: true, airBlend: -0.8, lift: 9, squash: 1.04, lean: 0.04 }),
  hero_fall: heroSvg({ state: 'fall', airborne: true, airBlend: 0.7, lift: 9, squash: 1.015, lean: -0.045 }),
  hero_attack_active: heroSvg({ state: 'attack', weaponAngle: 0.1, wrist: [12, -12], sweep: true, variant: 0, lean: 0.16, bob: 1.7 }),
  hero_dash: heroSvg({ state: 'dash', lift: 22, squash: 0.93, lean: 0.19, bob: 0.8 }),
  hero_hurt: heroSvg({ state: 'hurt', lean: -0.2, squash: 0.91 }),
  hero_dead: heroSvg({ state: 'dead', lean: -0.28, bob: 11, squash: 0.62 }),
  husk_patrol: huskSvg({ state: 'patrol', walking: 1, clock: 0.3 }),
  husk_windup: huskSvg({ state: 'windup', tell: 0.8 }),
  husk_strike: huskSvg({ state: 'strike' }),
  husk_recover: huskSvg({ state: 'recover' }),
  husk_hurt: huskSvg({ state: 'hurt', flash: true, recoil: 3 }),
  husk_dead: huskSvg({ state: 'dead' }),
  dummy_full: dummySvg({ health: 3 }),
  dummy_hit: dummySvg({ health: 1, sway: 0.8, flash: true }),
  dummy_reforming: dummySvg({ health: 0, reform: 0.6 }),
  hero5_idle: heroSvg5({}), hero5_run: heroSvg5({ state: 'run', stride: 0.9, speedRatio: 1, gait: 1.2, lift: 10, flutter: 1, bob: -0.9, lean: 0.1, clock: 1 }),
  hero5_attack: heroSvg5({ state: 'attack', weaponAngle: 0.1, wrist: [12, -12], sweep: true, variant: 0, lean: 0.16, bob: 1.7 }), hero5_dash: heroSvg5({ state: 'dash', lift: 22, squash: 0.93, lean: 0.19, bob: 0.8, speedRatio: 1 }),
  hero5_glide: heroSvg5({ state: 'glide', airborne: true, lift: 6, lean: 0.1 }), hero5_guard: heroSvg5({ state: 'guard', lean: -0.06, squash: 0.97 }),
  hero4_idle: heroSvg4({}), hero4_run: heroSvg4({ state: 'run', stride: 0.9, speedRatio: 1, gait: 1.2, lift: 10, flutter: 1, bob: -0.9, lean: 0.1, clock: 1 }),
  hero4_attack: heroSvg4({ state: 'attack', weaponAngle: 0.1, wrist: [12, -12], sweep: true, variant: 0, lean: 0.16, bob: 1.7 }), hero4_dash: heroSvg4({ state: 'dash', lift: 22, squash: 0.93, lean: 0.19, bob: 0.8, speedRatio: 1 }),
  hero4_glide: heroSvg4({ state: 'glide', airborne: true, lift: 6, lean: 0.1 }), hero4_guard: heroSvg4({ state: 'guard', lean: -0.06, squash: 0.97 }),
  hero3_idle: heroSvg3({}), hero3_run: heroSvg3({ state: 'run', stride: 0.9, speedRatio: 1, lift: 10, flutter: 1, bob: -1.9, lean: 0.1, clock: 1 }),
  hero3_attack: heroSvg3({ state: 'attack', weaponAngle: 0.1, wrist: [12, -12], sweep: true, variant: 0, lean: 0.16, bob: 1.7 }), hero3_dash: heroSvg3({ state: 'dash', lift: 22, squash: 0.93, lean: 0.19, bob: 0.8, speedRatio: 1 }),
  hero3_glide: heroSvg3({ state: 'glide', airborne: true, lift: 6, lean: 0.1 }), hero3_hurt: heroSvg3({ state: 'hurt', lean: -0.2, squash: 0.91 }),
  hero2_idle: heroSvg2({}), hero2_run: heroSvg2({ state: 'run', stride: 0.9, speedRatio: 1, lift: 10, flutter: 1, bob: -1.9, lean: 0.1, clock: 1 }),
  hero2_attack: heroSvg2({ state: 'attack', weaponAngle: 0.1, wrist: [12, -12], sweep: true, variant: 0, lean: 0.16, bob: 1.7 }), hero2_dash: heroSvg2({ state: 'dash', lift: 22, squash: 0.93, lean: 0.19, bob: 0.8 }),
  bellknight_hanging: bellKnightSvg({ state: 'hanging', hangHeight: 200, pulse: 0.8 }), bellknight_windup: bellKnightSvg({ state: 'slam_windup', tell: 0.9 }), bellknight_scream: bellKnightSvg({ state: 'scream', tell: 1, clock: 1 }),
  aristocrat_patrol: wrapParts(aristocratParts({ state: 'patrol', walking: 1, clock: 0.3 }), '-70 -100 140 150', 140, 150, 'Hollowed Aristocrat'),
  aristocrat_parry: wrapParts(aristocratParts({ state: 'riposte', tell: 0.8, parry: true }), '-70 -100 140 150', 140, 150, 'Hollowed Aristocrat, parry'),
  hound_sleep: wrapParts(houndParts({ state: 'sleep' }), '-50 -40 100 70', 100, 70, 'Glass Hound asleep'),
  hound_charge: wrapParts(houndParts({ state: 'charge', running: 1, clock: 0.2 }), '-50 -40 100 70', 100, 70, 'Glass Hound charging'),
  weaver_hang: wrapParts(weaverParts({ state: 'hang', threadTop: -80 }), '-50 -90 100 120', 100, 120, 'Weaver of Regret'),
  weaver_spit: wrapParts(weaverParts({ state: 'spit', aim: 1, threadTop: -150 }), '-50 -160 100 190', 100, 190, 'Weaver of Regret spitting'),
  valerian_playing: wrapParts(valerianParts({ state: 'playing', beat: 0.6, clock: 1 }), '-60 -80 120 140', 120, 140, 'Valerian at the organ'),
  valerian_crawl: wrapParts(valerianParts({ state: 'crawl', phase2: true, crawling: 1, clock: 0.4 }), '-70 -80 150 120', 150, 120, 'Valerian crawling'),
  valerian_slash: wrapParts(valerianParts({ state: 'slash', phase2: true }), '-70 -80 160 120', 160, 120, 'Valerian slashing'),
  organ: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -380 180 390" width="180" height="390"><title>The organ</title>${organMarkup(false, 0)}</svg>`,
  organ_broken: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -380 180 390" width="180" height="390"><title>The organ, broken</title>${organMarkup(true, 0)}</svg>`,
  soul_maren: wrapParts(soulParts({ kind: 'maren', clock: 0.5 }), '-50 -100 110 110', 110, 110, 'Maren, the ash keeper'),
  soul_teodor: wrapParts(soulParts({ kind: 'teodor', clock: 0.5 }), '-40 -140 100 150', 100, 150, 'Teodor, the lamplighter'),
  soul_usher: wrapParts(soulParts({ kind: 'usher', clock: 0.5, speaking: true }), '-60 -110 120 120', 120, 120, 'The usher'),
  soul_pim: wrapParts(soulParts({ kind: 'pim', clock: 0.5 }), '-40 -70 80 80', 80, 80, 'Pim, the apprentice'),
  moth_drift: wrapParts(mothParts({ state: 'drift', clock: 0.3 }), '-32 -26 64 44', 64, 44, 'Lamp Moth'),
  moth_dive: wrapParts(mothParts({ state: 'dive', dive: [200, 240] }), '-32 -26 64 44', 64, 44, 'Lamp Moth diving'),
  warden_patrol: wrapParts(wardenParts({ state: 'patrol', walking: 1, clock: 0.4, pendulum: 0.5 }), '-70 -70 150 120', 150, 120, 'Pendulum Warden'),
  warden_open: wrapParts(wardenParts({ state: 'patrol', pendulum: 1, open: true }), '-70 -70 150 120', 150, 120, 'Pendulum Warden, open'),
  carapace_patrol: wrapParts(carapaceParts({ state: 'patrol', walking: 1, clock: 0.4 }), '-60 -60 130 110', 130, 110, 'Ash Carapace'),
  carapace_cracked: wrapParts(carapaceParts({ state: 'hurt', cracked: true, clock: 0.4 }), '-60 -60 130 110', 130, 110, 'Ash Carapace, cracked'),
  worm_out: wrapParts(wormParts({ state: 'out', rise: 1, clock: 1, floorY: 40 }), '-40 -70 80 120', 80, 120, 'Glass Worm'),
  vine_whip: wrapParts(vineParts({ state: 'whip', extend: 110, clock: 1 }), '-30 -100 60 200', 60, 200, 'Vine Trap'),
  frosthusk: wrapParts(frostHuskParts({ state: 'idle', frozen: true, cracks: 1, thaw: 0.3, clock: 1 }), '-40 -70 80 110', 80, 110, 'Frost Husk'),
  pike_leap: wrapParts(pikeParts({ state: 'leap', vy: -300, clock: 1 }), '-50 -30 100 60', 100, 60, 'Ice Pike'),
  motherweaver: wrapParts(motherWeaverParts({ state: 'bite_wind', tell: 0.8, lowered: true, clock: 1, threadTop: -120 }), '-130 -140 260 200', 260, 200, 'The Mother Weaver'),
  mite_chase: wrapParts(miteParts({ state: 'chase', running: 1, clock: 0.3 }), '-20 -20 40 36', 80, 72, 'Tick Mite'),
  nurse_mend: wrapParts(nurseParts({ state: 'drift', mending: true, mendX: 90, mendY: 10, clock: 0.5 }), '-40 -70 150 110', 150, 110, 'Silk Nurse mending'),
  clockmaker_sweep: wrapParts(clockmakerParts({ state: 'sweep', sweepX: -120, clock: 1 }), '-220 -200 440 300', 440, 300, 'The Last Clockmaker'),
  clockmaker_open: wrapParts(clockmakerParts({ state: 'rest', open: true, phase2: true, clock: 2 }), '-220 -200 440 300', 440, 300, 'The Last Clockmaker, open'),
  warden_wind: wrapParts(wardenParts({ state: 'wind', tell: 0.9, pendulum: -0.3 }), '-70 -90 160 140', 160, 140, 'Pendulum Warden winding up'),
};
for (const [name, svg] of Object.entries(files)) writeFileSync(new URL(`${name}.svg`, out), svg);
console.log(Object.keys(files).join('\n'));
