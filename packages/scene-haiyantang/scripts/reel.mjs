// Run with a local Vite server. Draw fixed-time frames at full detail, then
// encode them separately. This never measures real-time frame performance.
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile, stat, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { cues, fps } from './reel-cues.mjs';

const { values: args } = parseArgs({
  options: {
    port: { type: 'string', default: '5173' },
    out: { type: 'string' },
    cover: { type: 'boolean' },
    proof: { type: 'boolean' },
    resume: { type: 'boolean' },
    hd: { type: 'boolean' },
    jobs: { type: 'string', default: '1' },
    oversample: { type: 'string', default: '1' },
    takes: { type: 'string' },
    encode: { type: 'boolean' },
    sound: { type: 'boolean' },
    software: { type: 'boolean' },
  },
});
const dist = resolve(import.meta.dirname, '../dist');
const folder = resolve(args.out ?? resolve(dist, args.proof ? 'storyboard' : 'frames'));
const origin = 'http://127.0.0.1:' + Number(args.port);
const url = origin + '/china-in-time/haiyantang/';
const camera = new URL(
  '../@fs' + pathToFileURL(resolve(import.meta.dirname, 'reel-camera.mjs')).pathname,
  url,
);
const width = args.proof && !args.hd ? 832 : 1920,
  height = (width * 9) / 16;
const selection = args.takes?.split(',') ?? cues.map((c) => c.key);
const list = cues.filter((c) => selection.includes(c.key));
const offset = (cue) => cues.slice(0, cues.indexOf(cue)).reduce((n, c) => n + c.views.length, 0);
const length = cues.reduce((n, c) => n + c.views.length, 0);
assert.equal(list.length, selection.length);
const errors = [];
assert(
  !args.cover || !(args.resume || args.encode || args.sound || args.proof || args.takes || args.hd),
  'The 4K cover is a separate print',
);
assert(
  !args.resume || !(args.encode || args.sound || args.proof),
  'Resume only a numbered frame sequence',
);
const oversample = Number(args.oversample);
assert([1, 1.5, 2].includes(oversample));
await mkdir(args.cover ? dist : folder, { recursive: true });
function file(cue, i) {
  return resolve(
    folder,
    args.proof
      ? cue.key + '-' + String(i).padStart(3, '0') + '.png'
      : String(offset(cue) + i).padStart(5, '0') + '.png',
  );
}
async function pageFor(browser) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('console', (event) => {
    if (event.type() === 'error' || /GL_INVALID|GL_OUT/.test(event.text()))
      errors.push(event.text().slice(0, 450));
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.routeWebSocket('**', () => {});
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== origin && u.protocol !== 'blob:' && u.protocol !== 'data:') return r.abort();
    if (u.pathname.endsWith('/haiyantang/entry.ts'))
      return r.fulfill({ contentType: 'application/javascript', body: 'export {};' });
    return r.continue();
  });
  await page.goto(url);
  return page;
}
// Resume is explicit. Only reuse frames from an unchanged source tree,
// browser and oversampling factor. Never keep a partially written PNG.
async function complete(name) {
  const b = await readFile(name).catch((e) => {
    if (e.code !== 'ENOENT') throw e;
  });
  return (
    b?.length > 20000 &&
    b.readUInt32BE(0) === 0x89504e47 &&
    b.readUInt32BE(16) === width &&
    b.readUInt32BE(20) === height &&
    b.subarray(-12).toString('hex') === '0000000049454e44ae426082'
  );
}
async function expose(browser, cue) {
  const missing = new Set();
  if (args.resume) {
    for (const i of cue.views.keys()) {
      if (!(await complete(file(cue, i)))) missing.add(i);
    }
    console.log(cue.key, 'to render', missing.size, '/', cue.views.length);
    if (!missing.size) return;
  }
  const page = await pageFor(browser);
  const start = performance.now();
  try {
    await page.evaluate(
      async ({ src, key, oversample }) => {
        const { camera } = await import(src);
        window.reel = await camera(key, oversample);
      },
      { src: camera.href, key: cue.key, oversample },
    );
    const last = cue.views.length - 1;
    const frames = args.proof
      ? cue.key === 'west'
        ? [0, 70, 86, 94, 104, 114, 124, 160, last]
        : [0, Math.floor(last * 0.37), Math.round(last * 0.56), Math.round(last * 0.84), last]
      : Array.from({ length: last + 1 }, (_, i) => i);
    for (const i of frames) {
      if (args.resume && !missing.has(i)) continue;
      const b = Buffer.from(await page.evaluate((i) => window.reel.frame(i), i), 'base64');
      assert.deepEqual(errors, []);
      assert.equal(b.readUInt32BE(16), width);
      assert.equal(b.readUInt32BE(20), height);
      assert(b.length > 20000);
      const name = file(cue, i);
      await writeFile(name + '.partial', b);
      await rename(name + '.partial', name);
      if (!args.proof && i === 0)
        console.log(cue.key, 'render', width * oversample, '×', height * oversample, 'at', fps, 'fps');
      if (i % 24 === 0 || i === last)
        console.log(cue.key, i + 1, '/', last + 1, Math.round((performance.now() - start) / 1000) + 's');
    }
    await page.evaluate(() => window.reel.dispose());
  } finally {
    await page.close();
  }
}
const sound = resolve(folder, 'reel.wav');
async function render() {
  const browser = await chromium.launch({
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
  try {
    if (args.cover) {
      const page = await pageFor(browser);
      const png = await page.evaluate(async (src) => (await import(src)).cover(), camera.href);
      await page.close();
      assert.deepEqual(errors, []);
      const bytes = Buffer.from(png, 'base64');
      assert.equal(bytes.readUInt32BE(16), 3840);
      assert.equal(bytes.readUInt32BE(20), 2160);
      const output = resolve(dist, '001-Haiyantang-cover.png');
      await writeFile(output + '.partial', bytes);
      await rename(output + '.partial', output);
      console.log(output);
    } else if (args.sound) {
      const { score } = await import('./reel-audio.mjs');
      const page = await pageFor(browser);
      await writeFile(sound, await score(page, cues));
      await page.close();
    } else {
      while (list.length) await expose(browser, list.shift());
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
if (!args.encode) {
  const jobs = Number(args.jobs);
  assert(Number.isInteger(jobs) && jobs >= 1);
  await Promise.all(
    Array.from({ length: args.sound || args.cover ? 1 : Math.min(jobs, list.length) }, render),
  );
} else {
  assert(!args.proof && list.length === cues.length);
  for (const cue of cues)
    for (const i of cue.views.keys()) assert((await stat(file(cue, i))).size > 20000);
  assert.equal((await readFile(sound)).length, 44 + (48000 * 4 * length) / fps);
  const output = resolve(dist, '001-Haiyantang.mp4');
  await mkdir(dist, { recursive: true });
  const result = spawnSync(
    'ffmpeg',
    [
      '-nostdin',
      '-y',
      '-v',
      'error',
      '-xerror',
      '-framerate',
      String(fps),
      '-i',
      resolve(folder, '%05d.png'),
      '-i',
      sound,
      '-t',
      String(length / fps),
      '-vf',
      'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '15',
      '-threads',
      '12',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-c:a',
      'aac',
      '-b:a',
      '256k',
      '-movflags',
      '+faststart',
      '-metadata',
      'title=海晏堂 · Haiyantang',
      '-metadata',
      'artist=China in Time',
      '-metadata',
      'comment=001 · Digital interpretation, west court',
      output,
    ],
    { stdio: 'inherit' },
  );
  if (result.error) throw result.error;
  assert.equal(result.status, 0);
  console.log(output);
}
