// Action-based input with Godot semantics (pressed / just_pressed / just_released /
// get_axis) plus a per-tick tape for deterministic replays. The platform layer feeds
// `press`/`release`; the simulation reads it; `beginTick` rolls the edge flags.

export class ActionInput {
  constructor() {
    /** @type {Set<string>} */ this.down = new Set();
    /** @type {Set<string>} */ this.pressedThisTick = new Set();
    /** @type {Set<string>} */ this.releasedThisTick = new Set();
  }
  press(action) { if (!this.down.has(action)) { this.down.add(action); this.pressedThisTick.add(action); } }
  release(action) { if (this.down.has(action)) { this.down.delete(action); this.releasedThisTick.add(action); } }
  releaseAll() { for (const a of [...this.down]) this.release(a); }
  isPressed(action) { return this.down.has(action); }
  justPressed(action) { return this.pressedThisTick.has(action); }
  justReleased(action) { return this.releasedThisTick.has(action); }
  axis(neg, pos) { return (this.down.has(pos) ? 1 : 0) - (this.down.has(neg) ? 1 : 0); }
  /** Call once after each simulation tick consumed the edges. */
  endTick() { this.pressedThisTick.clear(); this.releasedThisTick.clear(); }
  /** Snapshot for the tape: sorted list of held actions plus the edges of this tick. */
  frame() { return { d: [...this.down].sort(), p: [...this.pressedThisTick].sort(), r: [...this.releasedThisTick].sort() }; }
  /** Restore from a tape frame (makes replays independent of platform event order). */
  applyFrame(f) {
    this.down = new Set(f.d); this.pressedThisTick = new Set(f.p); this.releasedThisTick = new Set(f.r);
  }
}

/** Input tape + per-tick checksums (Kawn's Replay). */
export class Replay {
  constructor() { this.tape = []; this.checks = []; this.divergence = null; this._seen = []; }
  record(frame, check) { this.tape.push(frame); this.checks.push(check); }
  frameAt(i) { return this.tape[i]; }
  get length() { return this.tape.length; }
  /** During playback: compare the checksum produced at tick i. */
  verify(i, check) {
    this._seen[i] = check;
    if (this.divergence === null && this.checks[i] !== undefined && this.checks[i] !== check) this.divergence = i;
    return this.divergence === null;
  }
  toJSON() { return { version: 1, tape: this.tape, checks: this.checks }; }
  static fromJSON(o) { const r = new Replay(); r.tape = o.tape; r.checks = o.checks; return r; }
}
