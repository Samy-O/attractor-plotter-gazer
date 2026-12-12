import {test} from 'node:test';
import assert from 'node:assert/strict';
import {regularPolygon, lamOf, valOf, spokeOf, spokeVal, smoothZone} from '../../js/polygon.js';
import {SYSTEMS} from '../../js/systems.js';

const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

for (const N of [3, 4, 5, 6, 8]) {
  test(`${N}-gon: Wachspress weights`, () => {
    const g = regularPolygon(N);
    g.V.forEach((v, i) => {                                 // 1 at its own corner, 0 at the others
      const w = g.weights(v[0], v[1]);
      w.forEach((wi, j) => assert.ok(close(wi, i === j ? 1 : 0, 1e-6), `corner ${i}, weight ${j} = ${wi}`));
    });
    g.weights(g.cx, g.cy).forEach(w => assert.ok(close(w, 1 / N, 1e-9)));   // centre: 1/N each
    const r = mulberry(N);
    for (let k = 0; k < 200; k++) {                         // random inside points: sum to 1, reproduce the point
      const [x, y] = g.clampIn(g.cx + (r() - .5) * 2 * g.R, g.cy + (r() - .5) * 2 * g.R);
      const w = g.weights(x, y);
      assert.ok(close(w.reduce((a, b) => a + b, 0), 1));
      assert.ok(w.every(v => v >= 0));
      assert.ok(close(w.reduce((a, wi, i) => a + wi * g.V[i][0], 0), x, 1e-6));
      assert.ok(close(w.reduce((a, wi, i) => a + wi * g.V[i][1], 0), y, 1e-6));
    }
  });

  test(`${N}-gon: clampIn keeps inside points and moves outside ones onto the edge`, () => {
    const g = regularPolygon(N);
    assert.deepEqual(g.clampIn(g.cx, g.cy), [g.cx, g.cy]);
    const [x, y] = g.clampIn(g.cx, g.cy - 10 * g.R);        // far above: lands on the top corner
    assert.ok(close(x, g.V[0][0], 1e-6) && close(y, g.V[0][1], 1e-6));
    const q = g.clampIn(g.cx + 3 * g.R, g.cy + .1);
    assert.ok(g.inside(q[0] - 1e-9 * Math.sign(q[0] - g.cx), q[1]) || g.edgeA(q).some(a => Math.abs(a) < 1e-6));
  });
}

test('value <-> weight mapping: default at 1/N, ends at min and max, round trip', () => {
  for (const sys of Object.values(SYSTEMS)) for (const p of sys.params) {
    const N = Math.max(3, sys.params.length);
    assert.ok(close(lamOf(p, p.def, N), 1 / N), `${sys.name} ${p.k}`);
    assert.equal(valOf(p, 0, N), p.min);
    assert.equal(valOf(p, 1, N), p.max);
    assert.ok(Math.abs(valOf(p, 1 / N, N) - p.def) <= p.step / 2 + 1e-9, `${sys.name} ${p.k}`);
    for (const l of [.05, .2, .5, .8]) assert.ok(Math.abs(lamOf(p, valOf(p, l, N), N) - l) < .02, `${sys.name} ${p.k} at ${l}`);
    assert.equal(spokeOf(p, p.min), 0); assert.ok(close(spokeOf(p, p.def), .5)); assert.equal(spokeOf(p, p.max), 1);
    // spokeVal (the square's mapping) undoes spokeOf
    assert.equal(spokeVal(p, 0), p.min); assert.equal(spokeVal(p, 1), p.max);
    assert.ok(Math.abs(spokeVal(p, .5) - p.def) <= p.step / 2 + 1e-9, `${sys.name} ${p.k}`);
    for (const t of [.05, .3, .7, .95]) assert.ok(Math.abs(spokeOf(p, spokeVal(p, t)) - t) < .02, `${sys.name} ${p.k} at ${t}`);
  }
});

test('smoothZone keeps one region, drops islands and fills holes', () => {
  const nx = 20, ny = 20, L = new Float32Array(nx * ny).fill(0);
  const set = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) L[y * nx + x] = v; };
  set(4, 4, 13, 13, 1);      // the main zone
  set(8, 8, 9, 9, 0);        // a hole inside it
  set(17, 1, 18, 2, 1);      // a small island elsewhere
  const z = smoothZone(L, nx, ny, .5), at = (x, y) => z[y * nx + x];
  assert.ok(at(8, 8) > .5, 'hole filled');
  assert.ok(at(17, 1) < .5, 'island dropped');
  assert.ok(at(6, 10) > .5 && at(1, 18) < .5, 'zone kept, outside stays out');
});

test('smoothZone fills uncomputed nodes (NaN) from their nearest neighbours', () => {
  const nx = 10, ny = 10, L = new Float32Array(nx * ny).fill(NaN);
  for (let y = 2; y < 8; y++) for (let x = 2; x < 8; x++) L[y * nx + x] = x < 5 ? 1 : 0;
  const z = smoothZone(L, nx, ny, .5);
  assert.ok(z[5 * nx + 0] > .5 && z[5 * nx + 9] < .5);
});

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
