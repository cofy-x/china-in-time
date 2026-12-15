// Isolated in-browser playback and stereo analysis. No live server needed.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, firefox, webkit } from 'playwright-core';
import { falls, feeds, feedStrip, returns, returnStrip, spillPoint } from '../src/channels.ts';
import { cues } from '../src/journey.ts';
import { stations } from '../src/route.ts';
import { activePaths, flight, splashContact, waterPaths, zodiacJet } from '../src/fountains.ts';
import { clockJets } from '../src/clock-flow.ts';
import { rowBearing, sources, stairWater } from '../src/sound-field.ts';

// On the north landing the outer rail starts on the left. The guided
// turn brings it to the right while the zodiac comes towards the centre.
const overlook = cues('qing', 3, false).find((c) => c.passage === 'basins' && c.station === 3)?.view;
assert(overlook, 'missing guided turn on the north landing');
const north = stairWater[0];
assert(rowBearing(stations[3], north.zodiac).right > 0.6);
assert(rowBearing(stations[3], north.inside).right > 0.6);
assert(rowBearing(stations[3], north.outside).right < -0.3);
assert(rowBearing(overlook, north.outside).right > 0.1);
assert(Math.abs(rowBearing(overlook, north.zodiac).right) < 0.2);

// Match each stair splash only once. Elsewhere compare group centres.
assert.equal(falls.length, 40);
assert.equal(returns.length, 20);
const seats = new Set();
for (const { zodiac, inside, outside } of stairWater) {
  assert.deepEqual([zodiac.length, inside.length, outside.length], [10 + 8 + 1 + 2, 3, 15 + 12 + 1 + 5]);
  for (const p of [...zodiac, ...inside, ...outside]) seats.add(p);
}
function match([x, y, z]) {
  const seat = [...seats].find(([u, v, w]) => Math.hypot(x - u, y - v, z - w) < 0.01);
  assert(seat, 'missing stair contact at ' + [x, y, z].join(', '));
  seats.delete(seat);
}
for (const feed of feeds) match(feedStrip(feed, 14, 0).at(-1).point);
for (const fall of falls) match(spillPoint(fall, 1, 0));
for (const f of returns) match(returnStrip(f, 14, 0).at(-1).point);

const contacts = new Map();
for (const arc of waterPaths()) {
  const p = flight(arc, splashContact(arc));
  const id = arc.key;
  let key;
  if (id === 'shell.screen') key = 'screen';
  else if (id === 'shell') key = arc.ribbon === 1 ? 'veil' : 'rocks';
  else if (id === 'water.basin') key = p.y > 0 ? 'plume' : 'basin';
  else if (id.startsWith('gutter')) {
    match([p.x, -p.z, p.y]);
    continue;
  } else if (id === 'zodiac.horse') key = 'horse';
  else if (id.startsWith('zodiac.')) key = 'row';
  else assert.fail('unassigned ' + id);
  if (!contacts.has(key)) contacts.set(key, []);
  const mirrored = key === 'row';
  contacts.get(key).push([mirrored ? Math.abs(p.x) : p.x, -p.z, p.y]);
}
assert.equal(seats.size, 0, 'unmatched stair contacts');
for (const arc of activePaths(waterPaths(), 'noon').filter(zodiacJet)) {
  const p = flight(arc, splashContact(arc));
  const [x, y, z] = clockJets[arc.key.slice(7)].hit;
  assert(Math.hypot(x - p.x, y + p.z, z - p.y) < 0.00001);
}
for (const [key, position] of Object.entries(sources)) {
  const points = contacts.get(key);
  const error = position.map((x, i) => x - points.reduce((sum, p) => sum + p[i], 0) / points.length);
  assert(Math.hypot(...error) < 0.06, 'review sound position for ' + key);
}

