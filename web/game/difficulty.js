// How hard the regular enemies are in the story regions: one table, every number can be turned. The Godot parity
// scenes keep the original numbers (the 234 golden checks). Owner, 2026-10-15: the monsters were weak, slow and
// short-lived; make them faster, harder, smarter and give them more health.
//
// Each entry multiplies a group of the enemy's own fields: health, speed (walk, chase, charge, swim, dive), windup
// (the tell before a blow: kept readable, never below MIN_TELL), recover and cooldown (the openings after a blow, the
// waits between attacks), sight (how far it notices the Shard). `combo` turns on a second strike where the type has one.
import { installEnemyForms } from './enemy_forms.js';

// Journey selector affects only the story Shard's accepted blade damage.
export const SWORD_DIFFICULTY = Object.freeze({hard:1,normal:1.25,easy:1.5});
export const normalizeDifficulty = mode => Object.hasOwn(SWORD_DIFFICULTY,mode) ? mode : 'hard';
export const difficultyName = mode => ({hard:'Hard',normal:'Normal',easy:'Easy'})[normalizeDifficulty(mode)];
export function setStoryDifficulty(player,mode) {if(player?.tuned)player.storyDifficulty=normalizeDifficulty(mode);}
export const swordDifficultyScale = player => player.tuned ? SWORD_DIFFICULTY[normalizeDifficulty(player.storyDifficulty)] : 1;

export const MIN_TELL = 0.3;
export const ENEMY_TUNING = {
  // health stays about twice the original (2026-10-15): with the Shard's blade at half strength every enemy already takes
  // twice the blows it did, and a further raise measured 20 s for a patient player to bring down one husk
  husk: { health: 2, speed: 1.5, windup: 0.75, recover: 0.6, sight: 1.35, combo: true },
  frosthusk: { health: 2, speed: 1.4, windup: 0.75, recover: 0.6, sight: 1.35, combo: true },
  carapace: { health: 2, speed: 1.4, charge: 1.2, windup: 0.8, recover: 0.65, sight: 1.35 },
  aristocrat: { health: 1.8, speed: 1.5, turn: 0.7, sight: 1.3, thrust: true },
  hound: { health: 1, speed: 1.2, sight: 1.3 },
  weaver: { health: 2, cooldown: 0.6, sight: 1.3, bite: true },
  moth: { health: 2, speed: 1.35, windup: 0.75, sight: 1.3 },
  gargoyle: { health: 2, cooldown: 0.6, shot: 1.3, sight: 1.2 },
  warden: { health: 1.7, speed: 1.4, windup: 0.8, swing: 0.8, recover: 0.7, combo: true },
  mite: { speed: 1.3, cooldown: 0.7, sight: 1.3 }, // one blow still bursts a mite (the swarm chains): no health to raise
  nurse: { health: 2, speed: 1.3, cooldown: 0.7 },
  worm: { health: 2, speed: 1.35, cooldown: 0.7, sight: 1.2 },
  vine: { health: 2 },
  pike: { health: 2, speed: 1.3, cooldown: 0.7, sight: 1.2 },
  wraith: { health: 2, speed: 1.4, cooldown: 0.7, windup: 0.85, sight: 1.25 },
};

/** Which of each type's own fields a tuning key multiplies. */
const FIELDS = {
  husk: { speed: ['patrolSpeed', 'chaseSpeed'], windup: ['windupDuration', 'minWindup'], recover: ['recoverDuration', 'minRecover'], sight: ['detectionDistance'] },
  frosthusk: { speed: ['patrolSpeed', 'chaseSpeed'], windup: ['windupDuration', 'minWindup'], recover: ['recoverDuration', 'minRecover'], sight: ['detectionDistance'] },
  carapace: { speed: ['patrolSpeed'], charge: ['chargeSpeed'], windup: ['windDuration'], recover: ['recoverDuration'], sight: ['sight'] },
  aristocrat: { speed: ['patrolSpeed', 'chaseSpeed'], turn: ['turnDuration'], sight: ['detectionDistance'] },
  hound: { speed: ['chargeSpeed', 'returnSpeed'], sight: ['hearing'] },
  weaver: { cooldown: ['spitCooldown'], sight: ['range'] },
  moth: { speed: ['diveSpeed', 'returnSpeed'], windup: ['aimDuration'], sight: ['sight'] },
  gargoyle: { cooldown: ['restDuration'], shot: ['shardSpeed'], sight: ['sight'] },
  warden: { speed: ['patrolSpeed'], windup: ['windDuration'], swing: ['swingDuration'], recover: ['recoverDuration', 'restDuration'] },
  mite: { speed: ['speed'], cooldown: ['biteEvery'], sight: ['sight'] },
  nurse: { speed: ['fleeSpeed'], cooldown: ['mendEvery'] },
  worm: { speed: ['trackSpeed'], cooldown: ['cooldown'], sight: ['sight'] },
  vine: {},
  pike: { speed: ['swimSpeed'], cooldown: ['cooldown'], sight: ['sight'] },
  wraith: { speed: ['approachSpeed'], cooldown: ['flutterEvery'], windup: ['flutterTelegraph'], sight: ['sight'] }, // not 'range': that is where it hovers, and a longer one put it inside the shelves
};

