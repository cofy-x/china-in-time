import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { access } from 'node:fs/promises';
import { stations } from '../src/route.ts';
import { images } from '../src/registration.ts';

const read = (p) => p.evaluate(() => window.haiyantang());
async function ready(p) {
  await p.waitForSelector('#experience.ready');
  await p.waitForFunction(() => window.haiyantang()?.stats?.drawCount > 0);
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}
const aligned = (p) => p.waitForSelector('#comparison[data-capture=ready][open]');
const escape = (p) => p.keyboard.press('Escape');

// Hiding extensions tests the fallback paths. It cannot emulate GPU performance.
export async function maskExtensions(p, mode) {
  const masked = mode === 'masked' || mode === 'rgba8';
  if (masked) {
    await p.addInitScript((eightBit) => {
      const get = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function (key) {
        if (key === 'WEBGL_debug_renderer_info') return null;
        if (eightBit && ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].includes(key))
          return null;
        return get.call(this, key);
      };
    }, mode === 'rgba8');
  }
  return masked;
}

export async function compatibility(p, url, mode, report, out) {
  const masked = await maskExtensions(p, mode);
  const warnings = new Set();
  p.on('console', (msg) => {
    if (msg.type() === 'warning') warnings.add(msg.text().slice(0, 240));
  });
  const shot = async (name) => {
    if (out) await p.screenshot({ path: resolve(out, name + '.png') });
  };
  const check = async (phase, station) => {
    await ready(p);
    const state = await read(p);
    assert.deepEqual([state.lang, state.phase, state.station], ['en', phase, station]);
    assert(state.stats.triangles > 0);
    if (masked) assert.equal(state.software, false);
    return state;
  };
  await p.setViewportSize({ width: 1152, height: 720 });
  await p.goto(url + '&lang=en&view=3');
  const entry = await check('qing', 2);
  await shot('start');
  await p.locator('#magnify').click();
  const figures = mode === 'rgba8' ? ['rooster', 'horse', 'ox', 'rabbit', 'dragon'] : ['rooster'];
  for (const figure of figures) {
    await p.locator('[data-animal=' + figure + ']').click();
    assert.equal((await read(p)).figure, figure);
    await shot(figure);
  }
  await p.locator('[data-action=leave]').click();
  await p.keyboard.press('c');
  await aligned(p);
  await shot('pair');
  await escape(p);
  await p.waitForSelector('#comparison[open]', { state: 'detached' });
  await p.keyboard.press('Home');
  for (const [phase, source] of [
    ['photo', 'S002'],
    ['site', 'S014'],
  ]) {
    await p.locator('[data-phase=' + phase + ']').click();
    await check(phase, 0);
    await shot(phase);
    await p.locator('#read').click();
    await p.locator('[data-action=frame]').first().click();
    await p.waitForSelector('#sheet[open]');
    assert.equal((await read(p)).reference.source, source);
    await shot(phase + '-ref');
    await escape(p);
    await p.waitForSelector('#panel[open]');
    await escape(p);
  }
  await p.locator('#back').click();
  await p.waitForSelector('button.topic');
  await p.goBack();
  const back = await check('site', 0);
  report.compatibility = {
    mode,
    softwareDetected: entry.software,
    figures,
    reentry: back.phase,
    warnings: [...warnings],
  };
}

