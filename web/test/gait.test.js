// The owner saw the Shard's feet move wrongly when walking. Measured cause: the feet were dragged
// across the floor (277 px/s while "planted" at a run speed of 280), lifted while they should
// push, and the knees bent backward. These limits hold the fix for every rig (svg/src/gait.js),
// and the old leg formula is run through the same measure to prove the test can see the fault.
import { test } from 'node:test';
import { measure, RIGS } from '../tools/gait_check.js';
import { polyline } from '../../svg/src/hero.js';
import { Checks } from './harness.js';

/** The leg code every rig used before the fix: a sine of +-8 px, max(sin) lift, fixed knees. */
function oldLegs(p) {
  const stride = p.stride ?? 0;
  const backFoot = [-7 - stride * 8, 25 - Math.max(stride, 0) * 7], frontFoot = [6 + stride * 8, 25 - Math.max(-stride, 0) * 7];
  return { legBack: polyline([[-3, 7], [-5 + stride * 2, 16], backFoot], '#000', 6), legFront: polyline([[4, 7], [6 - stride * 2, 15], frontFoot], '#000', 6) };
}

const ok = (m, walk) => m.slide < (walk ? 8 : 10) && m.pushLift < 0.15 && m.hover < 0.05 && m.reverse === 0 && m.stretch < 1 && m.cadence > (walk ? 4 : 8) && m.cadence < (walk ? 8 : 13);

test('The Shard walks and runs without skating', () => {
  const c = new Checks('Gait');
  const check = (good, d) => c.check(good, d);
  for (const [name, fn] of Object.entries(RIGS)) for (const walk of [false, true]) {
    const m = measure(fn, { walk, seconds: 2 });
    check(ok(m, walk), `${name} ${walk ? 'walk' : 'run'}: planted feet slide ${m.slide.toFixed(1)} px/s, lift while pushing ${(m.pushLift * 100).toFixed(0)}%, no foot down ${(m.hover * 100).toFixed(0)}%, knees backward ${(m.reverse * 100).toFixed(0)}%, legs stretch ${m.stretch.toFixed(1)}%, ${m.cadence.toFixed(1)} steps/s`);
  }
  // the same measure on the old leg code: it must fail, or the checks above prove nothing
  const old = measure(oldLegs, { walk: false, seconds: 2 });
  check(!ok(old, false) && old.slide > 100 && old.reverse > 0.2, `The old leg code fails the same measure (slide ${old.slide.toFixed(0)} px/s, knees backward ${(old.reverse * 100).toFixed(0)}%)`);
  c.finish();
});
