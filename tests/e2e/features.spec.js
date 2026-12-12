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
  await expect(page.locator('.panel')).toBeHidden();
  await page.locator('#uiToggle').click();
  await expect(page.locator('.panel')).toBeVisible();
});

test('Gaze: Ctrl+drag rolls the view like a dial, plain drag does not, [ and ] roll from the keyboard', async ({page}) => {
  await page.locator('#autoRot').uncheck();                       // keep spin still while measuring
  const val = id => page.locator('#' + id).evaluate(e => +e.value);
  const view = async () => ({spin: await val('spin'), tilt: await val('tilt'), roll: await val('roll')});
  // the model's centre on screen: right of the floating panel, as in the app
  const [cx, cy] = await page.evaluate(() => {
    const r = document.getElementById('gz').getBoundingClientRect(), ox = document.querySelector('.panel').offsetWidth;
    return [r.left + ox + (r.width - ox) / 2, r.top + r.height / 2];
  });
  const arc = async (from, to, ctrl) => {                         // drag along a circle of radius 150 around the centre
    const at = a => [cx + 150 * Math.cos(a * Math.PI / 180), cy - 150 * Math.sin(a * Math.PI / 180)];
    if (ctrl) await page.keyboard.down('Control');
    await page.mouse.move(...at(from)); await page.mouse.down();
    for (let i = 1; i <= 18; i++) await page.mouse.move(...at(from + (to - from) * i / 18));
    await page.waitForTimeout(200);                               // hold still before release: no fling
    await page.mouse.up();
    if (ctrl) await page.keyboard.up('Control');
  };
  const v0 = await view();
  await arc(0, 90, true);                                         // right to top: a quarter turn counterclockwise
  const v1 = await view();
  expect(v1.roll - v0.roll).toBeGreaterThan(85);
  expect(v1.roll - v0.roll).toBeLessThan(95);
  expect([v1.spin, v1.tilt]).toEqual([v0.spin, v0.tilt]);
  await arc(90, 0, false);                                        // the same path without Ctrl: spin and tilt, no roll
  const v2 = await view();
  expect(v2.roll).toBe(v1.roll);
  expect(v2.spin === v1.spin && v2.tilt === v1.tilt).toBe(false);
  await page.locator('#gz').focus();
  await page.keyboard.press('[');
  expect(await val('roll')).toBe(v2.roll + 5);
  await page.keyboard.press(']');
  expect(await val('roll')).toBe(v2.roll);
  // a Mac turns Ctrl+click into a right-click: the canvas cancels that menu
  expect(await page.locator('#gz').evaluate(e => !e.dispatchEvent(new MouseEvent('contextmenu', {ctrlKey: true, cancelable: true, bubbles: true})))).toBe(true);
});

test('Gaze: double-click and the 0 key reset the view angles and the zoom', async ({page}) => {
  await page.locator('#autoRot').uncheck();
  const cv = page.locator('#gz'), b = await cv.boundingBox();
  const view = () => page.evaluate(() => ['spin', 'tilt', 'roll', 'zoom'].map(id => +(+document.getElementById(id).value).toFixed(3)));
  // Lorenz's starting view: spin 0, tilt -90, roll 0, and the zoom slider as loaded (zoom 1; auto-rotate has already
  // moved the spin by the time the test starts, so that is set explicitly)
  const start = [0, -90, 0, (await view())[3]];
  const mess = async () => {
    await page.mouse.move(b.x + b.width * .6, b.y + b.height * .5);
    await page.mouse.down(); await page.mouse.move(b.x + b.width * .7, b.y + b.height * .4, {steps: 5}); await page.mouse.up();
    await page.mouse.wheel(0, -300);
    await cv.focus(); await page.keyboard.press('[');
    await page.waitForTimeout(500);                                // let any fling settle
    expect(await view()).not.toEqual(start);
  };
  await mess();
  await cv.dblclick({position: {x: b.width * .3, y: 20}});         // away from the drag path
  await expect.poll(view).toEqual(start);
  await mess();
  await cv.focus(); await page.keyboard.press('0');
  await expect.poll(view).toEqual(start);
});

