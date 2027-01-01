// "The Still Mirror": the last region, past the Observatory. A floor of black glass under a sky
// split by white cracks, where the Shard meets the Shattered Vessel: what it was before the gold
// mended it. The approach is quiet (a checkpoint and a last word from Nell); the arena is a
// wide mirror floor between a hanging pillar and the east wall, both good for wall jumps, with a
// ledge on each side. The Vessel fights with every move the Shard has.
export const MIRROR = {
  name: 'StillMirror',
  id: 'mirror',
  theme: 'mirror',
  clearColor: '#05040b',
  width: 2960,
  mirrorY: 700, // the floor reflects what stands on it
  overlayTitle: ['mirror.overlay1', 'mirror.overlay2'],
  gateRequires: ['vessel'],
  terrain: [
    { name: 'MirrorFloor', x: 1480, y: 950, w: 2960, h: 500, seed: 501, surface: 'glass' },
    { name: 'WestPillar', x: 1390, y: 95, w: 60, h: 990, seed: 503, ashRim: false }, // hangs to 110 px above the floor: walk under it, wall-jump off it
    { name: 'LedgeW', x: 1710, y: 610, w: 140, h: 20, seed: 505 },
    { name: 'LedgeE', x: 2550, y: 610, w: 140, h: 20, seed: 507 },
    { name: 'WestBoundary', x: -30, y: 400, w: 60, h: 1600, seed: 1, ashRim: false },
    { name: 'EastBoundary', x: 2990, y: 300, w: 60, h: 2000, seed: 2, ashRim: false },
  ],
  depth: [
    { name: 'Layer0', layer: 0, scroll: 0.16, z: -40 },
    { name: 'Layer1', layer: 1, scroll: 0.40, z: -30 },
    { name: 'Layer2', layer: 2, scroll: 0.72, z: -20 },
  ],
  architecture: [
    { name: 'ApproachArch', x: 520, y: 700, kind: 1 }, { name: 'ThresholdLamp', x: 1150, y: 560, kind: 5 },
  ],
  lights: [
    { x: 400, y: 560, color: [0.75, 0.72, 1.0, 0.12], rx: 300, ry: 300 },
    { x: 1150, y: 560, color: [1.0, 0.85, 0.5, 0.14], rx: 220, ry: 260 },
    { x: 2150, y: 420, color: [0.85, 0.82, 1.0, 0.14], rx: 700, ry: 420 },
  ],
  waypoints: [
    { name: 'ThresholdAnchor', x: 1150, y: 700, kind: 0, title: 'The Threshold' },
    { name: 'StillHeart', x: 2150, y: 700, kind: 2, title: 'The Still Heart' },
  ],
  signs: [],
  player: { x: 120, y: 674 },
  dummy: { x: 760, y: 666 }, // a last warm-up on the approach
  enemies: [],
  souls: [
    { name: 'nell', x: 300, y: 700, facing: 1, lines: ['soul.nell.m1', 'soul.nell.m2', 'soul.nell.m3'] },
  ],
  boss: { type: 'vessel', x: 2500, y: 674, floorTop: 700, arenaLeft: 1440, arenaRight: 2940, triggerX: 1520, health: 60 },
  camera: { limitLeft: 0, limitTop: -400, limitRight: 2960, limitBottom: 1060 },
  messages: { intro: 'mirror.msg.intro', released: 'mirror.msg.released', hint: 'mirror.msg.hint', bound: 'mirror.msg.bound', complete: 'mirror.msg.complete',
    bossIntro: 'mirror.msg.boss_intro', bossPhase: 'mirror.msg.boss_phase', bossPhase3: 'mirror.msg.boss_phase3', bossDead: 'mirror.msg.boss_dead' },
};
