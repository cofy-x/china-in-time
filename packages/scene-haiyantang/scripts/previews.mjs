// Only the primary colour buffer is saved. UI text and external reference
// images play no part in the three static previews.
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { frontispiece, pressField } from '../src/frontispiece.ts';

export async function previews(page, url, out) {
  assert(out, 'Use --out to select an output folder');
  await page.setViewportSize({ width: 1280, height: 800 });
  const sizes = {};
  for (const phase of ['qing', 'photo', 'site']) {
    await page.goto(url + '&phase=' + phase);
    await page.waitForSelector('#experience.ready');
    await page.waitForFunction(() => window.haiyantang().stats?.drawCount > 0);
    const { data, width, height } = await page.evaluate(() => {
      const c = document.querySelector('#world');
      return { data: c.toDataURL('image/webp', 0.81), width: c.width, height: c.height };
    });
    assert(data.startsWith('data:image/webp;base64,'));
    assert.equal(width, 1280);
    assert.equal(height, 800);
    const picture = Buffer.from(data.split(',')[1], 'base64');
    assert(picture.byteLength > 20000 && picture.byteLength < 300000);
    await writeFile(resolve(out, phase + '-west.webp'), picture);
    sizes[phase] = picture.byteLength;
  }
  // Overscan the live etching at the west station. Three real zoom steps
  // leave enough of the sky and forecourt for a tall phone viewport.
  const { width, height, zoomSteps } = frontispiece;
  await page.setViewportSize({ width, height });
  await page.goto(url + '&ink=etch');
  await page.waitForFunction(() => window.haiyantang?.().stats?.drawCount > 0);
  const draw = await page.evaluate((n) => {
    const count = window.haiyantang().stats.drawCount;
    for (let i = 0; i < n; i++) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Minus' }));
    return count;
  }, zoomSteps);
  await page.waitForFunction((count) => window.haiyantang().stats.drawCount > count, draw);
  const cover = await page.evaluate(() => {
    const c = document.querySelector('#world');
    return {
      fov: window.haiyantang().view.fov,
      data: c.toDataURL('image/webp', 0.2),
      width: c.width,
      height: c.height,
    };
  });
  assert(Math.abs(cover.fov - pressField) < 1e-5);
  assert.deepEqual([cover.width, cover.height], [width, height]);
  const picture = Buffer.from(cover.data.split(',')[1], 'base64');
  assert(picture.length > 20000 && picture.length < 300000);
  await writeFile(resolve(out, 'frontispiece.webp'), picture);
  sizes.frontispiece = picture.length;
  return sizes;
}
