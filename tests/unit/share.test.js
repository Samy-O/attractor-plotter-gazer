import test from 'node:test';
import assert from 'node:assert/strict';
import {readLink, writeLink} from '../../js/share.js';
import {SYSTEMS} from '../../js/systems.js';

globalThis.window ??= globalThis;   // state.js asks the window for the reduced-motion setting
const {state} = await import('../../js/state.js');

/* The state as setSystem leaves it */
const at = (key, over = {}) => {
  const s = SYSTEMS[key];
  return {...structuredClone(state), system: key, P: Object.fromEntries(s.params.map(p => [p.k, p.def])), labelKeys: s.params.slice(0, 3).map(p => p.k),
    steps: s.steps, dt: s.dt, skip: s.skip, ...s.view, ...over};
};
const opened = (s, autoRot = true) => { const r = readLink('#' + writeLink(s, autoRot)); return {...r, state: {...structuredClone(state), ...r.settings}}; };

test('every system comes back as it was, and its values are inside the slider ranges', () => {
  for (const k of Object.keys(SYSTEMS)) assert.deepEqual(opened(at(k)).state, at(k));
});

test('every setting is in the link, with all its digits', () => {
  const s = at('aizawa', {P: {a: .9512345678901234, b: .71, c: .61, d: 3.55, e: .26, f: .105}, labelKeys: ['b', 'f'], steps: 33000, dt: .0071, skip: 150, seed: 42, spin: -12.345678901234567, tilt: -99.5, roll: 7.25, persp: .35,
    orient: 'portrait', margin: 7, pen: .7, tol: .11, speed: 55, speedUp: 200, lift: .4, labelOn: true, labelPos: 'top-right', labelFont: 'hand', labelSize: 6, part: true, partN: 5000, partShape: 'sphere', partSpeed: 2, partTrail: .3,
    stars: true, flow: true, flowSpeed: 33, flowT: 12.75, shimmer: true, shimSpeed: 1.5, shimT: 3.125, starStep: 47.5, starSize: 3.3, starSeed: 5, lineColor: '#010203', bgColor: '#fbf7ef', bgSvg: true, mode: 'plot', gazeZoom: 2.2, rotSpeed: -20, paramView: 'sliders'});
  const r = opened(s, false);
  assert.deepEqual(r.state, s);
  assert.equal(r.autoRot, false);
  // a setting added to the state must be added to the link, and to this test
  assert.deepEqual(Object.keys(state).filter(k => JSON.stringify(s[k]) === JSON.stringify(state[k])), ['paper'], 'only A4 is offered, so it cannot differ');
});

test('a link leaves auto-rotation to the reader, unless it was off', () => {
  assert.equal(opened(at('lorenz'), true).autoRot, null);
  assert.equal(opened(at('lorenz', {labelKeys: []})).state.labelKeys.length, 0, 'no parameter ticked');
});

test('old links keep their meaning', () => {   // never change these: such links are out there
  const {settings: s} = readLink('#system=rossler&p_a=0.2&p_b=0.2&p_c=9&steps=30000&dt=0.02&skip=500&spin=10&tilt=-55&roll=0&stars=1&mode=plot');
  assert.deepEqual([s.system, s.P, s.steps, s.dt, s.spin, s.seed, s.starStep, s.starSize, s.starSeed, s.lineColor, s.bgColor, s.orient, s.margin, s.pen, s.tol, s.rotSpeed, s.mode],
    ['rossler', {a: .2, b: .2, c: 9}, 30000, .02, 10, 0, 20, 2, 1, '#a8dcff', '#0e1114', 'landscape', 15, .3, .05, 14, 'plot']);
});

test('what is not valid in a link is dropped', () => {
  for (const t of ['', '#', '#controls', '#system=nope&p_a=1', '#system=__proto__', '#system=constructor', '#p_a=1']) assert.equal(readLink(t), null, t);
  const {settings: s} = readLink('#system=lorenz&p_sigma=abc&p_rho=1e9&p_beta=&p_x=1&steps=1e99&dt=0&lineColor=url(x)&orient=up&paper=A0&labelKeys=rho,evil,__proto__&stars=yes&evil=1&__proto__=1');
  assert.deepEqual([s.P, s.steps, s.dt, s.lineColor, s.orient, s.paper, s.labelKeys, s.stars, s.evil], [{sigma: 10, rho: 60, beta: 2.667}, 400000, .0005, '#a8dcff', 'landscape', 'A4', ['rho'], false, undefined]);
});
