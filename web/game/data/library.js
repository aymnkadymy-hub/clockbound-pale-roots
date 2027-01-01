// "The Inverted Library": the region between the Crystal Theatre and the Forgotten Clockworks,
// the kingdom's archive where the pages fell like snow (STORY.md). A reading hall, then a
// shelf-shaft climbed like a staircase (walls to jump from, ledges to mantle), then the
// Archive above: glass cases the chant must break, page wraiths that only a heavy blow or a
// chant lays open, gargoyles of glass on the shaft walls, and the Index relay at the far end.
// Built for the feel mechanics but proven by the solver on ordinary jumps alone.
// Jump numbers respected: rise at most 100 px, running gap at most 200 px.
export const LIBRARY = {
  name: 'InvertedLibrary',
  id: 'library',
  theme: 'library',
  clearColor: '#0c0a0a',
  width: 3000,
  overlayTitle: ['library.overlay1', 'library.overlay2'],
  gateRequires: ['wraith'],
  terrain: [
    { name: 'ReadingHall', x: 700, y: 950, w: 1400, h: 500, seed: 301, bronze: true },
    { name: 'Desk', x: 300, y: 680, w: 160, h: 40, seed: 307 },
    { name: 'StackWallW', x: 1160, y: 225, w: 60, h: 750, seed: 311, ashRim: false },
    { name: 'StackWallE', x: 1430, y: 655, w: 60, h: 990, seed: 313, ashRim: false },
    { name: 'Shelf1', x: 1245, y: 622, w: 110, h: 24, seed: 317 },
    { name: 'Shelf2', x: 1345, y: 532, w: 110, h: 24, seed: 319 },
    { name: 'Shelf3', x: 1245, y: 442, w: 110, h: 24, seed: 323 },
    { name: 'Shelf4', x: 1345, y: 352, w: 110, h: 24, seed: 329 },
    { name: 'Shelf5', x: 1245, y: 262, w: 110, h: 24, seed: 331 },
    { name: 'Archive', x: 2230, y: 410, w: 1540, h: 500, seed: 337, bronze: true },
    { name: 'Lectern', x: 2300, y: 140, w: 140, h: 40, seed: 341 },
    { name: 'CaseA', x: 2000, y: 100, w: 24, h: 120, seed: 347, surface: 'glass', glass: true, ashRim: false },
    { name: 'CaseB', x: 2650, y: 100, w: 24, h: 120, seed: 349, surface: 'glass', glass: true, ashRim: false },
    { name: 'WestBoundary', x: -30, y: 200, w: 60, h: 2000, seed: 1, ashRim: false },
    { name: 'EastBoundary', x: 3030, y: 200, w: 60, h: 2000, seed: 2, ashRim: false },
  ],
  depth: [
    { name: 'Layer0', layer: 0, scroll: 0.16, z: -40 },
    { name: 'Layer1', layer: 1, scroll: 0.40, z: -30 },
    { name: 'Layer2', layer: 2, scroll: 0.72, z: -20 },
  ],
  architecture: [
    { name: 'HallArch', x: 300, y: 700, kind: 1 }, { name: 'HallLamp', x: 800, y: 700, kind: 5 }, { name: 'ShaftLampLow', x: 1295, y: 700, kind: 5 },
    { name: 'ShaftLampHigh', x: 1295, y: 340, kind: 5 }, { name: 'ArchiveArcade', x: 2000, y: 160, kind: 2 }, { name: 'IndexArch', x: 2850, y: 160, kind: 3 },
  ],
  lights: [
    { x: 300, y: 540, color: [0.85, 0.7, 0.4, 0.16], rx: 240, ry: 300 },
    { x: 800, y: 600, color: [0.85, 0.7, 0.4, 0.12], rx: 120, ry: 160 },
    { x: 1295, y: 480, color: [0.6, 0.6, 0.8, 0.14], rx: 140, ry: 320 },
    { x: 2000, y: 0, color: [0.85, 0.7, 0.4, 0.14], rx: 320, ry: 300 },
    { x: 2850, y: -20, color: [0.9, 0.75, 0.45, 0.16], rx: 240, ry: 320 },
  ],
  waypoints: [
    { name: 'HallAnchor', x: 560, y: 700, kind: 0, title: 'The Reading Hall' },
    { name: 'ArchiveAnchor', x: 1640, y: 160, kind: 0, title: 'The Archive Landing' },
    { name: 'TheIndex', x: 2850, y: 160, kind: 2, title: 'The Index' },
  ],
  signs: [], // the title card names the region; no sign repeats it
  player: { x: 120, y: 674 },
  dummy: { x: 900, y: 666 },
  enemies: [
    { type: 'gargoyle', x: 1376, y: 450, facing: -1 },
    { type: 'gargoyle', x: 1214, y: 300, facing: 1 },
    { type: 'wraith', x: 1900, y: 50 },
    { type: 'wraith', x: 2500, y: 30 },
    { type: 'moth', x: 800, y: 560 },
  ],
  souls: [
    { name: 'archivist', x: 420, y: 700, facing: -1, lines: ['soul.archivist.1', 'soul.archivist.2', 'soul.archivist.3'] },
  ],
  camera: { limitLeft: 0, limitTop: -700, limitRight: 3000, limitBottom: 1060 },
  messages: { intro: 'library.msg.intro', released: 'library.msg.released', hint: 'library.msg.hint', bound: 'library.msg.bound', complete: 'library.msg.complete' },
};