/** The health a type ends up with in the story regions, for a base health (tests read it from here). */
export function tunedHealth(type, base) { const k = ENEMY_TUNING[type]?.health ?? 1; return Math.max(1, Math.round(base * k)); }

/** Apply the table to a freshly built enemy of a story region. */
export function tuneEnemy(e) {
  const type = e.type ?? 'husk', T = ENEMY_TUNING[type], F = FIELDS[type];
  if (!T) return e;
  if (T.health) { e.healthMax = tunedHealth(type, e.healthMax); e.health = e.healthMax; }
  for (const [key, mult] of Object.entries(T)) {
    if (typeof mult !== 'number' || key === 'health') continue;
    for (const field of F?.[key] ?? []) {
      if (typeof e[field] !== 'number') continue;
      e[field] *= mult;
      if (key === 'windup') e[field] = Math.max(e[field], MIN_TELL); // a tell stays readable
    }
  }
  if (T.combo) e.combo = true;
  if (T.thrust) e.thrust = true;
  if (T.bite) e.bite = true;
  // super armor (owner, 2026-10-15: "my attack cancels theirs; make it the opposite"): a blow lands and hurts, but
  // never makes the enemy flinch, stagger or skid, so it finishes what it started; each class checks this flag where
  // it used to switch to 'hurt' or knock itself back
  e.superArmor = true;
  installEnemyForms(e); // two stronger forms, each after a short immune change (web/game/enemy_forms.js)
  e.tuned = true;
  return e;
}

// The Shard in the story regions (owner, 2026-10-15): quicker on its feet and with its blade, half as hard-hitting,
// and it loses the exchange: an enemy's blow cuts its swing short and keeps it from swinging again for a moment. The
// clock parry is off (a swing in the last instant of an enemy's tell froze the enemy: "my attack cancels theirs");
// The owner requested 15% faster player movement and jump motion. Scale the
// Shard's vertical launch and acceleration together to preserve jump apex and
// running-jump reach. The Godot parity scenes and Vessel keep their original values.
export const HERO_TUNING = { move: 1.12 * 1.15, accel: 1.3 * 1.15, braking: 1.25 * 1.15, walk: 1.15, jumpRate: 1.15, dashCooldown: 0.75, dashSpeed: 1.27, slide: 1.21, slideFloorRun: 1.15, slideCooldown: 0.75, backstepCooldown: 0.75, swingTime: 0.7, damage: 0.5, bossBlade: 1.15, valerianBlade: 1.25, bladeLength: 1.10, hitLock: 0.35 };

/** Apply HERO_TUNING to the scene's own Shard (never to the Vessel, which is built on the same class). */
export function tuneHero(p, T = HERO_TUNING) {
  p.moveSpeed *= T.move; p.acceleration *= T.accel; p.braking *= T.braking; p.dashCooldown *= T.dashCooldown;
  p.walkSpeed *= T.walk ?? 1;
  p.gaitSpeedFactor=T.walk??1;
  // The earned Temporal Dash alone travels 27% farther in its original time.
  p.dashSpeed*=T.dashSpeed??1;
  // The blade runs from x=5.5 immediately after the guard to x=40.
  // Scale blade only; keep the proximal collision end and radius unchanged.
  p.bladeLengthScale=T.bladeLength??1;
  p.bladeExtension=34.5*(p.bladeLengthScale-1);
  p.attackShapeHeight+=p.bladeExtension;
  // Faster arcs at the same nominal height: v'=v*k, g'=g*k². The
  // horizontal wall/dash-jump launch scales with the shorter flight time;
  // glide and wall slide terminal caps, attack and dash/slide timings stay.
  const k=T.jumpRate??1;
  p.jumpVelocity*=k;p.gravity*=k*k;p.maximumFallSpeed*=k;
  p.wallJumpVy*=k;p.wallJumpVx*=k;p.dashJumpSpeed*=k;p.pogoBounce*=k;
  p.slideSpeed *= T.slide; p.slideMinSpeed=T.slideFloorRun ? p.moveSpeed*T.slideFloorRun : p.slideMinSpeed; p.slideCooldown *= T.slideCooldown; p.backstepCooldown *= T.backstepCooldown;
  p.swingTime = T.swingTime; p.damageScale = T.damage; p.bossBladeScale=T.bossBlade??1; p.valerianBladeScale=T.valerianBlade??1; p.hitAttackLock = T.hitLock;
  if (p.feel) p.feel = { ...p.feel, parry: false };
  p.progressiveChant=true;
  p.tuned = true;
  p.storyDifficulty = normalizeDifficulty(p.storyDifficulty);
  return p;
}
