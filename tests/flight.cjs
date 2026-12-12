// Run with Node and Playwright installed. Pass a deployed URL to test the live game.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

async function test(browser) {
  const page = await browser.newPage({ viewport: { width: 800, height: 540 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.goto(process.argv[2] || pathToFileURL(path.resolve(__dirname, '../index.html')).href);
  const ready = () => page.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 });
  const invert = page.getByRole('button', { name: /invert mouse/i });
  const state = value => page.waitForFunction(v => document.querySelector('#state').textContent === v, value);
  async function drag(expected) {
    await page.mouse.move(400, 260);
    await page.mouse.down();
    await page.mouse.move(400, 340);
    await state(expected);
    await page.mouse.up();
    await state('Glide');
    console.log('Drag down →', expected, '→ Glide');
  }
  await ready();
  await page.click('#controls');
  assert.equal(await invert.count(), 1, 'Missing Invert mouse button in Controls');
  assert.equal(await invert.getAttribute('aria-pressed'), 'false');
  await page.click('#resume');
  await drag('Dive');
  await page.keyboard.press('Escape');
  await invert.focus();
  await page.keyboard.press('Space');
  assert.equal(await invert.getAttribute('aria-pressed'), 'true');
  await page.click('#resume');
  await drag('Climb');
  await page.keyboard.down('s');
  await state('Dive');
  await page.keyboard.up('s');
  await page.keyboard.down('Shift');
  await state('Boost');
  await page.keyboard.up('Shift');
  await page.keyboard.down('Space');
  await state('Climb');
  await page.keyboard.up('Space');
  console.log('Keyboard dive, boost and flap passed');
  await page.reload();
  await ready();
  await page.click('#controls');
  assert.equal(await invert.getAttribute('aria-pressed'), 'true');
  // Simulate a finger on a hybrid device while mouse pitch is inverted.
  await page.click('#resume');
  const session = await page.context().newCDPSession(page);
  const touch = (type, y) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: y ? [{ x: 400, y }] : []
  });
  await touch('touchStart', 260);
  await touch('touchMove', 340);
  await state('Dive');
  await touch('touchEnd');
  console.log('Touch drag down → Dive');
  await page.keyboard.press('Escape');
  await invert.click();
  assert.equal(await invert.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(errors, []);
  console.log('PASS');
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try { await test(browser); } finally { await browser.close(); }
})();