test('Gaze: rotation speed runs from -60 to 60, default 14; negative turns the other way and 0 stops', async ({page}) => {
  const speed = page.locator('#rotSpeed');
  await expect(speed).toHaveAttribute('min', '-60');
  await expect(speed).toHaveAttribute('max', '60');
  await expect(page.locator('.row:has(#rotSpeed) output')).toHaveText('14°/s');
  const setSpeed = v => speed.evaluate((e, v) => { e.value = String(v); e.dispatchEvent(new Event('input', {bubbles: true})); }, v);
  const spin = () => page.locator('#spin').evaluate(e => +e.value);
  // change in spin over ~0.6 s, kept away from the ±180 wrap
  const turn = async () => {
    await page.locator('#spin').evaluate(e => { e.value = '0'; e.dispatchEvent(new Event('input', {bubbles: true})); });
    const a = await spin(); await page.waitForTimeout(600); return (await spin()) - a;
  };
  await setSpeed(30);
  expect(await turn()).toBeGreaterThan(5);
  await setSpeed(-30);
  expect(await turn()).toBeLessThan(-5);
  await setSpeed(0);
  expect(await turn()).toBe(0);
  await setSpeed(20);                                                   // moving off 0 starts it again
  expect(await turn()).toBeGreaterThan(3);
});

test('the GitHub link sits at the right of the title row and opens the repo in a new tab', async ({page}) => {
  const link = page.getByRole('link', {name: /Source code on GitHub/});
  await expect(link).toHaveAttribute('href', 'https://github.com/Samy-O/attractor-plotter-gazer');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  const l = await link.boundingBox(), t = await page.locator('.title').boundingBox(), p = await page.locator('.modes').boundingBox();
  expect(Math.abs(l.x + l.width - (p.x + p.width))).toBeLessThan(6);           // right edge lines up with the panel's content
  expect(Math.abs((l.y + l.height / 2) - (t.y + t.height / 2))).toBeLessThan(3); // vertically centred on the title
});

test('About: the i button opens a see-through overlay that closes with its button, Escape or a click outside the text', async ({page}) => {
  const btn = page.getByRole('button', {name: 'About', exact: true}), dlg = page.getByRole('dialog', {name: 'About'});
  await expect(dlg).toBeHidden();
  const b = await btn.boundingBox(), g = await page.locator('.repoLink').boundingBox();
  expect(b.x + b.width).toBeLessThanOrEqual(g.x);                 // just left of the GitHub icon, on the title row
  expect(Math.abs((b.y + b.height / 2) - (g.y + g.height / 2))).toBeLessThan(2);
  const reopen = async () => { await btn.click(); await expect(dlg).toBeVisible(); };
  await reopen();
  // see-through: the overlay's background is partly transparent and blurs what is behind
  const bg = await dlg.evaluate(e => { const c = getComputedStyle(e); return {bg: c.backgroundColor, blur: c.backdropFilter}; });
  expect(bg.bg).toMatch(/0\.8\d*\)$|\/ 0\.8\d*\)$/);
  expect(bg.blur).toContain('blur');
  await expect(page.getByRole('button', {name: 'Close'})).toBeFocused();
  await page.getByRole('button', {name: 'Close'}).click();
  await expect(dlg).toBeHidden();
  await expect(btn).toBeFocused();                                 // focus returns to the i button
  await reopen();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  await reopen();
  await page.mouse.click(20, 400);                                 // the see-through area left of the text column
  await expect(dlg).toBeHidden();
  await reopen();
  await page.locator('.aboutText').click();                        // a click on the text keeps it open
  await expect(dlg).toBeVisible();
});

test('System: the equations sit in a collapsed box under the menu, and follow the system', async ({page}) => {
  const box = page.locator('#eqBox'), code = page.locator('#eqCode');
  const sel = await page.locator('section[data-sec="system"] > .row').first().boundingBox(), b = await box.boundingBox();
  expect(b.y).toBeGreaterThanOrEqual(sel.y + sel.height - 1);       // right under the system menu
  await expect(code).toBeHidden();                                  // closed at first
  await box.locator('summary').click();
  await expect(code).toHaveText('dx/dt = σ(y − x)\ndy/dt = x(ρ − z) − y\ndz/dt = xy − βz');
  await selectSystem(page, 'thomas');
  await expect(code).toBeVisible();                                 // stays open
  await expect(code).toContainText('dx/dt = sin(y) − bx');
  await box.locator('summary').click();
  await expect(code).toBeHidden();
});

