// "The Grand Crystal Theatre": Valerian's arena. A wide stage with six spear lanes, the
// organ on a dais at the right, fallen chandeliers above, a short apron, and a glass wall
// standing on it that seals the wings and the stage door; only the Crystal Chant breaks it.
export const THEATRE = {
  name: 'CrystalTheatre',
  id: 'theatre',
  theme: 'theatre',
  clearColor: '#0a0714',
  width: 2600,
  overlayTitle: ['theatre.overlay1', 'theatre.overlay2'],
  gateRequires: ['valerian'],
  terrain: [
    { name: 'Foyer', x: 150, y: 900, w: 300, h: 400, seed: 201 },
    { name: 'Stage', x: 950, y: 950, w: 1300, h: 500, seed: 211, bronze: true }, // ends where the Dais begins (no overlapping skins)
    { name: 'Dais', x: 1760, y: 930, w: 320, h: 540, seed: 223, bronze: true },
    { name: 'Apron', x: 1987, y: 950, w: 134, h: 500, seed: 225, bronze: true },
    { name: 'Wings', x: 2327, y: 950, w: 546, h: 500, seed: 227 },
    { name: 'GlassWall', x: 2040, y: 520, w: 30, h: 360, seed: 229, surface: 'glass', glass: true, ashRim: false },
    { name: 'WestBoundary', x: -30, y: 400, w: 60, h: 1600, seed: 1, ashRim: false },
    { name: 'EastBoundary', x: 2630, y: 300, w: 60, h: 2000, seed: 2, ashRim: false },
  ],
  depth: [
    { name: 'Layer0', layer: 0, scroll: 0.16, z: -40 },
    { name: 'Layer1', layer: 1, scroll: 0.40, z: -30 },
    { name: 'Layer2', layer: 2, scroll: 0.72, z: -20 },
  ],
  architecture: [
    { name: 'FoyerArch', x: 150, y: 700, kind: 1 }, { name: 'ProsceniumL', x: 420, y: 700, kind: 2 }, { name: 'ProsceniumR', x: 1500, y: 700, kind: 2 },
    { name: 'Chandelier', x: 960, y: 420, kind: 5 }, { name: 'WingsLamp', x: 2300, y: 700, kind: 5 },
  ],
  lights: [
    { x: 150, y: 560, color: [0.5, 0.35, 0.75, 0.16], rx: 220, ry: 300 },
    { x: 960, y: 460, color: [0.55, 0.45, 0.85, 0.14], rx: 420, ry: 360 },
    { x: 1760, y: 520, color: [0.85, 0.62, 0.28, 0.16], rx: 240, ry: 300 },
    { x: 2300, y: 560, color: [0.4, 0.3, 0.7, 0.14], rx: 220, ry: 300 },
  ],
  waypoints: [
    { name: 'FoyerAnchor', x: 150, y: 700, kind: 0, title: 'The Foyer' },
    { name: 'TheatreExit', x: 2400, y: 700, kind: 2, title: 'The Stage Door' },
  ],
  signs: [], // the title card names the region; no sign repeats it
  player: { x: 120, y: 674 },
  dummy: { x: 260, y: 666 },
  enemies: [{ type: 'moth', x: 960, y: 470 }],
  souls: [
    { name: 'usher', x: 60, y: 700, facing: 1, lines: ['soul.usher.1', 'soul.usher.2', 'soul.usher.3'] },
  ],
  boss: { type: 'valerian', x: 1760, y: 615, floorTop: 700, daisTop: 660, lanes: [410, 630, 850, 1070, 1290, 1510], arenaLeft: 330, arenaRight: 1900, triggerX: 520, health: 24 },
  camera: { limitLeft: 0, limitTop: -500, limitRight: 2600, limitBottom: 1060 },
  messages: { intro: 'theatre.msg.intro', released: 'theatre.msg.released', hint: 'theatre.msg.hint', bound: 'theatre.msg.bound', complete: 'theatre.msg.complete',
    bossIntro: 'theatre.msg.boss_intro', bossPhase: 'theatre.msg.boss_phase', bossDead: 'theatre.msg.boss_dead', firstLight: 'theatre.msg.echo' },
};
