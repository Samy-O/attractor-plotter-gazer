// The parameter polygon: tabs, values at the centre and corners, dragging, keyboard, sync with the sliders, fun zone.
import {test, expect, selectSystem, openPad, padLabels, sliderValue, padCorners, padPoint, dragKnobTo, shadedAt} from './helpers.js';

// Defaults and extremes per system, in the same order as the polygon's corners
const SYSTEMS = {
  lorenz:  { tab: 'Triangle', centre: ['σ 10.0', 'ρ 28.0', 'β 2.667'], top: ['σ 30.0', 'ρ 5.0', 'β 0.500'] },
  rossler: { tab: 'Triangle', centre: ['a 0.200', 'b 0.20', 'c 5.70'], top: ['a 0.400', 'b 0.05', 'c 2.00'] },
  aizawa:  { tab: 'Hexagon',  centre: ['a 0.95', 'b 0.70', 'c 0.60', 'd 3.50', 'e 0.25', 'f 0.100'], top: ['a 1.20', 'b 0.30', 'c 0.20', 'd 2.00', 'e 0.00', 'f 0.000'] },
  chen:    { tab: 'Triangle', centre: ['a 35.0', 'b 3.00', 'c 28.0'], top: ['a 45.0', 'b 1.00', 'c 15.0'] },
  dadras:  { tab: 'Pentagon', centre: ['a 3.00', 'b 2.70', 'c 1.70', 'd 2.00', 'e 9.0'], top: ['a 5.00', 'b 1.00', 'c 0.50', 'd 0.50', 'e 3.0'] },
  chenlee: { tab: 'Triangle', centre: ['a 5.0', 'b -10.0', 'c -3.80'], top: ['a 10.0', 'b -20.0', 'c -8.00'] },
  simone:  { tab: 'Triangle', centre: ['a 5.51', 'b 4.84', 'scale 2.50'], top: ['a 12.00', 'b 1.00', 'scale 0.50'] },
};

