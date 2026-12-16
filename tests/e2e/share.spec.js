// The Share button: the link opens the same drawing, with the same controls.
import {readFileSync} from 'node:fs';
import {test, expect, selectSystem} from './helpers.js';

test.use({permissions: ['clipboard-read', 'clipboard-write']});

const set = (page, values) => page.evaluate(v => {   // an input's value, with both events; true or false for a checkbox
  for (const [id, x] of Object.entries(v)) {
    const e = document.getElementById(id);
    if (typeof x === 'boolean') { if (e.checked !== x) e.click(); continue; }
    e.value = x;
    e.dispatchEvent(new Event('input', {bubbles: true}));
    e.dispatchEvent(new Event('change', {bubbles: true}));
  }
}, values);
const state = page => page.evaluate(async () => (await import('/js/state.js')).state);
// everything the controls show, and which of them are on screen; not the thumb of a logarithmic slider, which sits at the
// rounded value after a link, and a hair beside it after a drag (its output is compared)
const controls = page => page.evaluate(() => [...document.querySelectorAll('.panel input, .panel select, .panel output, .panel .ddBtn, .panel .cpBtn, .panel [role=tab]')]
  .map(e => [e.id || e.htmlFor || e.className, e.type === 'checkbox' ? e.checked : e.step === '0.0005' && e.max === '1' ? 'log' : e.value || e.textContent, e.disabled, e.getAttribute('aria-selected'), !!e.offsetParent].join(' ')));
async function share(page) {
  await page.locator('#share').click();
  await expect(page.locator('#shareInfo')).toContainText('Link copied');
  return page.evaluate(() => navigator.clipboard.readText());
}
async function open(page, url) {
  const p = await page.context().newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.goto(url);
  expect(errors).toEqual([]);
  return p;
}
async function svg(page) {
  await page.locator('.modes button[data-mode="plot"]').click();
  await expect(page.locator('#stats')).toContainText('line length');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#download').click()]);
  return readFileSync(await dl.path(), 'utf8');
}

const looks = {
  'the starting view': async () => {},
  'a system with one parameter': async page => { await selectSystem(page, 'thomas'); await set(page, {p_b: .19}); },
  'a shuffled system, turned by hand': async page => {
    await selectSystem(page, 'dadras'); await page.locator('#shuffle').click();
    await page.mouse.move(800, 400); await page.mouse.down(); await page.mouse.move(873, 431, {steps: 5}); await page.waitForTimeout(200); await page.mouse.up();
    await page.mouse.wheel(0, -300);
  },
  'stars with flow and shimmer, held': async page => { await set(page, {starOn: true, starStep: .3, lineColor: '#ff0066', bgColor: '#f4efe6'}); },
  'particles': async page => { await set(page, {partOn: true, partShape: 'sphere', partN: .1}); await set(page, {partOn: false}); },
  'the whole plot page': async page => {
    await selectSystem(page, 'aizawa'); await page.locator('#ptab_sliders').click(); await page.locator('.modes button[data-mode="plot"]').click();
    await set(page, {orient: 'portrait', margin: 20, persp: .4, seed: 77, skip: 300, pen: .5, tol: .1, labelOn: true, tick_p_a: false, tick_p_e: true, labelFont: 'hand', labelPos: 'top-right', labelSize: 6, bgSvg: true, speed: 77, speedUp: 99, lift: .5});
  },
};
for (const [name, make] of Object.entries(looks)) {
  test('a shared link opens the same drawing: ' + name, async ({ page }) => {
    await set(page, {autoRot: false});
    await make(page);
    const other = await open(page, await share(page));
    expect(await state(other)).toEqual(await state(page));
    expect(await controls(other)).toEqual(await controls(page));
    expect(await svg(other) === await svg(page), 'same SVG file').toBe(true);
  });
}

test('moving features are on in the opened link', async ({ page }) => {
  await set(page, {starOn: true, flowOn: true, shimOn: true, rotSpeed: -30});
  const other = await open(page, await share(page)), s = await state(other);
  expect([s.stars, s.flow, s.shimmer, s.rotSpeed]).toEqual([true, true, true, -30]);
  await expect(other.locator('#flowSpeed')).toBeVisible();
  await expect(other.locator('#shimSpeed')).toBeVisible();
  await expect(other.locator('#autoRot')).toBeChecked();
  const spin = s.spin;
  await expect.poll(async () => (await state(other)).spin).not.toBe(spin);
  await set(other, {partOn: true});
  const third = await open(page, await share(other));
  await expect(third.locator('#partTrail')).toBeVisible();
});

test('a link pasted into the open tab is opened; a blocked copy shows the link', async ({ page }) => {
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => { location.hash = 'system=chen&p_a=36'; })]);
  await expect(page.locator('#system')).toHaveValue('chen');
  expect((await state(page)).P).toEqual({a: 36, b: 3, c: 28});
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); });
  let shown = '';
  page.once('dialog', d => { shown = d.defaultValue(); d.dismiss(); });
  await page.locator('#share').click();
  expect(shown).toContain('#system=chen&p_a=36&');
});
