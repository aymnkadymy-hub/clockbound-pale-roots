// The bosses' ladder of forms (owner, 2026-10-15: "give the bosses more and more phases; make them immune while they
// change; a stronger look for every phase"). The region scene lays it over every boss's own fight in the story regions
// (the Godot parity scenes never see it):
//   - health is raised once, and thresholds of health start each form: six forms for the first two bosses, seven for
//     the Mother Weaver and the Last Clockmaker, eight for the Shattered Vessel;
//   - a boss's own phase change (the Bell-Knight's scream, a tear, the Vessel's shatter) is one of the steps: it keeps
//     its own moves and message, and the ladder makes sure nothing hurts it until it is through;
//   - at the ladder's own steps the boss is immune from the blow that crosses the line: it finishes the move it is in
//     (never cut short: the change waits for its blow to land, PENDING_MAX at most unless it is still mid-attack, and
//     PENDING_HARD in all), then stands in light for TRANSFORM_SECONDS while it changes, and comes back in a stronger
//     form (web/render/game_renderer.js draws each form, svg/src/boss_forms.js);
//   - since 2026-10-15 (owner: "they cancel their attacks; a change gives the player a free hand; the immunity ends
//     before the change does"): a change is no rest. As it begins (the ladder's or its own) light gathers round it for
//     BURST.gather and bursts: within BURST.radius the Shard is struck (a guard blocks the blow, a dodge passes through
//     it) and thrown clear. When the change ends it rises still immune for RISE_SECONDS and at once begins an attack
//     (its riseAttack, behind its own tell). Its own phase change (scream, tear, shatter) also waits for the blow it is
//     in; and a perfect block's stagger (DEFLECT) comes when the attack it blocked has run its course, never mid-way;
//   - every form runs the boss a little faster between its blows (walks, strikes, rests), never through a tell: a
//     tell keeps its own length, so it stays as readable in the last form as in the first;
//   - from the third form a volley in the boss's theme joins its moves, always after a VOLLEY_TELL glow; in the last
//     form it comes twice, the second wave filling the gaps of the first;
//   - a boss may also change its own fields form by form (`traits`): the Bell-Knight slams twice, then three times.
// Every number lives here and can be turned.
export const TRANSFORM_SECONDS = 1.4, VOLLEY_TELL = 0.6, PENDING_MAX = 2.5, PENDING_HARD = 6, PULSE_GAP = 0.45, RISE_SECONDS = 0.5;
/** The burst as a change begins: the gather before it (s), its reach across and up or down (px), its blow, how hard it
 *  throws the Shard clear. */
export const BURST = { gather: 0.45, radius: 150, height: 170, damage: 1, push: 430, lift: -280 };
export const LADDER = {
  // forms raised again on 2026-10-15 (owner: "more phases, more health"): six, six, seven, seven and eight. Health is
  // counted in the Shard's blows, now at half strength: about 80 for the knight, Valerian and the Mother Weaver, 90 for
  // the Clockmaker, 102 for the Vessel (they took 35, 36, 36, 45 and 80 the day before); the Vessel's factor was set
  // by the bench: at 1 its expert never won, at 0.85 it wins sometimes
  bellknight: { health: 2, forms: [0.85, 0.7, 0.5, 0.35, 0.17], own: [0.5], haste: 0.08, volley: 'toll', calm: ['approach'],
    traits: { 1: { cleanParry: true }, 2: { parryLead: 0.22 }, 4: { comboSlams: 1, parryLead: 0.19 }, 6: { comboSlams: 2, parryLead: 0.16 } } }, // slams in a row
  valerian: { health: 1.75, forms: [0.85, 0.7, 0.5, 0.35, 0.17], own: [0.5], haste: 0.08, volley: 'shards', calm: ['playing', 'crawl', 'rest'] },
  motherweaver: { health: 1.75, forms: [0.86, 0.72, 0.5, 0.37, 0.24, 0.12], own: [0.5], haste: 0.07, volley: 'silkrain', calm: ['crawl', 'rest', 'recover', 'roost'] },
  clockmaker: { health: 1.5, forms: [0.86, 0.72, 0.5, 0.37, 0.24, 0.12], own: [0.5], haste: 0.07, volley: 'gears', calm: ['rest', 'recover'], burst: 230 }, // his dial alone is 142 px across: the burst reaches beyond it
  vessel: { health: 0.85, forms: [0.9, 0.78, 2 / 3, 0.5, 1 / 3, 0.2, 0.1], own: [2 / 3, 1 / 3], haste: 0.03, volley: 'waves', calm: [] },
};
/** A perfect block of its blow staggers it: the Shard's guard, raised in the last instant, makes the opening its blade
 *  no longer can (owner, 2026-10-15: their blow cancels the Shard's swing, never the reverse). Which of its states land
 *  a blow, how near the Shard must stand, and what the stagger is. */
