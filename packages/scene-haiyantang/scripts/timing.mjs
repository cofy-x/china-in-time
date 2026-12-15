// Shared by Playwright and the opt-in device page. Keep both functions
// self-contained so they run in the page without any network imports.
export function collectTour(interrupted = () => false) {
  return new Promise((resolve, reject) => {
    const rows = [];
    const gaps = [];
    const start = performance.now();
    let previousTime;
    let count = -1;
    document.querySelector('#tour').click();
    function read(now) {
      if (previousTime !== undefined) gaps.push(now - previousTime);
      previousTime = now;
      const snapshot = window.haiyantang?.();
      if (
        interrupted() ||
        !snapshot?.stats ||
        snapshot.phase !== 'qing' ||
        document.hidden ||
        document.getElementById('experience')?.dataset.status !== 'ready'
      ) {
        reject(Error('Scene interrupted'));
        return;
      }
      const { stats, state, view, station } = snapshot;
      if (stats.drawCount !== count) {
        count = stats.drawCount;
        rows.push({ now, view, station, stats });
      }
      if (state === 'idle') resolve({ wall: now - start, rows, gaps });
      else if (now - start > 420000 || state !== 'tour') reject(Error('Interrupted tour'));
      else requestAnimationFrame(read);
    }
    requestAnimationFrame(read);
  });
}

export function tourStats(sample) {
  const { wall, rows } = sample;
  if ([...new Set(rows.map((row) => row.station))].join() !== '0,1,2,3,4,5')
    throw Error('Incomplete route');
  function distribution(values) {
    const sorted = values.toSorted((a, b) => a - b);
    const q = (p) => Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(1));
    return { count: values.length, median: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1) };
  }
  const walking = [],
    active = [],
    movingSizes = new Set();
  let peakPixels = 0,
    peakCalls = 0,
    peakTriangles = 0,
    peakTextures = 0,
    peakGeometries = 0;
  for (const [i, { now, view, stats: s }] of rows.entries()) {
    peakPixels = Math.max(peakPixels, s.width * s.height);
    peakCalls = Math.max(peakCalls, s.calls - (s.reflection?.calls ?? 0));
    peakTriangles = Math.max(peakTriangles, s.triangles - (s.reflection?.triangles ?? 0));
    peakTextures = Math.max(peakTextures, s.textures);
    peakGeometries = Math.max(peakGeometries, s.geometries);
    if (!i) continue;
    const prev = rows[i - 1];
    const elapsed = now - prev.now;
    const changed = Object.keys(view).some((k) => view[k] !== prev.view[k]);
    // Long no-op intervals at stops have no redraw. Count every interval
    // that ends in a changed view separately, including the first after a stop.
    if (changed) {
      active.push(elapsed);
      movingSizes.add(s.width + '×' + s.height);
      if (i > 1 && Object.keys(view).some((k) => rows[i - 2].view[k] !== prev.view[k]))
        walking.push(elapsed);
    }
  }
  if (walking.length <= 100) throw Error('Too few consecutive frames');
  return {
    wallMs: Math.round(wall),
    draws: rows.length,
    raf: distribution(sample.gaps),
    gapsOver100ms: sample.gaps.filter((ms) => ms > 100).length,
    movingSizes: [...movingSizes],
    walking: distribution(walking),
    includingStarts: distribution(active),
    peakPixels,
    peakCalls,
    peakTriangles,
    peakTextures,
    peakGeometries,
  };
}
