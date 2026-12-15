import { strict as assert } from 'node:assert';

// Trace logical storage of this WebGL2 context. Physical VRAM is unknown.
// Depth24 is charged four bytes per sample. Count storage for immutable
// mip chains, later-generated mutable mip chains and every face of the two
// 256² environment cubes. Ignore requests once explicitly deleted.
function measureCalls() {
  const P = WebGL2RenderingContext.prototype;
  const names = [
    'R8',
    'RG8',
    'RGBA8',
    'RGB8',
    'SRGB8_ALPHA8',
    'RGBA',
    'RGB',
    'RGBA16F',
    'RGBA32F',
    'R16F',
    'R32F',
    'RG16F',
    'RG32F',
    'DEPTH_COMPONENT16',
    'DEPTH_COMPONENT24',
    'DEPTH_COMPONENT32F',
    'DEPTH24_STENCIL8',
    'DEPTH_COMPONENT',
    'DEPTH_STENCIL',
    'ALPHA',
    'RED',
    'RG',
  ];
  const bytes = [1, 2, 4, 4, 4, 4, 4, 8, 16, 2, 4, 4, 8, 2, 4, 4, 4, 4, 4, 1, 1, 2];
  const formats = new Map(names.map((name, i) => [P[name], { name, bytes: bytes[i] }]));
  const stores = new Map(),
    ids = new WeakMap(),
    states = new WeakMap(),
    unknown = [],
    calls = {};
  const first = [],
    canvasSizes = new Set(),
    urls = new Map();
  const zero = () => ({ tex: 0, rbo: 0, buffer: 0, image: 0, objects: 0, program: 0, fbo: 0, vao: 0 });
  let num = 0,
    current = zero(),
    high = zero(),
    highAt = {},
    mark = 'begin';
  const swap = (proto, name, cb) => {
    const old = proto[name];
    if (!old) {
      unknown.push(name + ' unavailable');
      return;
    }
    proto[name] = function (...a) {
      const ret = old.apply(this, a);
      cb(this, ret, ...a);
      return ret;
    };
  };
  const get = (gl) => {
    if (!states.has(gl)) {
      const samples = gl.getParameter(gl.SAMPLES),
        bits = Array.from(
          [gl.RED_BITS, gl.GREEN_BITS, gl.BLUE_BITS, gl.ALPHA_BITS, gl.DEPTH_BITS, gl.STENCIL_BITS],
          (key) => gl.getParameter(key),
        );
      first.push({ samples, bits, ctx: gl.getContextAttributes() });
      states.set(gl, {
        units: new Map(),
        unit: gl.TEXTURE0,
        bindings: new Map(),
        vao: null,
        index: new WeakMap(),
        rbo: null,
      });
    }
    return states.get(gl);
  };
  function note() {
    current.image = current.tex + current.rbo;
    const bump = current.image > high.image;
    for (const k in high) high[k] = Math.max(high[k], current[k]);
    if (bump) highAt = summary();
  }
  function summary() {
    const table = {};
    for (const o of stores.values())
      if (o.kind === 'tex' || o.kind === 'rbo') {
        const row = (table[o.desc] ??= { bytes: 0, count: 0 });
        row.bytes += o.bytes;
        row.count++;
      }
    return { mark, current: { ...current }, table };
  }
  function alloc(obj, fmt, w, h, levels = 1, samples = 1, repeat = 1) {
    const o = stores.get(ids.get(obj));
    const f = formats.get(fmt);
    if (!f || !o) {
      unknown.push([mark, !!o, fmt, w, h]);
      return;
    }
    levels = levels | 0;
    Object.assign(o, { fmt, w, h, levels, samples, repeat });
    let size = 0;
    for (let i = 0; i < levels; i++) size += Math.max(1, w >> i) * Math.max(1, h >> i);
    size *= Math.max(1, samples) * f.bytes * repeat;
    current[o.kind] += size - o.bytes;
    o.bytes = size;
    o.desc =
      o.kind +
      '-' +
      f.name +
      '-' +
      w +
      'x' +
      h +
      '-' +
      levels +
      'L' +
      (samples > 1 ? '-' + samples + 'S' : '') +
      (repeat > 1 ? '-' + repeat + 'x' : '');
    note();
  }
  for (const [name, kind] of Object.entries({
    Texture: 'tex',
    Buffer: 'buffer',
    Renderbuffer: 'rbo',
    Framebuffer: 'fbo',
    VertexArray: 'vao',
    Program: 'program',
  })) {
    swap(P, 'create' + name, (gl, obj) => {
      if (!obj) return;
      get(gl);
      ids.set(obj, ++num);
      stores.set(num, {
        kind,
        bytes: 0,
        desc: kind + '-empty',
      });
      current.objects++;
      if (['fbo', 'vao', 'program'].includes(kind)) current[kind]++;
      note();
    });
    swap(P, 'delete' + name, (gl, ret, obj) => {
      const o = stores.get(ids.get(obj));
      if (!o) return;
      current.objects--;
      if (['fbo', 'vao', 'program'].includes(kind)) current[kind]--;
      else current[kind] -= o.bytes;
      stores.delete(ids.get(obj));
      note();
    });
  }
  const shaderNames = new WeakMap();
  swap(P, 'shaderSource', (gl, ret, shader, source) => {
    const header = source.slice(0, 1600);
    shaderNames.set(
      shader,
      [...header.matchAll(/^#define SHADER_(TYPE|NAME) (.*)$/gm)]
        .map((m) => m[2])
        .filter(Boolean)
        .join(' / '),
    );
  });
  swap(P, 'attachShader', (gl, ret, program, shader) => {
    const o = stores.get(ids.get(program));
    if (o) o.shader = shaderNames.get(shader);
  });
  swap(P, 'activeTexture', (gl, ret, unit) => {
    get(gl).unit = unit;
  });
  swap(P, 'bindTexture', (gl, ret, target, obj) => {
    const s = get(gl);
    s.units.set(s.unit + ':' + target, obj);
  });
  const texture = (gl, target) => {
    const s = get(gl);
    return s.units.get(s.unit + ':' + target);
  };
  swap(P, 'texStorage2D', (gl, ret, t, levels, fmt, w, h) => {
    calls.storage2 = (calls.storage2 || 0) + 1;
    alloc(texture(gl, t), fmt, w, h, levels, 1, t === gl.TEXTURE_CUBE_MAP ? 6 : 1);
  });
  swap(P, 'texImage2D', (gl, ret, t, level, fmt, w, h, type, format, pixelType, data) => {
    calls.image2 = (calls.image2 || 0) + 1;
    const cube = t >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && t <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z;

    if (typeof type === 'object' && type) {
      w = type.width;
      h = type.height;
    }

    const target = cube ? gl.TEXTURE_CUBE_MAP : t;
    const tex = texture(gl, target),
      o = stores.get(ids.get(tex));
    const repeat = cube ? 6 : 1;
    if (level !== 0) {
      if (!o || fmt !== o.fmt || w !== Math.max(1, o.w >> level) || h !== Math.max(1, o.h >> level))
        unknown.push([mark, 'multi-image', level, fmt, w, h]);
      else if (level >= o.levels) alloc(tex, fmt, o.w, o.h, level + 1, 1, repeat);
    } else if (!o || o.w !== w || o.h !== h || o.fmt !== fmt || o.repeat !== repeat)
      alloc(tex, fmt, w, h, 1, 1, repeat);
  });
  swap(P, 'generateMipmap', (gl, ret, t) => {
    const tex = texture(gl, t),
      o = stores.get(ids.get(tex));
    if (!o) unknown.push([mark, 'mipmap', t]);
    else if (o.levels <= 1)
      alloc(tex, o.fmt, o.w, o.h, 1 + Math.floor(Math.log2(Math.max(o.w, o.h))), 1, o.repeat);
  });
  swap(P, 'texStorage3D', (gl, ret, t, levels, fmt, w, h, d) => {
    calls.storage3 = (calls.storage3 || 0) + 1;
    alloc(texture(gl, t), fmt, w, h, levels, 1, d);
  });
  swap(P, 'texImage3D', (gl, ret, t, level, fmt, w, h, d) => {
    calls.image3 = (calls.image3 || 0) + 1;
    alloc(texture(gl, t), fmt, w, h, 1, 1, d);
  });
  for (const name of ['compressedTexImage2D', 'compressedTexImage3D', 'copyTexImage2D']) {
    swap(P, name, () => unknown.push(name));
  }
  swap(P, 'bindRenderbuffer', (gl, ret, t, obj) => {
    get(gl).rbo = obj;
  });
  swap(P, 'renderbufferStorage', (gl, ret, t, fmt, w, h) => alloc(get(gl).rbo, fmt, w, h));
  swap(P, 'renderbufferStorageMultisample', (gl, ret, t, samples, fmt, w, h) =>
    alloc(get(gl).rbo, fmt, w, h, 1, samples),
  );
  swap(P, 'bindVertexArray', (gl, ret, obj) => {
    get(gl).vao = obj;
  });
  swap(P, 'bindBuffer', (gl, ret, target, obj) => {
    const s = get(gl);
    if (target === gl.ELEMENT_ARRAY_BUFFER && s.vao) s.index.set(s.vao, obj);
    else s.bindings.set(target, obj);
  });
  swap(P, 'bufferData', (gl, ret, target, data, usage, off, len) => {
    const s = get(gl),
      obj = target === gl.ELEMENT_ARRAY_BUFFER && s.vao ? s.index.get(s.vao) : s.bindings.get(target);
    const o = stores.get(ids.get(obj));
    if (!o) {
      unknown.push([mark, 'buffer', target]);
      return;
    }
    const size =
      typeof data === 'number'
        ? data
        : len
          ? len * data.BYTES_PER_ELEMENT
          : data.byteLength - (off || 0) * data.BYTES_PER_ELEMENT;
    if (!Number.isFinite(size)) {
      unknown.push([mark, 'size', target]);
      return;
    }
    current.buffer += size - o.bytes;
    o.bytes = size;
    note();
  });
  swap(URL, 'createObjectURL', (object, url, blob) => urls.set(url, blob.size));
  swap(URL, 'revokeObjectURL', (object, url, src) => urls.delete(src));
  // Nominal default framebuffer sizes on draws. A window resize can set
  // width before height, briefly exposing a larger unpainted buffer.
  const size = (gl) => canvasSizes.add(gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight);
  swap(P, 'clear', size);
  let departing;
  window.addEventListener('pagehide', () => {
    const world = document.querySelector('#world');
    if (world) departing = new WeakRef(world);
  });
  window.__mem = {
    detached() {
      const c = departing?.deref();
      return c ? [c.width, c.height, c.isConnected] : null;
    },
    reset(label) {
      mark = label;
      high = { ...current };
      highAt = summary();
      canvasSizes.clear();
    },
    read() {
      const state = window.haiyantang?.();
      return {
        ...summary(),
        high,
        highAt,
        sizes: [...canvasSizes],
        calls,
        first,
        unknown,
        urls: [...urls.values()],
        state: state && {
          phase: state.phase,
          ink: state.ink,
          figure: state.figure,
          soft: state.software,
          stats: state.stats,
        },
      };
    },
  };
}

// Deliberate allocation logging and GC. Use a separate page from timing.
export async function memory(page, url, report, save) {
  const cdp = await page.context().newCDPSession(page);
  page.setDefaultTimeout(180000);
  await page.routeWebSocket('**', () => {});
  await page.addInitScript(measureCalls);
  const rows = [];
  const mib = (x) => Math.round((x * 100) / 1048576) / 100;
  const step = async (label, operation) => {
    if (rows.length > 0) await page.evaluate((label) => window.__mem.reset(label), label);
    let samples = 0,
      peak = 0,
      busy;
    const collect = async () => {
      const x = await cdp.send('Runtime.getHeapUsage');
      peak = Math.max(peak, x.backingStorageSize);
      samples++;
    };
    const timer = setInterval(() => {
      if (!busy)
        busy = collect()
          .catch(() => {})
          .finally(() => (busy = undefined));
    }, 250);
    try {
      await operation();
    } finally {
      clearInterval(timer);
      if (busy) await busy;
    }
    await settle();
    const sample = await page.evaluate(() => window.__mem.read());
    assert.deepEqual(sample.unknown, []);
    sample.before = await cdp.send('Runtime.getHeapUsage');
    sample.heapPoll = { samples, peakBytes: Math.max(peak, sample.before.backingStorageSize) };
    {
      await cdp.send('HeapProfiler.collectGarbage');
      sample.after = await cdp.send('Runtime.getHeapUsage');
    }
    const after = sample.after ?? sample.before;
    const gl = await page.evaluate(() => {
      const c = document.querySelector('#world'),
        g = c?.getContext('webgl2');
      return g ? [g.isContextLost(), g.getError()] : null;
    });
    if (gl) assert.deepEqual(gl, [false, 0]);
    sample.gl = gl;
    if (!gl) sample.detachedCanvasAfterGC = await page.evaluate(() => window.__mem.detached());
    rows.push(sample);
    if (save) await save('memory', rows);
  };
  const key = async (k) => {
    await page.focus('#world');
    await page.keyboard.press(k);
  };
  const click = async (s) => page.locator(s).first().click();
  const wait = async (f, arg) => page.waitForFunction(f, arg);
  const settle = () =>
    page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    );
  const ready = (phase = 'qing') =>
    wait(
      (phase) =>
        window.haiyantang?.()?.phase === phase &&
        window.haiyantang().stats?.drawCount > 0 &&
        document.querySelector('#experience[data-status=ready]') &&
        document.querySelector('#departure').hidden,
      phase,
    );
  const walk = async () => {
    await wait(() => window.haiyantang().stats?.walk !== undefined);
    await page.focus('#world');
    await page.keyboard.down('w');
    await wait(() => window.haiyantang().stats.walk);
    await page.keyboard.up('w');
    await wait(() => !window.haiyantang().stats.walk);
  };
  const phase = async (p) => {
    await click('button[data-phase=' + p + ']');
    await ready(p);
  };
  const home = async () => {
    await key('1');
    await wait(() => window.haiyantang().station === 0);
  };
  const compare = async () => {
    await key('c');
    await wait(() => window.haiyantang().comparison?.status === 'ready');
  };
  const skip = () => page.keyboard.press('Escape');
  const printed = () => wait(() => window.haiyantang()?.print?.ready);
  const folio = async () => {
    await key('p');
    await printed();
  };
  const series = async () => {
    await click('#proof button[data-proof=series]');
    await wait(() => window.haiyantang()?.print?.series && window.haiyantang()?.print?.ready);
  };
  const locate = (name, other = false) =>
    wait(
      ({ name, other }) => {
        const s = window.haiyantang();
        return s.portrait && s.figure === name && s.casting === 'ready' && s.alternateDragon === other;
      },
      { name, other },
    );
  const cabinet = async () => {
    await key('3');
    await page.waitForSelector('#magnify:visible');
    await settle();
    await click('#magnify');
    await settle();
    await key('h');
    await locate('ox');
  };
  const head = async (name) => {
    await click('button[data-animal=' + name + ']');
    await locate(name);
  };
  const turn = async () => {
    await head('dragon');
    await key('b');
    await locate('dragon', true);
  };
  const leave = async () => {
    await click('button[data-action=leave]');
    await wait(() => !window.haiyantang().figure);
  };
  const atlas = async () => {
    await key('p');
    await wait(() => window.haiyantang()?.print?.gallery && window.haiyantang().print.ready);
  };
  const quit = async () =>
    page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  const reenter = async () => {
    await page.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
    );
    await ready();
  };

  await step('start', async () => {
    await page.goto(url);
    await ready();
    await wait(() => window.haiyantang().stats?.walk !== undefined);
  });
  await step('walk', walk);
  await step('west', home);
  await step('etch', () => key('i'));
  await step('wash', () => key('i'));
  await step('colour', () => key('i'));
  {
    await step('split', compare);
    await step('split2', async () => {
      await page.selectOption('#other', 'site');
      await wait(
        () =>
          window.haiyantang().comparison?.status === 'ready' &&
          window.haiyantang().comparison?.phase === 'site',
      );
    });
    await step('return', skip);
    await step('folio', folio);
    await step('series', series);
    await step('close', skip);
    await step('table', cabinet);
    await step('dragon', turn);
    await step('horse', () => head('horse'));
    await step('zodiac', atlas);
    await step('back', skip);
    await step('leave', leave);
    await step('west2', home);
    await step('table2', cabinet);
    await step('zodiac2', atlas);
    await step('back2', skip);
    await step('leave2', leave);
    await step('west3', home);
    await step('west-return', async () => {
      await click('button[data-action=layers]');
      await page.locator('[data-option=vegetation]').uncheck();
      await skip();
      await wait(() => !window.haiyantang().visible.vegetation);
      await settle();
      await click('#layers');
      await wait(() => window.haiyantang().visible.vegetation);
    });
    for (const kind of ['moon', 'clear', 'rain'])
      await step(kind, async () => {
        await key('l');
        await click('#panel[open] [data-light=' + kind + ']');
        await wait((kind) => window.haiyantang().light === kind, kind);
        await ready();
        await wait(() => window.haiyantang().stats?.walk !== undefined);
      });
    for (const n of [1, 2, 3])
      for (const p of ['photo', 'site', 'qing']) {
        await step(p + n, async () => {
          await phase(p);
          await wait(() => window.haiyantang().stats?.walk !== undefined);
        });
      }
  }
  await step('pagehide', quit);
  {
    await step('pageshow', reenter);
    await step('print-open', folio);
    await step('pagehide2', quit);
  }

  report.memory = {
    defaultBuffer: rows[0].first[0],
    rows: rows.map((x) => ({
      name: x.mark,
      sizes: x.sizes,
      explicitImageMiB: mib(x.current.image),
      peakImageMiB: mib(x.high.image),
      bufferMiB: mib(x.current.buffer),
      peakBufferMiB: mib(x.high.buffer),
      heapMiB: mib(x.after.usedSize),
      backingMiB: mib(x.after.backingStorageSize),
      polledBackingMiB: mib(x.heapPoll.peakBytes),
      blobMiB: mib(x.urls.reduce((n, size) => n + size, 0)),
      programs: x.current.program,
    })),
  };
  await cdp.detach();
}
