// The Frozen Mill-Race region (RegionScene with the river data).
import { RegionScene } from './scene_clockworks.js';
import { RIVER } from './data/river.js';

export class RiverScene extends RegionScene {
  constructor(opts) { super(RIVER, opts); }
}
