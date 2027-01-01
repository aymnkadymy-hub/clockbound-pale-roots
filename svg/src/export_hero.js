// Export static hero poses to svg/out/*.svg (run: node svg/src/export_hero.js)
import { writeFileSync, mkdirSync } from 'node:fs';
import { heroSvg } from './hero.js';

const out = new URL('../out/', import.meta.url);
mkdirSync(out, { recursive: true });
const poses = {
  idle: {},
  run: { state: 'run', stride: 0.9, speedRatio: 1, lift: 10, flutter: 1.0, bob: -1.9, lean: 0.10 },
  jump: { state: 'jump', airborne: true, airBlend: -0.8, lift: 9, squash: 1.04, lean: 0.04 },
  fall: { state: 'fall', airborne: true, airBlend: 0.7, lift: 9, squash: 1.015, lean: -0.045 },
  attack_active: { state: 'attack', weaponAngle: 0.1, wrist: [12, -12], sweep: true, variant: 0, lean: 0.16, bob: 1.7 },
  dash: { state: 'dash', lift: 22, squash: 0.93, lean: 0.19, bob: 0.8 },
  hurt: { state: 'hurt', lean: -0.2, squash: 0.91 },
  dead: { state: 'dead', lean: -0.28, bob: 11, squash: 0.62 },
};
for (const [name, pose] of Object.entries(poses)) {
  writeFileSync(new URL(`hero_${name}.svg`, out), heroSvg(pose));
}
console.log('wrote', Object.keys(poses).length, 'poses to', out.pathname);
