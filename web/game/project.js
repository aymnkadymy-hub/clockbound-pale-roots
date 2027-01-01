// Project settings (project.godot [application]/[rendering] equivalents).
export const PROJECT = {
  name: 'ClockBound',
  mainScene: 'clockworks',          // run/main_scene = forgotten_clockworks (Godot parity)
  webStart: 'cradle',               // the browser build follows the story: crypts -> metropolis
  order: ['cradle', 'crypts', 'metropolis', 'theatre', 'garden', 'library', 'river', 'clockworks', 'mirror'],
  renderer: 'svg',                  // the SVG DOM renderer is the compatibility path
  physicsTicksPerSecond: 60,
  viewport: [1152, 648],
  // where the story gives each ability: the Bell-Knight (crypts) the dash, Valerian (theatre) the chant, the Mother
  // Weaver (garden) the silk glide, the Inverted Library's Index (its relay) the glass step, the Last Clockmaker
  // (clockworks) the last second
  grants: { crypts: 'dash', theatre: 'chant', garden: 'glide', library: 'airJump', clockworks: 'lastSecond' }, // the Last Clockmaker: the last second (one more blow, and Q a second back)
};

/** The abilities the story has given before a region: opening a region directly (?scene=, #mirror) starts with
 *  them, as a player arriving through the story would. Regions outside the story order get nothing. */
export function abilitiesBefore(id) {
  const i = PROJECT.order.indexOf(id), out = {};
  if (i < 0) return out;
  for (const r of PROJECT.order.slice(0, i)) if (PROJECT.grants[r]) out[PROJECT.grants[r]] = true;
  return out;
}
