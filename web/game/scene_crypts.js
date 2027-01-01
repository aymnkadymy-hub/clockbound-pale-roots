// Crypts of the Pale Roots: the story's first area, built on the generic RegionScene.
import { RegionScene } from './scene_clockworks.js';
import { CRYPTS } from './data/crypts.js';

export class CryptsScene extends RegionScene {
  constructor(opts) { super(CRYPTS, opts); }
}
