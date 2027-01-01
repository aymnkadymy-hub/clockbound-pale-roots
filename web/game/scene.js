// Scene base: owns the World, the entities, the input and the tick order (Godot tree order).
// Deterministic: step(dt) then process(dt); no wall clock, no DOM.
import { ENDING_KEYS } from './ending.js';
import { countHabit } from './habits.js';
import { installLastSecond } from './last_second.js';
import { tuneEnemy, tuneHero } from './difficulty.js';
import { World, Solid, LAYER } from '../../engine/core/physics.js';
import { ActionInput } from '../../engine/core/input.js';
import { Emitter } from '../../engine/core/events.js';
import { checksum, flatten } from '../../engine/core/checksum.js';
import { Player } from './player.js';
import { HeroAnimator } from './hero_animator.js';
import { TrainingDummy } from './dummy.js';
import { WovenHusk } from './husk.js';
import { Aristocrat } from './aristocrat.js';
import { GlassHound } from './hound.js';
import { Weaver } from './weaver.js';
import { LampMoth } from './moth.js';
import { PendulumWarden } from './warden.js';
import { PageWraith } from './wraith.js';
import { GlassGargoyle } from './gargoyle.js';
import { AshCarapace } from './carapace.js';
import { TickMite, SilkNurse } from './swarm.js';
import { GlassWorm, VineTrap, FrostHusk, IcePike } from './garden_river.js';
import { segmentHitsRect } from '../../engine/core/geom.js';
import {createChantProjectile,chantSolidContacts} from './chant_charge.js';
import { Effects } from './effects.js';
import { Hud } from './hud.js';
import { Camera } from './camera.js';

