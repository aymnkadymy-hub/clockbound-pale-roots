import {BossMilestones} from './boss_milestones.js';
// Region scenes: The Forgotten Clockworks (forgotten_clockworks.tscn + region.gd, waypoint.gd
// state, depth_layer.gd positions, region_overlay.gd data) and any region built from the same
// data shape (checkpoints, an optional relic, a relay/gate that needs every enemy dead).
import { Scene } from './scene.js';
import { CLOCKWORKS } from './data/clockworks.js';
import { Emitter } from '../../engine/core/events.js';
import { BellKnight } from './bellknight.js';
import { Valerian } from './valerian.js';
import { Clockmaker } from './clockmaker.js';
import { MotherWeaver } from './garden_river.js';
import { VesselBoss } from './vessel.js';
import { LAYER } from '../../engine/core/physics.js';
import { Soul } from './soul.js';
import { CLOCKWORKS_STORY } from './data/clockworks_story.js';
import { installLadder } from './boss_ladder.js';
import { PROJECT } from './project.js';
import {ArenaSeal} from './arena_seal.js';
import {CLOCK_HEAL_LIMIT,clockId,healRemaining,captureCheckpoint,restoreOrdinaryEnemies,restorePlayerHealth,resetRegionHealUses} from './checkpoint_state.js';

export class Waypoint {
  constructor(d) { this.name = d.name; this.x = d.x; this.y = d.y; this.kind = d.kind; this.title = d.title; this.activated = false; this.nearby = false; this._clock = 0; }
  get position() { return [this.x, this.y]; }
  process(dt) { this._clock += dt; }
  pose() { return { kind: this.kind, activated: this.activated, clock: this._clock }; }
  /** String key for the interaction prompt (resolved by the renderer). */
  promptKey() {
    if (this.activated && this.kind !== 0) return this.kind === 1 ? 'wp.memory_recovered' : 'wp.relay_restored';
    return this.kind === 0 ? 'wp.anchor' : this.kind === 1 ? 'wp.take_memory' : 'wp.restore_relay';
  }
}

const DEFAULT_MESSAGES = { intro: 'msg.find_anchor', released: 'msg.keeper_released', hint: 'msg.hint_lamps', bound: 'msg.relay_bound', complete: 'msg.awakens' };

