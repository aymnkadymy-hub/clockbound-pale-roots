// Godot-style check collector: every check prints PASS/FAIL, the suite fails if any failed.
import assert from 'node:assert/strict';

export class Checks {
  constructor(name) { this.name = name; this.count = 0; this.failures = []; this.lines = []; }
  check(ok, description) {
    this.count++;
    if (ok) this.lines.push('PASS: ' + description);
    else { this.failures.push(description); this.lines.push('FAIL: ' + description); }
  }
  finish() {
    for (const l of this.lines) console.log(l);
    console.log(`${this.name}: ${this.count} checks; ${this.failures.length} failures.`);
    assert.deepEqual(this.failures, [], `${this.failures.length} failed checks`);
    return this.count;
  }
}

/** Press, hold for `frames` ticks, release (Input.action_press / action_release). */
export function tap(scene, action, frames = 1) { scene.input.press(action); scene.frames(frames); scene.input.release(action); }

export function releaseInputs(scene, actions = ['move_left', 'move_right', 'jump', 'attack', 'restart', 'temporal_dash', 'interact']) {
  for (const a of actions) scene.input.release(a);
}
