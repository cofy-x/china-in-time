import { collectTour, tourStats } from './timing.mjs';
import assert from 'node:assert/strict';
import { floorAt, stations } from '../src/route.ts';

// Measure the same unaccelerated timeline that a visitor sees. An interval
// counts as walking only between consecutive draws at distinct camera poses.
export async function measure(page, url, report) {
  await page.addInitScript(() => {
    function firstDraw() {
      const stats = window.haiyantang?.()?.stats;
      if (!stats?.drawCount) requestAnimationFrame(firstDraw);
      else window.firstDraw = stats;
    }
    requestAnimationFrame(firstDraw);
  });
  async function visit(reload = false) {
    if (reload) await page.reload();
    else await page.goto(url);
    await page.waitForFunction(() => window.haiyantang?.().stats?.drawCount > 0);
    const ready = await page.evaluate(async () => {
      const next = () => new Promise((resolve) => requestAnimationFrame(resolve));
      await next();
      await next();
      return Math.round(performance.now());
    });
    await page.waitForFunction(() => {
      const s = window.haiyantang();
      return (!s.software && !s.low) || s.stats.walk !== undefined;
    });
    const resources = await page.evaluate(() =>
      [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].map(
        (entry) => ({
          path: entry.name.split('/').pop(),
          transfer: entry.transferSize,
          encoded: entry.encodedBodySize,
        }),
      ),
    );
    assert(resources.every((r) => !/^photo|^site/.test(r.path)));
    report[reload ? 'warm' : 'cold'] = {
      ready,
      first: await page.evaluate(() => window.firstDraw),
      resources,
      bytes: resources.reduce((n, r) => n + r.transfer, 0),
    };
  }
  await visit();
  await visit(true);
  const first = await page.evaluate(() => window.haiyantang());
  assert.equal(first.reduced, false);
  assert.equal(first.station, 0);
  report.software = first.software;
  report.start = first.stats;
  const sample = await page.evaluate(collectTour);
  const { rows } = sample;
  assert.deepEqual(rows.at(-1).view, stations[5]);
  for (const { view } of rows) assert.notEqual(floorAt('qing', view), undefined, 'Left the route');
  report.tour = tourStats(sample);
  return rows;
}
