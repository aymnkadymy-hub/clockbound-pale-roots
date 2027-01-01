# Changes

## Mobile V2.11.1 (2027-01-01)

- New Game offers Easy (+50% blade damage), Normal (+25%, default), and Hard (previous balance). Mode applies only to the story Shard’s accepted blade hits and persists in manual saves, portable codes, retries and region transitions. Earlier saves restore Hard.
- One circular left joystick replaces both movement arrows. Tilt slightly sideways to walk, farther to run, and push up to jump. Return below the threshold to rearm. Diagonal movement, held-glide behavior and independent right Jump/combat controls remain. Pointer cancellation and lifecycle cleanup prevent stuck or phantom inputs.
- Verified 188 automated tests, 40,113 Hard-mode baseline checksums and 210 joystick input-equivalence ticks and 80 walk/run transition ticks. Actual browser rendering, physical playthrough and audible-device verification remain pending.

## Mobile V2.10.5 (2027-01-01)

- Progressive Crystal Chant: release after a tap, half charge or full charge for 1, 3 or 5 damage and 0.5, 2 or 5 seconds of cooldown. Continuous charge, a 94.5-pixel maximum aura, bounded physical core, actual countdown and interruption cleanup.
- Mother Weaver throws silk before the gate lattice completes, has a dedicated procedural score and phase cue, moves faster, offers a low opening and throws short-lived encounter minions. Chant may aim upward once toward her on release; no homing.
- Valerian takes 25% additional blade damage relative to the existing boss multiplier. Other boss blade damage and his maximum HP are unchanged.
- Guard and Dash show actual availability; combat effects distinguish real blocks, guard breaks and player hits. Positive milestone healing shows its actual restored HP. Valerian’s spear warning matches its existing hit width.
- Verified 179 automated Node.js tests. A controlled Weaver input policy won 6 of 12 trials. Physical playthrough and audible-device verification pending.

## Mobile V2.9.2 (2027-01-01)

- Reduced the two existing Glass Hounds from eight to four HP and added short, rate-limited recoil on valid nonlethal player sword hits. Other enemy health, spawns and boss behavior remain unchanged.
- Verified 152 automated Node.js tests. Physical playthrough pending.

## Mobile V2.9.1 (2027-01-01)

- Increased the unlocked Temporal Dash travel distance and speed by 27%, without changing duration or cooldown. Ground Slide remains as in V2.9.
- Death and explicit Retry renew the current region’s two healing uses per clock and restore full HP. Continue restores the last manual save; non-death falls do not renew the budget.

## Mobile V2.9 (2027-01-01)

- Faster ground Slide: at least 15% above the current run speed in unobstructed active motion. The original duration, dodge, collision and attack timing remain unchanged.
- Five pre-boss checkpoints, with two new clocks on existing platforms and three reused clocks. No terrain, enemy, original clock or boss trigger moved.
- Verified 146 automated tests and preservation of 70 baseline reachable surfaces under the same diagnostic fixture. Physical playthrough pending.

## Mobile V2.8.1 (2027-01-01)

- Restored the earlier leaning, compressed Slide and low-strike poses.
- Extended the player blade and physical distal end by 10% of the original visible blade length, without changing damage or timing.
- Death and Retry restore full max HP; Continue keeps saved checkpoint HP. Enemy state and spent clock healing uses persist.

## Mobile V2.8 (2027-01-01)

- Shard movement and jump speed increased by 15%, preserving essentially the same jump clearance and horizontal range.
- Blade damage against bosses increased by 15%; ordinary-enemy damage and original attack timing remain unchanged. Existing ordinary-enemy kills inside active sealed arenas grant two HP once per enemy per attempt.
- Near-miss touch tolerance of 10 CSS pixels selects the nearest eligible visible movement or combat control. Menus, hidden buttons and protected contextual controls remain excluded.
- Verified 140 automated tests, 72/72 prior route surfaces, and scoped Bell-Knight and Shattered Vessel benchmark wins. Full human playthrough pending.

## Mobile V2.7 (2027-01-01)

- Larger touch controls, articulated low slide and strike poses, corrected Bell-Knight and Valerian gate boundaries, and a Shattered Vessel melee pursuit correction.
- Two HP at each of the four boss healing milestones, capped at maximum health. No new clocks or enemies.

## Mobile V2.6.2 (2027-01-01)

- Larger left and right movement buttons, raised and closer to the centre. Mobile Walk is removed; keyboard and gamepad walking remain available.
- Versioned entry, stylesheet and runtime module URLs with the release number visible in Settings and Pause.
- Verified 127 automated Node.js tests. Physical playthrough remains pending.

## Mobile V2.6.1 (2027-01-01)

- New Game and Continue, with deliberate saves only. A failed reset keeps the prior save. Each clock shows its two healing uses and reports when none remain.
- Slide, Jump and Sword on the right, Guard above Sword. Clearer arena gate rails and a visible seal notice. NPC interaction sounds remain original and nonverbal.

## Mobile V2.6 (2027-01-01)

- Five distinct arena entrance animations and short original procedural sound effects, with matching collision and reduced-motion support. The original score and previous sound presets remain intact.
- Verified 123 automated Node.js tests and 3,000 matched V2.5-to-V2.6 simulation ticks across five boss scenes. Actual phone playthrough remains pending.

## Mobile V2.5 (2027-01-01)

- Two checkpoint heals per clock per journey, and exact checkpoint restoration of ordinary-enemy defeat state and HP. Saving at full health does not consume a heal.
- Five physical arena seals. One HP is restored at 75%, 50%, 25% remaining boss health, and true defeat, each once per attempt.
- Scoped Bell-Knight and Shattered Vessel benchmarks demonstrated winning input sequences. No full human playthrough or all-five-boss win claim.

## Mobile V2.4 (2027-01-01)

- Simplified Play or Continue and optional settings. Sound defaults on, with a user-gesture fallback when autoplay is blocked.
- Enlarged and reorganized touch controls; nearby souls offer a contextual E button.
- Kept the close camera during ordinary exploration and combat, with the wider view reserved for boss encounters, the map and the ending.
- Added short nonverbal procedural effects for NPC interactions and shortened English presentation.

Story, region order, boss rules, movement, damage, hitboxes, world maps, artwork and the original musical score remain unchanged. Automated checks passed 102/102; physical V2.4 playtesting is pending.

## Mobile V2.3.1 (2027-01-01)

The browser adaptation modifies the presentation, input handling, lifecycle and save feedback of the original browser game. Original story, procedural sound source, asset files, core combat rules and region order are retained.

- V1: English title screen, mobile UI, original input mappings and browser lifecycle handling.
- V2: Verified storage-write feedback and save restoration safeguards, without changing living boss combat.
- V2.1: Verified reset feedback.
- V2.2: Optional fullscreen, landscape behavior, safe-area layout, and presentation-only adaptive camera.
- V2.3: Touch icons and visual feedback for existing rewards and original region transitions.
- V2.3.1: Corrected the Blade icon mapping. No new gameplay mechanic or audio asset.

The software modifications are released under AGPL-3.0-only. See LICENSING.md for independent asset and narrative licensing.
