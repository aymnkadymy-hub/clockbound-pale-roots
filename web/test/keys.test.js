// The keys the web build owns: the page stops the browser's own use of every one of them (with or without Ctrl,
// the silent walk), and of nothing else.
import { test } from 'node:test';
import { INPUT_MAP, UI_KEYS, WEB_KEYS, isGameKey, keyToActions } from '../game/inputmap.js';
import { Checks } from './harness.js';

test('Game keys', () => {
  const c = new Checks('Game keys');
  const check = (ok, d) => c.check(ok, d);
  const all = [...new Set(Object.values(INPUT_MAP).flat())];
  check(all.every(isGameKey), `Every key of the input map is the game's (${all.length} keys)`);
  check(UI_KEYS.every(isGameKey) && ['KeyL', 'KeyM', 'KeyP'].every((k) => UI_KEYS.includes(k)), 'L, M and P (language, sound, save panel) are the game\'s');
  check(['KeyD', 'KeyS', 'KeyJ', 'KeyR', 'KeyA', 'KeyK', 'KeyE', 'KeyZ', 'Space', 'Tab'].every(isGameKey), 'The keys that become browser shortcuts with Ctrl (bookmark, save page, downloads, reload, select all) are stopped');
  check(!['KeyW', 'KeyV', 'KeyB', 'KeyT', 'KeyN', 'F5', 'F11', 'F12', 'Enter', 'Escape'].some(isGameKey), 'Keys the game does not use stay the browser\'s (W, V, B, T, N, F5, F11, F12, Enter, Escape)');
  // C walks without Ctrl, so Tab (the map) works mid-walk; the Godot map itself is unchanged
  check(keyToActions('KeyC').join() === 'walk' && isGameKey('KeyC') && !Object.values(INPUT_MAP).flat().includes('KeyC') && WEB_KEYS.walk.includes('KeyC'), 'C walks, as a web-only key beside Ctrl (the Godot input map is unchanged)');
  check(keyToActions('ControlLeft').includes('walk') && keyToActions('Tab').join() === 'map', 'Ctrl still walks and Tab still opens the map');
  c.finish();
});
