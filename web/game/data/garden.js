// "The Glass Garden": the conservatory where the pale roots were first grown under glass.
// Cold green and blue. The beds are paned with glass (slick: slow to turn, slow to stop, and
// the slide runs long); glass vines hang from the trellises and whip down at whoever passes;
// glass worms live under the beds. On the conservatory roof roosts the Mother Weaver, whose
// death frees the Silk Glide.
export const GARDEN = {
  name: 'GlassGarden',
  id: 'garden',
  theme: 'garden',
  clearColor: '#07110f',
  width: 3400,
  overlayTitle: ['garden.overlay1', 'garden.overlay2'],
  gateRequires: ['motherweaver'],
  terrain: [
    { name: 'Threshold', x: 200, y: 900, w: 400, h: 400, seed: 301 },
    { name: 'BedA', x: 850, y: 950, w: 900, h: 500, seed: 303, slick: true, surface: 'glass' },
    { name: 'TrellisA', x: 850, y: 500, w: 300, h: 24, seed: 305 }, // walkable on top: the upper route
    { name: 'PlanterA', x: 560, y: 620, w: 120, h: 20, seed: 331 },
    { name: 'PlanterB', x: 660, y: 550, w: 80, h: 20, seed: 333 }, // touches PlanterA and TrellisA: steps, not gaps
    { name: 'BasketA', x: 1150, y: 510, w: 100, h: 20, seed: 335 },
    { name: 'BasketB', x: 1340, y: 530, w: 90, h: 20, seed: 337 },
    { name: 'BedB', x: 1700, y: 950, w: 800, h: 500, seed: 307, slick: true, surface: 'glass' },
    { name: 'TrellisB', x: 1700, y: 500, w: 420, h: 24, seed: 309 },
    { name: 'Terrace', x: 2300, y: 900, w: 400, h: 600, seed: 311 },
    { name: 'Conservatory', x: 2950, y: 900, w: 900, h: 600, seed: 313, slick: true, surface: 'glass' },
    { name: 'RoofBeam', x: 2950, y: 180, w: 880, h: 30, seed: 315, ashRim: false },
    { name: 'WestBoundary', x: -30, y: 400, w: 60, h: 1600, seed: 1, ashRim: false },
    { name: 'EastBoundary', x: 3430, y: 300, w: 60, h: 2000, seed: 2, ashRim: false },
  ],
  depth: [
    { name: 'Layer0', layer: 0, scroll: 0.16, z: -40 },
    { name: 'Layer1', layer: 1, scroll: 0.40, z: -30 },
    { name: 'Layer2', layer: 2, scroll: 0.72, z: -20 },
  ],
  architecture: [
    { name: 'GateArch', x: 200, y: 700, kind: 1 }, { name: 'PillarA', x: 1290, y: 700, kind: 2 }, { name: 'PillarB', x: 2100, y: 700, kind: 2 },
    { name: 'TerraceLamp', x: 2300, y: 600, kind: 5 }, { name: 'ConservatoryLamp', x: 2700, y: 600, kind: 5 },
  ],
  lights: [
    { x: 200, y: 560, color: [0.45, 0.8, 0.7, 0.14], rx: 220, ry: 300 },
    { x: 850, y: 500, color: [0.4, 0.85, 0.75, 0.12], rx: 420, ry: 360 },
    { x: 1700, y: 500, color: [0.4, 0.85, 0.75, 0.12], rx: 420, ry: 360 },
    { x: 2950, y: 420, color: [0.55, 0.9, 0.8, 0.16], rx: 460, ry: 420 },
  ],
  waypoints: [
    { name: 'GardenGate', x: 200, y: 700, kind: 0, title: 'The Garden Gate' },
    { name: 'BedAnchor', x: 1300, y: 700, kind: 0, title: 'The Pillar Bed' },
    { name: 'TerraceAnchor', x: 2300, y: 600, kind: 0, title: 'The Terrace' },
    { name: 'GardenExit', x: 3300, y: 600, kind: 2, title: 'The Root Cellar' },
  ],
  signs: [], // the title card names the region; no sign repeats it
  player: { x: 120, y: 674 },
  dummy: { x: 300, y: 666 },
  enemies: [
    { type: 'vine', x: 760, y: 512, reach: 150 },
    { type: 'worm', x: 1000, y: 700, floorTop: 700, left: 480, right: 1240 },
    { type: 'vine', x: 1560, y: 512, reach: 150 },
    { type: 'vine', x: 1860, y: 512, reach: 150 },
    { type: 'worm', x: 1700, y: 700, floorTop: 700, left: 1340, right: 2060 },
    { type: 'moth', x: 2300, y: 420 },
  ],
  souls: [
    { name: 'hesper', x: 90, y: 700, facing: 1, lines: ['soul.hesper.1', 'soul.hesper.2', 'soul.hesper.3'] },
  ],
  boss: { type: 'motherweaver', x: 2950, y: 230, floorTop: 600, roofY: 195, lowY: 545, arenaLeft: 2500, arenaRight: 3400, triggerX: 2600, health: 24 },
  camera: { limitLeft: 0, limitTop: -200, limitRight: 3400, limitBottom: 1060 },
  messages: { intro: 'garden.msg.intro', released: 'garden.msg.released', hint: 'garden.msg.hint', bound: 'garden.msg.bound', complete: 'garden.msg.complete',
    bossIntro: 'garden.msg.boss_intro', bossPhase: 'garden.msg.boss_phase', bossDead: 'garden.msg.boss_dead', firstLight: 'garden.msg.glide' },
};
