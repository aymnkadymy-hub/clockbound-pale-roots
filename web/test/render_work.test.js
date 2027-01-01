// The renderer writes only what changed. Measured in a real Chromium, checkpoint clocks (~8 KB of SVG each) were
// rebuilt every frame, off screen too: 44 of the 67 KB parsed per frame in the clockworks. Now an off-screen clock is
// hidden and never rebuilt, an on-screen one is rebuilt at most 15 times a second, and an attribute whose value has
// not changed is not written again.
import { test } from 'node:test';
import { MiniDocument } from '../../engine/render/minidom.js';
import { GameRenderer } from '../render/game_renderer.js';
import { ClockworksStoryScene } from '../game/scene_clockworks.js';
import { MirrorScene } from '../game/scene_mirror.js';
import { Checks } from './harness.js';

test('Renderer work per frame', () => {
  const c = new Checks('Renderer work per frame');
  const check = (ok, d) => c.check(ok, d);
  const s = new ClockworksStoryScene(); for (const e of s.enemies) e.aiEnabled = false;
  const gr = new GameRenderer(new MiniDocument(), s, { assetBase: '' });
  s.frames(3); gr.render();
  const dyn = (id) => gr.r.layers.get('waypoints').dynamic.find((d) => d.node.getAttribute?.('id') === id);
  const dist = (w) => Math.abs(w.x - s.camera.x);
  const near = s.waypoints.reduce((a, w) => (dist(w) < dist(a) ? w : a)), far = s.waypoints.reduce((a, w) => (dist(w) > dist(a) ? w : a));
  const dn = dyn('wp-' + near.name), df = dyn('wp-' + far.name);
  let writes = 0; const set = dn.node.setAttribute.bind(dn.node); dn.node.setAttribute = (k, v) => { writes++; set(k, v); };
  let rebuiltNear = 0, rebuiltFar = 0, hn = dn.lastHtml, hf = df.lastHtml;
  for (let i = 0; i < 60; i++) {
    s.frames(1); gr.render();
    if (dn.lastHtml !== hn) { rebuiltNear++; hn = dn.lastHtml; }
    if (df.lastHtml !== hf) { rebuiltFar++; hf = df.lastHtml; }
  }
  check(dist(far) > 1200 && df.node.getAttribute('display') === 'none' && rebuiltFar === 0, `An off-screen clock (${far.name}, ${Math.round(dist(far))} px away) is hidden and never rebuilt`);
  check(rebuiltNear >= 12 && rebuiltNear <= 16, `An on-screen clock (${near.name}) is rebuilt ${rebuiltNear} times in 60 frames, about 15 a second`);
  check(writes === 0, `Its unchanged transform and display are not written again (${writes} writes in 60 frames)`);
  // when the camera reaches the far clock it is shown and drawn again
  s.player.setPosition(far.x, far.y - 26); s.player.camera.resetRequested = true; s.frames(3); gr.render();
  check(df.node.getAttribute('display') === 'inline' && df.lastHtml && df.lastHtml.length > 1000, 'When the Shard reaches it, the far clock is shown and drawn');
  // the Mirror's reflections are live copies of the actors' drawings: written once, then only moved
  const m = new MirrorScene(); const gm = new GameRenderer(new MiniDocument(), m, { assetBase: '' });
  m.player.setPosition(1600, 674); m.frames(3); m.player.setPosition(2050, 674); m.frames(2); gm.render();
  const refl = (id) => gm.r.layers.get('reflections').dynamic.find((d) => d.node.getAttribute?.('id') === id);
  const rp = refl('refl-player'), rb = refl('refl-boss'), html0 = rp.lastHtml, tr0 = rp.node.getAttribute('transform');
  let heroBuilds = 0; const buildHero = gm.heroFrame.bind(gm); gm.heroFrame = () => { heroBuilds++; return buildHero(); };
  m.input.press('move_right'); for (let i = 0; i < 30; i++) { m.frames(1); gm.render(); } m.input.release('move_right');
  check(rp.lastHtml === html0 && html0 === '<use href="#player-body"/>' && rp.node.getAttribute('transform') !== tr0, 'The Shard\'s reflection is written once and only moves as the Shard moves');
  check(gm.r.layers.get('actors').dynamic.find((d) => d.node.getAttribute?.('id') === 'player').lastHtml.startsWith('<g id="player-body">'), 'It copies the Shard\'s own drawing, the group inside the actor node');
  check(heroBuilds === 30, `The Shard's drawing is built once a frame, not twice (${heroBuilds} builds in 30 frames)`);
  check(rb && (rb.lastDisplay === false || rb.lastHtml === '<use href="#boss-body"/>'), 'The Vessel\'s reflection is a copy too');
  c.finish();
});
