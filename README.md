# Clockbound: Pale Roots

**Mobile edition · V2.6.2**

A gothic 2D metroidvania beneath the ruined kingdom of Zaria. A nameless Shard wakes on cold glass, carrying a broken blade. Follow the pale roots through a world consumed by black silk.

This is the complete original browser adventure, adapted for mobile play: nine regions, five bosses, original story, animation, artwork and procedural soundtrack. V2.6 adds checkpoint and boss-arena rules described below; the original movement, boss attack patterns and world remain intact.

## Play now

**[Play now in your browser](https://aymnkadymy-hub.github.io/clockbound-pale-roots/web/?v=2.6.2)**

To run the game locally, download or clone the repository, then start a static web server from its root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000/** in your browser. The root redirects to `web/`. Do not open `web/index.html` directly from the filesystem: the browser's ES module loader requires HTTP.

The mobile source build runs in the browser, without an account, server-side application, external runtime packages or a network music stream. New Game starts a fresh journey. Continue loads an existing valid save. Only clock interaction, Pause > Save or loading a save code stores progress; opening the game does not automatically save. Keep a portable save code as a backup.

## Controls

Hold the phone in landscape. Fullscreen and landscape lock are requested when the browser supports them; rotate manually if the browser refuses.

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move | Left / Right | A / D or arrow keys |
| Jump | Jump icon | Space |
| Strike | Blade icon | J |
| Slide | Slide icon | Z |
| Guard | Hold Guard | S |
| Break guard | Hold Guard, then Blade | S + J |
| Walk quietly | Not available as a touch button | C or Ctrl |
| Interact | Contextual E button | E |
| Map | Hold Map icon | Tab |
| Pause / save | Pause icon | P or Esc |
| Retry | Pause menu | R |
| Sound | Pause menu | M |

New abilities unlock through the original story; their control icons appear as they become available. The title screen includes a control legend. Supported gamepads use the original mapping.

## Mobile changes

- New Game and Continue, optional settings, and sound on by default. Continue is disabled without a valid save. Browsers that block autoplay start sound after a user gesture.
- Larger left/right movement buttons, raised and moved inward. Slide, Jump and Sword sit on the right, with Guard above Sword. The mobile Walk button is removed; keyboard and gamepad walking remain available. A nearby NPC shows an E button, with a fixed interaction button as a fallback.
- A closer camera during ordinary exploration and combat, widening for boss arenas, the map and the ending.
- Brief nonverbal NPC interaction sounds, a visible Arena sealed notice and feedback for original ability unlocks and completed boss encounters.
- Shorter English instructions, clearer save feedback and browser lifecycle safeguards.

The original region order, movement timing, boss attacks, damage and procedural score remain in place. NPC and gate sounds are nonverbal effects, not recorded dialogue or new music.

## Checkpoints and boss arenas

- Each clock offers two health restorations per journey. Saving at full health uses no charge; an exhausted clock can still save progress. Each interaction shows remaining healing uses. Retry restores the health and ordinary-enemy defeat state saved at the checkpoint. Version 2 saves remain readable but lack this history.
- Boss arenas close when the living Shard enters. The gates open on defeat, death or retry. The original boss movement and attacks remain available.
- The Shard gains one HP at 75%, 50% and 25% remaining boss health, and on defeating the boss, once for each milestone per attempt and capped at maximum HP.
- Each of the five bosses has its own animated entrance seal and short procedural sound cue. The gate animation never adds an attack or cutscene input lock.

## Project layout

| Path | Purpose |
| --- | --- |
| `index.html` | Browser entry point, redirects to the mobile game |
| `web/` | Browser application, game logic, rendering, audio, tests and tools |
| `engine/` | Kawn2D deterministic JavaScript engine |
| `svg/src/` | SVG generation source code |
| `svg/out/` | Standalone exported artwork |
| `assets/` | Standalone raster artwork |
| `STORY.md` | Original narrative design notes |

### Follow one action through the code

Start with [`web/main.js`](web/main.js), which loads a region, connects the input devices, advances the simulation at 60 Hz and calls the renderer. A touch press in [`web/touch.js`](web/touch.js) passes through [`web/input_sources.js`](web/input_sources.js) to [`engine/core/input.js`](engine/core/input.js). [`web/game/scene.js`](web/game/scene.js) advances the player and enemies, while [`web/render/game_renderer.js`](web/render/game_renderer.js) draws their state using the SVG rigs in [`svg/src/`](svg/src/).

[`web/game/save.js`](web/game/save.js) handles local progress and portable save codes. [`web/game/journey.js`](web/game/journey.js) defines region order and carry-over, and [`web/audio/director.js`](web/audio/director.js) handles the original procedural audio. See the [engine guide](engine/README.md) for the underlying simulation.

## Development and verification

Use Node.js 20 or later:

```sh
npm test
```

V2.6.2 passed **127 of 127 automated Node.js tests**. Coverage includes checkpoint persistence, all five arena seals and healing milestones, boss entry cues, rendering and the original ending. The V2.5 scoped input-only benchmark recorded eight Bell-Knight wins in eight runs before milestone heals, and one strict input-only Shattered Vessel win. V2.6 matched the V2.5 simulation over 3,000 scripted ticks across the five boss scenes. These are bounded automated results, not a complete human playthrough or proof of every boss being beatable.

All release files and the versioned runtime module URLs were checked at a simulated repository subpath. Settings and Pause show version 2.6.2. The versioned Play link helps load the current code without clearing browser saves. Earlier versions were published and tested on a Samsung Galaxy S24 Ultra. Actual V2.6.2 phone playthrough and audible-device verification remain pending.

The source entry is the supported distribution. Optional legacy and bundling tools under `web/tools/` are development utilities, not the live game; the Deno-dependent single-file build is not part of this release.

## License and credits

- Software, engine, game code, procedural audio source, tests, build tools, and embedded visual definitions in code: **GNU AGPL-3.0-only**. See [LICENSE](LICENSE).
- Independently distributed raster assets, SVG exports, and original narrative design notes: **CC BY-SA 4.0**. See [the asset license](licenses/CC-BY-SA-4.0.txt).
- See [LICENSING.md](LICENSING.md) for scope and attribution.

Based on the original *Clockbound: Pale Roots* project, including the Kawn2D engine and the original game contributors' work. The source distribution retains the original art and narrative; the mobile edition changes browser presentation and controls.
