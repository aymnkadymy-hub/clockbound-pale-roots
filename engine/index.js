// Kawn2D public surface: one import for a game. Everything here is deterministic and
// headless except the renderer, which also runs on MiniDocument for tests.
export { FixedTimestep } from './core/timestep.js';
export { Rng } from './core/rng.js';
export { checksum, flatten } from './core/checksum.js';
export { ActionInput, Replay } from './core/input.js';
export { Emitter } from './core/events.js';
export * as geom from './core/geom.js';
export { World, Solid, Body, LAYER } from './core/physics.js';
export { SvgRenderer } from './render/svg_renderer.js';
export { MiniDocument } from './render/minidom.js';
export { validateScene, assertValid } from './validate.js';
export { solveReachability, playLink } from './solver.js';
