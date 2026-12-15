// Reconstruct the low, oblique and behind-the-rail inspection views.
// Use Vite dev without exposing a free-camera debug API on the public page.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { radians, stations } from '../src/route.ts';
import { images } from '../src/registration.ts';

const pose = (x, y, z, yaw, pitch, fov) => ({
  x,
  y,
  z,
  yaw: yaw * radians,
  pitch: pitch * radians,
  fov,
});
const studies = [
  [
    'qing',
    [
      ['rim', 960, 600, pose(...images.qing[0].marks[3].close)],
      ['cup', 960, 600, pose(...images.qing[0].marks[4].close)],
      ['ground', 960, 600, pose(0, -21, 0.37, 0, 17, 58)],
      ['finial', 960, 600, pose(15, -19, 1.62, -34, 6, 65)],
      ['side', 960, 600, pose(-13.1, 2.54, 4.98, 126, -13, 56)],
      ['west', 1440, 900, stations[0]],
      ['walk', 1440, 900, pose(-0.7, -31, 3.5, 1, 0, 41), true],
    ],
  ],
  [
    'photo',
    [
      ['photo', 998, 800, pose(...images.photo[0].pose)],
      ['child', 1440, 1140, pose(...images.photo[1].pose)],
    ],
  ],
  [
    'site',
    [
      ['tablets', 960, 600, pose(...images.site[0].marks[1].close)],
      ['matched-a', 1280, 960, pose(...images.site[1].pose)],
      ['matched-b', 1280, 960, pose(...images.site[0].pose)],
    ],
  ],
];

// Each moving frame uses the same pose and water time as its still. This
// isolates the changes to the walking mesh, shading and resolution.
const touch = ['qing', 'photo', 'site'].map((phase) => [
  phase,
  stations.slice(0, phase === 'qing' ? 6 : 3).flatMap((view, i) => [
    [phase + '-' + (i + 1), 390, 844, view],
    [phase + '-' + (i + 1) + '-moving', 390, 844, view, true],
  ]),
]);

export async function angles(page, url, out, low = false) {
  const base = pathToFileURL(resolve(import.meta.dirname, '../src/viewer.ts')).pathname;
  const entry = new URL('../@fs' + base, url).href;
  await page.routeWebSocket('**', () => {});
  await page.route('**/haiyantang/entry.ts*', (r) =>
    r.fulfill({ body: 'export {}', contentType: 'application/javascript' }),
  );
  await page.goto(url);
  await page.evaluate(
    async ({ path, low }) => {
      document.body.innerHTML = '<canvas></canvas>';
      const canvas = document.querySelector('canvas');
      canvas.style.cssText = 'display:block;width:100vw;height:100vh';
      const { createViewer } = await import(path);
      window.reviewViewer = createViewer(canvas, low);
    },
    { path: entry, low },
  );
  const result = [];
  let primary;
  for (const [phase, shots] of low ? touch : studies) {
    await page.evaluate((k) => window.reviewViewer.load(k, new AbortController().signal), phase);
    if (phase === 'photo') {
      const difference = await page.evaluate(async (view) => {
        const plate = document.createElement('canvas');
        const v = window.reviewViewer;
        await v.compare('qing', view, 1.75, 'horse', plate, new AbortController().signal, true);
        const count = window.sampleDifference(window.primary, window.colourBuffer());
        delete window.primary;
        return count;
      }, stations[0]);
      assert.equal(difference, 0, 'The same water instant differs in comparison');
      primary.comparisonDifferences = difference;
    }
    for (const [name, width, height, view, moving = false] of shots) {
      await page.setViewportSize({ width, height });
      if (moving)
        await page.waitForFunction(
          (low) =>
            !(low || window.reviewViewer.software) || window.reviewViewer.stats().walk !== undefined,
          low,
        );
      const stats = await page.evaluate(
        ({ view, moving, low }) => {
          const v = window.reviewViewer;
          v.resize(innerWidth, innerHeight, moving ? (low ? 0.76 : 0.9) : 1);
          v.draw(view, 1.7, 'horse', moving);
          return v.stats();
        },
        { view, moving, low },
      );
      assert(stats.calls > 0 && stats.triangles > 0);
      if (low) assert.equal(Boolean(stats.walk), moving);
      result.push({ phase, name, view, stats });
      if (out) await page.screenshot({ path: resolve(out, name + '.png') });
    }
    if (phase === 'qing') {
      primary = await waterPlate(page);
      result.push({ phase, name: 'water-plate', measurements: primary });
    }
  }
  await page.evaluate(() => window.reviewViewer.dispose());
  return result;
}

// Compare like for like in one GL context. In a very low view, the wet
// ground exposes remnants of any reflection from the previous fountain.
async function waterPlate(page) {
  await page.setViewportSize({ width: 512, height: 320 });
  const check = await page.evaluate(
    ({ west, wet }) => {
      const court = window.reviewViewer;
      const canvas = document.querySelector('canvas');
      const gl = canvas.getContext('webgl2');
      court.resize(innerWidth, innerHeight);
      window.colourBuffer = () => {
        const rgba = new Uint8Array(canvas.width * canvas.height * 4);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        if (gl.getError()) throw Error('Sample failed');
        return new Uint32Array(rgba.buffer);
      };
      window.sampleDifference = (a, b) => {
        if (a.length !== b.length) throw Error('Unequal sample dimensions');
        let count = 0;
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) count++;
        return count;
      };
      const frame = (mode) => {
        court.draw(wet, 1.75, mode);
        return window.colourBuffer();
      };
      const horse = frame('horse'),
        all = frame('all');
      const stale = court.stats().cached;
      const same = frame('all');
      const reused = court.stats().cached;
      court.draw(west, 1.75, 'horse');
      window.primary = window.colourBuffer();
      const fresh = frame('all');
      court.draw(west, 1.75, 'horse');
      return {
        width: canvas.width,
        height: canvas.height,
        stale,
        reused,
        live: window.sampleDifference(horse, all),
        restored: window.sampleDifference(all, same),
        refreshed: window.sampleDifference(all, fresh),
      };
    },
    { west: stations[0], wet: pose(0, -32, 1.62, 0, -5, 29) },
  );
  assert(!check.stale && check.reused && check.live > 0);
  assert.equal(check.restored, 0);
  assert.equal(check.refreshed, 0);
  return check;
}
