// Rehearse the court, press, object table and return in one WebGL context.
// Use --art --portable to repeat from the single file with the network off.
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { animals } from '../src/evidence.ts';

export async function art(page, url, report, out, portable) {
  const { mobile } = report;
  const models = [];
  const network = [];
  const prints = [];
  const sessions = [];
  const shots = [];
  const tap = async (selector) => {
    const button = page.locator(selector).first();
    if (mobile) await button.tap();
    else await button.click();
  };
  const action = (key) => tap('button[data-action="' + key + '"]');
  const read = () => page.evaluate(() => window.haiyantang());
  const settle = () =>
    page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    );
  const shot = async (name) => {
    await settle();
    const check = await page.evaluate(() => {
      const el = document.querySelector('#world');
      const gl = el.getContext('webgl2');
      return [gl.isContextLost(), gl.getError(), document.documentElement.scrollWidth - innerWidth];
    });
    assert.deepEqual(check, [false, 0, 0], name);
    if (out) await page.screenshot({ path: resolve(out, name + '.png') });
    shots.push(name);
  };
  const key = async (text) => {
    await page.focus('#world');
    await page.keyboard.press(text);
  };
  const ready = async (light) => {
    await page.waitForFunction((light) => {
      const s = window.haiyantang?.();
      return (
        s?.stats?.drawCount > 0 &&
        s.light === light &&
        document.querySelector('#experience[data-status=ready]') &&
        document.querySelector('#departure').hidden
      );
    }, light);
    await settle();
  };
  const asset = (name) => models.some((item) => item.startsWith(name + '.glb'));
  page.on('request', (req) => {
    if (!/^https?:/.test(req.url())) return;
    const address = new URL(req.url());
    const file = address.pathname.split('/').at(-1);
    network.push(file);
    // In development Vite serves a tiny JS module for each ?url import.
    // The binary request comes later, when a visitor enters that room.
    const wrapper = req.resourceType() === 'script' && address.searchParams.has('url');
    if (file.includes('.glb') && !wrapper) models.push(file);
  });
  if (portable) {
    await page.context().setOffline(true);
    url = pathToFileURL(resolve(import.meta.dirname, '../dist/001-Haiyantang.html')).href + '#inspect';
  }
  await page.goto(url + '&lang=' + (mobile ? 'en' : 'zh'));
  await ready('rain');
  const start = await read();
  assert.equal(start.phase, 'qing');
  await shot('home');
  if (!portable) assert(asset('qing'));
  for (const light of ['moon', 'clear', 'rain']) {
    if (light === 'moon' && !mobile) await key('l');
    else await action('light');
    if (light === 'moon') await shot('light');
    await tap('#panel[open] [data-light="' + light + '"]');
    await ready(light);
    const state = await read();
    assert.deepEqual(state.view, start.view);
    assert.equal(state.clock, start.clock);
    await shot('court-' + light);
  }
  // The English mobile controls and desktop shortcuts should reach the
  // same three styles without fetching another GLB or moving the camera.
  for (const ink of ['etch', 'wash', 'colour']) {
    if (mobile) {
      await action('light');
      await tap('#panel[open] [data-ink="' + ink + '"]');
    } else await key('i');
    await page.waitForFunction((ink) => window.haiyantang().ink === ink, ink);
    assert.deepEqual((await read()).view, start.view);
    await shot('live-' + ink);
  }
  assert(
    models.every((m) => /^qing(-walk)?\.glb/.test(m)),
    models.join(' '),
  );
  for (const name of ['qing', 'qing-walk'])
    assert(models.filter((m) => m.startsWith(name + '.glb')).length <= 1, 'Repeated download ' + name);
  const openPress = async (atlas) => {
    if (mobile) await action(atlas ? 'atlas' : 'print');
    else await key('p');
    await page.waitForSelector('#proof[open]');
  };
  const proof = async () => {
    await page.waitForFunction(
      () => window.haiyantang().print?.ready || document.querySelector('#proof.press-error'),
      null,
      { timeout: 90000 },
    );
    assert((await read()).print.ready, 'The printable image did not finish');
    await page.waitForSelector('#proof a[href][download]');
  };
  const close = async () => {
    if (mobile) await tap('#proof [data-proof=exit]');
    else await page.keyboard.press('Escape');
    await page.waitForSelector('#proof[open]', { state: 'hidden' });
    await settle();
  };
  const save = async (name, style) => {
    if (style !== (await read()).print.style) await tap('#proof button[data-method="' + style + '"]');
    await proof();
    const s = await read();
    assert.equal(s.print.style, style);
    await shot(name);
    const visible = await page
      .locator('#proof img')
      .evaluate((img) => [img.naturalWidth, img.naturalHeight]);
    const event = page.waitForEvent('download');
    await tap('#proof a[download]');
    const download = await event;
    const file = download.suggestedFilename();
    assert(file.endsWith('.png') && file.includes(style));
    if (out) await download.saveAs(resolve(out, 'print-' + name + '.png'));
    const bytes = await readFile(await download.path());
    assert.equal(bytes.readUInt32BE(0), 0x89504e47);
    const dims = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
    assert.deepEqual(dims, visible, file);
    assert(dims.every((n) => n > 500) && bytes.length > 100000);
    prints.push({ file, dims, bytes: bytes.length });
    await download.delete();
  };
  await openPress(false);
  await save('folio', 'wash');
  await tap('#proof [data-proof=rim]');
  await proof();
  assert(!(await read()).print.paper);
  await save('unmounted', 'etch');
  await tap('#proof [data-proof=zoom]');
  await shot('zoom');
  await page.keyboard.press('-');
  await tap('#proof [data-proof=series]');
  await save('triptych', 'wash');
  assert((await read()).print.series);
  await close();
  assert.deepEqual((await read()).view, start.view);
  assert.equal((await read()).ink, 'colour');
  if (!portable) {
    assert(asset('photo') && asset('site'));
    assert(!models.some((m) => m.startsWith('heads-') || m.startsWith('dragon-study')));
  }
  await key('3');
  await page.waitForSelector('#magnify:visible');
  await settle();
  const saved = (await read()).view;
  await shot('north');
  await tap('#magnify');
  await shot('ox');
  if (!portable) assert(!asset('heads-1'));
  if (mobile) await action('portrait');
  else await key('h');
  const cast = async (name, other = false) => {
    await page.waitForFunction(
      ({ name, other }) => {
        const s = window.haiyantang();
        return s.portrait && s.figure === name && s.casting === 'ready' && s.alternateDragon === other;
      },
      { name, other },
    );
    await settle();
  };
  await cast('ox');
  if (!portable) assert(asset('heads-1') && !asset('heads-2') && !asset('heads-3'));
  for (const animal of Object.keys(animals)) {
    await tap('button[data-animal="' + animal + '"]');
    await cast(animal);
    await shot('head-' + animal);
    sessions.push(animal);
  }
  assert.equal(sessions.length, 12);
  if (!portable) assert(!asset('dragon-study'));
  await tap('[data-animal=dragon]');
  await cast('dragon');
  await page.locator('#glance').fill('-24');
  await shot('dragon-key');
  if (!mobile) {
    const lamp = page.locator('#glance');
    await lamp.focus();
    await page.keyboard.press('ArrowRight');
    assert((await read()).lamp > -24);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('h');
    assert(!(await read()).portrait);
    await lamp.focus();
    await page.keyboard.press('b');
  } else await action('dragon-study');
  await cast('dragon', true);
  assert.equal((await read()).lamp, -24);
  await shot('dragon-study');
  await page.focus('#glance');
  await page.keyboard.press('e');
  await page.waitForSelector('#panel[open] .notes');
  assert.deepEqual((await page.locator('#panel article small').allTextContents()).slice(0, 2), [
    'C083',
    'C082',
  ]);
  await shot('dragon-notes');
  await page.keyboard.press('Escape');
  await key('b');
  await cast('dragon');
  await shot('dragon-back');
  await tap('[data-animal=horse]');
  await cast('horse');
  await page.locator('#glance').fill('-32');
  await shot('grazing');
  await openPress(true);
  await save('atlas', 'colour');
  assert((await read()).print.gallery);
  await save('atlas-etch', 'etch');
  await close();
  await cast('horse');
  assert.equal((await read()).lamp, -32);
  await openPress(true);
  await proof();
  const rect = await page.locator('#proof img').boundingBox();
  const x = rect.x + 0.69 * rect.width,
    y = rect.y + 0.44 * rect.height;
  if (mobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await cast('dragon');
  await openPress(true);
  await page.locator('.portfolio select').selectOption('goat');
  await cast('goat');
  await openPress(true);
  await close();
  await cast('goat');
  await action('leave');
  await settle();
  assert.deepEqual((await read()).view, saved);
  await shot('restored');
  await openPress(false);
  await close();
  await shot('cancelled');
  assert.deepEqual((await read()).view, saved);
  if (portable) assert.deepEqual(network, []);
  else for (const name of ['heads-1', 'heads-2', 'heads-3', 'dragon-study']) assert(asset(name), name);
  report.art = { shots, sessions, prints, models, offline: !!portable };
}
