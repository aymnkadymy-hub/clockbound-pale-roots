# Kawn2D engine (working name) — a deterministic 2D engine with SVG art, built for AI authoring

Plain JavaScript ES modules, no build step, no dependencies. The same files run in a browser
(`<script type="module">`), in Node 26 (`node --test`) and in Deno. Everything that matters is
testable headless: the simulation never touches the DOM, the wall clock or `Math.random`.

Ideas carried over from the owner's original Kawn engine: fixed-step
simulation, seeded random streams, input tapes with per-tick checksums, levels as data with
severity-graded validation, and a solver that proves a level is traversable. Ideas from Monkey
X's `mojo`: a small surface an AI can hold in its head.

## Modules
| Module | What it gives you |
|---|---|
| `core/timestep.js` | `FixedTimestep(dt, maxFrame)`: accumulator; `advance(frameTime)` → steps; `alpha` for interpolation |
| `core/rng.js` | `Rng(seed)`: `randf()`, `randfRange(a,b)`, `randiRange(a,b)`; state is one uint32 |
| `core/checksum.js` | `checksum(values)`, `flatten(obj)`: FNV-1a over quantised numbers, stable key order |
| `core/input.js` | `ActionInput`: `press/release/isPressed/justPressed/justReleased/axis`, `frame()/applyFrame()`; `Replay` tape |
| `core/events.js` | `Emitter`: `on/off/emit` (Godot signals) |
| `core/geom.js` | swept AABB helpers, segment and capsule queries, `clamp/lerp/moveToward/smoothstep` |
| `core/physics.js` | `World`, `Solid`, `Body.moveAndSlide(world, dt)` with Godot CharacterBody2D semantics (floor snap, wall normal, layers/masks) |
| `render/svg_renderer.js` | retained SVG renderer: layers with parallax, dynamic nodes, camera; works on the DOM or on `MiniDocument` |
| `render/minidom.js` | headless DOM that serialises to SVG text (rasterise with `rsvg-convert`) |
| `validate.js` | `validateScene(data)` → issues with severities fatal/error/warning/suggestion/optimization; `assertValid` |
| `solver.js` | `solveReachability(makeScene)` → proven links between platforms (walk, jump, dash) and unreachable platforms; `playLink` lets the engine play a proven link |
| `index.js` | the whole surface in one import: `import { World, Body, SvgRenderer, solveReachability } from './engine/index.js'` |

## Making a game (the shape an AI writes)
1. **Level as data** (`web/game/data/*.js`): a list of solids with centre + size, a player spawn, enemies with props, waypoints, lights, parallax layers, signs. Centre-plus-size is Godot's convention, so levels convert mechanically.
2. **Entities as small classes** that own a `Body` or `Solid`, expose plain fields (`health`, `state`, `facing`), and emit events (`effect`, `damaged`, `defeated`). See `web/game/player.js`, `husk.js`, `dummy.js`.
3. **A Scene** that lists the tick order and wires events (`web/game/scene.js`). `tick()` = physics step for every entity in tree order, then presentation updates.
4. **Art as SVG rigs**: pure functions returning SVG markup from a pose (`svg/src/hero.js`). The same function exports static SVG files for artists and draws frames at runtime. Named groups (`cape`, `leg-back`, `mask`, `weapon`) are the animation contract.
5. **Tests as scenarios** (`web/test/*.test.js`): press actions, advance ticks, check fields. The 234 checks of the original Godot game run in 0.14 s; the bosses and story enemies add their own suites (336 narrative checks in all).
6. **Prove, don't hope**: `validateScene` before loading, `solveReachability` before shipping a room, a replay tape (`web/test/replay.test.js`) to prove determinism.

```js
import { World, Solid, Body, LAYER } from './core/physics.js';
const world = new World();
world.addSolid(new Solid(1100, 850, 2264, 100));          // centre x, centre y, width, height
const body = world.addBody(new Body(140, 730, 28, 52));  // the player's collider
body.vy += 1500 / 60; body.moveAndSlide(world, 1 / 60);   // gravity, then Godot-style slide
body.onFloor; body.onWall; body.wallNormalX;              // the flags gameplay code reads
world.capsuleOverlaps(x0, y0, x1, y1, 4, LAYER.TARGETS);  // a blade sweep
world.segmentBlocked(ax, ay, bx, by, LAYER.WORLD);         // line of sight
```

## Where the ideas came from
`docs/plan/KAWN_IDEAS_AUDIT_2026-10-13.md` lists every module of the owner's Kawn engine with a decision: ported (fixed step, replay tapes, level data, validation, solver, camera dead zone, hit-stop, surfaces, intent-first input), postponed (editor undo commands, level generator, session analytics) or rejected, with the reason.

## Rules that keep determinism
- No `Math.random`, `Date`, `performance.now` or DOM access inside `web/game/` or `engine/core/`.
- Fixed dt; the tick rate is a scene parameter (tests use 20, 60 and 120 Hz).
- Random numbers only through `Rng` instances owned by the scene.
- Iterate arrays, never object keys that look like numbers.

## Gates
```
node --test engine/test/ web/test/      # narrative checks + engine + replay + validator/solver + audio mock
node web/tools/snapshot.js              # headless PNG frames in web/out/snapshots (needs rsvg-convert)
node svg/src/export_cast.js             # static SVG exports of every character pose
```
