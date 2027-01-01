// HUD state: port of scripts/ui/gameplay_hud.gd minus drawing (the renderer reads this).
export class Hud {
  constructor(scene) {
    this.scene = scene;
    this.playerHealthValue = 5; this.enemyHealthValue = -1; this.focusTarget = null;
    this._player = null; this._focusRemaining = 0; this._message = ''; this._messageRemaining = 0; this._scanRemaining = 0;
  }
  bindPlayer(player) { this._player = player; }
  focusOn(target) { this.focusTarget = target; this._focusRemaining = 2.5; }
  clearFocus() { this.focusTarget = null; this._focusRemaining = 0; this._scanRemaining = 0; }
  /** `message` is a string key (web/game/strings.js) or raw text; `vars` fill {placeholders}. */
  showMessage(message, duration = 3, vars = null) { this._message = message; this._messageVars = vars; this._messageRemaining = duration; }
  get message() { return this._messageRemaining > 0 ? this._message : ''; }
  get messageVars() { return this._messageVars; }

  process(dt) {
    if (!this._player) return;
    this.playerHealthValue = this._player.health;
    this._focusRemaining = Math.max(0, this._focusRemaining - dt);
    this._messageRemaining = Math.max(0, this._messageRemaining - dt);
    this._scanRemaining -= dt;
    if (this._focusRemaining <= 0 && this._scanRemaining <= 0) { this._scanRemaining = 0.15; this._findNearestTarget(); }
    this.enemyHealthValue = this.focusTarget ? this.focusTarget.health : -1;
  }

  _findNearestTarget() {
    this.focusTarget = null;
    let closest = 480;
    for (const t of this.scene.group('attack_targets')) {
      if (t.health <= 0) continue;
      const d = Math.hypot(this._player.x - t.x, this._player.y - t.y);
      if (d < closest) { closest = d; this.focusTarget = t; }
    }
  }
}