export async function phoneTest(p, report, out) {
  await p.context().setOffline(true);
  const file = resolve(import.meta.dirname, '../dist/001-Haiyantang-Test.html');
  const panel = p.locator('#device-check');
  // Check a fresh document with reduced motion and both system changes.
  // A hash-only navigation can be overwritten by the old visit saving its
  // station when the media query changes. Leave that document before timing.
  const english = panel.getByText('Start test', { exact: true });
  const reason = panel.getByText(/Reduced motion is enabled/);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(pathToFileURL(file).href + '#lang=en&quality=high');
  await reason.waitFor();
  assert(!(await english.isVisible()));
  assert((await read(p)).reduced);
  if (out) await p.screenshot({ path: resolve(out, 'reduced.png') });
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await english.waitFor();
  await p.waitForFunction(() => !window.haiyantang().reduced);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await reason.waitFor();
  assert(!(await english.isVisible()));
  report.reduced = true;
  await p.goto('about:blank');
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  const start = panel.getByText('开始测量', { exact: true });
  await p.goto(pathToFileURL(file).href);
  await start.waitFor();
  if (out) await p.screenshot({ path: resolve(out, 'begin.png') });
  assert((await read(p)).low);
  await panel.getByText('切至常规画质').tap();
  await panel.locator('small').filter({ hasText: '常规画质' }).waitFor();
  await start.tap();
  await p.waitForFunction(() => window.haiyantang().state === 'tour');
  await p.locator('#tour').tap();
  await panel.getByText('本次未计分').waitFor();
  assert(!(await read(p)).low);
  await panel.getByText('重试').tap();
  await start.tap();
  await p.waitForFunction(() => window.haiyantang().state === 'tour');
  await p.setViewportSize({ width: 844, height: 390 });
  await panel.getByText('本次未计分').waitFor();
  assert.notEqual((await read(p)).state, 'tour');
  await p.setViewportSize({ width: 390, height: 844 });
  report.interrupted = ['pause', 'resize'];
  await panel.getByText('切至低画质').tap();
  await start.tap();
  const field = panel.locator('textarea');
  await panel
    .locator('h2')
    .filter({ hasText: /六站完成|本次未计分/ })
    .waitFor({ timeout: 440000 });
  assert(await field.isVisible(), await panel.innerText());
  const data = JSON.parse(await field.inputValue());
  assert.equal(data.quality, 'low');
  assert(data.tour.walking.count > 100);
  assert(data.tour.walking.p95 >= data.tour.walking.median);
  assert.equal((await read(p)).station, 5);
  report.mobile = true;
  report.deviceCheck = data;
  if (out) await p.screenshot({ path: resolve(out, 'report.png') });
}

export async function offline(page, report, out) {
  const file = resolve(import.meta.dirname, '../dist/001-Haiyantang.html');
  await page.context().setOffline(true);
  const network = [];
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) network.push(req.url());
  });
  await page.goto(pathToFileURL(file).href + '#inspect');
  await ready(page);
  assert.equal((await read(page)).phase, 'qing');
  assert(await page.locator('#back').isHidden());
  await page.keyboard.press('c');
  await aligned(page);
  await escape(page);
  await page.locator('[data-action=lang]').first().click();
  for (const phase of ['photo', 'site']) {
    await page.locator('[data-phase=' + phase + ']').click();
    await ready(page);
    assert.equal((await read(page)).phase, phase);
  }
  await page.keyboard.press('2');
  await page.reload();
  await ready(page);
  const { lang, phase, station } = await read(page);
  assert.deepEqual([lang, phase, station], ['en', 'site', 1]);
  await page.locator('#read').click();
  await page.locator('#panel[open]').waitFor();
  if (out) await page.screenshot({ path: resolve(out, 'offline.png') });
  assert.deepEqual(network, []);
  report.offline = { lang, phase, station, network };
}

