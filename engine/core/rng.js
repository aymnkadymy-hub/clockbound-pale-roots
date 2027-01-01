// Deterministic seeded PRNG (mulberry32). The simulation must never call Math.random.
// State is a single uint32 so it can be saved into snapshots and replays.

export class Rng {
  /** @param {number} seed */
  constructor(seed = 1) { this.state = seed >>> 0; }

  /** Uniform float in [0, 1). */
  randf() {
    let t = (this.state = (this.state + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Uniform float in [a, b]. */
  randfRange(a, b) { return a + (b - a) * this.randf(); }

  /** Uniform integer in [a, b]. */
  randiRange(a, b) { return a + Math.floor(this.randf() * (b - a + 1)); }

  /** 32-bit unsigned integer. */
  randi() { return Math.floor(this.randf() * 4294967296) >>> 0; }

  /** @param {number} seed */
  seed(seed) { this.state = seed >>> 0; }
}
