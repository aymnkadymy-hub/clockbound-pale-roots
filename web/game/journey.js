// The journey between regions: which region follows which, and what one region hands to the next. The page
// (main.js) used to keep the order and carry only the abilities, so the journey's numbers (time, deaths, kills) began
// again at every gate and the end of the story could not count them. Now the numbers travel with the Shard, and the
// last region of the story has an end instead of a next region (web/game/ending.js). Pure functions, tested in Node.
import { PROJECT, abilitiesBefore } from './project.js';
import {normalizeDifficulty,setStoryDifficulty} from './difficulty.js';
import {copyHealUses} from './checkpoint_state.js';

/** The region each story region opens onto. */
export const NEXT = { cradle: 'crypts', crypts: 'metropolis', metropolis: 'theatre', theatre: 'garden', garden: 'library', library: 'river', river: 'clockworks', clockworks: 'mirror' };

/** @returns {string|null} the next region, or null where the story ends (or outside it) */
export function nextRegion(id) { return NEXT[id] ?? null; }
/** True for the region whose relay ends the story. */
export function endsTheStory(id) { return id === PROJECT.order[PROJECT.order.length - 1]; }

/** What a region hands to the next: its abilities with the next region's story grants (a boss's light left on the
 *  floor never costs the ability), and a copy of the journey's numbers. */
export function carryOver(scene, nextId) {
  const abilities = { ...scene.player.abilities };
  for (const [k, v] of Object.entries(abilitiesBefore(nextId))) if (v) abilities[k] = true;
  return { abilities, difficulty:normalizeDifficulty(scene.player.storyDifficulty), stats: JSON.parse(JSON.stringify(scene.stats ?? {})), clockHealUses:{...copyHealUses(scene.clockHealUses)} };
}
/** Apply a carry (or a region's story grants when there is none) to a freshly built scene. */
export function applyCarry(scene, carry, id) {
  if (!carry) { Object.assign(scene.player.abilities, abilitiesBefore(id)); return; }
  Object.assign(scene.player.abilities, carry.abilities ?? {});
  setStoryDifficulty(scene.player,carry.difficulty);
  if (carry.stats) Object.assign(scene.stats, JSON.parse(JSON.stringify(carry.stats)));
  if(scene.clockHealUses)scene.clockHealUses=copyHealUses(carry.clockHealUses);
}
