// Review the close cameras, the moving plate and the return to a precise route
// position. Run through scripts/review.mjs --water [--mobile] [--portable].
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { details } from '../src/water-views.ts';

export async function waterStudy(page, url, report, out, portable) {
  // Keep dev-server reloads from resetting a multi-minute sequence.
  await page.routeWebSocket('**', () => {});
  const { mobile } = report;
  const network = [];
  const models = [];
  page.on('request', (r) => {
    if (!/^https?:/.test(r.url())) return;
    const path = new URL(r.url()).pathname.split('/').at(-1);
    network.push(path);
    // In Vite's dev server a script ending in .glb?import only returns a URL.
    if (r.resourceType() !== 'script' && path.includes('.glb')) models.push(path);
  });
  if (portable) {
    await page.context().setOffline(true);
    url = pathToFileURL(resolve(import.meta.dirname, '../dist/001-Haiyantang.html')).href + '#inspect';
  }
  await page.goto(url + '&view=3&ink=etch&water=all&lang=' + (mobile ? 'en' : 'zh'));
  const state = () => page.evaluate(() => window.haiyantang());
  const settle = () =>
    page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    );
  const tap = (selector) => (mobile ? page.locator(selector).tap() : page.locator(selector).click());
  const tool = (name) => tap('[data-study="' + name + '"]');
  const key = (code) => page.keyboard.press(code);
  await page.waitForFunction(() => window.haiyantang?.().stats?.drawCount > 0);
  const initial = await state();
  const route = page.url();
  const shots = [];
  const shape = async (name) => {
    await settle();
    const health = await page.evaluate(() => {
      const el = document.querySelector('#world'),
        gl = el.getContext('webgl2');
      const clipped = [
        ...document.querySelectorAll('#water-study :is(button,select,input,h2,p,nav b,nav span)'),
      ]
        .filter((item) => item.offsetWidth && getComputedStyle(item).visibility === 'visible')
        .filter((item) => {
          const r = item.getBoundingClientRect();
          return r.x < -0.5 || r.y < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5;
        })
        .map((item) => item.outerHTML.slice(0, 120));
      const count = document.querySelector('#water-study nav span');
      if (count && count.offsetHeight > 1.9 * parseFloat(getComputedStyle(count).fontSize)) {
        clipped.push('Wrapped page number');
      }
      return [gl.isContextLost(), gl.getError(), clipped];
    });
    assert.deepEqual(health, [false, 0, []], name + ' ' + JSON.stringify(health));
    if (out) await page.screenshot({ path: resolve(out, name + '.png') });
    shots.push(name);
  };
  const seconds = async (value) => {
    await page.locator('#water-study input').evaluate((element, n) => {
      element.value = String(n);
      element.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    await settle();
    const { detail } = await state();
    assert.equal(detail.playing, false);
    assert.equal(detail.seconds, value);
  };
  const delta = () =>
    page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 340;
      c.height = 200;
      const ctx = c.getContext('2d');
      ctx.drawImage(document.querySelector('#world'), 0, 0, c.width, c.height);
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      const last = window.priorCloseUp;
      window.priorCloseUp = data;
      if (!last) return 0;
      let n = 0;
      for (let i = 0; i < data.length; i += 4)
        if (
          Math.abs(last[i] - data[i]) +
            Math.abs(last[i + 1] - data[i + 1]) +
            Math.abs(last[i + 2] - data[i + 2]) >
          6
        )
          n++;
      return n;
    });
  await tap('#flow');
  await shape('menu');
  await tap('[data-action=water-study]');
  await page.waitForFunction(() => window.haiyantang().detail);
  const first = await state();
  assert(initial.reduced && !first.detail.playing && first.detail.rate === 0.25);
  assert.equal(first.detail.id, 'twin');
  assert(!models.some((path) => /^(carvings|heads-|dragon-study)/.test(path)));
  const { width: w, height: h } = page.viewportSize();
  // The two carvings share a line of sight from the west. Test the actual
  // touch targets and two changes of lens without a camera or clock change.
  const planes = [];
  const aim = async (y) => {
    const px = Math.round(w * 0.5),
      py = Math.round(h * y);
    if (mobile) await page.touchscreen.tap(px, py);
    else await page.mouse.click(px, py);
    await settle();
    const { detail, stats } = await state();
    assert(stats.cached);
    assert.equal(detail.seconds, 1.7);
    planes.push(detail.distance);
    return detail.distance;
  };
  const rows = [];
  for (const [i, shot] of details.entries()) {
    if (i) await page.locator('#water-study select').selectOption(String(i));
    const material = shot.id === 'horse' ? 'casting' : shot.stone ? 'carving' : undefined;
    if (material) {
      await page.waitForFunction((key) => window.haiyantang().detail?.[key] === 'ready', material);
    }
    await seconds(0);
    await delta();
    await seconds(1.7);
    const changed = await delta();
    const { detail, stats } = await state();
    assert.equal(detail.id, shot.id);
    assert.equal(detail.index, i);
    for (const key of ['casting', 'carving'])
      assert.equal(detail[key], key === material ? 'ready' : undefined);
    assert.ok(stats.cached, shot.id);
    assert.ok(changed > 2, shot.id + ' did not move');
    rows.push({ view: detail.id, changed, textureCount: stats.textures, calls: stats.calls });
    await shape('detail-' + shot.id);
    if (shot.id === 'pendant') {
      await delta();
      const far = await aim(mobile ? 0.344 : 0.276);
      assert(far > 7.2 && far < 8.7, `Far focus at ${far}`);
      assert((await delta()) > 250);
      await shape('beyond-pendant');
      const close = await aim(0.533);
      assert(close > 3 && close < 3.65, `Near focus at ${close}`);
      assert((await delta()) > 250);
      await shape('near-pendant');
    }
  }
  if (!portable) {
    const requested = models.filter((path) => /^(carvings|heads-|dragon-study)/.test(path));
    assert.equal(requested.length, 2, JSON.stringify(requested));
    assert(requested.some((path) => path.startsWith('carvings.glb')));
    assert(requested.some((path) => path.startsWith('heads-2.glb')));
  }
  const pick = [Math.round(w * 0.48), Math.round(h * 0.43)];
  if (mobile) await page.touchscreen.tap(...pick);
  else await page.mouse.click(...pick);
  await shape('point');
  assert.equal(await page.locator('[data-study=reset]').isVisible(), true);
  const focus = (await state()).detail.distance;
  assert(Number.isFinite(focus) && focus > 0);
  await key('ArrowUp');
  assert((await state()).detail.target > focus);
  await tool('reset');
  await settle();
  assert.equal((await state()).detail.distance, details.at(-1).distance);
  await tool('water');
  await shape('dry');
  assert((await state()).detail.dry);
  assert(await page.locator('#water-study input').isDisabled());
  await tool('water');
  await tool('toggle');
  await shape('clear');
  assert((await state()).detail.hidden);
  await key('h');
  await key('ArrowRight');
  await settle();
  assert.equal((await state()).detail.index, 0);
  await key('ArrowLeft');
  await settle();
  assert.equal((await state()).detail.index, details.length - 1);
  await page.mouse.move(w * 0.25, h * 0.45);
  await page.mouse.down();
  await page.mouse.move(w * 0.73, h * 0.48, { steps: 5 });
  await page.mouse.up();
  await settle();
  assert.equal((await state()).detail.index, details.length - 2);
  await tool('play');
  await page.waitForFunction(() => window.haiyantang().detail?.seconds > 1.76);
  await tool('play');
  assert(!(await state()).detail.playing);
  await tool('speed');
  assert.equal((await state()).detail.rate, 1);
  await seconds(5.94);
  await tool('play');
  await page.waitForFunction(() => window.haiyantang().detail?.seconds === 6);
  await tool('play');
  assert((await state()).detail.seconds < 5);
  await tool('play');
  if (mobile) {
    await page.setViewportSize({ width: 844, height: 390 });
    await shape('landscape');
    await page.setViewportSize({ width: 320, height: 568 });
    await tool('next');
    await shape('compact');
    await page.setViewportSize({ width: w, height: h });
  }
  await key('Escape');
  await shape('back');
  const back = await state();
  assert.equal(back.detail, undefined);
  for (const k of ['clock', 'view', 'station', 'phase', 'flow', 'visible', 'ink', 'light', 'audio'])
    assert.deepEqual(back[k], initial[k], k);
  assert.equal(page.url(), route);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'flow');
  const textures = [];
  for (let i = 0; i < 3; i++) {
    await page.focus('#world');
    await key('f');
    await settle();
    assert.equal((await state()).detail.index, 0);
    await tool('exit');
    await settle();
    textures.push((await state()).stats.textures);
  }
  assert.equal(new Set(textures).size, 1);
  assert.equal(textures[0], back.stats.textures);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => !window.haiyantang().reduced);
  await page.focus('#world');
  await key('f');
  await page.waitForFunction(() => window.haiyantang().detail?.playing);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => window.haiyantang().detail?.playing === false);
  const loss = await page.evaluate(() => {
    const ext = document.querySelector('#world').getContext('webgl2').getExtension('WEBGL_lose_context');
    ext?.loseContext();
    return Boolean(ext);
  });
  if (loss) {
    await page.waitForFunction(() => document.querySelector('.hai').dataset.status === 'lost');
    assert(!(await page.locator('#water-study').isVisible()));
    await settle();
    await page.locator('#status [data-action=retry]').waitFor({ state: 'visible' });
    if (out) await page.screenshot({ path: resolve(out, 'lost.png') });
    shots.push('lost');
  }
  if (portable) assert.deepEqual(network, []);
  report.water = { rows, planes, focus, textures, loss, portable: Boolean(portable), shots, network };
  await page.close();
}
