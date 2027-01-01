// The Glass Garden region (RegionScene with the garden data).
import { RegionScene } from './scene_clockworks.js';
import { GARDEN } from './data/garden.js';

export class GardenScene extends RegionScene {
  constructor(opts) { super(GARDEN, opts); }
}
