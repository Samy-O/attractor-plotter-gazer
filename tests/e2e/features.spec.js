// Smoke tests for features the other tests do not reach: each one turns a feature on, lets it animate for a moment
// and relies on the shared fixture, which fails the test on any JavaScript error.
import {test, expect, selectSystem} from './helpers.js';

const plot = page => page.locator('.modes button[data-mode="plot"]').click();
const check = (page, id) => page.locator(`label[for="${id}"]`).click();
const choose = (page, id, value) => page.evaluate(([id, v]) => {
  const s = document.getElementById(id); s.value = v; s.dispatchEvent(new Event('change', {bubbles: true}));
}, [id, value]);

test('Gaze: stars with flow and shimmer animate', async ({page}) => {
  await check(page, 'starOn');
  await check(page, 'flowOn');
  await check(page, 'shimOn');
  await page.waitForTimeout(400);
});

test('Gaze: particles animate, in both start shapes', async ({page}) => {
  await check(page, 'partOn');
  await page.waitForTimeout(300);
  await choose(page, 'partShape', 'sphere');
  await page.waitForTimeout(300);
});

test('Gaze: drag, wheel zoom, keyboard and hiding the controls', async ({page}) => {
  const cv = page.locator('#gz'), b = await cv.boundingBox();
  await page.mouse.move(b.x + b.width * .6, b.y + b.height / 2);
  await page.mouse.down(); await page.mouse.move(b.x + b.width * .7, b.y + b.height * .4, {steps: 5}); await page.mouse.up();
  await page.mouse.wheel(0, -300);
  await cv.focus(); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('+');
  await page.locator('#uiToggle').click();
  await expect(page.locator('.app')).toHaveClass(/ui-off/);
});

for (const font of ['plain', 'block', 'hand']) {
  test(`Plot: label in the ${font} font`, async ({page}) => {
    await plot(page);
    await check(page, 'labelOn');
    await choose(page, 'labelFont', font);
    await choose(page, 'labelPos', 'top-right');
    await expect(page.locator('#stats')).toContainText('pen lifts');   // the label adds separate strokes
  });
}

test('Plot: stars, portrait page and an SVG with the paper layer', async ({page}) => {
  await plot(page);
  await check(page, 'starOn');
  await choose(page, 'orient', 'portrait');
  await check(page, 'bgSvg');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#download').click()]);
  const svg = await (await dl.createReadStream()).toArray().then(c => Buffer.concat(c).toString());
  expect(svg).toContain('width="210mm" height="297mm"');
  expect(svg).toContain('id="paper"');
});

test('colours restyle the page and Shuffle and Reset run on every system', async ({page}) => {
  await page.evaluate(() => {
    const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); };
    set('lineColor', '#222222'); set('bgColor', '#f4f1ea');
  });
  await expect(page.locator('html')).toHaveCSS('--bg', '#f4f1ea');
  for (const k of ['lorenz', 'rossler', 'aizawa', 'thomas', 'halvorsen', 'chen', 'dadras', 'rabfab', 'chenlee', 'simone']) {
    await selectSystem(page, k);
    await page.locator('#shuffle').click();
    await page.locator('#reset').click();
  }
});
