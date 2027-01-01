// "The Glass Cradle": the first room of the story, where the Shard wakes on cold glass under
// the crypts. A short tutorial built for the new moves: a low slab to slide under (Z), a husk
// behind it to guard against (hold S) and counter (S + J), an ash carapace whose plate only
// the guard break opens, and the root door to the crypts. Every link proven by the solver.
export const CRADLE = {
  name: 'GlassCradle',
  id: 'cradle',
  theme: 'cradle',
  clearColor: '#070b12',
  width: 2600,
  abilities: { dash: false },
  overlayTitle: ['cradle.overlay1', 'cradle.overlay2'],
  gateRequires: ['carapace'],
  terrain: [
    { name: 'CradleFloor', x: 1300, y: 1000, w: 2600, h: 400, seed: 401 },
    { name: 'CrawlSlab', x: 1000, y: 735, w: 240, h: 76, seed: 409, ashRim: false },
    { name: 'CrawlLid', x: 1000, y: 580, w: 400, h: 60, seed: 411, ashRim: false },
    { name: 'DoorStep', x: 2350, y: 760, w: 300, h: 80, seed: 421, bronze: true },
    { name: 'WestBoundary', x: -30, y: 400, w: 60, h: 1600, seed: 1, ashRim: false },
    { name: 'EastBoundary', x: 2630, y: 300, w: 60, h: 2000, seed: 2, ashRim: false },
  ],
  depth: [
    { name: 'Layer0', layer: 0, scroll: 0.16, z: -40 },
    { name: 'Layer1', layer: 1, scroll: 0.40, z: -30 },
    { name: 'Layer2', layer: 2, scroll: 0.72, z: -20 },
  ],
  architecture: [
    { name: 'CradleVault', x: 260, y: 800, kind: 0 }, { name: 'SlabLamp', x: 760, y: 700, kind: 5 },
    { name: 'LedgeLamp', x: 1520, y: 800, kind: 5 }, { name: 'RootDoor', x: 2350, y: 720, kind: 3 },
  ],
  lights: [
    { x: 260, y: 640, color: [0.2, 0.54, 0.75, 0.22], rx: 240, ry: 330 },
    { x: 1000, y: 660, color: [0.24, 0.58, 0.82, 0.14], rx: 220, ry: 160 },
    { x: 1900, y: 620, color: [0.2, 0.5, 0.75, 0.16], rx: 240, ry: 300 },
    { x: 2350, y: 520, color: [0.85, 0.62, 0.28, 0.14], rx: 240, ry: 400 },
  ],
  waypoints: [
    { name: 'CradleAnchor', x: 420, y: 800, kind: 0, title: 'The Glass Cradle' },
    { name: 'RootDoor', x: 2400, y: 720, kind: 2, title: 'The Root Door' },
    { name: 'SlabAnchor', x: 1580, y: 800, kind: 0, title: 'Past the Fallen Slab' }, // between the husk and the carapace
  ],
  signs: [], // the title card names the region; no sign repeats it
  player: { x: 140, y: 774 },
  dummy: { x: 320, y: 766 },
  enemies: [
    { type: 'husk', x: 1340, y: 770, patrolLeft: 1260, patrolRight: 1400, health: 3 },
    { type: 'carapace', x: 1960, y: 772, patrolLeft: 1760, patrolRight: 2140, health: 4 },
  ],
  souls: [
    { name: 'nell', x: 600, y: 800, facing: 1, lines: ['soul.nell.1', 'soul.nell.2', 'soul.nell.3'] },
  ],
  camera: { limitLeft: 0, limitTop: -500, limitRight: 2600, limitBottom: 1060 },
  messages: { intro: 'cradle.msg.intro', released: 'cradle.msg.released', hint: 'cradle.msg.hint', bound: 'cradle.msg.bound', complete: 'cradle.msg.complete' },
};
