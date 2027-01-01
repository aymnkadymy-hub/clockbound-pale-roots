// Phases for the regular enemies of the story regions (owner, 2026-10-15: "add more phases ... for all monsters and
// enemies"). Two lines of health start a stronger form: the enemy glows while it changes, and nothing hurts it then;
// it comes back hotter in colour and quicker between its blows (never through a tell: a tell keeps its length).
// It does not stop to change (owner, the same day: "they cancel their attacks; a change gives the player a free hand";
// the audit found husks, moths, hounds and weavers frozen mid-blow by the change): it goes on with what it was doing,
// its blow lands, and only its glow tells of the change. No words on the screen. The mites burst at one blow and have
// no forms. The bosses have their own, longer ladder (web/game/boss_ladder.js). Every number lives here.
export const ENEMY_FORMS = { lines: [2 / 3, 1 / 3], change: 0.7, haste: 0.15 };
/** The states in which an enemy gathers a blow: run at their own speed in every form. */
const TELLS = new Set(['windup', 'wind', 'aim', 'thrust_wind', 'bite_wind', 'flutter', 'crack', 'quiver', 'alert', 'screech', 'turning']);
/** A unit test of an enemy's own moves can switch the forms off (each test file runs in its own process). */
export const ENEMY_FORMS_SWITCH = { on: true };

const fresh = () => ({ n: 1, max: ENEMY_FORMS.lines.length + 1, change: 0, t: 0 });

export function installEnemyForms(e) {
  if (!ENEMY_FORMS_SWITCH.on || e.type === 'mite' || e.form) return e;
  e.form = fresh();
  const at = () => [e.body.cx, e.body.cy - 10];
  const receive = e.receiveHit.bind(e);
  e.receiveHit = (damage, source, kind) => {
    if (e.form.change > 0 && e.health > 0) { e.emit('effect', 'form_immune', at(), 0); return false; } // it is changing
    const took = receive(damage, source, kind);
    if (took !== false && e.health > 0) {
      const F = e.form, frac = e.health / e.healthMax; let crossed = false;
      while (F.n < F.max && frac <= ENEMY_FORMS.lines[F.n - 1] + 1e-9) { F.n++; crossed = true; }
      if (crossed) { F.change = ENEMY_FORMS.change; F.t = 0; e.emit('effect', 'form_gather', at(), 0); e.emit('form', F.n); }
    }
    return took;
  };
  const step = e.step.bind(e);
  e.step = (dt) => {
    const F = e.form;
    if (F.change > 0) { // it glows and nothing hurts it, but it does not stop: whatever it began goes on
      F.change = Math.max(0, F.change - dt); F.t += dt;
      if (F.change === 0) e.emit('effect', 'form_rise', at(), 0);
    }
    step(TELLS.has(e.state) ? dt : dt * (1 + ENEMY_FORMS.haste * (F.n - 1)));
  };
  if (typeof e.resetEnemy === 'function') { const reset = e.resetEnemy.bind(e); e.resetEnemy = () => { reset(); e.form = fresh(); }; }
  return e;
}
