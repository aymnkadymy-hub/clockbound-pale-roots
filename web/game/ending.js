// The end of the journey. Until 2026-10-15 the story stopped at the Still Heart: «The last second is yours.» and
// nothing followed (the analysis of that day pointed at it, and it was true: the page had no region after the mirror).
// Now a short ending made only of what the game already holds, almost without words: the Shard walks off the mirror
// and its reflection stays behind; a white root wakes under the kingdom; Nell, the lamp girl of the first region,
// still holds her lamp; then a card with the journey's numbers and a new journey. Three short lines in all (strings
// 'ending.*'), the owner's rule of few words. Logic only: drawn by web/render/ending_view.js, started by the last
// region (scene_mirror.js) a moment after its relay, and the page begins a new journey when `newJourney` is set.
export const ENDING = {
  shots: [['reflection', 7], ['root', 6.5], ['lamp', 6.5], ['card', Infinity]],
  delay: 3.5,      // after the relay: «The last second is yours.» is read first
  fade: 0.9,       // each shot fades in and out
  skipAfter: 1.2,  // a key moves on to the next shot once this much of it has been seen
  cardReady: 1.5,  // and on the card begins a new journey once it has settled
};
/** The keys that move the ending on: E, J, or the jump. */
export const ENDING_KEYS = ['interact', 'attack', 'jump'];

export class Ending {
  /** @param {{deaths?:number, kills?:number, ticks?:number}} stats the journey's numbers @param {{at?:string}} opts */
  constructor(stats = {}, { at } = {}) {
    this.stats = { deaths: stats.deaths ?? 0, kills: stats.kills ?? 0, ticks: stats.ticks ?? 0 };
    const i = at ? ENDING.shots.findIndex(([id]) => id === at) : 0;
    this.i = Math.max(0, i); this.t = 0; this.age = 0; this.newJourney = false;
  }
  get shot() { return ENDING.shots[this.i][0]; }
  get onCard() { return this.shot === 'card'; }
  /** How much of the current shot shows: 0 to 1 and back to 0. */
  get alpha() {
    const k = ENDING.fade, len = ENDING.shots[this.i][1];
    return Math.max(0, Math.min(1, this.t / k, this.onCard ? 1 : (len - this.t) / k));
  }
  /** How dark the world behind is: the game fades out over the first second. */
  get veil() { return Math.min(1, this.age / 1.1); }
  step(dt) {
    this.t += dt; this.age += dt;
    if (!this.onCard && this.t >= ENDING.shots[this.i][1]) { this.i++; this.t = 0; }
  }
  /** A key: during a shot, the next one (once it has been seen a moment); on the card, a new journey (once settled). */
  press() {
    if (this.onCard) { if (this.t >= ENDING.cardReady) this.newJourney = true; return; }
    if (this.t >= ENDING.skipAfter) { this.i++; this.t = 0; }
  }
  /** The journey's time as h:mm:ss or m:ss. */
  get time() {
    const s = Math.floor(this.stats.ticks / 60), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = s % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
  }
}
