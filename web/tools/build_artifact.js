// Build the page published as a private claude.ai artifact: the bundled game inlined, with
// the page contract the artifact viewer expects (title + style first, no html/body wrapper,
// assets referenced relatively and uploaded alongside). Usage:
//   node web/tools/build_artifact.js <out.html>     (run build_dist.js first)
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = process.argv[2] ?? root + 'dist/artifact.html';
const bundle = readFileSync(root + 'dist/clockbound.bundle.js', 'utf8').replace(/<\/script/gi, '<\\/script');
if (!bundle.includes('CLOCKBOUND_QUERY')) throw new Error('bundle lacks the query hook');
const version = execSync('git log -1 --format="%h %ad" --date=short', { cwd: root }).toString().trim();
const html = `<title>Clockbound: Pale Roots</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Noto+Naskh+Arabic:wght@400;600&display=swap" rel="stylesheet">
<style>
  /* Layout: one full-screen SVG stage; the HUD lives inside the game's own SVG. Single dark world by design. */
  :root { --bg: #05090f; --fg: #9fb4bd; --panel: rgba(5, 9, 15, 0.92); --line: #334b58; --brass: #d8b77a; --ivory: #e4e9dd; color-scheme: dark; }
  html, body { height: 100%; }
  body { margin: 0; background: var(--bg); color: var(--fg); overflow: hidden; font-family: system-ui, sans-serif; }
  #stage { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: var(--bg); }
  #stage svg { width: 100%; height: 100%; display: block; }
  #stats { position: fixed; left: 8px; bottom: calc(8px + env(safe-area-inset-bottom, 0px)); font: 12px/1.4 monospace; background: rgba(0,0,0,.55); color: var(--fg); padding: 4px 8px; display: none; white-space: pre; }
  #hint { position: fixed; right: 8px; top: calc(8px + env(safe-area-inset-top, 0px)); font: 12px monospace; color: var(--fg); opacity: .7; }
  #help { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(38rem, calc(100% - 32px)); box-sizing: border-box; padding: 1rem 1.25rem; background: var(--panel); border: 1px solid var(--line); font-size: 14px; line-height: 1.6; color: var(--ivory); }
  #help b { color: var(--brass); }
  #help button, #savepanel button { margin-top: .5rem; padding: .4rem 1rem; background: var(--brass); border: 0; color: var(--bg); font-weight: 600; cursor: pointer; }
  #help button:focus-visible { outline: 2px solid var(--ivory); outline-offset: 2px; }
  #help .note { color: var(--fg); font-size: 12px; margin-top: .5rem; }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<div id="stage"></div>
<div id="stats"></div>
<div id="hint">build ${version}</div>
<div id="help">
  <b>Clockbound: Pale Roots</b> (prototype build ${version})<br>
  <b>A D</b> move · <b>Space</b> jump · <b>J</b> blade · <b>Z</b> slide · <b>S</b> guard · <b>S+J</b> break · <b>Shift</b> dash · <b>K</b> chant · <b>Q</b> last second · <b>C</b> or <b>Ctrl</b> walk · <b>E</b> interact · <b>Tab</b> map · <b>P</b> save · <b>M</b> sound · <b>L</b> language<br>
  The story runs from the Glass Cradle and the Crypts of the Pale Roots through the Obsidian Metropolis, the Crystal Theatre, the Glass Garden, the Inverted Library and the Frozen Mill-Race to the Forgotten Clockworks and the Still Mirror. Progress saves in this browser; press <b>P</b> for a save code you can carry elsewhere.<br>
  Add <b>#crypts</b>, <b>#metropolis</b>, <b>#theatre</b>, <b>#garden</b>, <b>#library</b>, <b>#river</b>, <b>#clockworks</b>, <b>#mirror</b> or <b>#main</b> to the link to jump to a region, <b>#stats</b> for frame timings, <b>#ar</b> for Arabic, <b>#touch</b> for on-screen buttons, <b>#reset</b> to start over, <b>#vessel</b>, <b>#obsidian</b> or <b>#classic</b> for the Shard's earlier looks.
  <div class="note">Gamepads (standard mapping) and touch screens work. Sound and music start after the first key press or tap.</div>
  <button id="start">Play</button>
</div>
<script>
  window.CLOCKBOUND_ASSET_BASE = ''; window.CLOCKBOUND_BUILD = '${version.split(' ')[0]}';
  (function () { var h = (location.hash || '').replace('#', ''); var q = [];
    if (['cradle', 'crypts', 'metropolis', 'theatre', 'garden', 'library', 'river', 'clockworks', 'mirror', 'main'].indexOf(h) >= 0) q.push('scene=' + h);
    if (h === 'stats') q.push('stats=1'); if (h === 'touch') q.push('touch=1'); if (h === 'ar') q.push('lang=ar'); if (h === 'reset') q.push('reset=1'); if (h === 'classic') q.push('hero=classic'); if (h === 'obsidian') q.push('hero=obsidian'); if (h === 'vessel') q.push('hero=vessel'); if (h === 'mended') q.push('hero=mended');
    window.CLOCKBOUND_QUERY = q.length ? '?' + q.join('&') : ''; })();
</script>
<script type="module">
${bundle}
</script>
<script>
  document.getElementById('start').addEventListener('click', function () { document.getElementById('help').remove(); window.focus(); });
  window.addEventListener('keydown', function () { var h = document.getElementById('help'); if (h) h.remove(); }, { once: true });
</script>
`;
writeFileSync(out, html);
console.log('artifact page', (html.length / 1024).toFixed(0), 'KB ->', out, 'build', version);
