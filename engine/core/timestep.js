// Fixed-timestep accumulator (Glenn Fiedler), ported from Kawn's gameloop.py.
// Pure and clock-free: feed real frame times, get the number of fixed steps to run.

export class FixedTimestep {
  /**
   * @param {number} dt        seconds per simulation tick (1/60 default)
   * @param {number} maxFrame  cap on one frame's time, prevents the spiral of death
   */
  constructor(dt = 1 / 60, maxFrame = 0.25) {
    if (!(dt > 0)) throw new Error(`dt must be > 0 (got ${dt})`);
    if (!(maxFrame > 0)) throw new Error(`maxFrame must be > 0 (got ${maxFrame})`);
    this.dt = dt; this.maxFrame = maxFrame; this.acc = 0; this.tick = 0;
  }

  /** @param {number} frameTime seconds elapsed since the previous frame. @returns {number} steps to run */
  advance(frameTime) {
    if (frameTime > this.maxFrame) frameTime = this.maxFrame;
    if (!(frameTime >= 0)) frameTime = 0;
    this.acc += frameTime;
    let steps = 0;
    while (this.acc >= this.dt) { this.acc -= this.dt; this.tick++; steps++; }
    return steps;
  }

  /** Render interpolation factor in [0, 1). */
  get alpha() { return this.acc / this.dt; }
}