const { values, positionals } = parseArgs({
  options: { compat: { type: 'string', default: 'chromium' } },
  allowPositionals: true,
});
const engine = values.compat;
assert(['chromium', 'webkit', 'firefox'].includes(engine));
const output = positionals[0] && resolve(positionals[0]);
const browser = await { chromium, webkit, firefox }[engine].launch({
  executablePath: process.env[engine.toUpperCase()],
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.route('**/*', (route) => {
  const name = new URL(route.request().url()).pathname.slice(1);
  if (!name) return route.fulfill({ contentType: 'text/html', body: '<button>Play</button>' });
  if (
    ![
      'sound.ts',
      'sound-field.ts',
      'sound-textures.ts',
      'layout.json',
      'channels.ts',
      'assets/channels.json',
      'assets/outlets.json',
      'clock-flow.ts',
    ].includes(name)
  )
    return route.abort();
  const src = readFileSync(resolve(import.meta.dirname, '../src', name), 'utf8');
  if (name.endsWith('.json')) return route.fulfill({ contentType: 'application/json', body: src });
  return route.fulfill({ contentType: 'application/javascript', body: stripTypeScriptTypes(src) });
});
const rate = 44100;
const dB = (x) => +(20 * Math.log10(x)).toFixed(2);
function wav(name, data) {
  if (!output) return;
  const body = Buffer.from(data, 'base64');
  const header = Buffer.alloc(44);
  header.write('RIFF');
  header.writeUint32LE(36 + body.byteLength, 4);
  header.write('WAVEfmt ', 8);
  header.writeUint32LE(16, 16);
  header.writeUint16LE(1, 20);
  header.writeUint16LE(2, 22);
  header.writeUint32LE(rate, 24);
  header.writeUint32LE(4 * rate, 28);
  header.writeUint16LE(4, 32);
  header.writeUint16LE(16, 34);
  header.write('data', 36);
  header.writeUint32LE(body.byteLength, 40);
  writeFileSync(resolve(output, name + '.wav'), Buffer.concat([header, body]));
}
async function realtime() {
  await page.evaluate(async (view) => {
    const { soundscape } = await import('/sound.ts');
    let context,
      analyser,
      active = 0,
      bytes = 0,
      connected = 0;
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        context = this;
      }
      createBuffer(...args) {
        const buffer = super.createBuffer(...args);
        bytes += buffer.length * buffer.numberOfChannels * 4;
        return buffer;
      }
      createBufferSource() {
        const source = super.createBufferSource();
        active++;
        source.addEventListener('ended', () => active--);
        connected++;
        const disconnect = source.disconnect.bind(source);
        source.disconnect = () => {
          connected--;
          return disconnect();
        };
        return source;
      }
    };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest instanceof AudioDestinationNode) {
        analyser = context.createAnalyser();
        analyser.fftSize = 4096;
        connect.call(this, analyser);
      }
      return connect.call(this, dest, ...args);
    };
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    document.querySelector('button').onclick = () =>
      (window.playback = (async () => {
        const scene = soundscape();
        scene.mix(view, 'qing', 'all');
        await scene.play();
        await wait(440);
        const initial = active;
        const storage = bytes;
        const signal = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(signal);
        const rms = Math.sqrt(signal.reduce((sum, s) => sum + s * s, 0) / signal.length);
        const peak = signal.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
        await scene.pause();
        const time = context.currentTime;
        await wait(120);
        const paused = context.state === 'suspended' && time === context.currentTime;
        scene.mix(view, 'site', 'all', 'moon', false);
        await scene.play();
        await wait(240);
        const resumed = context.state === 'running' && time < context.currentTime;
        const wind = active;
        for (let i = 0; i < 10; i++) {
          scene.mix(view, 'qing', 'all', 'clear');
          scene.mix(view, 'photo', 'horse', 'moon', false);
        }
        await Promise.all([scene.pause(), scene.play()]);
        await wait(200);
        const settled = active;
        // A device that never acknowledges resume must release the controls.
        await scene.pause();
        context.resume = () => new Promise(() => {});
        const timeout = await scene.play().then(
          () => false,
          () => true,
        );
        const old = context;
        const cancelled = scene.play();
        await Promise.all([scene.dispose(), scene.dispose(), cancelled]);
        const reopened = soundscape();
        reopened.mix(view, 'qing', 'still');
        await reopened.play();
        scene.mix(view, 'qing', 'all');
        await scene.play();
        const recovered = old.state === 'closed' && context.state === 'running';
        await reopened.dispose();
        const closed = context.state === 'closed';
        return {
          initial,
          wind,
          settled,
          paused,
          resumed,
          timeout,
          recovered,
          closed,
          connected,
          bytes: storage,
          rms,
          peak,
        };
      })());
  }, stations[1]);
  await page.locator('button').click();
  const r = await page.evaluate(() => window.playback);
  console.log('playback', { ...r, rms: dB(r.rms), peak: dB(r.peak) });
  assert(r.paused && r.resumed && r.timeout && r.recovered && r.closed);
  assert.equal(r.connected, 0);
  assert(r.rms > 0.0001 && r.peak < 0.5);
  assert(r.bytes < 3 * 1024 * 1024);
  assert.deepEqual([r.initial, r.wind, r.settled], [20, 2, 2]);
}

