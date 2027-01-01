// The Glass Cradle (the first region: RegionScene with the cradle data).
import { RegionScene } from './scene_clockworks.js';
import { CRADLE } from './data/cradle.js';

export class CradleScene extends RegionScene {
  constructor(opts) { super(CRADLE, opts); }
}
