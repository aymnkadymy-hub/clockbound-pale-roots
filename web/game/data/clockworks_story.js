// The Forgotten Clockworks before the Mirror. The Godot original (clockworks.js) stays untouched as
// the parity spec; this variant adds what the story has earned by now: a Pendulum Warden the
// clockmakers left on guard in the Keeper's court, two lamp moths, tick mites, the Last Clockmaker
// in the Observatory (his alone: no warden fights beside him), and Pim, the clockmaker's apprentice,
// at the entrance. Same id, so saves and the route map work unchanged.
import { CLOCKWORKS } from './clockworks.js';

export const CLOCKWORKS_STORY = {
  ...CLOCKWORKS,
  parity: false,
  // the relay answers to the Clockmaker alone. Without this every enemy of the region (the warden, the moths, the
  // mites, the keeper) had to be dead first, and E at the relay did nothing after he fell (owner's report, 2026-10-15)
  gateRequires: ['clockmaker'],
  // the Godot gap between the last step and the Observatory was a pit to the kill plane at the boss's door, where a
  // pendulum blow could throw the Shard; the step now runs to the Observatory's wall (its floor 75 px above)
  // MemoryStepA ends 30 px sooner on the right: the story Shard runs faster (2026-10-15), and running off its edge at
  // full speed carried it past the Pendulum Atrium into the pit where the memory bridge appears; now it lands on the atrium
  terrain: [...CLOCKWORKS.terrain.map((t) => (t.name === 'MemoryStepA' ? { ...t, x: t.x - 15, w: t.w - 30 } : t)), { name: 'ObservatoryThreshold', x: 5145, y: 467.5, w: 90, h: 85, seed: 377 }],
  signs: [], // the title card names the region; the original keeps its nine engraved signs for parity
  enemies: [
    { type: 'husk', ...CLOCKWORKS.husk },
    { type: 'warden', x: 3800, y: 610, patrolLeft: 3650, patrolRight: 3960 },
    { type: 'moth', x: 1750, y: 420 },
    { type: 'moth', x: 4610, y: 440 },
    { type: 'mite', x: 4850, y: 418 }, { type: 'mite', x: 4900, y: 418 }, { type: 'mite', x: 4960, y: 418 },
    { type: 'mite', x: 3420, y: 643 }, { type: 'mite', x: 3470, y: 643 },
  ],
  boss: { type: 'clockmaker', x: 5660, y: 275, floorTop: 350, arenaLeft: 5200, arenaRight: 6090, triggerX: 5320, health: 30 },
  messages: { intro: 'msg.find_anchor', released: 'msg.keeper_released', hint: 'clock.msg.hint', bound: 'clock.msg.bound', complete: 'clock.msg.complete', bossIntro: 'clock.msg.boss_intro', bossPhase: 'clock.msg.boss_phase', bossDead: 'clock.msg.boss_dead', firstLight: 'clock.msg.last_second' },
  waypoints: [...CLOCKWORKS.waypoints, { name: 'CourtAnchor', x: 3250, y: 650, kind: 0, title: "The Keeper's Court" },
    { name: 'StepsAnchor', x: 4235, y: 575, kind: 0, title: 'The Observatory Steps' },
    { name: 'ObservatoryThresholdAnchor', x: 5050, y: 425, kind: 0, title: 'The Observatory Threshold' }], // outside the Last Clockmaker's west seal
  souls: [
    { name: 'pim', x: 720, y: 800, facing: -1, lines: ['soul.pim.1', 'soul.pim.2', 'soul.pim.3'] },
  ],
};
