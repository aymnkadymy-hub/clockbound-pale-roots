// UI-only ownership: independent keyboard, touch and pad sources share the original ActionInput.
// A releasing finger cannot cancel an action still held by another finger or another device.
export class InputSources {
  constructor(getInput) { this.getInput = getInput; this.sources = new Map(); this.counts = new Map(); }
  set(id, actions) {
    const next = new Set(actions);
    const prev = this.sources.get(id) ?? new Set();
    const input = this.getInput();
    for (const a of prev) if (!next.has(a)) {
      const n = (this.counts.get(a) ?? 1) - 1;
      if (n <= 0) { this.counts.delete(a); input?.release(a); }
      else this.counts.set(a, n);
    }
    for (const a of next) if (!prev.has(a)) {
      const n = this.counts.get(a) ?? 0;
      this.counts.set(a, n + 1);
      if (!n) input?.press(a);
    }
    if (next.size) this.sources.set(id, next); else this.sources.delete(id);
  }
  release(id) { this.set(id, []); }
  clear() {
    const input = this.getInput();
    for (const a of this.counts.keys()) input?.release(a);
    this.sources.clear(); this.counts.clear();
  }
}
