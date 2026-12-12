// The colour pickers for the line and the background.
import {test, expect} from './helpers.js';

const ink = page => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim());
const bg = page => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());

test('the buttons show the current colours and open one panel at a time', async ({page}) => {
  const line = page.locator('#cpb_lineColor'), back = page.locator('#cpb_bgColor');
  await expect(line).toContainText('#a8dcff');
  await expect(back).toContainText('#0e1114');
  await line.click();
  const pops = page.locator('.cpPop:visible');
  await expect(pops).toHaveCount(1);
  await back.click();
  await expect(pops).toHaveCount(1);
  await expect(back).toHaveAttribute('aria-expanded', 'true');
  await expect(line).toHaveAttribute('aria-expanded', 'false');
});

test('a preset applies at once and restyles the page', async ({page}) => {
  await page.locator('#cpb_bgColor').click();
  await page.getByRole('button', {name: 'Use #f4f1ea'}).click();
  expect(await bg(page)).toBe('#f4f1ea');
  await expect(page.locator('#bgColor')).toHaveValue('#f4f1ea');
  await expect(page.locator('#cpb_bgColor')).toContainText('#f4f1ea');
});

test('typing a hex code applies it, a bad one is put back', async ({page}) => {
  await page.locator('#cpb_lineColor').click();
  const hex = page.getByRole('textbox', {name: 'Line hex code'});
  await hex.fill('#ff7a6b');
  expect(await ink(page)).toBe('#ff7a6b');
  await hex.fill('nope');
  await hex.press('Enter');
  await expect(hex).toHaveValue('#ff7a6b');
  await hex.fill('abc');
  await hex.press('Enter');
  expect(await ink(page)).toBe('#aabbcc');
});

test('dragging in the square and on the hue strip changes the colour live', async ({page}) => {
  await page.locator('#cpb_lineColor').click();
  const sv = page.getByRole('slider', {name: 'Saturation and brightness'}), hue = page.getByRole('slider', {name: 'Hue'});
  const b = await sv.boundingBox();
  await page.mouse.move(b.x + b.width - 2, b.y + 2);           // top right: fully saturated and bright
  await page.mouse.down();
  await page.mouse.up();
  const h = await hue.boundingBox();
  await page.mouse.click(h.x + h.width / 3, h.y + h.height / 2); // a third along the strip: green
  expect(await ink(page)).toMatch(/^#0[0-9a-f]f[0-9a-f]0[0-9a-f]$|^#[0-9a-f]{2}ff[0-9a-f]{2}$/);
  const before = await ink(page);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 5, b.y + b.height - 5, {steps: 6}); // drag toward black
  await page.mouse.up();
  expect(await ink(page)).not.toBe(before);
});

test('keyboard: arrows on the hue strip, Escape closes and returns focus', async ({page}) => {
  await page.locator('#cpb_lineColor').click();
  const hue = page.getByRole('slider', {name: 'Hue'}), before = await ink(page);
  await hue.focus();
  await hue.press('Shift+ArrowRight');
  expect(await ink(page)).not.toBe(before);
  await hue.press('Escape');
  await expect(page.locator('.cpPop:visible')).toHaveCount(0);
  await expect(page.locator('#cpb_lineColor')).toBeFocused();
});

test('clicking elsewhere closes the panel, and the panel stays inside the window', async ({page}) => {
  await page.locator('#cpb_bgColor').click();
  const p = await page.locator('.cpPop:visible').boundingBox(), vp = page.viewportSize();
  expect(p.x).toBeGreaterThanOrEqual(0);
  expect(p.x + p.width).toBeLessThanOrEqual(vp.width);
  expect(p.y + p.height).toBeLessThanOrEqual(vp.height);
  await page.locator('#gz').click({position: {x: 900, y: 300}});
  await expect(page.locator('.cpPop:visible')).toHaveCount(0);
});
