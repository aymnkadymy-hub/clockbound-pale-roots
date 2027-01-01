// What the Shard leans on. The Shattered Vessel's line says «It knows every move you know.», but until 2026-10-15 its
// only memory of the Shard was a reaction delay (vessel.js `_seen`); an outside analysis of the story book pointed at
// it. Now the Shard's own moves in fights are counted over the whole journey in the story regions (from the effects it
// emits, while scene.inCombat()),
// kept with the journey's numbers (stats.habits: saved, and carried from region to region by journey.js), and the
// Vessel takes them in when they first meet (vessel.js). It answers at most two leanings, and only ones the Shard
// really uses; a Shard with no habit meets the Vessel as it was.
export const HABITS = ['dash', 'jump', 'guard', 'chant', 'combo', 'slide', 'pogo'];
const FROM_EFFECT = { dash_start: 'dash', jump: 'jump', wall_jump: 'jump', block: 'guard', perfectblock: 'guard', chant: 'chant', finisher: 'combo', slide: 'slide', pogo: 'pogo' };
/** How cheap each move is in ordinary play: jumps are constant, a chant waits on its cooldown. */
export const HABIT_WEIGHT = { dash: 1, jump: 0.45, guard: 1.2, chant: 1.6, combo: 1, slide: 1, pogo: 1.8 };
/** min: uses before a move can count as a habit; share: of the weighted whole; top: how many it can answer. */
export const LEARN = { min: 12, share: 0.22, top: 2 };

/** Count one of the Shard's effects. @returns {string|null} the habit it belongs to */
export function countHabit(habits, effectKind) {
  const h = FROM_EFFECT[effectKind]; if (!h) return null;
  habits[h] = (habits[h] ?? 0) + 1; return h;
}
/** The Shard's leanings, strongest first. */
export function readHabits(journey = {}) {
  const score = {}; let total = 0;
  for (const h of HABITS) { score[h] = (journey[h] ?? 0) * HABIT_WEIGHT[h]; total += score[h]; }
  if (total <= 0) return [];
  return HABITS.filter((h) => (journey[h] ?? 0) >= LEARN.min && score[h] / total >= LEARN.share)
    .sort((a, b) => score[b] - score[a]).slice(0, LEARN.top);
}