async function recordings() {
  if (output) {
    mkdirSync(output, { recursive: true });
    console.log('WAV', output);
  }
  const summary = {},
    hashes = {};
  async function render(
    name,
    view = stations[0],
    phase = 'qing',
    flow = 'horse',
    light = 'rain',
    vegetation = true,
    seconds = 3,
  ) {
    const result = await page.evaluate(
      async ({ view, phase, flow, light, vegetation, seconds, rate, save, sweep }) => {
        const { acousticField } = await import('/sound-field.ts');
        const ctx = new OfflineAudioContext(2, rate * seconds, rate);
        const field = acousticField(ctx);
        field.output.gain.value = 0.75;
        field.output.connect(ctx.destination);
        const update = () => {
          if (sweep) view.yaw = Math.PI * 0.5 * Math.cos((Math.PI * ctx.currentTime) / seconds);
          field.mix(view, phase, flow, light, vegetation);
        };
        const start = performance.now();
        update();
        const built = performance.now() - start;
        const next = [];
        for (let i = 1; i < seconds * 8; i++) {
          next.push(
            ctx.suspend(i / 8).then(() => {
              update();
              return ctx.resume();
            }),
          );
        }
        const rendered = await ctx.startRendering();
        await Promise.all(next);
        field.stop();
        const l = rendered.getChannelData(0),
          r = rendered.getChannelData(1);
        let peak = 0,
          left = 0,
          right = 0,
          coherence = 0;
        const packed = save ? new Int16Array(2 * l.length) : null;
        for (let i = 0; i < l.length; i++) {
          left += l[i] * l[i];
          right += r[i] * r[i];
          peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
          coherence += l[i] * r[i];
          if (save) {
            // Only the audition copy fades to zero at the file boundary.
            const scale = 32767 * Math.min(1, (l.length - 1 - i) / (0.038 * rate));
            packed[2 * i] = l[i] * scale;
            packed[2 * i + 1] = r[i] * scale;
          }
        }
        let pcm = '';
        if (save) {
          const bytes = new Uint8Array(packed.buffer);
          for (let i = 0; i < bytes.length; i += 0x4000)
            pcm += String.fromCharCode(...bytes.subarray(i, i + 0x4000));
        }
        const fingerprint = async (a) =>
          Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', a)));
        return {
          hash: [await fingerprint(l), await fingerprint(r)],
          peak,
          built,
          left: Math.sqrt(left / l.length),
          right: Math.sqrt(right / l.length),
          corr: coherence / Math.sqrt(left * right),
          pcm: btoa(pcm),
        };
      },
      {
        view,
        phase,
        flow,
        light,
        vegetation,
        seconds,
        rate,
        save: Boolean(output),
        sweep: name === 'sweep',
      },
    );
    const { left, right, peak, built, corr, pcm } = result;
    const rows = {
      rms: dB(Math.hypot(left, right) / Math.SQRT2),
      peak: dB(peak),
      pan: dB(right / left),
      corr: +corr.toFixed(2),
      readyMs: +built.toFixed(2),
    };
    summary[name] = rows;
    hashes[name] = result.hash;
    wav(name, pcm);
    assert(peak > 0 && peak < 0.4 && rows.rms > -65 && rows.rms < -19, name);
  }
  for (const [i, v] of stations.entries()) await render('station' + (i + 1), v);
  for (const [key, view, phase, mode, light, leaves, seconds] of [
    ['overlook', overlook],
    ['west', stations[0], 'qing', 'horse', 'rain', true, 8],
    ['horse', stations[1], 'qing', 'horse', 'rain', true, 8],
    ['all', stations[1], 'qing', 'all', 'rain', true, 8],
    ['noon', stations[1], 'qing', 'noon', 'rain', true, 8],
    ['dial', stations[1], 'qing', 'dial.horse', 'rain', true, 8],
    ['day', stations[0], 'qing', 'horse', 'clear', true, 8],
    ['night', stations[0], 'qing', 'horse', 'moon', true, 8],
    ['still', stations[0], 'qing', 'still', 'rain', true, 8],
    ['dry', stations[0], 'qing', 'still', 'rain', false],
    ['photo', stations[0], 'photo', 'all', 'rain', false],
    ['site', stations[0], 'site', 'horse', 'rain', false],
    ['sweep', stations[1], 'qing', 'all', 'rain', false, 8],
    ['left', { ...stations[1], yaw: Math.PI * 0.5 }, 'qing', 'all', 'rain', false],
    ['right', { ...stations[1], yaw: -Math.PI * 0.5 }, 'qing', 'all', 'rain', false],
  ])
    await render(key, view, phase, mode, light, leaves, seconds);
  console.table(summary);
  assert.deepEqual(hashes.photo, hashes.dry);
  assert.deepEqual(hashes.site, hashes.dry);
  assert(summary.left.pan < -4 && summary.right.pan > 4);
  assert(summary.station4.pan > 1 && summary.overlook.pan < -0.5);
  assert(summary.station2.rms > summary.station1.rms + 3);
  assert(summary.all.rms > summary.horse.rms);
  assert(summary.noon.rms > summary.dial.rms);
  assert.notEqual(hashes.horse, hashes.dial);
  assert(summary.day.rms > summary.west.rms && summary.west.rms > summary.night.rms);
  assert(summary.west.rms > summary.still.rms + 2);
}

try {
  await page.goto('http://127.0.0.1/');
  console.log(engine, browser.version());
  const offline = await page.evaluate(() => typeof OfflineAudioContext.prototype.suspend === 'function');
  if (offline) await recordings();
  else console.log('OfflineAudioContext.suspend unavailable. Running playback only.');
  await realtime();
  assert(!errors.length, errors.join('\n'));
} finally {
  await browser.close();
}