export const DEFLECT = {
  bellknight: { states: ['slam'], reach: 140, open: (b) => b._setState('stunned', Math.max(0.8, b.state === 'stuck' ? b._stateRemaining : 0)) }, // never shorter than the bell's own stuck time
  valerian: { states: ['slash', 'lunge'], reach: 130, open: (b) => { b.body.vx = 0; b._setState('rest', 1.1); } },
  motherweaver: { states: ['bite', 'lunge'], reach: 150, open: (b) => { b.body.vx = 0; b._setState('recover', 0.9); } },
  clockmaker: { states: ['sweep'], reach: 220, open: (b) => { b.open = Math.max(b.open, 1.2); } },
  vessel: { active: true, reach: 100, open: (b) => { b._abort(); b.mode = 'stagger'; b._modeRemaining = 0.9; } },
};
/** The boss's own phase change: nothing hurts it while it is in one. */
const TRANSITION = new Set(['scream', 'tear', 'shatter']);
/** The states in which a boss is busy waking, changing or dying: no volley starts then. */
const QUIET = new Set(['fused', 'intro', 'tear', 'scream', 'dying', 'dead', 'hanging', 'silent', 'dormant', 'shatter', 'stagger', 'drop']);

/** A unit test of a boss's own moves can switch the ladder off (each test file runs in its own process). */
export const LADDER_SWITCH = { on: true };

/** Seconds between volleys in form n of a ladder of `max` forms. */
export function volleyEvery(n, max) { return n >= max ? 4.75 : Math.max(5, 7 - (n - 3) * 0.75); }

function freshForm(cfg) { return { n: 1, max: cfg.forms.length + 1, pending: 0, waited: 0, ownWait: 0, inOwn: false, transforming: 0, t: 0, burst: 0, rise: 0, haste: 1, volley: volleyEvery(3, cfg.forms.length + 1), flare: 0, pulse: 0, volleys: 0, cfg }; }

function getter(o, name) { for (let p = Object.getPrototypeOf(o); p; p = Object.getPrototypeOf(p)) { const d = Object.getOwnPropertyDescriptor(p, name); if (d?.get) return d.get; } return null; }