export async function review({ makePage, url, report, out, mobile }) {
  const page = await makePage(mobile);
  const act = (name) =>
    page
      .locator('[data-action="' + name + '"]:visible')
      .first()
      .click();
  const phase = async (name) => {
    await page.locator('[data-phase=' + name + ']').click();
    await page.waitForFunction((k) => window.haiyantang().phase === k, name);
    await ready(page);
  };
  const sizes = [];
  async function photo(name) {
    await ready(page);
    if (out) await page.screenshot({ path: resolve(out, name + '.png') });
    const broken = await page.evaluate(() =>
      [...document.querySelectorAll('button,a,select,h1,h2,#note,#periods')]
        .filter((e) => {
          const b = e.getBoundingClientRect();
          if (!b.width || !b.height || e.closest('dialog:not([open])')) return false;
          return (
            b.x < -0.5 ||
            b.right > innerWidth + 1 ||
            (!e.closest('dialog') && (b.y < 0 || b.bottom > innerHeight + 1))
          );
        })
        .map((e) => e.outerHTML.slice(0, 96)),
    );
    assert.deepEqual(broken, [], name + ' overflow ' + JSON.stringify(broken));
    const { stats } = await read(page);
    sizes.push([name, stats.width, stats.height, stats.geometries, stats.textures]);
  }
  async function shotAt(stop, name) {
    if (mobile) await page.locator('#choose select').selectOption(String(stop - 1));
    else await page.keyboard.press(String(stop));
    await photo(name);
    assert.deepEqual((await read(page)).view, stations[stop - 1]);
  }
  async function reference(name) {
    const original = await read(page);
    await page.locator('#read').click();
    await act('frame');
    await page.waitForSelector('#sheet[open]');
    const expected = { qing: 'S001', photo: 'S002', site: 'S014' };
    assert.equal((await read(page)).reference.source, expected[original.phase]);
    assert.match(await page.locator('#original').getAttribute('href'), /^https:\/\//);
    const visibleMode = async () => {
      const header = page.locator('#sheet header');
      const label = header.locator('#sheet-mode');
      assert(await label.isVisible());
      assert.match(await label.innerText(), /模型|Model/);
      assert(await header.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      assert(await page.locator('#sheet aside').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    };
    await visibleMode();
    await photo(name);
    const misses = () =>
      page.locator('[data-point]').evaluateAll((points) =>
        points
          .filter((el) => {
            const b = el.getBoundingClientRect();
            return !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
          })
          .map((el) => el.getAttribute('aria-label')),
      );
    assert.deepEqual(await misses(), []);
    if (mobile) {
      for (const [width, height] of [
        [320, 568],
        [568, 282],
        [390, 844],
      ]) {
        await page.setViewportSize({ width, height });
        await visibleMode();
        await photo(name + '-' + width);
        assert.deepEqual(await misses(), []);
        if (width === 568 && original.phase === 'qing') {
          await page.locator('[data-point="3"]').click();
          await visibleMode();
          await page.locator('#sheet aside').evaluate((el) => el.scrollTo(100, 100));
          await page.locator('[data-point="2"]').click();
          assert(await page.locator('#sheet aside').evaluate((el) => !el.scrollLeft && !el.scrollTop));
        }
      }
    }
    await page.locator('[data-point="1"]').click();
    await page.keyboard.press('ArrowRight');
    assert.equal((await read(page)).reference.selected, 2);
    const match = () => page.locator('#match-line').evaluate((el) => !el.hidden);
    assert.equal(await match(), original.phase !== 'photo');
    if (original.phase === 'qing') {
      for (const index of [2, 3, 4, 5]) {
        await page.locator('[data-point="' + index + '"]').click();
        assert(await match());
        await photo(name + '-model-' + (index + 1));
      }
      await page.locator('[data-point="2"]').click();
    } else if (original.phase === 'photo') {
      await page.locator('[data-point="3"]').click();
      assert(await match());
      assert.equal(await page.locator('#match-line.aligned').count(), 1);
      await photo(name + '-fit');
      await page.locator('[data-point="2"]').click();
    } else if (original.phase === 'site') await photo(name + '-disk');
    await page.locator('#mark-detail').click();
    await visibleMode();
    assert.equal(await match(), false);
    assert((await read(page)).reference.detail);
    assert(!(await page.locator('#points button').first().isVisible()));
    const marks = images[original.phase][0].marks;
    const count = marks.length;
    for (let i = 0; i < count; i++) {
      const selected = (2 + i) % count;
      assert.equal((await read(page)).reference.selected, selected);
      assert.equal(
        (await page.locator('#point-code').innerText()).slice(0, 4),
        marks[selected].model.claim,
      );
      await photo(name + '-detail-' + (selected + 1));
      await visibleMode();
      await page.locator('#mark-next').click();
    }
    await page.locator('#mark-detail').click();
    assert(!(await read(page)).reference.detail);
    assert(await page.locator('#points button').first().isVisible());
    assert.equal((await page.locator('#point-code').innerText()).slice(0, 4), marks[2].claim);
    if (original.phase === 'photo') {
      await page.locator('#pair-flip').click();
      assert.equal((await read(page)).reference.source, 'S063');
      assert.equal((await read(page)).reference.selected, 2);
      assert.deepEqual(await misses(), []);
      await visibleMode();
      await page.locator('[data-point="3"]').click();
      assert(await match());
      await photo('framing-child');
      await page.locator('#mark-detail').click();
      for (let i = 3; i >= 0; i--) {
        assert.equal((await read(page)).reference.selected, i);
        await photo('framing-child-detail-' + (i + 1));
        await page.locator('#mark-prev').click();
      }
      await page.locator('#pair-flip').click();
      assert.equal((await read(page)).reference.source, 'S002');
      assert.equal((await read(page)).reference.selected, 3);
      assert((await read(page)).reference.detail);
    } else if (original.phase === 'site') {
      await page.locator('#pair-flip').click();
      const shifted = await read(page);
      assert.equal(shifted.reference.source, 'S027');
      assert.equal(shifted.reference.selected, 2);
      assert(await match());
      await photo('framing-south');
      await page.locator('#mark-detail').click();
      for (let index = 2; index >= 0; index--) {
        assert.equal((await read(page)).reference.selected, index);
        await photo('framing-south-detail-' + (index + 1));
        await page.locator('#mark-prev').click();
      }
    }
    await escape(page);
    await page.waitForSelector('#panel[open]');
    await escape(page);
    await ready(page);
    const restored = await read(page);
    assert.deepEqual(restored.view, original.view);
    assert.deepEqual(restored.visible, original.visible);
    assert(!restored.reference);
  }
  await page.goto(url);
  await photo('west');
  await reference('framing-qing');
  assert.equal((await read(page)).low, Boolean(mobile));
  assert.equal((await read(page)).audio, false);
  await act('sound');
  await page.waitForFunction(() => window.haiyantang().audio);
  await act('sound');
  await act('guide');
  await photo('guide');
  await escape(page);
  await act('layers');
  await page.locator('[data-option=setting]').uncheck();
  await escape(page);
  await photo('anchors');
  assert.equal((await read(page)).visible.setting, false);
  await page.locator('#layers').click();
  assert.equal((await read(page)).visible.setting, true);
  await page.locator('#read').click();
  assert(await page.locator('#panel article a').count());
  await page.locator('#topic').selectOption('water');
  await page.locator('summary').click();
  await photo('notes');
  await escape(page);
  for (const key of ['all', 'still', 'horse']) {
    await page.locator('#flow').click();
    await page.locator('[data-flow=' + key + ']').click();
    assert.equal((await read(page)).flow, key);
    if (key !== 'horse') await photo(key);
  }
  await shotAt(2, 'shell');
  await shotAt(3, 'zodiac');
  await page.locator('#magnify').click();
  await photo('ox');
  assert(await page.locator('#world').evaluate((el) => document.activeElement === el));
  await page.locator('[data-animal=horse]').click();
  await photo('horse');
  assert.equal((await read(page)).figure, 'horse');
  await act('figure-notes');
  assert.equal(await page.locator('#topic').inputValue(), 'zodiac');
  await escape(page);
  await act('lang');
  await page.locator('[data-animal=dragon]').click();
  await photo('dragon-en');
  assert.match(await page.locator('#attribution').innerText(), /^C/);
  if (mobile) {
    for (const [width, height] of [
      [320, 568],
      [568, 282],
      [640, 288],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await photo('detail-' + width);
      const buttons = ['lang', 'straight', 'figure-notes', 'leave'];
      for (const name of buttons) {
        const btn = page.locator('[data-action=' + name + ']').first();
        assert(await btn.isVisible(), name);
        // The language button and the notes previously overlapped in landscape.
        assert(
          await btn.evaluate((el) => {
            const b = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
          }),
          name + ' obscured at ' + width,
        );
      }
    }
  }
  await act('leave');
  assert.deepEqual((await read(page)).view, stations[2]);
  if (mobile) {
    await touch(page, photo);
  } else {
    await desktop(page, photo, shotAt);
  }
  await act('lang');
  const memory = [];
  for (let n = 0; n < 3; n++) {
    const pass = [];
    for (const k of ['photo', 'site', 'qing']) {
      await phase(k);
      if (!n) await photo('period-' + k);
      if (!n && k !== 'qing') await reference('framing-' + k);
      if (!n && k === 'site') {
        await act('layers');
        await page.locator('[data-option=fence]').uncheck();
        await escape(page);
        await photo('unfenced');
        assert.equal((await read(page)).visible.fence, false);
        await page.locator('#layers').click();
        await ready(page);
      }
      const { stats, view } = await read(page);
      assert.deepEqual(view, stations[0]);
      pass.push([k, stats.geometries, stats.textures]);
    }
    memory.push(pass);
  }
  assert.deepEqual(memory[2], memory[1]);
  report.cycles = memory;
  await act('layers');
  await page.locator('[data-option=vegetation]').uncheck();
  await escape(page);
  await act('guide');
  await page.locator('[data-option=low]').click();
  await ready(page);
  assert.equal((await read(page)).low, !mobile);
  assert.equal((await read(page)).visible.vegetation, false);
  assert.equal(new URL(page.url()).searchParams.get('quality'), mobile ? 'high' : 'low');
  await page.locator('#layers').click();
  await photo('quality');
  await page.locator('#back').click();
  await page.waitForSelector('button.topic');
  assert.equal(await page.locator('button.topic').count(), 17);
  assert(!(await page.evaluate(() => window.haiyantang)));
  await page.goBack();
  await photo('reentry');
  assert.equal((await read(page)).phase, 'qing');
  assert.equal((await read(page)).low, !mobile);
  report.sizes = sizes;
  await page.close();
  if (!mobile) await fallbacks(makePage, url, report, out);
}

async function desktop(p, photo, shotAt) {
  await shotAt(4, 'stairs');
  await shotAt(5, 'door');
  await p.keyboard.press('c');
  await aligned(p);
  const original = (await read(p)).comparison;
  assert(original.shifted);
  assert(original.view.fov < 20);
  await photo('door-pair');
  await p.locator('#divider').press('ArrowRight');
  assert.equal((await read(p)).comparison.split, 51);
  await escape(p);
  assert.deepEqual((await read(p)).view, stations[4]);
  await shotAt(6, 'return');
  await p.locator('[data-phase=photo]').click();
  await ready(p);
  const moved = await read(p);
  assert.equal(moved.phase, 'photo');
  assert(moved.station < 3);
  assert.deepEqual(moved.view, stations[moved.station]);
  await p.waitForSelector('#notice');
  assert.match(await p.locator('#notice').innerText(), /Moved to the west/);
  await p.locator('[data-phase=qing]').click();
  await ready(p);
  assert(!(await p.locator('#notice').isVisible()));
  await p.locator('[data-action=lang]').click();
  await shotAt(1, 'axial');
  await p.keyboard.press('c');
  await aligned(p);
  await photo('compare');
  await p.locator('#other').selectOption('site');
  await aligned(p);
  await photo('site-pair');
  await escape(p);
  await ready(p);
  // Small pointer drift is still a pick. It must not rotate the camera too.
  await p.mouse.move(720, 452);
  await p.mouse.down();
  await p.mouse.move(724, 452);
  await p.mouse.up();
  await p.waitForSelector('#panel article');
  assert.deepEqual((await read(p)).view, stations[0]);
  await photo('picked');
  await escape(p);
  await p.keyboard.press('h');
  await photo('clean');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Space');
  assert.equal((await read(p)).state, 'tour');
  await p.keyboard.press('Space');
  assert.equal((await read(p)).state, 'paused');
  await p.keyboard.down('w');
  await p.waitForFunction(() => window.haiyantang().view.y > -33);
  await p.keyboard.up('w');
  await p.keyboard.down('d');
  await p.waitForFunction(() => window.haiyantang().view.x > 0.52);
  await p.keyboard.up('d');
  await p.keyboard.down('ArrowRight');
  await p.waitForFunction(() => window.haiyantang().view.yaw > 0.13);
  await p.keyboard.up('ArrowRight');
  await p.mouse.wheel(0, -90);
  await p.waitForFunction(() => window.haiyantang().view.fov < 41);
  await p.mouse.move(580, 410);
  await p.mouse.down();
  await p.mouse.move(755, 437, { steps: 7 });
  await p.mouse.up();
  await p.waitForFunction(() => window.haiyantang().stats.width === innerWidth);
  await photo('on-foot');
  await p.keyboard.press('Home');
  await p.locator('[data-action=lang]').click();
}

async function touch(p, photo) {
  const session = await p.context().newCDPSession(p);
  const dispatch = (type, ...locations) =>
    session.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: locations.map(([x, y], id) => ({ x, y, id })),
    });
  const box = await p.locator('#stick').boundingBox();
  // The third stop faces the figures across the water. Aim left of
  // them to reach the north stair. Straight ahead must stop at the rim.
  await dispatch('Start', [box.x + box.width * 0.21, box.y + box.height * 0.29]);
  await p.waitForFunction(() => window.haiyantang().view.y > -15.1);
  await dispatch('End');
  const foot = await read(p);
  assert(foot.view.x < -9.42 && foot.view.x > -11.2);
  await dispatch('Start', [112, 388], [236, 388]);
  await dispatch('Move', [82, 390], [284, 390]);
  await dispatch('End');
  await p.waitForFunction(() => window.haiyantang().view.fov < 31);
  await p.locator('[data-action=compare]').first().tap();
  await aligned(p);
  await dispatch('Start', [195, 420]);
  await dispatch('Move', [286, 420]);
  await dispatch('End');
  assert((await read(p)).comparison.split > 60);
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(() => window.haiyantang().stats.width === Math.round(innerWidth * 1.2));
    await aligned(p);
    await photo('pair-' + width);
    assert((await read(p)).comparison.split > 60);
  }
  await p.locator('[data-action=return]').tap();
  await p.locator('button[data-station="0"]').tap();
  for (const [width, height] of [
    [512, 375],
    [320, 568],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await photo('mobile-' + width);
  }
  // The initial English view is still centred on the shell. A synthetic
  // click after pointerup once opened the landmark sheet over the notes.
  await p.touchscreen.tap(194, 444);
  await p.waitForSelector('#panel[open]');
  assert.equal(await p.locator('dialog[open]').count(), 1);
  assert.equal(await p.locator('#panel details[open]').count(), 0);
  await p.locator('#panel button[data-action=close]').tap();
  assert.equal(await p.locator('dialog[open]').count(), 0);
  await session.detach();
}

async function fallbacks(makePage, url, report, out) {
  const p = await makePage();
  p.injecting = true;
  await p.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      constructor(...options) {
        super(...options);
        window.reviewAudio = this;
      }
      resume() {
        if (window.denyResume)
          return Promise.reject(new DOMException('Audio blocked in review', 'NotAllowedError'));
        return super.resume();
      }
    };
  });
  const checkAudio = (state) => p.waitForFunction((s) => window.reviewAudio?.state === s, state);
  await p.route(/\/photo\.glb(?:[^/?]*\.gz)?$/, (route) => route.fulfill({ status: 503 }));
  await p.goto(url);
  await ready(p);
  const denyResume = (value) =>
    p.evaluate((v) => {
      window.denyResume = v;
    }, value);
  const sound = () => p.locator('[data-action=sound]').click();
  await denyResume(true);
  await sound();
  await checkAudio('closed');
  assert.equal((await read(p)).audio, false);
  await p.waitForSelector('#notice');
  await denyResume(false);
  await sound();
  await checkAudio('running');
  assert(await p.locator('#notice').isHidden());
  await p.locator('#read').click();
  await p.locator('[data-action=frame]').first().click();
  await p.waitForSelector('#sheet[open]');
  await checkAudio('suspended');
  await denyResume(true);
  await escape(p);
  await checkAudio('closed');
  assert.equal((await read(p)).audio, false);
  await escape(p);
  await denyResume(false);
  report.audioDeniedTwice = true;
  await p.locator('[data-action=sound]').click();
  await checkAudio('running');
  await p.keyboard.press('c');
  await p.waitForSelector('[data-action=recapture]');
  await checkAudio('suspended');
  await p.unrouteAll();
  await p.locator('[data-action=recapture]').click();
  await aligned(p);
  await escape(p);
  await checkAudio('running');
  let failSite;
  const delay = new Promise((resolve) => (failSite = resolve));
  await p.route(/\/site\.glb(?:[^/?]*\.gz)?$/, async (route) => {
    await delay;
    await route.fulfill({ status: 503 });
  });
  await p.locator('[data-phase=site]').click();
  try {
    await checkAudio('suspended');
  } finally {
    failSite();
  }
  await p.waitForSelector('[data-status=failed]');
  await checkAudio('closed');
  assert.equal((await read(p)).audio, false);
  report.audioRecovery = true;
  await p.locator('#status [data-action=read]').click();
  await p.waitForSelector('#panel article');
  await escape(p);
  await p.unrouteAll();
  // A successful status code with the wrong body must not poison the
  // in-memory model cache or leave a retry pointed at a failed asset.
  let siteRequests = 0;
  await p.route(/\/site\.glb(?:[^/?]*\.gz)?$/, (route) => {
    if (++siteRequests === 1)
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!DOCTYPE html><title>Missing model</title>',
      });
    return route.continue();
  });
  await p.locator('[data-action=retry]').click();
  await p.waitForSelector('[data-status=failed]');
  assert.equal(siteRequests, 1);
  await p.locator('[data-action=retry]').click();
  await ready(p);
  assert.equal(siteRequests, 2);
  report.invalidModelRecovery = true;
  assert.equal((await read(p)).phase, 'site');
  const extension = await p.evaluate(() => {
    const ext = document.querySelector('#world').getContext('webgl2').getExtension('WEBGL_lose_context');
    ext?.loseContext();
    return Boolean(ext);
  });
  if (extension) {
    await p.waitForSelector('[data-status=lost]');
    await p.locator('[data-action=retry]').click();
    await ready(p);
    assert.equal((await read(p)).phase, 'site');
  }
  report.contextRestore = extension ? 'reloaded' : 'untested';
  await p.close();
  const text = await makePage();
  text.injecting = true;
  await text.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.startsWith('webgl') ? null : original.call(this, kind, ...args);
    };
  });
  await text.goto(url + '&phase=photo&lang=en');
  await text.waitForSelector('[data-status=unsupported]');
  await text.locator('[data-phase=site]').click();
  await text.waitForSelector('[data-status=unsupported]');
  assert.equal(await text.locator('#first-view').isVisible(), true);
  assert.match(
    await text.locator('#first-view').evaluate((el) => getComputedStyle(el).backgroundImage),
    /site-west/,
  );
  if (out) {
    await text.screenshot({ path: resolve(out, 'fallback.png') });
    await text.setViewportSize({ width: 320, height: 568 });
    await text.screenshot({ path: resolve(out, 'fallback-narrow.png') });
  }
  const readButton = text.locator('#status [data-action=read]');
  await readButton.press('Enter');
  await text.waitForSelector('#panel article');
  assert.match(await text.locator('#panel .lead').innerText(), /February 2021/);
  await escape(text);
  assert(await readButton.evaluate((el) => document.activeElement === el));
  report.textOnly = true;
  const catalog = resolve(import.meta.dirname, '../../../apps/portal/dist/China-in-Time.html');
  const built = await access(catalog).then(
    () => true,
    () => false,
  );
  if (built) {
    await text.context().setOffline(true);
    await text.goto(pathToFileURL(catalog).href);
    await text.waitForSelector('button.topic');
    assert.equal(await text.locator('button.topic').count(), 17);
    assert(
      !(await text.evaluate(() =>
        performance.getEntriesByType('resource').some((r) => r.name.startsWith('http')),
      )),
    );
  }
  report.offlineCatalog = built;
  await text.close();
}