test('the polygon is the default tab and Sliders switches the view', async ({ page }) => {
  await expect(page.locator('#ptab_pad')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#paramPad')).toBeVisible();
  await expect(page.locator('#paramSliders')).toBeHidden();
  await page.locator('#ptab_sliders').click();
  await expect(page.locator('#ptab_sliders')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#paramPad')).toBeHidden();
  await expect(page.locator('#paramSliders')).toBeVisible();
  // arrow keys move between the tabs
  await page.locator('#ptab_sliders').press('ArrowRight');
  await expect(page.locator('#paramPad')).toBeVisible();
  await expect(page.locator('#ptab_pad')).toBeFocused();
});

test('the chosen view is kept when the system changes', async ({ page }) => {
  await page.locator('#ptab_sliders').click();
  await selectSystem(page, 'chen');
  await expect(page.locator('#paramSliders')).toBeVisible();
  await expect(page.locator('#paramPad')).toBeHidden();
});

test('systems with a single parameter have no tabs', async ({ page }) => {
  for (const k of ['thomas', 'halvorsen']) {
    await selectSystem(page, k);
    await expect(page.locator('.ptabs'), k).toHaveCount(0);
  }
});

test('rabfab: square with α across and γ up, edges at the extremes, Home at the defaults', async ({ page }) => {
  await selectSystem(page, 'rabfab');
  await expect(page.locator('#ptab_pad')).toHaveText('Square');
  await openPad(page);
  expect(await padLabels(page)).toEqual(['α 0.140', 'γ 0.100']);
  const pad = page.locator('.pad');
  for (let i = 0; i < 40; i++) await pad.press('Shift+ArrowUp');
  expect(await padLabels(page)).toEqual(['α 0.140', 'γ 1.000']);
  for (let i = 0; i < 40; i++) await pad.press('Shift+ArrowRight');
  expect(await padLabels(page)).toEqual(['α 1.200', 'γ 1.000']);
  expect(await sliderValue(page, 'alpha')).toBe('1.200');
  await pad.press('Home');
  expect(await padLabels(page)).toEqual(['α 0.140', 'γ 0.100']);
});

test('rabfab: dragging to the bottom left gives both minimums, and the point follows the sliders', async ({ page }) => {
  await selectSystem(page, 'rabfab');
  await openPad(page);
  await dragKnobTo(page, -40, 230);                     // beyond the bottom left corner: kept on it
  expect(await padLabels(page)).toEqual(['α 0.050', 'γ 0.010']);
  expect(await sliderValue(page, 'gamma')).toBe('0.010');
  await page.evaluate(() => { const r = document.getElementById('p_alpha'); r.value = '1.2'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(page.locator('.pad .knob')).toHaveAttribute('cx', '180');
  expect(await padLabels(page)).toEqual(['α 1.200', 'γ 0.010']);
});

for (const [key, exp] of Object.entries(SYSTEMS)) {
  test(`${key}: ${exp.tab.toLowerCase()} centre, top corner and Home`, async ({ page }) => {
    test.setTimeout(60000);   // 40 key presses, each recomputing the path (Simone's is slow), while fun-zone scans share the CPU
    await selectSystem(page, key);
    await expect(page.locator('#ptab_pad')).toHaveText(exp.tab);
    await openPad(page);
    expect(await padLabels(page)).toEqual(exp.centre);
    const pad = page.locator('.pad');
    for (let i = 0; i < 40; i++) await pad.press('Shift+ArrowUp');   // the top corner is the first parameter
    expect(await padLabels(page)).toEqual(exp.top);
    await pad.press('Home');
    expect(await padLabels(page)).toEqual(exp.centre);
  });
}

test('dragging the point to a corner sets that parameter to its maximum and the sliders follow', async ({ page }) => {
  await openPad(page);
  const [, , beta] = await padCorners(page);
  await dragKnobTo(page, beta[0], beta[1]);
  expect(await padLabels(page)).toEqual(['σ 1.0', 'ρ 5.0', 'β 6.000']);
  expect(await sliderValue(page, 'beta')).toBe('6.000');
  expect(await sliderValue(page, 'sigma')).toBe('1.0');
});

test('dragging outside the triangle keeps the point on its edge', async ({ page }) => {
  await openPad(page);
  const [top] = await padCorners(page);
  await dragKnobTo(page, top[0], top[1] - 80);        // far above the top corner
  expect(await padLabels(page)).toEqual(['σ 30.0', 'ρ 5.0', 'β 0.500']);
  const b = await page.locator('.pad .knob').boundingBox();
  const t = await page.locator('.pad .tri').boundingBox();
  expect(b.y + b.height / 2).toBeGreaterThanOrEqual(t.y - 1);
});

test('the point follows the sliders, and warns when their values are off the triangle', async ({ page }) => {
  const note = page.locator('#paramPad .hint');   // the only hint left under the polygon: how to read it is in About
  await page.locator('#shuffle').click();
  await openPad(page);
  const labels = await padLabels(page);
  for (const k of ['sigma', 'rho', 'beta']) {
    expect(labels.join(' '), k).toContain(await sliderValue(page, k));
  }
  // σ at its maximum with ρ and β at their defaults is off the triangle (Shuffle's random values sometimes land on it)
  await page.locator('#ptab_sliders').click();
  await page.evaluate(() => { const s = document.getElementById('p_sigma'); s.value = s.max; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await openPad(page);
  await expect(note).toBeVisible();
  await page.locator('.pad').press('ArrowLeft');      // taking over with the point clears the warning
  await expect(note).toBeHidden();
});

test('Lorenz shows the fun zone and its legend at the top right of the triangle', async ({ page }) => {
  await openPad(page);
  await expect(page.locator('.pad .fun')).toHaveCount(1);
  const key = page.locator('.funKey');
  await expect(key).toContainText('Fun zone');
  const k = await key.boundingBox(), w = await page.locator('.padWrap').boundingBox();
  expect(Math.abs(k.x + k.width - (w.x + w.width))).toBeLessThan(2);
  expect(Math.abs(k.y - w.y)).toBeLessThan(2);
  await key.locator('.info').click();
  await expect(key.locator('.tip')).toBeVisible();
});

test('inside the fun zone the dashed lines are redrawn in the unshaded colour, so they stay visible', async ({ page }) => {
  for (const [k, lines] of [['lorenz', 3], ['aizawa', 6]]) {          // exact zone (drawn at once) and computed zone
    await selectSystem(page, k);
    await openPad(page);
    await expect(page.locator('.pad .fun'), k).toHaveCount(1, { timeout: 50000 });
    const copies = page.locator('.pad .medFun .med');
    await expect(copies, k).toHaveCount(lines);
    const [funMask, copyMask] = await Promise.all([page.locator('.pad .fun').getAttribute('mask'), page.locator('.pad .medFun').getAttribute('mask')]);
    expect(copyMask).toBe(funMask);                                    // only inside the zone
    const [orig, copy] = await Promise.all([
      page.locator('.pad > .med').first().evaluate(e => getComputedStyle(e).stroke),
      copies.first().evaluate(e => getComputedStyle(e).stroke)]);
    expect(copy, k).not.toBe(orig);
  }
});

test('the fun zone shading agrees with the Lorenz chaos condition', async ({ page }) => {
  await openPad(page);
  // read the mask pixel under a few points of the triangle and compare with the condition evaluated on the
  // values the point produces there
  const samples = [[.30, .55, .15], [1 / 3, 1 / 3, 1 / 3], [.2, .2, .6], [.7, .2, .1], [.25, .65, .10], [.1, .8, .1]];
  for (const w of samples) {
    const [x, y] = await padPoint(page, w);
    await dragKnobTo(page, x, y);
    const [s, r, b] = (await padLabels(page)).map(t => parseFloat(t.split(' ')[1]));
    const chaotic = s > b + 1 && r > s * (s + b + 3) / (s - b - 1);
    expect(await shadedAt(page, x, y), `weights ${w.map(v => v.toFixed(2))} -> σ ${s}, ρ ${r}, β ${b}`).toBe(chaotic);
  }
});

test('Rössler computes its fun zone numerically and shades the chaotic side', async ({ page }) => {
  const worker = page.waitForEvent('worker');                       // the scan must run in the Web Worker
  await selectSystem(page, 'rossler');
  await openPad(page);
  expect((await worker).url()).toMatch(/\/js\/fun-worker\.js$/);
  const label = page.locator('.funKey span').first();
  await expect(page.locator('.funKey i.busy')).toHaveCount(0, { timeout: 20000 });   // spinner until the scan is done
  await expect(label).toHaveText('Fun zone');
  await expect(page.locator('.pad .fun')).toHaveCount(1);
  // points chosen from an offline Lyapunov map, well inside each region (weights for a, b, c)
  const expected = [
    [[1 / 3, 1 / 3, 1 / 3], true],    // defaults: λ ≈ 0.06
    [[.29, .21, .50], true],          // toward the c corner: chaotic
    [[.10, .80, .10], false],         // toward the b corner: simple loop
    [[.20, .70, .10], false],
    [[.90, .05, .05], false],         // top corner: the path diverges
  ];
  for (const [w, fun] of expected) {
    const [x, y] = await padPoint(page, w);
    expect(await shadedAt(page, x, y), `weights ${w.map(v => v.toFixed(2))}`).toBe(fun);
  }
});

// Numerical fun zones of the other systems: points chosen from an offline run of the same computation, deep inside or
// well outside the smoothed zone (corner weights; λ is the exponent found there)
const NUMERIC_ZONES = {
  chen: [
    [[.52, .02, .46], true],                 // λ ≈ 2.0
    [[.93, .02, .05], false],                // λ ≈ -1.4: settles to a point
    [[.10, .26, .64], false],                // λ ≈ 0.08
  ],
  chenlee: [
    [[.69, .03, .28], true],                 // λ ≈ 2.3
    [[.24, .28, .48], true],                 // λ ≈ 1.2
    [[.65, .31, .04], false],                // λ ≈ 0.08
    [[.27, .68, .05], false],
  ],
  dadras: [
    [[.05, .19, .52, .19, .05], true],       // λ ≈ 0.56
    [[.01, .01, .33, .64, .01], true],       // λ ≈ 0.53
    [[.86, .10, 0, 0, .04], false],          // λ ≈ -0.3
    [[.38, .15, .08, .10, .29], false],
  ],
  // box-counting dimension D of the drawn path (about 1 for a loop, 2 for a surface)
  aizawa: [
    [[.07, .67, .23, .02, .01, 0], true],    // D ≈ 1.6
    [[.02, .17, .62, .15, .02, .02], true],  // D ≈ 2.0
    [[.81, .14, 0, 0, 0, .05], false],       // D ≈ 1.0: a loop
    [[0, 0, 0, .12, .82, .06], false],
  ],
};
for (const [key, expected] of Object.entries(NUMERIC_ZONES)) {
  test(`${key} shades its numerically computed fun zone`, async ({ page }) => {
    test.setTimeout(60000);                  // the slowest scans (Aizawa, Simone) take several seconds
    await selectSystem(page, key);
    await openPad(page);
    await expect(page.locator('.funKey i.busy')).toHaveCount(0, { timeout: 50000 });
    await expect(page.locator('.pad .fun')).toHaveCount(1);
    for (const [w, fun] of expected) {
      const [x, y] = await padPoint(page, w);
      expect(await shadedAt(page, x, y), JSON.stringify(w)).toBe(fun);
    }
  });
}

test('fun zone legend on the systems that have one, none on Simone and Rabinovich-Fabrikant', async ({ page }) => {
  for (const [k, n] of [['lorenz', 1], ['rossler', 1], ['aizawa', 1], ['chen', 1], ['dadras', 1], ['chenlee', 1], ['simone', 0], ['rabfab', 0]]) {
    await selectSystem(page, k);
    await openPad(page);
    await expect(page.locator('.funKey'), k).toHaveCount(n);
    if (!n) await expect(page.locator('.pad .fun'), k).toHaveCount(0);
  }
});

test('while the zone is computed the swatch is a spinner of the same size, and the text never changes', async ({ page }) => {
  test.setTimeout(60000);
  await selectSystem(page, 'aizawa');                            // a scan of a few seconds
  await openPad(page);
  const key = page.locator('.funKey'), sw = key.locator('i'), label = key.locator('span').first();
  await expect(sw).toHaveClass(/busy/);
  await expect(sw).toHaveAttribute('aria-label', 'Computing the fun zone');
  await expect(key).toHaveAttribute('aria-busy', 'true');
  await expect(label).toHaveText('Fun zone');
  await expect(page.locator('.pad .fun')).toHaveCount(0);
  const busyBox = await sw.boundingBox();
  const ring = await sw.evaluate(e => { const c = getComputedStyle(e, '::after'); return [parseFloat(c.width), parseFloat(c.height), c.animationName]; });
  expect(ring).toEqual([12, 12, 'funSpin']);
  await expect(sw).not.toHaveClass(/busy/, { timeout: 50000 });
  await expect(page.locator('.pad .fun')).toHaveCount(1);        // the swatch returns once the zone is drawn
  await expect(key).toHaveAttribute('aria-busy', 'false');
  await expect(sw).toHaveAttribute('aria-hidden', 'true');
  await expect(label).toHaveText('Fun zone');
  expect(await sw.boundingBox()).toEqual(busyBox);               // same box: nothing around it moves
});

test('the scan runs in a pool of workers', async ({ page }) => {
  const urls = [];
  page.on('worker', w => urls.push(w.url()));
  await selectSystem(page, 'rossler');
  await openPad(page);
  await expect(page.locator('.funKey i.busy')).toHaveCount(0, { timeout: 30000 });
  const cores = await page.evaluate(() => navigator.hardwareConcurrency || 2);
  expect(urls.length).toBe(Math.max(1, Math.min(4, cores - 1)));
  urls.forEach(u => expect(u).toMatch(/\/js\/fun-worker\.js$/));
});