export class RegionScene extends Scene {
  constructor(data, opts) {
    super(data, opts);
    this.messages = { ...DEFAULT_MESSAGES, ...(data.messages ?? {}) };
    this.signals = new Emitter();
    this.waypoints = data.waypoints.map((d) => new Waypoint(d));
    this.checkpoints = this.waypoints.filter((w) => w.kind === 0);
    this.relic = this.waypoints.find((w) => w.kind === 1) ?? null;
    this.relay = this.waypoints.find((w) => w.kind === 2) ?? null;
    /** the broken souls: quiet characters who speak when asked */
    this.souls = (data.souls ?? []).map((d) => new Soul(d));
    this.activeCheckpoint = null; this.memoryFound = false; this.completed = false;
    this.clockHealUses=Object.create(null);this.checkpointState=null;
    if(!data.parity)this.player.onFall=()=>this.restoreFromFall();
    /** the gate's memory: every enemy it requires that has been beaten (or fell out of the world) */ this.gateKills = new Set();
    this._deathDelay = -1; this._nearby = null;
    this.depthPositions = (data.depth ?? []).map(() => [0, 0]);
    this.boss = null;
    if (data.boss) {
      const b = data.boss.type === 'valerian' ? new Valerian(this.world, data.boss) : data.boss.type === 'clockmaker' ? new Clockmaker(this.world, data.boss) : data.boss.type === 'motherweaver' ? new MotherWeaver(this.world, data.boss) : data.boss.type === 'vessel' ? new VesselBoss(this.world, data.boss) : new BellKnight(this.world, data.boss);
      // the Vessel's chant is a dark wave that hurts the Shard (the Shard's blade cuts it, its own chant cancels it)
      if (b.type === 'vessel') b.on('chant', (at, dir, charged = 0) => this.projectiles.push({ kind: 'wave', x: at[0], y: at[1], vx: dir * 400, vy: 0, gravity: 0, life: 1.4 + 0.4 * charged, radius: 14 + 8 * charged, damage: 1 + charged, charged, owner: b }));
      if (b.type === 'vessel') b.journeyHabits = () => this.stats.habits ?? {}; // what it learns of the Shard (habits.js)
      if (b.type === 'motherweaver') {
        b.spawnProjectile = q=>this.projectiles.push(q);
        const damagingSilk=()=>this.projectiles.some(q=>q.owner===b&&q.life>0&&q.damage>0);
        b.canThrowBrood=()=>this.arenaSeal?.closed&&!damagingSilk();
        b.canBroodBite=baby=>{
          const f=b.form;
          if(!this.arenaSeal?.closed||b.attacking||damagingSilk()||b.health<=0||f?.flare>0||f?.pulse>0||f?.burst>0||f?.transforming>0||f?.pending>0||b._phaseDue)return false;
          if(b.broodlings.some(other=>other!==baby&&other.state==='wind'))return false;
          return ['recover','rest','linger','brood_recover'].includes(b.state)&&b._stateRemaining/Math.max(1,f?.haste??1)> (baby.state==='wind'?0.09:.45);
        };
        this.player.on('died',()=>b.clearBrood());this.player.on('respawned',()=>b.clearBrood());
      }
      if (b.type === 'clockmaker') { b.spawnProjectile = (q) => this.projectiles.push(q); b.timeStopped = () => this.timeStop > 0; b.on('timestop', (seconds) => { this.timeStop = seconds; this.events.emit('timestop', seconds); }); }
      b.type ??= 'bellknight';
      b.findPlayer = () => this.player;
      // one decider for every boss: it takes damage only while the Shard stands in its arena, so no
      // boss can be worn down from a doorway, a step or a ledge its attacks were never meant to reach
      const receive = b.receiveHit.bind(b);
      b.receiveHit = (damage, source, kind) => {
        if (b.active && !this.shardInArena()) { b.emit('effect', 'parry', [b.x, b.y - 20], 0); b.emit('out_of_arena'); return false; }
        return receive(damage, source, kind);
      };
      this.boss = b; this.arenaSeal=!data.parity?new ArenaSeal(this):null;this.bossMilestones=!data.parity?new BossMilestones(this,b):null; this.steppers.push(b); this.addToGroup(b, 'attack_targets'); this.addToGroup(b, 'enemies'); this.addToGroup(b, 'boss');
      b.on('effect', (kind, at, dir, extra) => { this.effects.burst(at, kind, dir); this.events.emit('effect', kind, at, dir, extra); });
      b.on('landed', (shake) => { if(b.type==='bellknight'&&b.state==='stunned')this.arenaSeal?.noteEntryImpact(); if (this.player.cameraShakeEnabled) this.player._cameraShake = Math.max(this.player._cameraShake, shake); });
      b.on('triggered', () => { this.arenaSeal?.tryClose();this.bossMilestones?.arm();this.hud.focusOn(b); this.hud.showMessage(this.messages.bossIntro ?? 'crypt.msg.boss_intro', 6); });
      b.on('damaged',()=>this.bossMilestones?.damaged());
      this.player.on('enemy_defeated_by_player',enemy=>this.bossMilestones?.ordinaryDefeated(enemy));
      b.on('phase', (n) => this.hud.showMessage(n === 3 && this.messages.bossPhase3 ? this.messages.bossPhase3 : this.messages.bossPhase ?? 'crypt.msg.boss_phase', 5));
      b.on('defeated', () => { this.arenaSeal?.open();this.bossMilestones?.defeated();this.stats.kills++; this.hud.showMessage(this.messages.bossDead ?? 'crypt.msg.boss_dead', 6); }); // a boss counts among the journey's kills
      b.on('first_light', () => this.hud.showMessage(this.messages.firstLight ?? 'crypt.msg.first_light', 9));
      b.on('reward', () => this.hud.showMessage(this.messages.firstLight ?? 'crypt.msg.first_light', 9));
      b.on('organ', (pitch, beat) => this.events.emit('organ', pitch, beat, b.x));
      if (!data.parity) installLadder(this, b); // more forms, immune while it changes, faster, a volley from the third (web/game/boss_ladder.js)
      // the down-thrust bounces off his hazards: erupting silk spears, running shockwaves
      this.player.pogoSurfaces = () => {
        const out = [];
        if (b.spears) for (const sp of b.spears) if (b.spearHeight(sp) > 30) out.push({ x: sp.x - 10, y: (sp.base ?? b.floorTop) - 72, w: 20, h: 72 });
        if (b.shockwaves) for (const w of b.shockwaves) out.push({ x: w.x - 14, y: b.floorTop - 30, w: 28, h: 30 });
        if (b.hazards) out.push(...b.hazards());
        for (const q of this.projectiles) if (q.kind === 'gear') out.push({ x: q.x - 14, y: q.y - 14, w: 28, h: 28 });
        return out;
      };
      b.on('organ_break', () => this.events.emit('organ_break', b.x));
    }
    this.player.on('died', () => { this.arenaSeal?.open();this.bossMilestones?.disarm();this._deathDelay = 1.4; });
    for (const h of this.enemies) h.on('defeated', () => this.hud.showMessage(this.messages.released, 6));
    this.hud.showMessage(this.messages.intro, 7);
    const bridge = this.solid('MemoryBridge');
    if (bridge) { bridge.visible = false; bridge.enabled = false; }
    this.player.camera.resetRequested = true;
  }

