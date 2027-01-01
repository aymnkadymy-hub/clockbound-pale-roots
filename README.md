# Clockbound: Pale Roots

**Mobile edition · V2.11.1**

A gothic 2D metroidvania beneath the ruined kingdom of Zaria. A nameless Shard wakes on cold glass, carrying a broken blade. Follow the pale roots through a world consumed by black silk.

The complete browser adventure retains nine original regions, five bosses, the story and artwork. V2.11.1 adds a circular movement joystick and three New Game difficulty modes. Recent combat feedback, Valerian and Mother Weaver changes and progressive Crystal Chant charging are retained. Mother Weaver has a dedicated procedural score and summons red spiders; the other original score tracks and authored regions remain.

## Play now

**[Play now in your browser](https://aymnkadymy-hub.github.io/clockbound-pale-roots/web/?v=2.11.1)**

To run the game locally, download or clone the repository, then start a static web server from its root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000/** in your browser. The root redirects to `web/`. Do not open `web/index.html` directly from the filesystem: the browser's ES module loader requires HTTP.

The mobile source build runs in the browser, without an account, server-side application, external runtime packages or a network music stream. New Game starts a fresh journey with a selected difficulty. Continue loads an existing valid save with its saved difficulty. Only clock interaction, Pause > Save or loading a save code stores progress; opening the game does not automatically save. Keep a portable save code as a backup.

## Controls

Hold the phone in landscape. Fullscreen and landscape lock are requested when the browser supports them; rotate manually if the browser refuses.

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move | Tilt joystick left or right (inner: walk, outer: run) | A / D or arrow keys |
| Jump | Push joystick up or use Jump icon | Space |
| Strike | Blade icon | J |
| Slide | Slide icon | Z |
| Guard | Hold Guard | S |
| Break guard | Hold Guard, then Blade | S + J |
| Walk quietly | Gentle sideways joystick tilt | C or Ctrl |
| Interact | Contextual E button | E |
| Map | Hold Map icon | Tab |
| Pause / save | Pause icon | P or Esc |
| Retry | Pause menu | R |
| Temporal Dash (unlocked) | Dash icon | Shift |
| Crystal Chant (unlocked) | Tap or hold Chant, then release | K |
| Sound | Pause menu | M |

New abilities unlock through the original story; their control icons appear as they become available. The title screen includes a control legend. Supported gamepads use the original mapping.

## New game difficulty

Choose a mode before starting:

| Mode | Shard blade damage |
| --- | --- |
| Easy | +50% relative to Hard |
| Normal (default) | +25% relative to Hard |
| Hard | Previous V2.10.5 balance |

Only the story Shard’s blade damage changes, including its existing boss and Valerian modifiers. Health, enemy attacks, movement, Chant and timing remain unchanged. Continue and portable saves restore their selected mode; older saves use Hard. There is no mid-journey difficulty switch.

## Mobile changes

- New Game and Continue, optional settings, and sound on by default. Continue is disabled without a valid save. Browsers that block autoplay start sound after a user gesture.
- A single larger raised circular joystick replaces the left arrows. Tilt slightly sideways to walk, farther to run, and push up to jump. The existing quiet Walk speed and full running speed are retained. Return below the jump threshold before jumping again. Diagonal movement and jumping work together. Slide, Jump and Sword remain on the right, with Guard above Sword. Near misses within 10 CSS pixels select the nearest eligible visible control. Keyboard and gamepad walking remain available. Nearby NPCs offer an E button.
- A closer camera during ordinary exploration and combat, widening for boss arenas, the map and the ending.
- Brief nonverbal NPC interaction sounds, a visible Arena sealed notice and feedback for original ability unlocks and completed boss encounters.
- Shorter English instructions, clearer save feedback and browser lifecycle safeguards.

The original region order, world maps and ordinary authored enemy damage remain in place. NPC and gate sounds are nonverbal effects. Mother Weaver alone has a dedicated new procedural score; the existing regional scores are retained.

## Movement and combat

- The Shard moves 15% faster horizontally and jumps through a faster arc with essentially the same clearance and horizontal range. Boss movement physics are unchanged.
- On Hard, the existing blade damage increases by 15% against bosses, with a further 25% against Valerian alone. Easy and Normal apply their additional multiplier once to each accepted Shard blade hit. Attack timing and original boss attack damage remain unchanged.
- Ground Slide keeps the earlier leaning, compressed animation and is at least 15% faster than running during unobstructed active motion. Its duration, dodge timing and collision height are unchanged.
- The Shard’s blade is 10% longer, and the physical reach extends by the same amount at the tip. Blade damage and attack timing are unchanged.
- The unlocked Temporal Dash travels 27% farther at the same duration. Its cooldown, unlock, damage and other actions remain unchanged.
- The two existing Glass Hounds in the Obsidian Metropolis have four HP instead of eight. A valid nonlethal sword hit can knock a Hound back, subject to a short recovery cooldown.
- Guard distinguishes a held request from an actual active block. Dash displays actual cooldown and lock status. Successful blocks, guard breaks, player damage and boss milestone healing have distinct visual and audio feedback.
- Crystal Chant casts on release: quick tap deals 1 damage with a 0.5-second cooldown; a 0.75-second hold deals 3 with a 2-second cooldown; a 1.5-second hold deals 5 with a 5-second cooldown. Intermediate values are continuous. The visible aura grows to 1.5 times the Shard’s nominal height; its core alone collides with enemies and walls. The button displays actual remaining cooldown.
- The Bell-Knight and Valerian gates exclude known safe retreats. The Shattered Vessel closes the gap before ordinary melee instead of striking outside its reach.

## Checkpoints and boss arenas

- Each clock offers two health restorations per life. Saving at full health uses no charge; an exhausted clock can still save progress. Death and Retry restore full current max HP and renew the current region’s clock healing budget, retaining the saved ordinary-enemy defeat state. Continue restores the saved HP and healing ledger. A non-death fall does not renew the budget, and death does not automatically save. Version 2 saves remain readable but lack the newer history.
- All five bosses have a checkpoint before the arena seal. Two clocks were added on existing platforms before the Bell-Knight and Clockmaker; the Theatre, Garden and Mirror reuse their original clocks. No terrain, enemy, original clock or trigger was moved.
- Boss arenas close when the living Shard enters. The gates open on defeat, death or retry. Original arena boundaries remain. The Shattered Vessel has a pursuit correction and Mother Weaver has the encounter changes described below.
- The Shard gains two HP at 75%, 50% and 25% remaining boss health, and on defeating the boss, once per milestone per attempt and capped at maximum HP.
- Defeating an existing ordinary enemy inside an active sealed arena with the Shard’s sword or chant grants two HP, once per enemy per attempt. Mother Weaver’s temporary summoned spiders do not grant this healing reward.
- Each of the five bosses has its own animated entrance seal and short procedural sound cue. The gate animation never adds an attack or cutscene input lock.
- Mother Weaver visibly throws silk before the gate lattice completes. She moves faster, has a harmless low opening, and can throw red spider minions with a visible landing tell. At most two are alive and three throws occur per attempt. Her dedicated score, *Silk Lament*, plays during the fight and ends on defeat or retry. An earned Crystal Chant aimed toward her may receive a one-time upward trajectory correction, not homing.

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

V2.11.1 passed **188 of 188 automated Node.js tests**. The Hard mode matched 40,113 V2.10.5 simulation checksums, and 210 joystick-driven ticks and 80 walk/run transition ticks matched equivalent direct inputs. Difficulty, save migration, mode persistence, walk/run input and pointer lifecycle have dedicated tests. Earlier controlled static reachability checks preserved all 70 baseline surfaces in the same V2.8.1 fixture across nine regions. Input tests verified access to all five pre-boss clocks, two healing uses, Retry, saved HP, re-entry, the longer Temporal Dash and Hound sword recoil. The strict Bell-Knight and earned-Rewind Vessel tests also passed, along with targeted Valerian, Weaver and charge timing, collision, cancellation and audio-lifecycle tests. An earlier V2.10.5 controlled Weaver input policy won 6 of 12 trials; this is not a full hostile campaign or human playthrough.

All release files and the versioned runtime module URLs were checked at a simulated repository subpath. The joystick geometry was checked from the CSS and actual scene input was verified; browser rendering and physical phone experience remain unverified. Settings and Pause show version 2.11.1. The versioned Play link helps load the current code without clearing browser saves. Earlier versions were published and tested on a Samsung Galaxy S24 Ultra. Actual V2.11.1 phone playthrough and audible-device verification remain pending.

The source entry is the supported distribution. Optional legacy and bundling tools under `web/tools/` are development utilities, not the live game; the Deno-dependent single-file build is not part of this release.

## License and credits

- Software, engine, game code, procedural audio source, tests, build tools, and embedded visual definitions in code: **GNU AGPL-3.0-only**. See [LICENSE](LICENSE).
- Independently distributed raster assets, SVG exports, and original narrative design notes: **CC BY-SA 4.0**. See [the asset license](licenses/CC-BY-SA-4.0.txt).
- See [LICENSING.md](LICENSING.md) for scope and attribution.

Based on the original *Clockbound: Pale Roots* project, including the Kawn2D engine and the original game contributors' work. The source distribution retains the original art and narrative; the mobile edition adds browser presentation, controls and the documented gameplay changes.