/** Lay the ladder over a boss of a story region. `scene` gives the projectiles, the HUD and the Shard. */
export function installLadder(scene, b) {
  const cfg = LADDER[b.type]; if (!cfg || !LADDER_SWITCH.on) return;
  b.healthMax = Math.round(b.healthMax * cfg.health); b.health = b.healthMax;
  b.form = freshForm(cfg);
  b.superArmor = true; // a blow never stops what it started (owner, 2026-10-15)
  // the perfect block that staggers it (DEFLECT)
  const deflect = DEFLECT[b.type];
  if (deflect && scene.player?.on) scene.player.on('blocked', (perfect) => {
    if (!perfect || !b.active || b.health <= 0 || b.form.transforming > 0) return;
    const striking = deflect.active ? b.attackPhase === 'active' : deflect.states.includes(b.state);
    if (!striking || Math.abs(scene.player.x - b.x) > deflect.reach) return;
    // the spark now; the stagger once what it began has run its course (step below): a string of blows is never cut
    b._staggerDue = true; b.emit('effect', 'parry', [b.x, b.y - 30], 0); b.emit('deflect_due');
  });
  const traits = cfg.traits ?? {}, orig = {};
  for (const set of Object.values(traits)) for (const k of Object.keys(set)) orig[k] ??= b[k];
  const wear = (n) => { Object.assign(b, orig); for (let m = 1; m <= n; m++) Object.assign(b, traits[m] ?? {}); };
  wear(1);
  const inTransition = () => TRANSITION.has(b.state) || TRANSITION.has(b.mode);
  const inTell = () => /_wind(up)?$/.test(b.state ?? '') || b.tell > 0;
  const calm = () => b.type === 'vessel' ? b.mode === 'fight' && !b._plan && b.isOnFloor?.() !== false : cfg.calm.includes(b.state);
  // A new Weaver low pause/throw recovery is a safe ladder transition,
  // but not a new eligibility window for a simultaneous volley.
  const settlesForChange=()=>calm()||(b.type==='motherweaver'&&['linger','brood_recover'].includes(b.state));
  const busy = () => QUIET.has(b.state) || QUIET.has(b.mode) || !b.active || b.health <= 0;
  /** Nothing hurts it while it changes, from the blow that crosses a line until it stands in its new form. */
  const midAttack = () => !!b.attacking;
  const immune = () => b.form.pending > 0 || b.form.transforming > 0 || b.form.rise > 0 || !!b._phaseDue || inTransition();
  b.formImmune = immune;

  const vulnerable = getter(b, 'vulnerable');
  if (vulnerable) Object.defineProperty(b, 'vulnerable', { configurable: true, get: () => !immune() && vulnerable.call(b) });

  // hits: none while it changes; a landed hit may cross a line
  const receive = b.receiveHit.bind(b);
  b.receiveHit = (damage, source, kind) => {
    if (b.active && b.health > 0 && immune()) { b.emit('effect', 'form_immune', [b.x, b.y - 20], 0); b.emit('form_immune'); return false; }
    const took = receive(damage, source, kind);
    if (took && b.health > 0) climb();
    return took;
  };
  function climb() {
    // one blow brings one change, even past several lines at once (a blow that big can only come from a test or a
    // cheat): its own change if one of the lines is its own, the ladder's otherwise
    const f = b.form, frac = b.health / b.healthMax;
    let own = false, crossed = 0;
    while (f.n < f.max && frac <= cfg.forms[f.n - 1] + 1e-9) { own ||= cfg.own.some((t) => Math.abs(t - cfg.forms[f.n - 1]) < 1e-6); f.n++; crossed++; }
    if (!crossed) return;
    f.haste = 1 + cfg.haste * (f.n - 1); f.volley = volleyEvery(f.n, f.max); f.flare = 0; f.pulse = 0; wear(f.n);
    if (own) { f.pending = 0; f.ownWait = b._phaseDue || inTransition() ? 1 : 0; } // its own change: immune while it is due, while it runs, and through its rise
    else { f.pending = PENDING_MAX; f.waited = 0; } // the ladder's change: it finishes its move, then changes
    b.emit('form', f.n);
  }
  function begin() {
    const f = b.form; f.pending = 0; f.waited = 0; f.transforming = TRANSFORM_SECONDS; f.t = 0; f.burst = BURST.gather;
    if (typeof b._abort === 'function') b._abort(); // nothing begun is left: it waited for its blow to land
    if (b.body) { b.body.vx = 0; b.body.vy = 0; }
    b.emit('effect', 'form_gather', [b.x, b.y - 10], 0);
    const last = f.n === f.max, key = last ? 'boss.form.last' : f.n === 2 ? 'boss.form.first' : f.n === f.max - 1 ? 'boss.form.near' : 'boss.form.mid';
    scene.hud?.showMessage(key, 4);
    b.emit('form_change', f.n);
  }

  // time: the change holds it still; between its blows it runs a little faster every form; the volley layer beside
  const step = b.step.bind(b);
  b.step = (dt) => {
    const f = b.form;
    // a perfect block's stagger, once the attack it blocked has run its course
    if (b._staggerDue && !midAttack() && !(f.transforming > 0)) { b._staggerDue = false; if (b.health > 0 && b.active) { deflect.open(b); b.emit('deflected'); } }
    if (f.burst > 0) { f.burst = Math.max(0, f.burst - dt); if (f.burst === 0) blast(); }
    if (f.transforming > 0) {
      f.transforming = Math.max(0, f.transforming - dt); f.t += dt;
      if (f.transforming === 0) rise();
      return;
    }
    if (f.rise > 0) f.rise = Math.max(0, f.rise - dt);
    // its own change: the gather and the burst as it starts, the rise as it ends
    const own = inTransition();
    if (own && !f.inOwn) { f.burst = BURST.gather; b.emit('effect', 'form_gather', [b.x, b.y - 10], 0); }
    if (!own && f.inOwn) rise();
    f.inOwn = own; f.ownWait = b._phaseDue || own ? 1 : 0;
    if (f.pending > 0) {
      // the ladder's change: when it rests between blows, or once PENDING_MAX has passed and its blow has landed
      f.pending = Math.max(1e-3, f.pending - dt); f.waited += dt;
      if (((settlesForChange() || f.waited >= PENDING_MAX) && !midAttack()) || f.waited >= PENDING_HARD) { begin(); return; }
    }
    if (f.n >= 3 && !(f.pending > 0) && !b._phaseDue && !own && !busy()) {
      if (f.pulse > 0) { f.pulse -= dt; if (f.pulse <= 0) { f.pulse = 0; volley(true); } }
      if (f.flare > 0) { f.flare -= dt; if (f.flare <= 0) { f.flare = 0; volley(false); if (f.n >= f.max) f.pulse = PULSE_GAP; } }
      else if (!f.pulse) { f.volley -= dt; if (f.volley <= 0 && calm()) { f.flare = VOLLEY_TELL; b.emit('effect', 'form_flare', [b.x, b.y - 30], 0); b.emit('volley_tell'); if (!f.volleys++) scene.hud?.showMessage('boss.volley', 4); } }
    }
    step(inTell() || inTransition() ? dt : dt * f.haste); // a tell and its own change keep their length
  };
  /** The burst as a change begins: within reach the Shard takes a blow (its guard and its dodges answer it as any other)
   *  and is thrown clear, unless it dodged through. */
  function blast() {
    const p = scene.player;
    b.emit('effect', 'form_burst', [b.x, b.y - 10], 0); b.emit('form_burst');
    if (!p || p.health <= 0 || Math.abs(p.x - b.x) > (cfg.burst ?? BURST.radius) || Math.abs(p.y - b.y) > BURST.height) return;
    const dodged = p._dodgeRemaining > 0, dir = p.x >= b.x ? 1 : -1;
    p.receiveDamage(BURST.damage, [b.x, b.y]);
    if (!dodged && p.health > 0) { p.body.vx = dir * BURST.push; p.body.vy = Math.min(p.body.vy, BURST.lift); }
  }
  /** It stands in its new form: immune a moment longer, and its first move is an attack (behind its own tell). */
  function rise() {
    const f = b.form; f.rise = RISE_SECONDS;
    b.emit('effect', 'form_rise', [b.x, b.y - 10], 0); b.emit('formed', f.n);
    b.riseAttack?.();
  }
  function volley(second) {
    const f = b.form, p = scene.player; f.volley = volleyEvery(f.n, f.max);
    if (!p || p.health <= 0) return;
    const shot = (q) => scene.projectiles.push({ ...q, damage: 1, owner: b, volley: true });
    const floor = b.floorTop ?? (b.y + 60), off = second ? 0.5 : 0; // the second wave fills the gaps of the first
    if (cfg.volley === 'toll' && b.shockwaves) for (const dir of [-1, 1]) b.shockwaves.push({ x: b.x + dir * 44, dir, speed: b.waveSpeed ?? 360, life: 1.8, hit: false, volley: true });
    else if (cfg.volley === 'shards') { const base = Math.atan2(p.y - 10 - (b.y - 50), p.x - b.x); for (const k of [-2, -1, 0, 1, 2]) shot({ kind: 'shard', x: b.x, y: b.y - 50, vx: Math.cos(base + (k + off) * 0.16) * 300, vy: Math.sin(base + (k + off) * 0.16) * 300, gravity: 0, life: 2.2, radius: 8 }); }
    else if (cfg.volley === 'silkrain') { const top = Math.max(floor - 430, (b.roofY ?? -Infinity) + 30); for (const k of [-2, -1, 0, 1, 2]) shot({ kind: 'silk', x: p.x + (k + off) * 70, y: top, vx: 0, vy: 60, gravity: 700, life: 2.4, radius: 9, silkSeconds: 2.5 }); } // a shorter bind than her own silk's
    else if (cfg.volley === 'gears') for (const k of [-2, -1, 0, 1, 2]) shot({ kind: 'gear', x: p.x + (k + off) * 85, y: floor - 460, vx: 0, vy: 40, gravity: 1100, life: 2.5, radius: 14 });
    else if (cfg.volley === 'waves') for (const dir of [-1, 1]) shot({ kind: 'wave', x: b.x + dir * 30, y: b.y - 6, vx: dir * 380, vy: 0, gravity: 0, life: 1.8, radius: 16, charged: 1 });
    b.emit('volley', cfg.volley, second);
  }

  // what the renderer draws: the form, the change and the glow before a volley
  const pose = b.pose.bind(b);
  b.pose = () => {
    const q = pose(), f = b.form;
    q.form = f.n; q.formMax = f.max; q.formT = f.transforming > 0 ? Math.min(1, f.t / TRANSFORM_SECONDS) : 0;
    q.formPending = f.pending > 0 || f.ownWait > 0; q.flare = f.flare > 0 ? 1 - f.flare / VOLLEY_TELL : 0;
    q.formBurst = f.burst > 0 ? 1 - f.burst / BURST.gather : 0; q.formRise = f.rise > 0 ? f.rise / RISE_SECONDS : 0;
    return q;
  };

  // R puts the ladder back with the boss
  const reset = b.reset.bind(b);
  b.reset = () => { reset(); b.health = b.healthMax; b.form = freshForm(cfg); b._staggerDue = false; wear(1); };
}