  /** Is the Shard on the boss's arena floor (between its walls)? */
  shardInArena() {
    const b = this.boss, p = this.player;
    return !b || b.arenaLeft === undefined || (p.x >= b.arenaLeft - 8 && p.x <= b.arenaRight + 8);
  }

  /** The relay needs every enemy dead, or only the types named in data.gateRequires. */
  /** Is this enemy one the region's exit waits for? */
  gateRequired(e) { const req = this.data.gateRequires; return !req || req.includes(e.type ?? 'husk'); }
  /** The enemies the exit still waits for: alive, required, and never beaten. One that came back after a death or R
   *  was beaten already and does not shut the gate again (owner's report, 2026-10-15: the gates between the worlds
   *  'did not work': a death brought back the husks behind the checkpoint, and the gate sealed itself again). */
  gateLeft() { return this.group('enemies').filter((e) => e.health > 0 && this.gateRequired(e) && !this.gateKills.has(e)); }
  gateBlocked() { return this.gateLeft().length > 0; }
  _rememberGateKills() {
    // a required enemy beaten, or fallen out of the world (a knockback off a ledge, broken ice), is one the gate keeps
    for (const e of this.group('enemies')) if (!this.gateKills.has(e) && this.gateRequired(e) && (e.health <= 0 || (e.body && e.body.cy > this.player.killY + 150))) this.gateKills.add(e);
  }

  get enemy() { return this.husk; }
  get target() { return this.dummy; }

  physicsProcess(dt) {
    this.arenaSeal?.sync();
    if (this.timeStop <= 0) this._stepThinIce(dt);
    this._rememberGateKills();
    if (this.input.justPressed('restart')) this.restoreAtAnchor();
    if (this._deathDelay >= 0) { this._deathDelay -= dt; if (this._deathDelay <= 0) this.restoreAtAnchor(); }
    this._updateProximity();
    if (this.player.health > 0 && this._nearby && this.input.justPressed('interact')) this.interactWith(this._nearby);
  }