export class Scene {
  constructor(data, { dt = 1 / 60 } = {}) {
    this.data = data; this.dt = dt; this.tickCount = 0;
    this.world = new World();
    this.input = new ActionInput();
    /** presentation-only event bus (audio, UI); the simulation never reads it */
    this.events = new Emitter();
    this.groups = new Map();
    this.solidsByName = new Map();
    for (const t of data.terrain) {
      const s = this.world.addSolid(new Solid(t.x, t.y, t.w, t.h, { layer: LAYER.WORLD, name: t.name }));
      s.data = t; s.visible = !t.hidden; s.enabled = !t.hidden; s.glass = !!t.glass; s.slick = !!t.slick; s.thin = !!t.thin; s.wade = !!t.wade; s.surface = t.surface ?? (data.theme === 'crypts' || data.theme === 'cradle' ? 'ash' : 'stone');
      this.solidsByName.set(t.name, s);
    }
    this.player = new Player(this.world, data.player.x, data.player.y);
    this.player.input = this.input;
    if (!data.parity && data.depth) this.player.camera.nodeY = -130; // story regions frame more world above the Shard and less ground below
    if (data.parity) this.player.feel = null; // the Godot parity scenes get the exact original
    else { tuneHero(this.player); installLastSecond(this); } // the story regions' Shard: quicker, half as hard-hitting, losing the exchange (web/game/difficulty.js); the Last Clockmaker's rewind once it is given (web/game/last_second.js)
    Object.assign(this.player.camera, data.camera);
    if (data.abilities) Object.assign(this.player.abilities, data.abilities);
    this.visual = new HeroAnimator(this.player);
    this.dummy = new TrainingDummy(this.world, data.dummy.x, data.dummy.y);
    /** recent noises for the Glass Hounds: {x, y, level, tick} */
    this.noises = [];
    /** live projectiles (weaver silk): {kind, x, y, vx, vy, gravity, life, radius, owner} */
    this.projectiles = [];
    this.stats = { deaths: 0, kills: 0, ticks: 0, damageTaken: 0 };
    /** seconds the world stands still while the Shard moves (the Clockmaker's stopped time) */
    this.timeStop = 0;
    this.enemies = (data.enemies ?? [data.husk]).map((e) => this._makeEnemy(e));
    this.husk = this.enemies.find((e) => e.type === 'husk') ?? this.enemies[0];
    /** extra entities stepped after the enemies (a boss, projectiles) */
    this.steppers = [];
    this.effects = new Effects();
    this.hud = new Hud(this);
    this.camera = new Camera(this.player);
    this.addToGroup(this.player, 'player');
    this.addToGroup(this.dummy, 'attack_targets');
    for (const h of this.enemies) { this.addToGroup(h, 'attack_targets'); this.addToGroup(h, 'enemies'); }
    for (const e of [this.player, this.dummy, ...this.enemies]) e.on('effect', (kind, at, dir) => { this.effects.burst(at, kind, dir); this.events.emit('effect', kind, at, dir, e === this.player ? { source: 'player', ...((kind === 'step' || kind === 'land') ? {surface: this.player.body.floorSolid?.surface ?? 'stone'} : {}) } : undefined); });
    this.player.on('chant', (at, dir, charged = 0, payload) => {
      // Only the active Mother Weaver receives partial upward initial aim.
      // This is a one-time cast vector, never a seeking projectile.
      let vx=dir*420,vy=0;
      const b=this.boss,dx=b?b.x-at[0]:0,dy=b?b.y-at[1]:0;
      if(b?.type==='motherweaver'&&b.active&&b.health>0&&dy< -30&&dx*dir>=18&&Math.hypot(dx,dy)<=520&&
         !this.world.segmentBlocked(at[0],at[1],b.x,b.y,LAYER.WORLD)){
        const angle=Math.max(-38*Math.PI/180,Math.atan2(dy,Math.abs(dx))*.85);
        vx=dir*420*Math.cos(angle);vy=420*Math.sin(angle);
      }
      const q=createChantProjectile(at,dir,charged,payload,this.player);
      q.vx=vx;q.vy=vy;this.projectiles.push(q);
    });
    // what the hounds hear: running steps, jumps, hard landings, dashes, blade swings and hits
    const NOISE = { jump: 0.9, land: 1.0, dash_start: 1.0, hit: 0.8, step: 0 };
    this.player.on('effect', (kind, at) => {
      let level = NOISE[kind];
      if (kind === 'step') level = Math.abs(this.player.body.vx) >= 150 ? 1.0 : 0;
      if (level) this.noise(at[0], at[1], level);
    });
    this.player.on('attacked', () => this.noise(this.player.x, this.player.y, 0.8));
    this.player.on('died', () => { this.stats.deaths++; });
    this.player.on('health_changed', (hp, max) => { if (hp < max && hp < this._lastHp) this.stats.damageTaken += this._lastHp - hp; this._lastHp = hp; });
    this._lastHp = this.player.health;
    for (const e of this.enemies) e.on('defeated', () => { this.stats.kills++; });
    // what the Shard leans on, for the Shattered Vessel to read (web/game/habits.js): the story regions only
    // only moves made in a fight count (an enemy within reach of a few strides, or a boss awake): how the Shard fights,
    // not how it travels (every journey jumps hundreds of times between fights)
    if (!data.parity) this.player.on('effect', (kind) => { if (this.inCombat()) countHabit(this.stats.habits ??= {}, kind); });
    this.player.on('attack_connected', (t) => this.hud.focusOn(t));
    this.hud.bindPlayer(this.player);
  }

  _makeEnemy(e) {
    let h;
    switch (e.type ?? 'husk') {
      case 'aristocrat': h = new Aristocrat(this.world, e.x, e.y, e); break;
      case 'hound': h = new GlassHound(this.world, e.x, e.y, e); h.listen = () => this.noises; break;
      case 'weaver': h = new Weaver(this.world, e); h.spawnProjectile = (p) => this.projectiles.push(p); break;
      case 'moth': h = new LampMoth(this.world, e); break;
      case 'warden': h = new PendulumWarden(this.world, e); break;
      case 'wraith': h = new PageWraith(this.world, e); h.spawnProjectile = (p) => this.projectiles.push(p); break;
      case 'gargoyle': h = new GlassGargoyle(this.world, e); h.spawnProjectile = (p) => this.projectiles.push(p); break;
      case 'carapace': h = new AshCarapace(this.world, e); break;
      case 'mite': h = new TickMite(this.world, e); h.others = () => this.enemies; break;
      case 'nurse': h = new SilkNurse(this.world, e); h.others = () => this.enemies; break;
      case 'worm': h = new GlassWorm(this.world, e); break;
      case 'vine': h = new VineTrap(this.world, e); break;
      case 'frosthusk': h = new FrostHusk(this.world, e.x, e.y, e); break;
      case 'pike': h = new IcePike(this.world, e); h.thinIce = () => this.world.solidsFor(LAYER.WORLD).filter((s) => s.thin); break;
      default: h = new WovenHusk(this.world, e.x, e.y, e); h.type = 'husk'; if (e.health) { h.healthMax = e.health; h.health = e.health; }
    }
    if (!this.data.parity) tuneEnemy(h); // the story regions' enemies: faster, tougher, with a new move each (web/game/difficulty.js)
    h.findPlayer = () => this.group('player')[0] ?? null;
    return h;
  }

