// Valerian, the Cursed Maestro: the Blind Symphony, the Dissonance of Pain, the Crystal Chant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TheatreScene } from '../game/scene_theatre.js';
import { MetropolisScene } from '../game/scene_metropolis.js';
import { THEATRE } from '../game/data/theatre.js';
import { SCORE } from '../game/valerian.js';
import { assertValid } from '../../engine/validate.js';
import { solveReachability } from '../../engine/solver.js';
import { snapshot, restore, encode, decode } from '../game/save.js';
import { Checks, releaseInputs } from './harness.js';

const settle = (s, x, y, facing = 1) => { releaseInputs(s); s.player.setPosition(x, y); s.player.body.vx = 0; s.player.body.vy = 0; s.player.facing = facing; s.player.invulnerabilityRemaining = 0; s.player._hurtRemaining = 0; s.frames(3); };
const trigger = (s) => { settle(s, 560, 674, 1); for (let i = 0; i < 10 && s.boss.state !== 'playing'; i++) s.frames(1); };
const waitState = (b, s, state, max) => { for (let i = 0; i < max; i++) { if (b.state === state) return true; s.frames(1); } return false; };

test('Valerian and the Crystal Theatre', () => {
  const c = new Checks('Valerian');
  const check = (ok, d) => c.check(ok, d);
  check(assertValid(THEATRE).every((i) => i.severity !== 'error'), 'Theatre data validates');
  // Check the original terrain after Valerian's victory, when the new
  // combat seal is open. The glass gate is still locked until Chant.
  const wonScene=()=>{const s=new TheatreScene();s.boss.health=0;s.boss.state='dead';s.boss.body.enabled=false;return s;};
  const sealed = solveReachability(wonScene);
  check(sealed.reachable.has('Dais') && sealed.reachable.has('Apron') && !sealed.reachable.has('Wings'), 'The dais and the apron are reachable; the wings behind the glass wall are not');
  const open = solveReachability(() => { const s = wonScene(); s.solid('GlassWall').enabled = false; return s; });
  check(open.reachable.has('Wings'), 'With the glass wall gone the wings are reachable');
  { const w = new TheatreScene(); settle(w, 1990, 674, 1); w.input.press('move_right'); w.frames(90);
    check(w.player.x < 2025 - 14 + 0.01, 'The glass wall stops the Shard before the stage door'); }

  // --- phase 1: the score
  let s = new TheatreScene(); let b = s.boss, p = s.player;
  s.frames(5);
  check(b.type === 'valerian' && b.state === 'silent' && !b.active, 'Valerian sits silent at the organ until the Shard steps onto the stage');
  check(!b.receiveHit(1, [p.x, p.y]), 'He cannot be hurt before the symphony starts');
  const notes = []; b.on('organ', (pitch, beat) => notes.push([pitch, beat]));
  trigger(s);
  check(b.active && b.state === 'playing', 'Crossing the stage starts the Blind Symphony');
  s.frames(Math.round(b.beatLength / s.dt) + 1);
  check(b.spears.length === SCORE[0].length && notes.length === 1, `The first beat raises ${SCORE[0].length} silk spears and sounds a note`);
  check(b.spears.every((sp) => sp.x === b.lanes[sp.lane]), 'Spears rise in the lanes the score names');
  // a spear in lane 1 (x 630): telegraph first, then damage
  s = new TheatreScene(); b = s.boss; p = s.player;
  trigger(s); settle(s, b.lanes[1], 674, 1);
  for (let i = 0; i < 40 && !b.spears.some((sp) => sp.lane === 1); i++) s.frames(1);
  check(b.spears.some((sp) => sp.lane === 1) && p.health === 5, 'A spear telegraphs under the Shard without damage');
  s.frames(Math.round(0.33 / s.dt));
  check(p.health === 5, 'Still no damage during the telegraph');
  s.frames(Math.round(0.2 / s.dt));
  check(p.health === 4, 'Standing in the lane when it erupts costs one health');
  // jumping on the beat avoids the spear
  s = new TheatreScene(); b = s.boss; p = s.player;
  trigger(s); settle(s, b.lanes[1], 674, 1);
  for (let i = 0; i < 40 && !b.spears.some((sp) => sp.lane === 1); i++) s.frames(1);
  let jumped = false;
  for (let i = 0; i < 70; i++) { const sp = b.spears.find((q) => q.lane === 1); if (!jumped && sp && sp.t >= 0.2) { s.input.press('jump'); jumped = true; } s.frames(1); }
  s.input.release('jump');
  check(jumped && p.health === 5, 'Jumping as the silk bulges clears the eruption');
  check(SCORE.length === 8 && SCORE.every((lanes) => lanes.every((l) => l >= 0 && l < 6)), 'The score is an eight-beat loop over six lanes');
  // striking him at the organ
  s = new TheatreScene(); b = s.boss; p = s.player;
  trigger(s); settle(s, 1690, 634, 1);
  p.tryAttack(); s.frames(14);
  check(Math.abs(b.health - (b.healthMax - p.damageScale * p.bossBladeScale * p.valerianBladeScale)) < 1e-9, 'The blade reaches him at the organ');

  // --- phase 2: the organ breaks
  s = new TheatreScene(); b = s.boss; p = s.player;
  trigger(s); settle(s, 1690, 634, 1);
  let broke = false; b.on('organ_break', () => { broke = true; });
  b.health = 13; b.receiveHit(1, [p.x, p.y]);
  check(b.state === 'tear' && broke, 'Half health breaks the organ and he tears himself free');
  check(!b.receiveHit(1, [p.x, p.y]), 'No damage while he tears free');
  s.frames(Math.round(1.4 / s.dt) + 2);
  check(b.phase2 && ['crawl', 'slash_windup', 'lunge_windup'].includes(b.state) && b.body.hh === 30, `Phase 2: the torso crawls on its arms, and rising it strikes at once (${b.state})`);
  settle(s, 900, 674, 1);
  let moved = false; for (let i = 0; i < 300 && !(b.y > 660 && b.x < 1500); i++) { s.frames(1); moved = moved || Math.abs(b.body.vx) > 0; }
  check(moved && b.facing === -1 && b.y > 660, 'He crawls after the Shard and drops from the dais onto the stage');
  settle(s, b.x - 50, 674, 1); p.invulnerabilityRemaining = 5;
  check(waitState(b, s, 'slash_windup', 240), 'In reach he raises the brass pipe');
  b._attacks = 2;
  check(waitState(b, s, 'slash', 30) && waitState(b, s, 'rest', 40), 'He swings; every third attack leaves him resting');
  const before = b.health; p.tryAttack(); s.frames(12);
  check(Math.abs(b.health - (before - p.damageScale * p.bossBladeScale * p.valerianBladeScale)) < 1e-9, 'He is punished during the rest');
  // lunge
  s = new TheatreScene(); b = s.boss; p = s.player;
  trigger(s); b.health = 13; settle(s, 1690, 634, 1); b.receiveHit(1, [p.x, p.y]); s.frames(Math.round(1.4 / s.dt) + 2);
  settle(s, 900, 674, 1); for (let i = 0; i < 300 && !(b.y > 660 && b.x < 1500); i++) s.frames(1);
  settle(s, b.x - 300, 674, 1);
  check(waitState(b, s, 'lunge_windup', 200) && waitState(b, s, 'lunge', 40) && Math.abs(b.body.vx) === 520, 'From mid range he coils and lunges');
  p.invulnerabilityRemaining = 0; settle(s, b.x - 60, 674, 1);
  let hurt = false; for (let i = 0; i < 20; i++) { s.frames(1); hurt = hurt || p.health < 5; }
  check(hurt, 'A lunge that connects costs one health');

  // --- death, the echo and the chant
  s = new TheatreScene(); b = s.boss; p = s.player;
  trigger(s); settle(s, 1690, 634, 1);
  let defeated = false; b.on('defeated', () => { defeated = true; });
  b.health = 1; b.receiveHit(1, [p.x, p.y]);
  check(b.state === 'dying', 'The last hit frees his final echo');
  s.frames(Math.round(2 / s.dt) + 2);
  check(defeated && b.state === 'dead' && !!b.reward && !b.reward.collected, 'He rests; the echo waits on the stage');
  check(!p.abilities.chant && !p.tryChant(), 'No chant before the echo is taken');
  settle(s, b.reward.x, 674, 1); s.frames(2);
  check(b.reward.collected && p.abilities.chant, 'Taking the echo awakens the Crystal Chant');
  settle(s, 1950, 674, 1);
  check(p.tryChant() && s.projectiles.some((q) => q.kind === 'chant'), 'K sends a sound wave');
  check(!p.tryChant(), 'The chant has a cooldown');
  for (let i = 0; i < 30 && s.solid('GlassWall').enabled; i++) s.frames(1);
  check(!s.solid('GlassWall').enabled && !s.solid('GlassWall').visible, 'The wave shatters the glass wall');
  settle(s, 2400, 674, 1);
  check(s.interactWith(s.relay) && s.completed, 'The stage door opens once the maestro is gone');
  const code = encode(snapshot(s, { lang: 'en' }));
  const r = new TheatreScene(); restore(r, decode(code));
  check(r.boss.state === 'dead' && r.player.abilities.chant && Number.isFinite(r.boss.x), 'A save keeps the maestro defeated and the chant learned');

  // --- the chant hurts enemies at range (double from behind, like the blade)
  const m = new MetropolisScene(); for (const e of m.enemies) e.aiEnabled = false;
  const a = m.enemies.find((e) => e.type === 'aristocrat'); a.facing = -1; a._wantFacing = -1;
  m.player.abilities.chant = true; settle(m, a.x + 160, 758, -1);
  m.player.tryChant();
  const ah = a.health; for (let i = 0; i < 40 && a.health === ah; i++) m.frames(1);
  check(a.health === ah - 2, 'The chant strikes an aristocrat in the back from afar (double)');
  c.finish();
});
