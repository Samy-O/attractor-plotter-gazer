// Fonts, geometry, colours and SVG export.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FONTS, handXform} from '../../js/font.js';
import {SYSTEMS, TAGS} from '../../js/systems.js';
import {viewMatrix, rdp, starRays, wrap180} from '../../js/geometry.js';
import {mixHex, hexRgb, hexToHsv, hsvToHex, parseHex} from '../../js/color.js';
import {buildSvg} from '../../js/svg.js';

test('every character a label can print has a glyph in every font', () => {
  const chars = new Set('0123456789.-=  ');
  for (const sys of Object.values(SYSTEMS)) {
    for (const c of sys.name.toUpperCase()) chars.add(c);
    for (const p of sys.params) for (const c of (TAGS[p.k] || p.k.toUpperCase())) chars.add(c);
  }
  for (const [name, font] of Object.entries(FONTS)) for (const c of chars) assert.ok(font.g[c], `${name} font has no '${c}'`);
});

test('the hand font is deterministic and stays near the plain glyph', () => {
  const g = FONTS.plain.g.A, a = handXform('A', 3)(g.s[0]), b = handXform('A', 3)(g.s[0]);
  assert.deepEqual(a, b);
  for (const [x, y] of a) assert.ok(x > -2 && x < g.w + 4 && y > -2 && y < 10);
});

test('viewMatrix is a rotation (orthonormal, determinant 1)', () => {
  const M = viewMatrix(37, -61, 12), row = i => M.slice(i * 3, i * 3 + 3), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) assert.ok(Math.abs(dot(row(i), row(j)) - (i === j ? 1 : 0)) < 1e-12);
  const det = M[0] * (M[4] * M[8] - M[5] * M[7]) - M[1] * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * M[7] - M[4] * M[6]);
  assert.ok(Math.abs(det - 1) < 1e-12);
});

test('rdp: a straight line becomes its two ends, tolerance 0 keeps everything', () => {
  const n = 50, xy = new Float64Array(n * 2);
  for (let i = 0; i < n; i++) { xy[2 * i] = i; xy[2 * i + 1] = 2 * i; }
  assert.deepEqual([...rdp(xy, n, .01)], [0, 0, 49, 98]);
  assert.equal(rdp(xy, n, 0).length, n * 2);
});

test('starRays: dim stars are dots, bright ones get diagonals', () => {
  assert.equal(starRays(0, 0, 2, .1).length, 4);
  assert.equal(starRays(0, 0, 2, .5).length, 8);
  assert.equal(starRays(0, 0, 2, .9).length, 16);
});

test('wrap180 and colour mixing', () => {
  assert.equal(wrap180(190), -170); assert.equal(wrap180(-190), 170); assert.equal(wrap180(180), -180);
  assert.deepEqual(hexRgb('#a8dcff'), [168, 220, 255]);
  assert.equal(mixHex('#ffffff', '#000000', .5), '#808080');
  assert.equal(mixHex('#a8dcff', '#0e1114', 1), '#a8dcff');
});

test('HSV conversion: known colours and a round trip over many colours', () => {
  assert.deepEqual(hexToHsv('#ff0000'), [0, 1, 1]);
  assert.deepEqual(hexToHsv('#000000'), [0, 0, 0]);
  assert.equal(hsvToHex(120, 1, 1), '#00ff00');
  assert.equal(hsvToHex(240, 1, .5), '#000080');
  assert.equal(hsvToHex(0, 0, 1), '#ffffff');
  for (let i = 0; i < 4096; i += 7) {
    const hex = '#' + [i >> 8, (i >> 4) & 15, i & 15].map(c => (c * 17).toString(16).padStart(2, '0')).join('');
    assert.equal(hsvToHex(...hexToHsv(hex)), hex);
  }
});

test('parseHex accepts common spellings and rejects the rest', () => {
  assert.equal(parseHex('#A8DCFF'), '#a8dcff');
  assert.equal(parseHex(' a8dcff '), '#a8dcff');
  assert.equal(parseHex('#abc'), '#aabbcc');
  for (const bad of ['', '#ab', '#abcd', 'zzzzzz', '#a8dcff0']) assert.equal(parseHex(bad), null, bad);
});

test('buildSvg: page size in mm, one layer per pen, paths, optional paper layer', () => {
  const layers = [{id: 'layer1', label: '1', color: '#000', pen: .3, paths: [{xy: [0, 0, 10, 5, 20, 0], n: 3}, {xy: [1, 1], n: 1}]}];
  const svg = buildSvg({W: 297, H: 210, layers});
  assert.match(svg, /width="297mm" height="210mm" viewBox="0 0 297 210"/);
  assert.equal((svg.match(/<path /g) || []).length, 1, 'single-point paths are skipped');
  assert.match(svg, /d="M0,0 L10,5 L20,0"/);
  assert.doesNotMatch(svg, /id="paper"/);
  assert.match(buildSvg({W: 210, H: 297, layers, paper: {bgColor: '#fff', lineColor: '#000', pen: .5}}), /id="paper"/);
});
