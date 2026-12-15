// Set the executable paths or use the browsers installed by playwright-core.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, firefox, webkit } from 'playwright-core';
import { measure } from './measure.mjs';

const { values: args } = parseArgs({
  options: {
    accessibility: { type: 'boolean' },
    memory: { type: 'boolean' },
    angles: { type: 'boolean' },
    art: { type: 'boolean' },
    water: { type: 'boolean' },
    dial: { type: 'boolean' },
    compat: { type: 'string' },
    previews: { type: 'boolean' },
    portable: { type: 'boolean' },
    phone: { type: 'boolean' },
    software: { type: 'boolean' },
    tour: { type: 'boolean' },
    mobile: { type: 'boolean' },
    opening: { type: 'boolean' },
    detour: { type: 'boolean' },
    port: { type: 'string', default: '4173' },
    out: { type: 'string' },
  },
});
const origin = new URL('http://127.0.0.1:' + Number(args.port));
const url = origin + 'china-in-time/haiyantang/?inspect';
const out = args.out && resolve(args.out);
if (out) await mkdir(out, { recursive: true });
async function launch() {
  if (args.compat === 'firefox') {
    // Linux headless Firefox may not expose WebGL. Use a real or virtual display.
    return firefox.launch({
      executablePath: process.env.FIREFOX,
      headless: false,
      firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false },
    });
  }
  if (args.compat === 'webkit') return webkit.launch({ executablePath: process.env.WEBKIT });
  if (args.compat !== undefined) assert(['masked', 'rgba8'].includes(args.compat));
  return chromium.launch({
    executablePath: process.env.CHROMIUM,
    headless: true,
    args: args.software
      ? [
          '--enable-unsafe-swiftshader',
          '--use-gl=angle',
          '--use-angle=swiftshader',
          '--disable-dev-shm-usage',
        ]
      : [],
  });
}
const browser = await launch();
const errors = [];
const report = { engine: browser.version(), mobile: Boolean(args.mobile) };
const save = async (name, data) => {
  if (out) await writeFile(resolve(out, name + '.json'), JSON.stringify(data, null, 2) + '\n');
};
async function makePage(mobile = false, moving = false) {
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
    reducedMotion: moving ? 'no-preference' : 'reduce',
  });
  p.setDefaultTimeout(45000);
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (
      p.injecting &&
      /GLB: 503|GLB: invalid binary|Failed to load resource: .*503|Error creating WebGL context|Error creating WebGL2 context/.test(
        m.text(),
      )
    )
      return;
    errors.push(m.text().slice(0, 500));
  });
  p.on('request', (req) => {
    if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== origin.origin)
      errors.push('Unexpected network request ' + req.url());
  });
  return p;
}

try {
  if (args.memory) {
    assert(args.software && !args.compat, 'This audit targets Chromium with SwiftShader');
    const { memory } = await import('./memory-review.mjs');
    await memory(await makePage(args.mobile), url, report, save);
  } else if (args.detour) {
    const { detour } = await import('./review-steps.mjs');
    await detour(await makePage(args.mobile, true), url, report, out, args.mobile);
  } else if (args.opening) {
    const { introduction } = await import('./intro-review.mjs');
    await introduction(await makePage(args.mobile, true), url, report, out);
  } else if (args.dial) {
    const { clockReview } = await import('./clock-review.mjs');
    await clockReview(await makePage(args.mobile), url, report, out, args.portable);
  } else if (args.water) {
    const { waterStudy } = await import('./water-review.mjs');
    await waterStudy(await makePage(args.mobile), url, report, out, args.portable);
  } else if (args.art) {
    const { art } = await import('./art-review.mjs');
    await art(await makePage(args.mobile), url, report, out, args.portable);
  } else if (args.portable || args.phone) {
    const { offline, phoneTest } = await import('./review-steps.mjs');
    if (args.compat) {
      assert(['firefox', 'webkit'].includes(args.compat));
      report.browser = args.compat;
    }
    if (args.phone) await phoneTest(await makePage(true, true), report, out);
    else await offline(await makePage(args.mobile), report, out);
  } else if (args.accessibility) {
    assert(!args.compat, 'The accessibility tree check uses Chromium');
    const { accessibility } = await import('./accessibility.mjs');
    const page = await makePage(args.mobile);
    const records = await accessibility(page, url, args.mobile);
    await save('accessibility', records);
    report.checkpoints = records.map(({ state, names }) => [state, names.length]);
  } else if (args.angles) {
    const { angles } = await import('./angles.mjs');
    const page = await makePage(args.mobile);
    if (args.compat) {
      const { maskExtensions } = await import('./review-steps.mjs');
      await maskExtensions(page, args.compat);
      report.browser = args.compat;
    }
    report.angles = await angles(page, url, out, args.mobile);
  } else if (args.compat !== undefined) {
    const { compatibility } = await import('./review-steps.mjs');
    await compatibility(await makePage(), url, args.compat, report, out);
  } else if (args.previews) {
    const { previews } = await import('./previews.mjs');
    report.previews = await previews(await makePage(), url, out);
  } else if (args.tour) {
    const page = await makePage(args.mobile, true);
    const rows = await measure(page, url, report);
    await save('timeline', rows);
  } else {
    const { review } = await import('./review-steps.mjs');
    await review({ makePage, url, report, out, mobile: args.mobile });
  }
  assert.deepEqual(errors, []);
  await save('review', report);
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (errors.length) console.error(errors.slice(0, 6));
  await browser.close();
}
