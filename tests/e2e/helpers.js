// Shared helpers for the tests.
import {test as base, expect} from '@playwright/test';

// Every test fails if the page throws a JavaScript error. Web fonts are blocked: they are not needed and slow the run.
const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto('/');
    await use(page);
    expect(errors, 'JavaScript errors on the page').toEqual([]);
  },
});

// The <select> is hidden behind the custom dropdown; set it directly and fire change, as the dropdown does.
async function selectSystem(page, key) {
  await page.evaluate(k => {
    const s = document.getElementById('system');
    s.value = k;
    s.dispatchEvent(new Event('change', { bubbles: true }));
  }, key);
}

async function openPad(page) {
  await page.locator('#ptab_pad').click();
  await expect(page.locator('#paramPad')).toBeVisible();
}

// Corner labels of the polygon, e.g. ['σ 10.0', 'ρ 28.0', 'β 2.667']
const padLabels = page => page.locator('.pad text').allTextContents();

// Value shown by a parameter's slider row, e.g. '10.0'
const sliderValue = (page, k) => page.locator(`.row:has(#p_${k}) output`).textContent();

// Screen position of a point given in the polygon's own SVG coordinates
async function padToScreen(page, x, y) {
  return page.evaluate(([x, y]) => {
    const svg = document.querySelector('.pad');
    const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
    return { x: p.x, y: p.y };
  }, [x, y]);
}

// Corners of the polygon in SVG coordinates, in parameter order
async function padCorners(page) {
  const pts = await page.locator('.pad .tri').getAttribute('points');
  return pts.trim().split(/\s+/).map(p => p.split(',').map(Number));
}

async function dragKnobTo(page, x, y) {
  const knob = page.locator('.pad .knob');
  const b = await knob.boundingBox();
  const to = await padToScreen(page, x, y);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

// Point of the polygon for the given corner weights (they add up to 1), in SVG coordinates
async function padPoint(page, w) {
  const c = await padCorners(page);
  return [0, 1].map(k => w.reduce((a, wi, i) => a + wi * c[i][k], 0));
}

// Whether a point of the polygon (SVG coordinates) is inside the fun zone: its mask pixel at full strength
// (the soft fade outside the zone's edge does not count)
async function shadedAt(page, x, y) {
  return page.evaluate(([x, y]) => new Promise(res => {
    const im = document.querySelector('.pad mask image'), img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const k = img.width / +im.getAttribute('width');
      res(g.getImageData(Math.floor((x - +im.getAttribute('x')) * k), Math.floor((y - +im.getAttribute('y')) * k), 1, 1).data[0] >= 250);
    };
    img.src = im.getAttribute('href');
  }), [x, y]);
}

export {test, expect, selectSystem, openPad, padLabels, sliderValue, padToScreen, padCorners, padPoint, dragKnobTo, shadedAt};
