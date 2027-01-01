// "The Obsidian Metropolis": the second region, a glass street of immortal, hollow citizens.
// Teaches the dash (behind the aristocrats' parry), silent walking (past the blind hounds)
// and the weavers' silk. Second layout (after the map audit): the street floor is continuous
// from the gate to the gallery wall, the gallery is a raised arcade with a balcony above it,
// the silk bridge meets the gallery and the second plaza with no gaps, and the second plaza
// runs to the city wall. The only drop is off the bridge itself, into the chasm it spans.
export const METROPOLIS = {
  name: 'ObsidianMetropolis',
  id: 'metropolis',
  theme: 'metropolis',
  clearColor: '#0a0812',
  width: 4600,
  overlayTitle: ['metro.overlay1', 'metro.overlay2'],
  gateRequires: ['aristocrat'],
  terrain: [
    { name: 'PlazaA', x: 850, y: 1000, w: 1700, h: 400, seed: 101, bronze: true },
    { name: 'MarketCrate', x: 600, y: 768, w: 80, h: 64, seed: 141 },
    { name: 'AwningA', x: 810, y: 648, w: 180, h: 16, seed: 143 }, // over the aristocrat's patrol: drop on its hat
    { name: 'AwningB', x: 1070, y: 648, w: 180, h: 16, seed: 145 },
    { name: 'GalleryStepA', x: 1350, y: 760, w: 220, h: 80, seed: 113 },
    { name: 'GalleryStepB', x: 1580, y: 725, w: 240, h: 150, seed: 127 },
    { name: 'Gallery', x: 2100, y: 900, w: 800, h: 500, seed: 131 },
    { name: 'GalleryBalcony', x: 2150, y: 573, w: 300, h: 36, seed: 137 },
    { name: 'SilkBridge', x: 2875, y: 760, w: 750, h: 40, seed: 149 },
    { name: 'BridgeCeiling', x: 2875, y: 520, w: 750, h: 60, seed: 151, ashRim: false },
    { name: 'PlazaB', x: 3900, y: 950, w: 1300, h: 400, seed: 163, bronze: true },
    { name: 'WestBoundary', x: -30, y: 400, w: 60, h: 1600, seed: 1, ashRim: false },
    { name: 'EastBoundary', x: 4580, y: 300, w: 60, h: 2000, seed: 2, ashRim: false },
  ],
  depth: [
    { name: 'Layer0', layer: 0, scroll: 0.16, z: -40 },
    { name: 'Layer1', layer: 1, scroll: 0.40, z: -30 },
    { name: 'Layer2', layer: 2, scroll: 0.72, z: -20 },
  ],
  architecture: [
    { name: 'PlazaArch', x: 300, y: 800, kind: 1 }, { name: 'PlazaLamp', x: 900, y: 800, kind: 5 },
    { name: 'GalleryArcade', x: 2100, y: 650, kind: 2 }, { name: 'BalconyLamp', x: 2150, y: 555, kind: 5 },
    { name: 'BridgeLamp', x: 2900, y: 740, kind: 5 }, { name: 'TheatreFront', x: 4080, y: 750, kind: 3 },
  ],
  lights: [
    { x: 300, y: 650, color: [0.5, 0.35, 0.75, 0.18], rx: 240, ry: 330 },
    { x: 900, y: 690, color: [0.85, 0.62, 0.28, 0.12], rx: 110, ry: 150 },
    { x: 2100, y: 480, color: [0.45, 0.3, 0.7, 0.16], rx: 320, ry: 340 },
    { x: 2900, y: 640, color: [0.85, 0.62, 0.28, 0.10], rx: 120, ry: 150 },
    { x: 4080, y: 560, color: [0.6, 0.4, 0.8, 0.16], rx: 240, ry: 300 },
  ],
  waypoints: [
    { name: 'PlazaAnchor', x: 400, y: 800, kind: 0, title: 'The Umbrella Plaza' },
    { name: 'GalleryAnchor', x: 2420, y: 650, kind: 0, title: 'The Arcade' },
    { name: 'BridgeAnchor', x: 3350, y: 750, kind: 0, title: 'The Silk Bridge' },
    { name: 'TheatreDoors', x: 4080, y: 750, kind: 2, title: 'The Crystal Theatre' },
    { name: 'StepAnchor', x: 1350, y: 720, kind: 0, title: 'The Gallery Steps' }, // past the aristocrat, before the hounds
  ],
  signs: [], // the title card names the region; no sign repeats it
  player: { x: 160, y: 774 },
  dummy: { x: 320, y: 766 },
  enemies: [
    { type: 'aristocrat', x: 900, y: 758, patrolLeft: 700, patrolRight: 1150, health: 5 },
    { type: 'hound', x: 1900, y: 632, health: 4 },
    { type: 'hound', x: 2300, y: 632, health: 4 },
    { type: 'weaver', x: 2750, y: 580, lowY: 650, health: 3 },
    { type: 'weaver', x: 3050, y: 580, lowY: 650, health: 3 },
    { type: 'aristocrat', x: 3750, y: 708, patrolLeft: 3500, patrolRight: 3950, health: 5 },
    { type: 'moth', x: 2150, y: 500 },
    { type: 'nurse', x: 2360, y: 620, patrolLeft: 1760, patrolRight: 2440 },
    { type: 'nurse', x: 3600, y: 720, patrolLeft: 3300, patrolRight: 4400 },
  ],
  souls: [
    { name: 'teodor', x: 1190, y: 800, facing: -1, lines: ['soul.teodor.1', 'soul.teodor.2', 'soul.teodor.3'] },
  ],
  camera: { limitLeft: 0, limitTop: -500, limitRight: 4600, limitBottom: 1060 },
  messages: { intro: 'metro.msg.intro', released: 'metro.msg.released', hint: 'metro.msg.hint', bound: 'metro.msg.bound', complete: 'metro.msg.complete' },
};
