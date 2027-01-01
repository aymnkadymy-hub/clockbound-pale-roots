// Save games: a small JSON snapshot (scene, checkpoint, abilities, region flags, stats),
// encoded as a portable "save code" with a checksum, stored in localStorage by the browser
// layer. Pure functions here; nothing touches the DOM.
import {normalizeDifficulty,setStoryDifficulty} from './difficulty.js';
import {copyHealUses,validCheckpoint,restoreOrdinaryEnemies,restorePlayerHealth} from './checkpoint_state.js';
export const SAVE_VERSION = 3;
const supportedVersion=v=>v===2||v===SAVE_VERSION;
export const STORAGE_KEY = 'clockbound.save.v2';

function fnv32(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }
const b64enc = (s) => typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64');
const b64dec = (s) => typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8');

/** Snapshot the progress that should survive a reload. */
export function snapshot(scene, extra = {}) {
  const boss = scene.boss;
  return {
    v: SAVE_VERSION,
    difficulty: normalizeDifficulty(scene.player.storyDifficulty),
    scene: scene.data.id ?? scene.data.name,
    checkpoint: scene.activeCheckpoint ? scene.activeCheckpoint.name : null,
    health:scene.player.health,
    clockHealUses:{...copyHealUses(scene.clockHealUses)},
    checkpointState:scene.checkpointState?{...scene.checkpointState,defeated:[...scene.checkpointState.defeated]}:null,
    abilities: { ...scene.player.abilities },
    flags: {
      memoryFound: !!scene.memoryFound,
      completed: !!scene.completed,
      bossDefeated: !!(boss && boss.health === 0 && (!(boss.reward ?? boss.firstLight) || (boss.reward ?? boss.firstLight).collected)),
      broken: scene.data.terrain.filter((t) => t.glass && scene.solid(t.name) && !scene.solid(t.name).enabled).map((t) => t.name),
      gateKills: (scene.enemies ?? []).map((e, i) => (scene.gateKills?.has(e) ? i : -1)).filter((i) => i >= 0), // the exit's memory survives a reload
    },
    stats: { ...scene.stats },
    lang: extra.lang ?? 'en',
    savedAt: extra.now ?? 0,
    build: extra.build ?? null,
  };
}

/** Apply a snapshot to a freshly built scene of the same id. @returns {boolean} applied */
export function restore(scene, save) {
  if (!save || !supportedVersion(save.v)) return false;
  setStoryDifficulty(scene.player,save.difficulty); // absent/unknown legacy values safely keep exact original Hard
  if (save.abilities) Object.assign(scene.player.abilities, save.abilities);
  if(scene.player.abilities.lastSecond){scene.player.healthMax=Math.max(scene.player.healthMax,6);scene.player.health=scene.player.healthMax;}
  if(!scene.data.parity&&scene.clockHealUses)scene.clockHealUses=copyHealUses(save.v===3?save.clockHealUses:null);
  if (save.stats) Object.assign(scene.stats, save.stats);
  const flags = save.flags ?? {};
  if (flags.memoryFound && scene.relic) {
    scene.memoryFound = true; scene.relic.activated = true;
    const bridge = scene.solid('MemoryBridge'); if (bridge) { bridge.visible = true; bridge.enabled = true; }
  }
  if (flags.completed && scene.relay) { scene.completed = true; scene.relay.activated = true; }
  for (const name of flags.broken ?? []) { const s = scene.solid(name); if (s) { s.enabled = false; s.visible = false; } }
  if (scene.gateKills) for (const i of flags.gateKills ?? []) { const e = scene.enemies?.[i]; if (e) scene.gateKills.add(e); }
  if (flags.bossDefeated && scene.boss) {
    const b = scene.boss;
    scene._restoredBossReward = true; // verified defeated/reward-collected snapshot; UI eligibility only
    b.active = true; b.health = 0; b.firstLight = null;
    // The Vessel exposes state as a getter; its mode is the writable owner.
    if ('mode' in b) b.mode = 'dead'; else b.state = 'dead';
    // Valerian's torn organ artwork depends on the phase flag. Defeat with
    // the reward already acquired must not restore an intact organ or its echo.
    if ('echo' in b) { b.echo = null; b.phase2 = true; }
    if (b.shockwaves) b.shockwaves.length = 0;
    if (b.spears) b.spears.length = 0;
    b.body.enabled = false; b.body.layer = 0; b.body.cx = b.spawnX ?? b.organX; b.body.cy = b.floorTop - 55;
  }
  if (save.checkpoint && scene.checkpoints) {
    const cp = scene.checkpoints.find((c) => c.name === save.checkpoint);
    if (cp) { scene.activeCheckpoint = cp; cp.activated = true; scene.player.spawnPosition = [cp.x - 60, cp.y - 26]; scene.player.respawn();
      if(!scene.data.parity&&save.v===3){scene.checkpointState=validCheckpoint(scene,cp,save.checkpointState);if(scene.checkpointState){restoreOrdinaryEnemies(scene,scene.checkpointState,{resetOthers:false});restorePlayerHealth(scene,scene.checkpointState.health);}}
    }
  }
  // Saves without an anchor preserve their saved health on reload, rather than
  // silently treating a browser reload as a new-stage heal. Legacy saves keep baseline behavior.
  if(save.v===3&&!scene.data.parity&&!scene.checkpointState)restorePlayerHealth(scene,save.health);
  return true;
}

/** Portable save code: base64(JSON) + '.' + checksum. */
export function encode(save) { const json = JSON.stringify(save); return b64enc(json) + '.' + fnv32(json); }
/** @returns {object|null} null when malformed or tampered */
export function decode(code) {
  try {
    const i = String(code).trim().lastIndexOf('.');
    if (i < 0) return null;
    const json = b64dec(code.slice(0, i));
    if (fnv32(json) !== code.slice(i + 1)) return null;
    const save = JSON.parse(json);
    return save && supportedVersion(save.v) ? save : null;
  } catch { return null; }
}

/** localStorage-shaped store with every access guarded (private windows, blocked storage). */
export class SaveStore {
  constructor(storage, key = STORAGE_KEY) { this.storage = storage; this.key = key; }
  load() { try { const raw = this.storage?.getItem(this.key); return raw ? decode(raw) : null; } catch { return null; } }
  save(save) {
    try {
      if (!this.storage || typeof this.storage.setItem !== 'function' || typeof this.storage.getItem !== 'function') return false;
      const code = encode(save);
      this.storage.setItem(this.key, code);
      return this.storage.getItem(this.key) === code;
    } catch { return false; }
  }
  clear() {
    try {
      if (!this.storage || typeof this.storage.removeItem !== 'function' || typeof this.storage.getItem !== 'function') return false;
      this.storage.removeItem(this.key);
      return this.storage.getItem(this.key) === null;
    } catch { return false; }
  }
}