  noise(x, y, level) { this.noises.push({ x, y, level, tick: this.tickCount }); }

  _stepProjectiles(dt) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const q = this.projectiles[i];
      const ox = q.x, oy = q.y;
      q.vy += (q.gravity ?? 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
      let gone = q.life <= 0;
      if (q.kind === 'chant') {
        // the chant shatters glass, hurts every enemy once, cuts a silk thread, and dies on solid stone
        const mask=q.progressive?(q.owner?.body?.mask??LAYER.WORLD):LAYER.WORLD;
        let blocked=false,blockedAtOrigin=false;
        const contacts=q.progressive?chantSolidContacts(this.world,ox,oy,q.x,q.y,q.radius,mask):this.world.solidsFor(mask).filter(s=>segmentHitsRect(ox,oy,q.x,q.y,s)).map(s=>({solid:s,t:1}));
        for (const {solid:s,t} of contacts) {
          if (s.glass) { s.enabled = false; s.visible = false; this.effects.burst([s.cx, s.cy], 'glass_shatter', q.vx > 0 ? 1 : -1); this.events.emit('effect', 'glass_shatter', [s.cx, s.cy], 0); this.events.emit('glass_broken', s); }
          else {gone=true;if(q.progressive){blocked=true;blockedAtOrigin=t<=1e-6;const safe=Math.max(0,t-1e-5);q.x=ox+(q.x-ox)*safe;q.y=oy+(q.y-oy)*safe;break;}}
        }
        if ((!q.progressive||!blocked) && this.boss?.pull && typeof this.boss.cutThread === 'function') this.boss.cutThread();
        for (const c of this.world.capsuleOverlaps(ox, oy, q.x, q.y, q.radius, LAYER.TARGETS, 8)) {
          const o = c.owner;
          if (!o || q.hits.has(o) || typeof o.receiveHit !== 'function' || !o.groups?.has('enemies')) continue;
          if(q.progressive&&(blockedAtOrigin||this.world.segmentBlocked(ox,oy,c.cx,c.cy,mask)))continue;
          q.hits.add(o);
          const before=o.health;
          if (o.receiveHit(q.damage ?? 1, [ox, oy], 'chant') !== false) {
            this.effects.burst([c.cx, c.cy], 'hit', q.vx > 0 ? 1 : -1);
            if(q.owner===p&&before>0&&o.health<=0)p.emit('enemy_defeated_by_player',o);
          }
        }
        // the Shard's chant and a dark wave meet and cancel
        for (const w of this.projectiles) if (w.kind === 'wave' && w.life > 0 && (!q.progressive||(!blockedAtOrigin&&!this.world.segmentBlocked(ox,oy,w.x,w.y,mask))) && Math.hypot(w.x - q.x, w.y - q.y) < q.radius + w.radius) { w.life = 0; gone = true; this.effects.burst([w.x, w.y], 'glass_shatter', 0); this.events.emit('effect', 'parry', [w.x, w.y], 0); }
        if (gone) this.projectiles.splice(i, 1);
        continue;
      }
      if (!gone && this.world.solidsFor(LAYER.WORLD).some((s) => segmentHitsRect(ox, oy, q.x, q.y, s))) gone = true;
      // the blade's active sweep cuts a silk ball out of the air
      if (!gone && (q.kind === 'silk' || q.kind === 'page' || q.kind === 'shard' || q.kind === 'wave') && p.attackPhase === 'active' && Math.abs(q.x - (p.x + p._attackFacing * 28)) < 36 && Math.abs(q.y - (p.y - 8)) < 36) { gone = true; this.stats.silkCut = (this.stats.silkCut ?? 0) + 1; this.effects.burst([q.x, q.y], 'parry', p._attackFacing); this.events.emit('effect', 'parry', [q.x, q.y], p._attackFacing); }
      if (!gone && p.isGuarding && (q.x - p.x) * p.facing > 0 && Math.abs(q.x - p.x) < 22 + q.radius && Math.abs(q.y - p.y) < 30 + q.radius) { gone = true; p.blocks++; this.effects.burst([q.x, q.y], 'parry', p.facing); this.events.emit('effect', 'block', [q.x, q.y], p.facing,{source:'player',projectile:true}); }
      if (!gone && p.health > 0 && Math.abs(q.x - p.x) < 14 + q.radius && Math.abs(q.y - p.y) < 26 + q.radius) {
        // silk stings (its damage, when it has one) and binds; like a blow, it passes through a slide or a backstep
        if (q.kind === 'silk') { if (!(p._dodgeRemaining > 0)) { p.applySilk(q.silkSeconds ?? q.owner?.silkSeconds ?? 4); if (q.damage) p.receiveDamage(q.damage, [q.x - q.vx * 0.05, q.y]); gone = true; } }
        else { if (q.damage) p.receiveDamage(q.damage, [q.x - q.vx * 0.05, q.y]); gone = true; }
      }
      if (gone) this.projectiles.splice(i, 1);
    }
  }

  addToGroup(entity, name) { entity.groups ??= new Set(); entity.groups.add(name); const g = this.groups.get(name) ?? []; g.push(entity); this.groups.set(name, g); }
  group(name) { return this.groups.get(name) ?? []; }
  solid(name) { return this.solidsByName.get(name); }
  enemiesAlive() { return this.group('enemies').some((e) => e.health > 0); }
  /** A fight is on: a living enemy within 320 px across and 200 px up or down, or a boss awake. */
  inCombat() {
    const p = this.player, b = this.boss;
    if (b && b.active && b.health > 0) return true;
    return this.enemies.some((e) => e.health > 0 && Math.abs(e.x - p.x) < 320 && Math.abs(e.y - p.y) < 200);
  }

  /** Hook for the scene script's _physics_process (runs before the children). */
  physicsProcess(_dt) {}
  /** Hook for _process work (waypoints, overlays). */
  processExtra(_dt) {}

  /** One Godot iteration: physics frame then process frame. */
  tick() {
    const dt = this.dt;
    if (this.ending) { // the journey's end (web/game/ending.js) plays over a world that holds still
      this.ending.step(dt);
      for (const a of ENDING_KEYS) if (this.input.justPressed(a)) this.ending.press();
      this.input.endTick(); this.hud.process(dt); this.tickCount++;
      return;
    }
    this.physicsProcess(dt);
    this.player.step(dt);
    this.visual.step(dt);
    if (this.timeStop > 0) this.timeStop = Math.max(0, this.timeStop - dt); // everything but the Shard holds its breath
    else {
      for (const h of this.enemies) h.step(dt);
      for (const e of this.steppers) e.step(dt);
      this.boss?.stepBroodlings?.(dt);
      this._stepProjectiles(dt);
    }
    this.input.endTick();
    if (this.noises.length && this.noises[0].tick < this.tickCount - 20) this.noises = this.noises.filter((n) => n.tick >= this.tickCount - 20);
    this.stats.ticks++;
    this.dummy.process(dt);
    this.effects.process(dt);
    this.hud.process(dt);
    this.camera.step(dt);
    this.processExtra(dt);
    this.tickCount++;
  }
  frames(n) { for (let i = 0; i < n; i++) this.tick(); }

  /** Canonical state for replays and golden tests. */
  state() {
    const p = this.player, d = this.dummy;
    return {
      tick: this.tickCount,
      player: [p.x, p.y, p.body.vx, p.body.vy, p.health, p.facing, p.animationState, p.attackPhase, p.dashTimeRemaining, p.invulnerabilityRemaining],
      enemies: this.enemies.map((h) => [h.x, h.y, h.body.vx, h.health, h.state, h.facing, h.hitCount]),
      steppers: this.steppers.map((e) => e.state ? [e.x, e.y, e.health, e.state, e.phase2 ? 1 : 0, (e.shockwaves ?? []).length] : []),
      dummy: [d.health, d.hitCount],
      effects: [this.effects.particles.length, this.effects.rings.length],
      projectiles: this.projectiles.map((q) => [q.x, q.y, q.vx, q.vy, q.life]),
      silk: p.silkRemaining,
      ...(this.boss?.broodlings?.length?{broodlings:this.boss.broodlings.map(e=>[e.x,e.y,e.health,e.state,e.timer])}:{}),
      camera: [this.camera.x, this.camera.y],
    };
  }
  checksum() { return checksum(flatten(this.state())); }
}
