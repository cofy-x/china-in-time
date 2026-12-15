// Run through review.mjs --dial [--mobile] [--portable].
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hours } from '../src/dial-views.ts';

export async function clockReview(page, url, report, out, portable) {
  await page.routeWebSocket('**', () => {});
  const network = [],
    models = [];
  page.on('request', (r) => {
    if (!/^https?:/.test(r.url())) return;
    const name = new URL(r.url()).pathname.split('/').at(-1);
    network.push(name);
    // Dev modules ending in .glb?import&url only describe an address.
    if (r.resourceType() !== 'script' && name.includes('.glb')) models.push(name);
  });
  if (portable) {
    await page.context().setOffline(true);
    url = pathToFileURL(resolve(import.meta.dirname, '../dist/001-Haiyantang.html')).href + '#inspect';
  }
  const { mobile } = report;
  const state = () => page.evaluate(() => window.haiyantang());
  const key = (k) => page.keyboard.press(k);
  const tap = (q) => (mobile ? page.locator(q).tap() : page.locator(q).click());
  const action = (what) => tap('button[data-dial="' + what + '"]');
  const hour = (i) => 'button[data-hour="' + i + '"]';
  const settle = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
  const ready = () => page.waitForFunction(() => window.haiyantang().dial?.casting === 'ready');
  const shots = [];
  async function check(name) {
    await settle();
    const issues = await page.evaluate(() => {
      const gl = document.querySelector('#world').getContext('webgl2');
      const nodes = document.querySelectorAll(
        '#water-study :is(button,h2,strong,[data-hour] small,.dial-caption,#dial-notes)',
      );
      const clipped = Array.from(nodes)
        .filter((n) => n.offsetWidth && getComputedStyle(n).visibility === 'visible')
        .filter((n) => {
          const r = n.getBoundingClientRect();
          return (
            r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5
          );
        })
        .map((n) => n.outerHTML.slice(0, 130));
      return [gl.getError(), gl.isContextLost(), clipped];
    });
    assert.deepEqual(issues, [0, false, []], name + ' ' + JSON.stringify(issues));
    if (out) await page.screenshot({ path: resolve(out, name + '.png') });
    shots.push(name);
    return (await state()).dial;
  }
  await page.goto(url + '&view=3&water=all&ink=etch&lang=' + (mobile ? 'en' : 'zh'));
  await page.waitForFunction(() => window.haiyantang?.().stats?.drawCount > 0);
  await settle();
  const prior = await state(),
    address = page.url();
  assert(!models.some((v) => v.startsWith('heads-')));
  await tap('#flow');
  await tap('[data-action=dial]');
  await ready();
  const first = await check('dial');
  assert.equal(first.mode, 'dial.horse');
  assert(!first.playing && !first.wide);
  for (let i = 0; i < hours.length; i++) {
    await tap(hour(i));
    await ready();
    const { animal } = hours[i];
    const snap = await check('time-' + animal);
    assert.equal(snap.mode, 'dial.' + animal);
    assert(!snap.playing && !snap.wide && !snap.sequence);
    assert.equal(snap.seconds, first.seconds);
    assert.equal(await page.locator('#water-study [data-hour][aria-pressed=true]').count(), 1);
    assert.equal(await page.locator(hour(i)).getAttribute('aria-pressed'), 'true');
  }
  await key('ArrowRight');
  assert.equal((await state()).dial.index, 0);
  await key('ArrowLeft');
  assert.equal((await state()).dial.index, 11);
  await key('Home');
  assert.equal((await state()).dial.index, 0);
  await key('End');
  assert.equal((await state()).dial.index, 11);
  await key('n');
  const noon = await check('noon');
  assert(noon.wide && noon.mode === 'noon' && !noon.casting);
  await action('wide');
  await page.waitForFunction(() => window.haiyantang().dial?.carving === 'ready');
  assert(!(await check('bowl')).wide);
  if (!portable) assert.equal(models.filter((name) => name.startsWith('carvings.glb')).length, 1);
  await key('v');
  await action('toggle');
  assert((await check('noon-unframed')).hidden);
  await key('h');
  await action('notes');
  assert(await page.locator('#dial-notes').isVisible());
  await check('notes');
  await key('Escape');
  assert(!(await page.locator('#dial-notes').isVisible()));
  const from = await page.locator(hour(3)).boundingBox(),
    to = await page.locator(hour(6)).boundingBox();
  await page.mouse.move(from.x + from.width * 0.5, from.y + from.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width * 0.5, to.y + to.height * 0.5, { steps: 6 });
  await page.mouse.up();
  assert.equal((await state()).dial.index, 6);
  await ready();
  const pane = await page.locator('.dial-pane').boundingBox();
  await page.mouse.move(pane.x + pane.width * 0.45, pane.y + pane.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(pane.x + pane.width * 0.14, pane.y + pane.height * 0.5, { steps: 3 });
  await page.mouse.up();
  const side = await check('oblique');
  assert(side.turn < -15);
  await key('ArrowUp');
  assert((await state()).dial.turn > side.turn);
  await action('wide');
  await tap(hour(12));
  await tap(hour(2));
  assert((await check('single-wide')).wide);
  await action('wide');
  await tap(hour(6));
  await ready();
  await action('sequence');
  await page.waitForFunction(() => window.haiyantang().dial?.index === 12);
  await action('play');
  const pause = (await state()).dial;
  assert(pause.seconds > first.seconds && !pause.sequence && !pause.playing);
  await key('Escape');
  await settle();
  const back = await state();
  for (const key of ['flow', 'clock', 'ink', 'phase', 'station', 'view', 'visible', 'lang', 'audio'])
    assert.deepEqual(back[key], prior[key], key);
  assert(!back.dial && !back.detail);
  assert.equal(page.url(), address);
  const textures = [back.stats.textures];
  for (const viewport of mobile
    ? [
        { width: 667, height: 375 },
        { width: 320, height: 568 },
      ]
    : [page.viewportSize(), page.viewportSize()]) {
    await page.setViewportSize(viewport);
    await page.focus('#world');
    await key('t');
    await ready();
    if (mobile) await check('dial-' + viewport.width);
    await key('n');
    await action('exit');
    await settle();
    textures.push((await state()).stats.textures);
  }
  assert.equal(new Set(textures).size, 1);
  if (portable) assert.deepEqual(network, []);
  assert(!models.some((v) => v.startsWith('dragon-study')));
  if (!portable)
    for (const id of [1, 2, 3]) assert(models.some((m) => m.startsWith('heads-' + id + '.glb')));
  report.dial = {
    shots,
    models,
    textures,
    turn: side.turn,
    seconds: pause.seconds,
    portable: !!portable,
  };
}
