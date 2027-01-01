// Project input map (project.godot [input]) keyed by KeyboardEvent.code.
export const INPUT_MAP = {
  move_left: ['KeyA', 'ArrowLeft'],
  move_right: ['KeyD', 'ArrowRight'],
  jump: ['Space'],
  attack: ['KeyJ'],
  restart: ['KeyR'],
  temporal_dash: ['ShiftLeft', 'ShiftRight'],
  interact: ['KeyE'],
  walk: ['ControlLeft', 'ControlRight'],
  chant: ['KeyK'],
  map: ['Tab'],
  down: ['KeyS', 'ArrowDown'],
  guard: ['KeyS'],
  slide: ['KeyZ'],
};

export const ACTIONS = Object.keys(INPUT_MAP);

/** Extra keys of the web build (the Godot map above is left as it was). C walks without Ctrl: browsers keep Ctrl+Tab,
 *  Ctrl+W, Ctrl+T and Ctrl+N for themselves, so walking with Ctrl and pressing Tab for the map switched browser tabs;
 *  walking with C, the map opens mid-walk. */
export const WEB_KEYS = { walk: ['KeyC'], rewind: ['KeyQ'] }; // Q: the last second (web/game/last_second.js), a key the Godot map never had

/** Browser-only keys of the web build: L language, M sound, P save panel. */
export const UI_KEYS = ['KeyL', 'KeyM', 'KeyP'];

/** Keys the game owns. The page stops the browser's own use of them, with or without Ctrl: Ctrl is the silent
 *  walk, and without this Ctrl+D, S, J, P, L, R and A meant bookmark, save page, downloads, print, address bar,
 *  reload (losing unsaved progress) and select all. */
export function isGameKey(code) { return UI_KEYS.includes(code) || keyToActions(code).length > 0; }

/** Route a physical key to actions. @returns {string[]} actions affected */
export function keyToActions(code) {
  const out = [];
  for (const [action, keys] of Object.entries(INPUT_MAP)) if (keys.includes(code)) out.push(action);
  for (const [action, keys] of Object.entries(WEB_KEYS)) if (keys.includes(code) && !out.includes(action)) out.push(action);
  return out;
}

/** Feed a physical key event into an ActionInput (Godot Input.parse_input_event). */
export function routeKey(input, code, pressed) {
  for (const action of keyToActions(code)) pressed ? input.press(action) : input.release(action);
}
