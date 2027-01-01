// The Page Wraith: a reader the silk emptied, now only the pages it loved, whirling around an
// iron book spine. It drifts between the shelves, closes on the Shard, and every few seconds
// flings a fan of pages that cut. Blades pass through paper: a blow only counts while the
// spine is exposed, and the chant (or a heavy blow: finisher, down-thrust, clock parry)
// scatters the pages and exposes it for a moment. Three exposed blows end it.
import { Body, LAYER } from '../../engine/core/physics.js';
import { Emitter } from '../../engine/core/events.js';
import { moveToward, clamp } from '../../engine/core/geom.js';

export class PageWraith extends Emitter {
  /** @param {{x:number, y:number, health?:number, sight?:number, range?:number}} d  (x, y) = its reading spot */
  constructor(world, d) {
    super();
    this.world = world; this.name = 'PageWraith'; this.type = 'wraith'; this.groups = new Set();
    this.home = [d.x, d.y]; this.spawnPosition = [d.x, d.y];
    this.body = world.addBody(new Body(d.x, d.y, 34, 40, { layer: LAYER.TARGETS, mask: 0, owner: this, name: 'PageWraith' }));
    this.healthMax = d.health ?? 3; this.health = this.healthMax; this.hitCount = 0; this.aiEnabled = true;
    this.sight = d.sight ?? 280; this.range = d.range ?? 190; this.approachSpeed = 90; this.flutterEvery = 2.2; this.flutterTelegraph = 0.45; this.exposeChant = 2.0; this.exposeBlow = 1.2;
    this.state = 'drift'; this.facing = 1; this._clock = 0; this._stateRemaining = 0; this._nextFlutter = 1.4; this.exposed = 0; this._flash = 0; this._scatter = 0;
    this.spawnProjectile = () => {}; this.findPlayer = () => null;
  }
  get x() { return this.body.cx; } get y() { return this.body.cy; } get position() { return [this.body.cx, this.body.cy]; }
  get velocity() { return { x: this.body.vx, y: this.body.vy }; }
  setPosition(x, y) { this.body.cx = x; this.body.cy = y; }
  get isExposed() { return this.exposed > 0; }
  /** Clock parry: the breath before the pages fly. */
  get parryWindow() { return this.state === 'flutter' && this._stateRemaining <= 0.2; }
  parry() { if (!this.parryWindow) return false; this._expose(this.exposeBlow); this._setState('drift'); this.emit('effect', 'parry', [this.body.cx, this.body.cy - 10], 0); this.emit('parried_by_player'); return true; }

  step(dt) {
    const b = this.body, p = this.findPlayer();
    this._clock += dt; this._flash = Math.max(0, this._flash - dt); this.exposed = Math.max(0, this.exposed - dt); this._scatter = Math.max(0, this._scatter - dt);
    if (this.state === 'dead') return;
    if (this.state === 'hurt') { this._stateRemaining -= dt; if (this._stateRemaining <= 0) this._setState('drift'); b.vx = 0; b.vy = 0; return; }
    const sees = this.aiEnabled && p && p.health > 0 && Math.abs(p.x - b.cx) < this.sight && Math.abs(p.y - b.cy) < 220 && !this.world.segmentBlocked(b.cx, b.cy, p.x, p.y, LAYER.WORLD);
    if (this.state === 'drift') {
      // an idle orbit of the reading spot; when it sees the Shard it closes to its range
      const t = this._clock * 0.9;
      let tx = this.home[0] + Math.cos(t) * 50, ty = this.home[1] + Math.sin(t * 2) * 18;
      if (sees) { const dir = p.x >= b.cx ? 1 : -1; tx = p.x - dir * this.range; ty = p.y - 70; this.facing = dir; }
      b.cx = moveToward(b.cx, tx, (sees ? this.approachSpeed : 60) * dt); b.cy = moveToward(b.cy, ty, 70 * dt);
      if (!sees && Math.abs(tx - b.cx) > 1) this.facing = tx >= b.cx ? 1 : -1;
      this._nextFlutter -= dt;
      if (sees && this._nextFlutter <= 0 && this.exposed <= 0) { this._setState('flutter', this.flutterTelegraph); this.emit('effect', 'scatter', [b.cx, b.cy], this.facing); }
    } else if (this.state === 'flutter') {
      this._stateRemaining -= dt; b.cy -= 10 * dt;
      if (this._stateRemaining <= 0) {
        const tx = p ? p.x : b.cx + this.facing * 100, ty = p ? p.y : b.cy + 60;
        const base = Math.atan2(ty - b.cy, tx - b.cx);
        for (const spread of [-0.28, 0, 0.28]) this.spawnProjectile({ kind: 'page', x: b.cx, y: b.cy, vx: Math.cos(base + spread) * 260, vy: Math.sin(base + spread) * 260, gravity: 0, life: 1.1, radius: 7, damage: 1, owner: this });
        this._nextFlutter = this.flutterEvery; this._setState('drift');
      }
    }
    b.vx = 0; b.vy = 0;
  }

  _expose(seconds) { this.exposed = Math.max(this.exposed, seconds); this._scatter = 0.4; this.emit('effect', 'scatter', [this.body.cx, this.body.cy], 0); this.emit('exposed'); }

  /** @param {'chant'|'finisher'|'pogo'|undefined} kind */
  receiveHit(damage, source, kind) {
    if (this.health <= 0 || damage <= 0) return false;
    const heavy = kind === 'chant' || kind === 'finisher' || kind === 'pogo';
    if (!this.exposed && !heavy) { this._scatter = 0.4; this.emit('effect', 'scatter', [this.body.cx, this.body.cy], source[0] <= this.body.cx ? 1 : -1); this.emit('scattered'); return false; }
    if (heavy && !this.exposed) this._expose(kind === 'chant' ? this.exposeChant : this.exposeBlow);
    this.health = Math.max(0, this.health - damage); this.hitCount++; this._flash = 0.1;
    this.emit('effect', 'enemy_hit', [this.body.cx, this.body.cy], source[0] <= this.body.cx ? 1 : -1); this.emit('damaged', this.health);
    if (this.health === 0) { this._setState('dead'); this.body.enabled = false; this.body.layer = 0; this.emit('effect', 'enemy_death', [this.body.cx, this.body.cy], 0); this.emit('defeated'); }
    else if (!this.superArmor) this._setState('hurt', 0.2); // super armor (story regions): the blow lands, the enemy does not flinch
    return true;
  }
  resetEnemy() { const b = this.body; b.cx = this.home[0]; b.cy = this.home[1]; b.enabled = true; b.layer = LAYER.TARGETS; this.health = this.healthMax; this.hitCount = 0; this.exposed = 0; this._nextFlutter = 1.4; this._setState('drift'); this.emit('damaged', this.health); }
  _setState(next, duration = 0) { this._stateRemaining = duration; if (this.state === next) return; this.state = next; this.emit('state_changed', next); }
  pose() { return { state: this.state, clock: this._clock, facing: this.facing, flash: this._flash > 0, exposed: this.exposed > 0, scatter: clamp(this._scatter / 0.4, 0, 1), tell: this.state === 'flutter' ? clamp(1 - this._stateRemaining / this.flutterTelegraph, 0, 1) : 0, health: this.health }; }
}
