// Both directions need a fresh visit. A cached casting skips the failing fetch.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';

const { values } = parseArgs({
  options: { port: { type: 'string', default: '4173' }, software: { type: 'boolean' } },
});
const url = 'http://127.0.0.1:' + Number(values.port) + '/china-in-time/haiyantang/?inspect&view=3';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: values.software
    ? [
        '--enable-unsafe-swiftshader',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--disable-dev-shm-usage',
      ]
    : [],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 640 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(60000);
  const errors = [],
    requests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const switcher = page.locator('[data-action=dragon-study]');
  const note = page.locator('#attribution');
  const key = () => page.locator('#world').press('b');
  const files = ['heads-2', 'dragon-study'];
  await page.routeWebSocket('**', () => {});
  // Match Vite's GLB and the built portal's hashed gzip, never the import module.
  await page.route(/\/(heads-2|dragon-study)\.glb/, (route) => {
    if (route.request().resourceType() !== 'fetch') return route.continue();
    requests.push(new URL(route.request().url()).pathname.split('/').at(-1).split('.')[0]);
    return requests.length === 2 ? route.abort() : route.continue();
  });
  async function picture(study, status) {
    await page.waitForFunction(
      ({ study, status }) => {
        const s = window.haiyantang();
        return (
          s.figure === 'dragon' && s.portrait && s.alternateDragon === study && s.casting === status
        );
      },
      { study, status },
    );
    const frame = await page.locator('#world').evaluate(async (canvas) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return canvas.toDataURL();
    });
    assert(frame.length > 20000);
    return createHash('sha256').update(frame).digest('hex');
  }
  async function notes(study) {
    await page.click('[data-action=figure-notes]');
    const heading = await page.locator('#panel .notes h3').innerText();
    assert.equal(/合影试案|Group photo/.test(heading), study);
    const ids = await page.locator('#panel article small').allTextContents();
    assert.deepEqual(ids.slice(0, study ? 2 : 1), study ? ['C083', 'C082'] : ['C037']);
    await page.keyboard.press('Escape');
  }
  await page.goto(url);
  for (const study of [false, true]) {
    const i = Number(study);
    const [target, back] = study ? ['Group photo', 'Court head'] : ['前庭版', '合影试案'];
    requests.length = 0;
    if (study) await page.click('[data-action=lang]');
    await page.click('#experience[data-status=ready] #magnify');
    await page.click('[data-animal=dragon]');
    if (study) await page.click('[data-action=portrait]');
    else await switcher.click();
    const previous = await picture(!study, 'ready');
    assert.equal(await switcher.innerText(), target);
    if (study) await key();
    else await switcher.click();
    assert.equal(await picture(study, 'failed'), previous);
    assert.deepEqual(requests, [files[1 - i], files[i]]);
    assert.equal(await switcher.innerText(), target);
    assert((await note.innerText()).includes(target));
    await notes(!study);
    if (study) await switcher.click();
    else await key();
    assert.notEqual(await picture(study, 'ready'), previous);
    assert.deepEqual(requests, [files[1 - i], files[i], files[i]]);
    assert.equal(await switcher.innerText(), back);
    assert.match(await note.innerText(), study ? /C · .*D · .*disputed/ : /^C · .*版画/);
    await notes(study);
    console.log(target, requests.join(' → '), 'OK');
    await page.click('[data-action=leave]');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
