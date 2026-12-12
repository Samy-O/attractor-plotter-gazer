import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SYSTEMS, EQUATIONS} from '../../js/systems.js';

test('every system shows its equations: dx/dt, dy/dt, dz/dt, using each parameter symbol', () => {
  assert.deepEqual(Object.keys(EQUATIONS).sort(), Object.keys(SYSTEMS).sort());
  for (const [key, s] of Object.entries(SYSTEMS)) {
    const eq = EQUATIONS[key];
    assert.deepEqual(eq.map(l => l.split(' = ')[0]), ['dx/dt', 'dy/dt', 'dz/dt'], key);
    const rhs = eq.map(l => l.split(' = ')[1]).join(' ');
    for (const p of s.params) {
      const sym = p.label.split(' ')[0];
      assert.ok(rhs.includes(sym), `${key}: no ${sym} in its equations`);
    }
    assert.doesNotMatch(rhs, /\d\.\d/, `${key}: values, not symbols`);   // formula only, no parameter values
  }
});