test('About ends with a credits line: maker, Claude, licence and source links', async ({page}) => {
  await page.getByRole('button', {name: 'About', exact: true}).click();
  const foot = page.locator('.aboutFoot');
  await expect(foot).toContainText('Made by Samy-O with Claude');
  await expect(foot.getByRole('link', {name: 'MIT license'})).toHaveAttribute('href', /\/blob\/main\/LICENSE$/);
  await expect(foot.getByRole('link', {name: 'Source on GitHub'})).toHaveAttribute('target', '_blank');
  const f = await foot.boundingBox(), k = await page.locator('.aboutKeys').last().boundingBox();
  expect(f.y).toBeGreaterThan(k.y + k.height);                     // last, under the Controls list
});

test('the polygon and square explain themselves in About, not under the shape', async ({page}) => {
  await page.locator('#ptab_pad').click();
  await expect(page.locator('#paramPad')).not.toContainText('Each corner');
  await page.getByRole('button', {name: 'About', exact: true}).click();
  const desc = page.locator('#aboutDesc');
  for (const h of ['Parameter shapes', 'Triangle', 'Pentagon and hexagon', 'Square', 'Fun zone'])
    await expect(desc.getByRole('heading', {name: h, exact: true})).toBeVisible();
  await expect(desc).toContainText('Each corner is one parameter and its median');
});

test('About shows description.md as formatted text above the Controls list', async ({page}) => {
  await page.route('**/description.md', r => r.fulfill({contentType: 'text/markdown',
    body: '<!-- a note -->\n# Hello\n\nSome **bold** text and a [link](https://example.com).\n\n- one\n- two\n\n<script>window.bad = 1</script>'}));
  await page.reload();
  await page.getByRole('button', {name: 'About', exact: true}).click();
  const desc = page.locator('#aboutDesc');
  await expect(desc.locator('h3')).toHaveText('Hello');
  await expect(desc.locator('strong')).toHaveText('bold');
  await expect(desc.getByRole('link', {name: 'link'})).toHaveAttribute('target', '_blank');
  await expect(desc.locator('li')).toHaveText(['one', 'two']);
  await expect(desc).toContainText('<script>window.bad = 1</script>');   // shown as text, never run
  expect(await page.evaluate(() => window.bad)).toBeUndefined();
  await expect(desc).not.toContainText('a note');
  const d = await desc.boundingBox(), c = await page.locator('#controlsTitle').boundingBox();
  expect(d.y + d.height).toBeLessThanOrEqual(c.y);
});

test('About: the real description.md loads; without it the Controls list still shows', async ({page}) => {
  await expect(page.locator('#aboutDesc p').first()).not.toBeEmpty();
  await expect(page.locator('#aboutDesc')).not.toHaveAttribute('aria-busy');
  await page.route('**/description.md', r => r.fulfill({status: 404, body: ''}));
  await page.reload();
  await page.getByRole('button', {name: 'About', exact: true}).click();
  await expect(page.locator('#aboutDesc')).not.toHaveAttribute('aria-busy');
  await expect(page.locator('#aboutDesc')).toBeEmpty();
  await expect(page.getByRole('heading', {name: 'Controls'})).toBeVisible();
});

test('About lists the Gaze controls, mouse and keyboard; no hint line under the view any more', async ({page}) => {
  await expect(page.locator('.gazeView')).not.toContainText('Drag to rotate');
  await page.getByRole('button', {name: 'About', exact: true}).click();
  const dlg = page.getByRole('dialog', {name: 'About'});
  await expect(dlg.getByRole('heading', {name: 'Controls'})).toBeVisible();
  const rows = await dlg.locator('.aboutKeys').evaluateAll(ls => ls.flatMap(l =>
    [...l.querySelectorAll('dt')].map(dt => dt.textContent.replace(/\s+/g, ' ').trim() + ' = ' + dt.nextElementSibling.textContent.trim())));
  expect(rows).toEqual([
    'Drag = Rotate (spin and tilt)',
    'Ctrl + drag = Roll',                                         // ⌘ on a Mac
    'Scroll, or pinch = Zoom',
    'Double-click = Reset the view and the zoom',
    '← → ↑ ↓ = Rotate (with Shift: bigger steps)',
    '[ ] = Roll',
    '+ − = Zoom',
    '0 = Reset the view and the zoom',
  ]);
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
