// Camera2D replica (drag-centre anchor, position smoothing, limits). Deterministic sim object.
import { clamp } from '../../engine/core/geom.js';

export class Camera {
  constructor(player, viewport = [1152, 648]) {
    this.player = player; this.viewport = viewport;
    this.x = 0; this.y = 0; this._init = false;
    /** Kawn camera_controller ideas: a dead zone the player roams in, and a look-ahead toward the facing */
    this.deadZone = [48, 36]; this.lookAhead = 56; this._ahead = 0;
  }
  get cfg() { return this.player.camera; }

  target() {
    const c = this.cfg, hw = this.viewport[0] * 0.5, hh = this.viewport[1] * 0.5;
    let tx = this.player.x + c.nodeX + c.offsetX, ty = this.player.y + c.nodeY + c.offsetY;
    tx = clamp(tx, c.limitLeft + hw, Math.max(c.limitLeft + hw, c.limitRight - hw));
    ty = clamp(ty, c.limitTop + hh, Math.max(c.limitTop + hh, c.limitBottom - hh));
    return [tx, ty];
  }

  resetSmoothing() { [this.x, this.y] = this.target(); this._ahead = 0; this._init = true; this.cfg.resetRequested = false; }

  step(dt) {
    const c = this.cfg;
    if (!this._init || c.resetRequested) { this.resetSmoothing(); return; }
    const [tx, ty] = this.target();
    if (!c.smoothing) { this.x = tx; this.y = ty; return; }
    this._ahead += ((this.player.facing * this.lookAhead) - this._ahead) * Math.min(1, dt * 2.5);
    let gx = tx + this._ahead, gy = ty;
    const hw = this.viewport[0] * 0.5, hh = this.viewport[1] * 0.5;
    gx = clamp(gx, c.limitLeft + hw, Math.max(c.limitLeft + hw, c.limitRight - hw));
    // dead zone: the goal only pulls the camera once it leaves the window around it
    const [dzx, dzy] = this.deadZone;
    let ax = this.x, ay = this.y;
    if (gx > ax + dzx) ax = gx - dzx; else if (gx < ax - dzx) ax = gx + dzx;
    if (gy > ay + dzy) ay = gy - dzy; else if (gy < ay - dzy) ay = gy + dzy;
    const k = c.smoothingSpeed * dt;
    this.x += (ax - this.x) * k; this.y += (ay - this.y) * k;
  }

  /** Screen centre in world space (Camera2D.get_screen_center_position). */
  center() { return [this.x, this.y]; }
}
