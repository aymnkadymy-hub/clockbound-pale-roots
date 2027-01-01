// "The Crypts of the Pale Roots": the first region. No dash yet; teaches run, jump, blade and
// the woven husks, then the Bell-Knight at the gate of Zaria.
// Second layout (after the map audit): one continuous ash floor for the first 2250 px, with
// a rubble step and a ledge above it as an optional upper route; then one real chasm crossed
// by the root bridge and the ossuary step. Falling into the chasm is not death: the ossuary
// floor catches you (with a husk) and a step on its west wall climbs back to the ash floor.
// Jump numbers the layout respects: rise at most 100 px, running gap at most 200 px.
export const CRYPTS = {
  name: 'CryptsOfThePaleRoots',
  id: 'crypts',
  theme: 'crypts',
  clearColor: '#070b12',
  width: 4200,
  abilities: { dash: false },
  overlayTitle: ['crypt.overlay1', 'crypt.overlay2'],
  gateRequires: ['husk', 'bellknight'],
  terrain: [
    { name: 'AshFloor', x: 1125, y: 1000, w: 2250, h: 400, seed: 11 },
    { name: 'RubbleStep', x: 1180, y: 749, w: 220, h: 48, seed: 23 },
    { name: 'CryptLedge', x: 1480, y: 689, w: 260, h: 40, seed: 31 },
    { name: 'LedgeAlcove', x: 1760, y: 629, w: 200, h: 36, seed: 37 },
    { name: 'RootBridge', x: 2420, y: 720, w: 240, h: 30, seed: 59 },
    { name: 'OssuaryStep', x: 2720, y: 650, w: 220, h: 30, seed: 67 },
    { name: 'UpperCrypt', x: 3100, y: 880, w: 400, h: 640, seed: 73 },
    { name: 'GateCourt', x: 3725, y: 900, w: 850, h: 600, seed: 89, bronze: true }, // starts where UpperCrypt ends (no overlapping skins)
    { name: 'Ossuary', x: 2575, y: 1040, w: 650, h: 320, seed: 97 },
    { name: 'OssuaryClimb', x: 2290, y: 855, w: 80, h: 50, seed: 101 },
    { name: 'WestBoundary', x: -30, y: 400, w: 60, h: 1600, seed: 1, ashRim: false },
    { name: 'EastBoundary', x: 4180, y: 300, w: 60, h: 2000, seed: 2, ashRim: false },
  ],
  depth: [
    { name: 'Layer0', layer: 0, scroll: 0.16, z: -40 },
    { name: 'Layer1', layer: 1, scroll: 0.40, z: -30 },
    { name: 'Layer2', layer: 2, scroll: 0.72, z: -20 },
  ],
  architecture: [
    { name: 'WestVault', x: 300, y: 800, kind: 0 }, { name: 'LedgeArch', x: 1480, y: 669, kind: 5 },
    { name: 'GlassVault', x: 1900, y: 800, kind: 2 }, { name: 'AlcoveLamp', x: 1760, y: 611, kind: 5 },
    { name: 'OssuaryLamp', x: 2720, y: 635, kind: 5 }, { name: 'PitLamp', x: 2575, y: 880, kind: 5 },
    { name: 'UpperArch', x: 3100, y: 560, kind: 1 }, { name: 'GateArch', x: 4000, y: 600, kind: 3 },
  ],
  lights: [
    { x: 300, y: 650, color: [0.2, 0.54, 0.75, 0.22], rx: 240, ry: 330 },
    { x: 1480, y: 560, color: [0.24, 0.58, 0.82, 0.18], rx: 160, ry: 220 },
    { x: 1900, y: 640, color: [0.2, 0.5, 0.75, 0.20], rx: 300, ry: 360 },
    { x: 2575, y: 800, color: [0.3, 0.5, 0.6, 0.22], rx: 320, ry: 200 },
    { x: 2720, y: 540, color: [0.24, 0.58, 0.82, 0.16], rx: 150, ry: 200 },
    { x: 3100, y: 420, color: [0.2, 0.43, 0.72, 0.16], rx: 260, ry: 340 },
    { x: 4000, y: 380, color: [0.85, 0.62, 0.28, 0.14], rx: 260, ry: 420 },
  ],
  waypoints: [
    { name: 'AshAnchor', x: 900, y: 800, kind: 0, title: 'The Ash Cradle' },
    { name: 'GlassAnchor', x: 2150, y: 800, kind: 0, title: 'The Glass Floor' },
    { name: 'BellCourtAnchor', x: 3170, y: 560, kind: 0, title: 'The Bell Court' },
    { name: 'ZariaGate', x: 4080, y: 600, kind: 2, title: 'The Gate of Zaria' },
  ],
  signs: [], // the title card names the region; no sign repeats it
  player: { x: 160, y: 774 },
  dummy: { x: 420, y: 766 },
  enemies: [
    { type: 'husk', x: 760, y: 770, patrolLeft: 620, patrolRight: 1020, health: 3 },
    { type: 'husk', x: 2000, y: 770, patrolLeft: 1750, patrolRight: 2200, health: 3 },
    { type: 'husk', x: 2560, y: 850, patrolLeft: 2400, patrolRight: 2820, health: 3 },
    { type: 'husk', x: 3850, y: 570, patrolLeft: 3700, patrolRight: 4040, health: 3 },
    { type: 'moth', x: 1760, y: 560 },
    { type: 'moth', x: 2720, y: 560 },
  ],
  souls: [
    { name: 'maren', x: 300, y: 800, facing: 1, lines: ['soul.maren.1', 'soul.maren.2', 'soul.maren.3'] },
  ],
  boss: { x: 3960, y: 400, hangY: 400, floorTop: 600, arenaLeft: 3290, arenaRight: 4110, triggerX: 3640, health: 20 },
  camera: { limitLeft: 0, limitTop: -500, limitRight: 4200, limitBottom: 1060 },
  messages: { intro: 'crypt.msg.intro', released: 'crypt.msg.released', hint: 'crypt.msg.hint', bound: 'crypt.msg.bound', complete: 'crypt.msg.complete' },
};
