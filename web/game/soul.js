// Broken souls: the rare, quiet characters of the story (STORY.md: "every rare character you
// meet is a broken soul who lost hope, sitting in the dark, waiting"). They never fight and
// have no collider. Standing near one shows a prompt; E makes the soul speak the next of its
// lines (string keys resolved by the renderer). Deterministic: a clock for the idle motion.
import { Emitter } from '../../engine/core/events.js';

export class Soul extends Emitter {
  /** @param {{name:string, kind?:string, x:number, y:number, lines:string[], facing?:number}} d  y = the floor top the soul sits on */
  constructor(d) {
    super();
    this.name = d.name; this.kind = d.kind ?? d.name; this.x = d.x; this.y = d.y; this.lines = d.lines; this.facing = d.facing ?? 1;
    this.nearby = false; this.spoken = 0; this._clock = 0; this._speakRemaining = 0;
  }
  get position() { return [this.x, this.y]; }
  process(dt) { this._clock += dt; this._speakRemaining = Math.max(0, this._speakRemaining - dt); }
  promptKey() { return 'soul.prompt'; }
  /** The next line (cycling). @returns {string} the string key spoken */
  speak() {
    const key = this.lines[this.spoken % this.lines.length];
    this.spoken++; this._speakRemaining = 3;
    this.emit('spoke', key);
    return key;
  }
  pose() { return { kind: this.kind, clock: this._clock, facing: this.facing, speaking: this._speakRemaining > 0, nearby: this.nearby, spoken: this.spoken }; }
}
