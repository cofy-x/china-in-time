import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
import { cropHeight } from '../src/frontispiece.ts';

// Hold the main GLB once, then watch actual animation frames. Do not
// read the colour buffer during the reveal: readback stalls software GL.
export async function introduction(page, url, report, out) {
  const shot = async (name) => {
    if (out) await page.screenshot({ path: resolve(out, name + '.png') });
  };
  const { promise, resolve: release } = Promise.withResolvers();
  await page.route(/\/qing\.glb(?:-[^/?]+\.gz)?$/, async (route) => {
    await promise;
    await route.continue();
  });
  await page.addInitScript(() => {
    const samples = (window.opening = []);
    function observe() {
      const s = window.haiyantang?.();
      if (s?.stats?.drawCount && samples.at(-1)?.draw !== s.stats.drawCount) {
        const l = s.lift;
        samples.push({
          draw: s.stats.drawCount,
          from: l?.from,
          value: l?.progress,
          original: l === undefined,
        });
        if (!l) return;
      }
      requestAnimationFrame(observe);
    }
    requestAnimationFrame(observe);
  });
  await page.goto(url);
  const poster = page.locator('#experience[data-opening] #first-view');
  try {
    await poster.waitFor();
    await poster.evaluate(async (el) => {
      const url = getComputedStyle(el).backgroundImage.slice(5, -2);
      const test = new Image();
      test.src = url;
      await test.decode();
    });
    const width = await poster.evaluate((el) => el.clientWidth / el.clientHeight);
    const scale = await poster.evaluate(
      (el) => parseFloat(getComputedStyle(el).getPropertyValue('--crop')) / 100,
    );
    assert(Math.abs(cropHeight(width) - scale) < 0.0001);
    report.crop = scale;
    await shot('frontispiece');
  } finally {
    release();
  }
  await page.waitForFunction(() => window.opening.at(-1)?.original);
  report.opening = await page.evaluate(() => window.opening);
  const path = report.opening.slice(0, -1);
  assert(path.length && path[0].value === 0);
  assert(
    path.every(
      (s, i) => s.from === 'etch' && s.value >= 0 && s.value < 1 && (!i || s.value >= path[i - 1].value),
    ),
  );
  assert((await poster.count()) === 0);
  await shot('arrival');
  // Start another impression and take the camera away before it develops.
  await page.keyboard.press('i');
  await page.keyboard.press('3');
  await page.waitForFunction(() => {
    const s = window.haiyantang();
    return s.station === 2 && s.ink === 'etch' && !s.lift;
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => window.haiyantang().reduced);
  await page.keyboard.press('i');
  const s = await page.evaluate(() => window.haiyantang());
  assert(!s.lift && s.ink === 'wash');
  await shot('interrupted');
  report.interrupted = true;
}
