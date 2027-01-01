// "The Frozen Mill-Race": the river that drove the clockworks' wheels, frozen the night the
// last second was taken. White and silver. The ice is slick (slow to turn, long slides) and
// the thin stretches crack under anyone who stands still for a moment; under them the water
// is waist deep and slow. Ice pikes follow the Shard's shadow under the thin ice and leap
// through it. On the mill floor stand woven husks frozen mid-step: they thaw when the Shard
// lingers, and they are quick once free.
export const RIVER = {
  name: 'FrozenRiver',
  id: 'river',
  theme: 'river',
  clearColor: '#0a1018',
  width: 3600,
  overlayTitle: ['river.overlay1', 'river.overlay2'],
  gateRequires: ['frosthusk'],
  terrain: [
    { name: 'WestBank', x: 250, y: 900, w: 500, h: 400, seed: 401 },
    { name: 'RiverbedA', x: 700, y: 1000, w: 400, h: 440, seed: 403, wade: true, surface: 'water', ashRim: false },
    { name: 'RiverbedB', x: 1200, y: 1000, w: 400, h: 440, seed: 404, wade: true, surface: 'water', ashRim: false },
    { name: 'RiverbedC', x: 2750, y: 1000, w: 700, h: 440, seed: 406, wade: true, surface: 'water', ashRim: false },
    { name: 'IceA', x: 700, y: 712, w: 400, h: 24, seed: 405, thin: true, slick: true, surface: 'glass', ashRim: false },
    { name: 'PierA', x: 950, y: 850, w: 100, h: 300, seed: 407 },
    { name: 'IceB', x: 1200, y: 712, w: 400, h: 24, seed: 409, thin: true, slick: true, surface: 'glass', ashRim: false },
    { name: 'PierB', x: 1450, y: 850, w: 100, h: 300, seed: 411 },
    { name: 'MillFloor', x: 1950, y: 860, w: 900, h: 480, seed: 413 },
    { name: 'MillLoft', x: 2150, y: 500, w: 360, h: 30, seed: 415, ashRim: false },
    { name: 'IceC', x: 2555, y: 712, w: 310, h: 24, seed: 417, thin: true, slick: true, surface: 'glass', ashRim: false },
    { name: 'Floe', x: 2750, y: 724, w: 80, h: 48, seed: 419, slick: true, surface: 'glass' },
    { name: 'IceD', x: 2945, y: 712, w: 310, h: 24, seed: 418, thin: true, slick: true, surface: 'glass', ashRim: false },
    { name: 'EastBank', x: 3350, y: 900, w: 500, h: 400, seed: 421 },
    { name: 'WestBoundary', x: -30, y: 400, w: 60, h: 1600, seed: 1, ashRim: false },
    { name: 'EastBoundary', x: 3630, y: 300, w: 60, h: 2000, seed: 2, ashRim: false },
  ],
  depth: [
    { name: 'Layer0', layer: 0, scroll: 0.16, z: -40 },
    { name: 'Layer1', layer: 1, scroll: 0.40, z: -30 },
    { name: 'Layer2', layer: 2, scroll: 0.72, z: -20 },
  ],
  architecture: [
    { name: 'BankArch', x: 250, y: 700, kind: 1 }, { name: 'MillPillarL', x: 1540, y: 620, kind: 2 }, { name: 'MillPillarR', x: 2360, y: 620, kind: 2 },
    { name: 'MillLamp', x: 1950, y: 420, kind: 5 }, { name: 'BankLamp', x: 3350, y: 600, kind: 5 },
  ],
  lights: [
    { x: 250, y: 560, color: [0.75, 0.85, 1.0, 0.12], rx: 240, ry: 300 },
    { x: 1950, y: 520, color: [0.85, 0.75, 0.55, 0.14], rx: 460, ry: 360 },
    { x: 2750, y: 600, color: [0.7, 0.85, 1.0, 0.12], rx: 420, ry: 300 },
    { x: 3350, y: 560, color: [0.75, 0.85, 1.0, 0.12], rx: 240, ry: 300 },
  ],
  waypoints: [
    { name: 'BankAnchor', x: 250, y: 700, kind: 0, title: 'The West Bank' },
    { name: 'MillAnchor', x: 1950, y: 620, kind: 0, title: 'The Mill Floor' },
    { name: 'RiverExit', x: 3450, y: 700, kind: 2, title: 'The Sluice' },
  ],
  signs: [], // the title card names the region; no sign repeats it
  player: { x: 120, y: 674 },
  dummy: { x: 380, y: 666 },
  enemies: [
    { type: 'pike', x: 700, y: 750, left: 520, right: 880, iceTop: 700 },
    { type: 'frosthusk', x: 1800, y: 590, patrolLeft: 1560, patrolRight: 2340, health: 4 },
    { type: 'frosthusk', x: 2200, y: 590, patrolLeft: 1560, patrolRight: 2340, health: 4 },
    { type: 'moth', x: 2150, y: 380 },
    { type: 'pike', x: 2500, y: 750, left: 2420, right: 2700, iceTop: 700 },
    { type: 'pike', x: 2950, y: 750, left: 2800, right: 3080, iceTop: 700 },
  ],
  souls: [
    { name: 'osk', x: 100, y: 700, facing: 1, lines: ['soul.osk.1', 'soul.osk.2', 'soul.osk.3'] },
  ],
  camera: { limitLeft: 0, limitTop: -300, limitRight: 3600, limitBottom: 1100 },
  messages: { intro: 'river.msg.intro', released: 'river.msg.released', hint: 'river.msg.hint', bound: 'river.msg.bound', complete: 'river.msg.complete' },
};
