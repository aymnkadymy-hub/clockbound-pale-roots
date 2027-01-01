// The Inverted Library region (scene_clockworks.js RegionScene with the library data).
import { RegionScene } from './scene_clockworks.js';
import { LIBRARY } from './data/library.js';

export class LibraryScene extends RegionScene {
  constructor(opts) { super(LIBRARY, opts); }
}
