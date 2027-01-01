// Export props previews (run: node svg/src/export_props.js)
import { writeFileSync, mkdirSync } from 'node:fs';
import { waypoint, gear, dial, plant, stoneArch, lanternChain, wrap } from './props.js';

const out = new URL('../out/', import.meta.url);
mkdirSync(out, { recursive: true });
const files = {
  waypoint_checkpoint: wrap(waypoint({ kind: 0, activated: false }), '-60 -190 120 200', 120, 200, 'checkpoint'),
  waypoint_checkpoint_on: wrap(waypoint({ kind: 0, activated: true, clock: 1.2 }), '-60 -190 120 200', 120, 200, 'checkpoint active'),
  waypoint_relic: wrap(waypoint({ kind: 1 }), '-60 -120 120 130', 120, 130, 'relic'),
  waypoint_relay: wrap(waypoint({ kind: 2, activated: true }), '-60 -170 120 180', 120, 180, 'relay'),
  gear: wrap(gear([0, 0], 40, '#d4b574', 0.2), '-50 -50 100 100', 100, 100, 'gear'),
  dial: wrap(dial([0, 0], 40, '#8cbfd0'), '-50 -50 100 100', 100, 100, 'dial'),
  plant: wrap(plant([0, 0], 1.5, '#8aa'), '-40 -70 80 80', 80, 80, 'plant'),
  arch: wrap(stoneArch([0, 0], 300, 320, '#596067', true), '-200 -340 400 360', 400, 360, 'arch'),
  chain: wrap(lanternChain([0, 0], -120), '-10 -130 20 140', 20, 140, 'chain'),
};
for (const [name, svg] of Object.entries(files)) writeFileSync(new URL(`prop_${name}.svg`, out), svg);
console.log(Object.keys(files).join('\n'));
