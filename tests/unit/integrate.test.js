import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SYSTEMS} from '../../js/systems.js';
import {integrate, lyapunov, mulberry32, boxDimension, funMeasure} from '../../js/integrate.js';

const defaults = sys => Object.fromEntries(sys.params.map(p => [p.k, p.def]));

test('every system integrates at its defaults without diverging', () => {
  for (const [key, sys] of Object.entries(SYSTEMS)) {
    const T = integrate(sys, defaults(sys), 0, 5000, sys.dt, sys.skip);
    assert.equal(T.diverged, -1, key);
    assert.equal(T.n, 5000, key);
    assert.ok(T.R > 0 && Number.isFinite(T.R), key);
  }
});

test('integration is deterministic, and the seed changes the start', () => {
  const sys = SYSTEMS.lorenz, P = defaults(sys);
  const a = integrate(sys, P, 7, 1000, sys.dt, 0), b = integrate(sys, P, 7, 1000, sys.dt, 0), c = integrate(sys, P, 8, 1000, sys.dt, 0);
  assert.deepEqual(a.pts, b.pts);
  assert.notDeepEqual(a.pts, c.pts);
});

test('a diverging system is detected', () => {
  const sys = SYSTEMS.rossler;   // the top corner of its triangle: a at its maximum, b and c at their minimum
  const T = integrate(sys, {a: .4, b: .05, c: 2}, 0, 20000, sys.dt, 0);
  assert.ok(T.diverged >= 0);
});

test('mulberry32 is seeded and stays in [0, 1)', () => {
  const r1 = mulberry32(42), r2 = mulberry32(42);
  for (let i = 0; i < 1000; i++) { const v = r1(); assert.equal(v, r2()); assert.ok(v >= 0 && v < 1); }
});

test('Lyapunov exponents match known values', () => {
  // published values: Lorenz (10, 28, 8/3) ≈ 0.906, Rössler (0.2, 0.2, 5.7) ≈ 0.071
  const L = lyapunov(SYSTEMS.lorenz, {sigma: 10, rho: 28, beta: 8 / 3});
  assert.ok(L > .75 && L < 1.05, `Lorenz λ = ${L}`);
  const R = lyapunov(SYSTEMS.rossler, {a: .2, b: .2, c: 5.7});
  assert.ok(R > .03 && R < .11, `Rössler λ = ${R}`);
});

test('Lyapunov: a stable spiral is negative, a periodic loop about zero, divergence is -1', () => {
  assert.ok(lyapunov(SYSTEMS.lorenz, {sigma: 10, rho: 15, beta: 8 / 3}) < -.05);       // ρ below the Hopf value: spirals into a point
  assert.ok(Math.abs(lyapunov(SYSTEMS.rossler, {a: .2, b: .2, c: 2.5})) < .02);         // period-1 loop
  assert.equal(lyapunov(SYSTEMS.rossler, {a: .4, b: .05, c: 2}), -1);
});

test('box-counting dimension: about 1 for a loop, near 2 for the Lorenz attractor, -1 when the path diverges', () => {
  const circle = {x0: [1, 0, 0], dt: .01, steps: 20000, skip: 0, f(s, P, o) { o[0] = -s[1]; o[1] = s[0]; o[2] = 0; }};
  const D1 = boxDimension(circle, {});
  assert.ok(Math.abs(D1 - 1) < .15, `circle D = ${D1}`);
  const DL = boxDimension(SYSTEMS.lorenz, {sigma: 10, rho: 28, beta: 8 / 3});
  assert.ok(DL > 1.5 && DL < 2.3, `Lorenz D = ${DL}`);
  assert.equal(boxDimension(SYSTEMS.rossler, {a: .4, b: .05, c: 2}), -1);
});

test('funMeasure uses the dimension for funDim systems and the Lyapunov exponent otherwise', () => {
  const P = {a: .2, b: .2, c: 5.7};
  assert.equal(funMeasure(SYSTEMS.rossler, P), lyapunov(SYSTEMS.rossler, P));
  const A = {}; SYSTEMS.aizawa.params.forEach(p => A[p.k] = p.def);
  assert.equal(funMeasure(SYSTEMS.aizawa, A), boxDimension(SYSTEMS.aizawa, A));
});
