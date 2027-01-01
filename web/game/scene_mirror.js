// The Still Mirror: the last region and the Shattered Vessel's arena (RegionScene with the mirror data). Its relay,
// the Still Heart, ends the story: a moment after it is restored the ending plays (web/game/ending.js).
import { RegionScene } from './scene_clockworks.js';
import { MIRROR } from './data/mirror.js';
import { Ending, ENDING } from './ending.js';

export class MirrorScene extends RegionScene {
  constructor(opts) {
    super(MIRROR, opts);
    this.ending = null; this._endingIn = -1;
    this.signals.on('relay_restored', () => { this._endingIn = ENDING.delay; });
  }
  /** Begin the ending now (at its first shot, or at `at`: a reload after the end opens on the card). */
  startEnding(opts = {}) {
    this._endingIn = -1; this.input.releaseAll(); this.ending = new Ending(this.stats, opts);
    this.events.emit('effect', 'light', [this.player.x, this.player.y - 30], 0); // one soft chime as the world fades
    return this.ending;
  }
  processExtra(dt) {
    super.processExtra(dt);
    if (this._endingIn > 0) { this._endingIn -= dt; if (this._endingIn <= 0) this.startEnding(); }
  }
}