  /** Thin ice: standing on it for a moment breaks it; it freezes over again later. */
  _stepThinIce(dt) {
    const p = this.player, pb = p.body, under = pb.floorSolid;
    for (const s of this.world.solids) { // every slab, the broken ones too (solidsFor lists only the enabled)
      if (!s.thin) continue;
      const still = Math.abs(pb.vx) < 80 && !p.isSliding;
      s._stand = s === under && s.enabled ? (still ? (s._stand ?? 0) + dt : Math.max(0, (s._stand ?? 0) - dt * 0.5)) : 0;
      // from below, a head against the ice breaks it (nobody is ever sealed under the river)
      const headUnder = s.enabled && Math.abs(pb.cx - s.cx) < s.hw + pb.hw && (pb.cy - pb.hh) - (s.cy + s.hh) > -6 && (pb.cy - pb.hh) - (s.cy + s.hh) < 10 && (pb.onCeiling || pb.vy < -50);
      if (s.enabled && (s._stand >= 0.7 || headUnder)) { s.enabled = false; s.visible = false; s._mend = 4.0; this.effects.burst([pb.cx, s.cy - s.hh], 'glass_shatter', 0); this.events.emit('effect', 'glass_shatter', [pb.cx, s.cy - s.hh], 0); this.events.emit('ice_break', s); }
      else if (!s.enabled) {
        s._mend = (s._mend ?? 4.0) - dt;
        // it never freezes over anyone: not while the Shard is on, in or under it (the whole water channel counts)
        const near = Math.abs(pb.cx - s.cx) < s.hw + pb.hw + 8 && pb.cy > s.cy - s.hh - 70 && pb.cy < s.cy + s.hh + 160;
        if (s._mend <= 0 && !near) { s.enabled = true; s.visible = true; s._stand = 0; this.events.emit('ice_mend', s); }
      }
    }
  }

  processExtra(dt) {
    this.arenaSeal?.sync();
    for (const w of this.waypoints) w.process(dt);
    for (const s of this.souls) s.process(dt);
    const [cx, cy] = this.camera.center();
    (this.data.depth ?? []).forEach((d, i) => { this.depthPositions[i] = [(cx - 576) * (1 - d.scroll), (cy - 476) * (1 - d.scroll)]; });
  }

  _updateProximity() {
    this._nearby = null;
    let nearest = 86;
    const p = this.player;
    for (const point of [...this.checkpoints, this.relic, this.relay, ...this.souls].filter(Boolean)) {
      point.nearby = false;
      const d = Math.hypot(p.x - point.x, p.y - (point.y - 26));
      if (p.health > 0 && p.isOnFloor() && d < nearest) { nearest = d; this._nearby = point; }
    }
    if (this._nearby) this._nearby.nearby = true;
  }

  interactWith(point) {
    const p = this.player;
    if (p.health <= 0 || !p.isOnFloor() || Math.hypot(p.x - point.x, p.y - (point.y - 26)) > 86) return false;
    if (this.souls.includes(point)) {
      const key = point.speak();
      this.hud.showMessage(key, 7);
      this.signals.emit('soul_spoke', point, key);
      return true;
    }
    if (this.checkpoints.includes(point)) {
      this.activeCheckpoint = point; point.activated = true;
      p.spawnPosition = [point.x - 60, point.y - 26];
      const id=clockId(this,point),remainingBefore=healRemaining(this,point);
      // A charge is spent only on an actual restorative use; saving at full HP
      // or after the two charges are spent still records checkpoint progress.
      const healed=this.data.parity || (p.health<p.healthMax&&remainingBefore>0);
      if(healed){
        if(!this.data.parity)this.clockHealUses[id]=CLOCK_HEAL_LIMIT-remainingBefore+1;
        p.health=p.healthMax;p.emit('health_changed',p.health,p.healthMax);
      }
      if(!this.data.parity)this.checkpointState=captureCheckpoint(this,point);
      this.effects.burst([point.x, point.y - 100], 'dash_start', 1);
      this.hud.showMessage('msg.anchored', 5, { title: 'wp.title.' + point.name });
      this.signals.emit('checkpoint_activated',point,{healed,remaining:healRemaining(this,point)});
      return true;
    }
    if (point === this.relic && this.relic && !this.memoryFound) {
      this.memoryFound = true; this.relic.activated = true;
      const bridge = this.solid('MemoryBridge');
      if (bridge) { bridge.visible = true; bridge.enabled = true; }
      this.effects.burst([this.relic.x, this.relic.y - 70], 'hit', 1);
      this.hud.showMessage('msg.memory_found', 8);
      this.signals.emit('relic_recovered');
      return true;
    }
    if (point === this.relay) return this._completeRelay('physical');
    return false;
  }

