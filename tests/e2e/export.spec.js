// Plot mode and SVG export.
import {readFileSync} from 'node:fs';
import {test, expect} from './helpers.js';

test('Download SVG saves an A4 landscape drawing in millimetres', async ({ page }) => {
  await page.locator('.modes button[data-mode="plot"]').click();
  await expect(page.locator('#download')).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#download').click()]);
  expect(dl.suggestedFilename()).toBe('lorenz-A4-landscape-s0.svg');
  const svg = readFileSync(await dl.path(), 'utf8');
  expect(svg).toContain('width="297mm" height="210mm" viewBox="0 0 297 210"');
  expect((svg.match(/<path /g) || []).length).toBeGreaterThan(0);
});

test('the plot preview reports points, length and time', async ({ page }) => {
  await page.locator('.modes button[data-mode="plot"]').click();
  await expect(page.locator('#stats')).toContainText('line length');
  await expect(page.locator('#stats')).toContainText('A4 landscape');
  await expect(page.locator('#notice')).toBeHidden();
});
