// Minimal synchronous signal emitter (Godot signals). Listeners run in registration order.
export class Emitter {
  constructor() { /** @type {Map<string, Function[]>} */ this._l = new Map(); }
  on(name, fn) { const a = this._l.get(name) ?? []; a.push(fn); this._l.set(name, a); return () => this.off(name, fn); }
  off(name, fn) { const a = this._l.get(name); if (!a) return; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
  emit(name, ...args) { const a = this._l.get(name); if (!a) return; for (const fn of [...a]) fn(...args); }
}