// Test the actual raycast on three floors, then interrupt the camera
// halfway up the stair without changing which passage the notes describe.
export async function detour(p, url, report, out, mobile) {
  const shot = async (name) => {
    if (out) await p.screenshot({ path: resolve(out, name + '.png') });
  };
  const { width, height } = p.viewportSize();
  const x = Math.round(width * 0.51),
    y = Math.round(height * 0.49);
  await p.goto(url + '&water=still');
  await ready(p);
  await p.keyboard.down('PageDown');
  await p.waitForFunction(() => window.haiyantang().view.pitch < -0.72);
  await p.keyboard.up('PageDown');
  const claims = [];
  for (const [phase, id] of [
    ['qing', 'C088'],
    ['photo', 'C090'],
    ['site', 'C091'],
  ]) {
    if (phase !== 'qing') await p.locator('[data-phase=' + phase + ']').click();
    await p.waitForFunction((phase) => window.haiyantang().phase === phase, phase);
    await ready(p);
    await p.waitForFunction(() => !window.haiyantang().stats.walk);
    if (mobile) await p.touchscreen.tap(x, y);
    else await p.mouse.click(x, y);
    const code = await p.locator('#panel article small').first().textContent({ timeout: 10000 });
    assert.equal(code, id);
    claims.push(code);
    await shot(phase + '-paving');
    await escape(p);
  }
  report.ground = claims;
  await p.locator('[data-phase=qing]').click();
  await ready(p);
  await p.keyboard.press('3');
  await ready(p);
  await p.locator('#tour').click();
  await p.waitForFunction(
    () => {
      const j = window.haiyantang();
      return j.passage === 'north' && j.view.z > 2.35;
    },
    null,
    { timeout: 90000 },
  );
  if (mobile) {
    const c = await p.context().newCDPSession(p);
    const send = (type, d = 0) =>
      c.send('Input.dispatchTouchEvent', {
        type: 'touch' + type,
        touchPoints: type === 'End' ? [] : [{ x: x - d, y, id: 1 }],
      });
    await send('Start');
    await send('Move', 68);
    await send('Move', 106);
    await send('End');
    await c.detach();
  } else {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x - 181, y + 18, { steps: 4 });
    await p.mouse.up();
  }
  await p.waitForFunction(() => window.haiyantang().state === 'paused');
  const off = await read(p);
  assert.equal(off.passage, 'north');
  assert.equal(off.station, 2);
  assert(await p.locator('#magnify').isHidden());
  await shot('detour');
  await p.keyboard.press('e');
  await p.locator('#panel[open]').waitFor();
  assert.equal(await p.locator('#topic').inputValue(), 'stairs');
  await escape(p);
  const again = await read(p);
  assert.deepEqual(again.view, off.view);
  await p.locator('#tour').click();
  await p.waitForFunction((y) => window.haiyantang().view.y > y + 0.12, off.view.y);
  const joined = await read(p);
  assert.equal(joined.state, 'tour');
  assert.equal(joined.passage, 'north');
  assert(Math.hypot(joined.view.x - off.view.x, joined.view.y - off.view.y) < 1);
  assert(Math.abs(joined.view.yaw - off.view.yaw) > 0.06);
  await p.locator('#tour').click();
  await p.waitForFunction(() => !window.haiyantang().stats.walk);
  await shot('resumed');
  report.detour = { off: off.view, back: joined.view, topic: 'stairs' };
}