  /** Optional mobile clock: validates the original boss quest and only bypasses
   * the physical distance to its relay. Normal proximity interaction is unchanged. */
  bossQuestComplete() {
    const p=this.player,b=this.boss;
    if(!b||!this.relay||this.completed||this.data.parity||!PROJECT.order.includes(this.data.id))return false;
    if(b.health>0||b.state!=='dead')return false;
    if(this.gateBlocked()||(this.relic&&!this.memoryFound))return false;
    const gift=PROJECT.grants[this.data.id];
    if(gift) {
      const reward=b.reward??b.firstLight;
      if(!p.abilities[gift]||!(reward?.collected||(!reward&&this._restoredBossReward)))return false;
    }
    return true;
  }

  canContinueAfterBoss() {return this.bossQuestComplete()&&this.player.health>0&&this.player.isOnFloor();}

  continueAfterBoss() {
    if(!this.canContinueAfterBoss())return false;
    return this._completeRelay('boss-clock');
  }

  // One relay commit authority shared by the original interact action and clock CTA.
  _completeRelay(source) {
    const p=this.player;
    if(!this.relay||this.completed)return false;
    this._rememberGateKills();
    if(this.gateBlocked()) { this.hud.showMessage('msg.gate_left',5,{what:this.messages.bound,n:this.gateLeft().length});return false; }
    this.completed=true;this.relay.activated=true;
    this.effects.burst([this.relay.x,this.relay.y-96],'dash_start',1);
    const gift=!this.boss&&!this.data.parity?PROJECT.grants[this.data.id]:null;
    if(gift&&!p.abilities[gift]) { p.abilities[gift]=true;this.effects.burst([p.x,p.y+20],'air_jump',0);this.hud.showMessage('msg.grant.'+gift,9);this.signals.emit('ability_granted',gift); }
    else this.hud.showMessage(this.messages.complete,9);
    this.signals.emit('relay_restored',{source});
    return true;
  }

  checkpointHealRemaining(point){return this.data.parity?null:healRemaining(this,point);}

  // The original fall reset is distinct from death/retry: it respawns the
  // Shard without resetting a live boss. Restore checkpoint enemies/HP, but
  // retain the boss attempt and its already consumed recovery milestones.
  restoreFromFall(){
    this.arenaSeal?.open();this.player.respawn();
    restoreOrdinaryEnemies(this,this.checkpointState);
    if(this.checkpointState)restorePlayerHealth(this,this.checkpointState.health);
  }

  restoreAtAnchor() {
    this.arenaSeal?.open();this.bossMilestones?.disarm();
    for (const s of this.world.solids) if (s.thin && !s.enabled) { s.enabled = true; s.visible = true; s._stand = 0; } // the ice mends with the rest of the world
    this._deathDelay = -1;
    // a boss beaten before its gate is opened stays beaten (and its gift waits on the floor): a death or R on the way to
    // the relay must not cost the fight; once the gate is open, R replays the fight as before
    this.player.respawn();
    if(this.data.parity)for(const h of this.enemies)h.resetEnemy?.();
    else {
      restoreOrdinaryEnemies(this,this.checkpointState);
      // Death/retry is a new life: only this region's clock uses refresh.
      // Manual save contents and the defeated-enemy snapshot stay untouched.
      resetRegionHealUses(this);
    }
    if (this.boss && !(this.boss.health <= 0 && !this.completed)) this.boss.reset(); this.dummy.resetTarget(); this.effects.clearAll(); this.hud.clearFocus();
    this.hud.showMessage('msg.returned', 4, { title: this.activeCheckpoint ? 'wp.title.' + this.activeCheckpoint.name : 'msg.the_entrance' });
  }
}

export class ClockworksScene extends RegionScene {
  constructor(opts) { super(CLOCKWORKS, opts); }
}

/** The story's last region: the Godot layout plus wardens, moths and Pim. */
export class ClockworksStoryScene extends RegionScene {
  constructor(opts) { super(CLOCKWORKS_STORY, opts); }
}
