// scenes/levels/test_room.tscn + scenes/main.tscn, as data.
export const TEST_ROOM = {
  name: 'TestRoom',
  id: 'main',
  parity: true, // the Godot test room: the exact original player behaviour, no feel mechanics
  clearColor: '#07101b',
  terrain: [
    { name: 'Floor', x: 1100, y: 850, w: 2264, h: 100 },
    { name: 'LeftWall', x: -32, y: 400, w: 64, h: 1000, ashRim: false },
    { name: 'RightWall', x: 2232, y: 400, w: 64, h: 1000, ashRim: false },
    { name: 'Step01', x: 490, y: 749, w: 260, h: 48 },
    { name: 'Step02', x: 810, y: 674, w: 240, h: 48 },
    { name: 'Step03', x: 1130, y: 599, w: 260, h: 48 },
    { name: 'Step04', x: 1450, y: 524, w: 260, h: 48 },
    { name: 'Step05', x: 1790, y: 449, w: 300, h: 48 },
  ],
  labels: [
    { x: 66, y: 600, text: 'THE PALE ROOTS', size: 18, color: '#8ab0b5' },
    { x: 66, y: 632, text: 'Find your footing.\nThe vault remembers every step.', size: 14, color: '#5e8591' },
    { x: 1660, y: 344, text: 'THE UPPER LEDGE\nA quiet place above the ash.', size: 16, color: '#8ab0b5' },
    { x: 1770, y: 600, text: 'THE WOVEN HUSK\nWatch the blade. Jump, then strike.', size: 14, color: '#c29166' },
  ],
  player: { x: 140, y: 730 },
  dummy: { x: 1550, y: 766 },
  husk: { x: 1990, y: 730, patrolLeft: 1750, patrolRight: 2120 },
  camera: { limitLeft: 0, limitTop: 0, limitRight: 2200, limitBottom: 920 },
};
