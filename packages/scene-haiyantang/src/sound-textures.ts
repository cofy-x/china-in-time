// Original mono source material, generated on demand. Pitch, decay and
// density are listening choices. No sound from the historical site is used.
export type Bed = 'air' | 'leaves' | 'fall' | 'spray' | 'thread';

export function sequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const rate = 24000;
const tau = 2 * Math.PI;

// Turbulence and rustle. Three scales of filtered noise colour the air, with
// faster irregular gusts modulating the high band in the branches.
function breeze(a: Float32Array, leaves: boolean) {
  const random = sequence(leaves ? 1781 : 1761);
  let wide = 0,
    mid = 0,
    low = 0,
    ground = 0,
    gust = 0,
    flutter = 0;
  for (let i = 0; i < a.length; i++) {
    const sample = 2 * random() - 1;
    wide += 0.72 * (sample - wide);
    mid += 0.21 * (wide - mid);
    low += 0.069 * (mid - low);
    ground += 0.026 * (low - ground);
    gust += 0.00051 * (sample - gust);
    flutter += 0.004 * (sample - flutter);
    if (leaves) {
      const rustle = Math.min(2.1, 0.41 + Math.abs(gust) * 29 + Math.abs(flutter) * 5.5);
      a[i] = rustle * ((wide - mid) * 0.34 + (mid - low));
    } else {
      a[i] = low - ground + 0.19 * (mid - low);
    }
  }
}

// Three bands of turbulent wash under damped bubble resonances. Impacts
// in the open pool have less wash than the broad falls and the fine spray.
// Each bubble has an independent onset, strength and short upward sweep. See docs/blender/acoustics.md.
const water = {
  fall: { seed: 1787, density: 202, root: 193, span: 13.1, high: 0, middle: 0.394, bottom: 0.575 },
  spray: { seed: 1752, density: 283, root: 660, span: 7.8, high: 0.308, middle: 0.227, bottom: 0 },
  thread: { seed: 1757, density: 177, root: 571, span: 6.38, high: 0.14, middle: 0.169, bottom: 0 },
};

function splash(a: Float32Array, tone: keyof typeof water) {
  const { seed, density, root, span, high, middle, bottom } = water[tone];
  const random = sequence(seed);
  let wide = 0,
    mid = 0,
    low = 0,
    base = 0,
    gust = 0;
  for (let i = 0; i < a.length; i++) {
    const sample = random() * 2 - 1;
    wide += 0.82 * (sample - wide);
    mid += 0.37 * (wide - mid);
    low += 0.114 * (mid - low);
    base += 0.032 * (low - base);
    gust += 0.0028 * (sample - gust);
    const wash = (wide - mid) * high + (mid - low) * middle + (low - base) * bottom;
    a[i] = wash * (0.56 + Math.min(0.86, Math.abs(gust) * 10));
  }
  // Reuse one cycle for the short overlapping bubble resonances.
  const cycle = 2048;
  const sin = new Float32Array(cycle);
  for (let i = 0; i < cycle; i++) sin[i] = Math.sin((tau * i) / cycle);
  const count = (density * a.length) / rate;
  for (let j = 0; j < count; j++) {
    const start = Math.floor(random() * a.length);
    const f = root * Math.pow(span, random());
    const speed = (cycle * f) / rate;
    const life = (rate * (0.0025 + 0.006 * random())) / (1 + f * 0.00042);
    const decay = Math.exp(-1 / life);
    const rise = ((0.032 + 0.15 * random()) * speed) / life;
    const strong = j % 14 === 0;
    const size = random();
    const drive = (strong ? 0.62 : 0.22) * size * size + 0.021;
    let envelope = 1;
    let phase = 0;
    const end = Math.min(a.length - start, life * 5);
    for (let i = 0; i < end; i++) {
      phase += speed + rise * i;
      envelope *= decay;
      const accent = Math.min(1, i / 13) * envelope * drive;
      a[start + i] = a[start + i]! + accent * sin[phase & (cycle - 1)]!;
    }
  }
}

export function texture(ctx: BaseAudioContext, tone: Bed) {
  const seconds = { air: 8.657, leaves: 7.291, fall: 5.647, spray: 5.093, thread: 3.941 }[tone];
  const n = Math.round(seconds * rate);
  const cross = Math.round(0.097 * rate);
  const buffer = ctx.createBuffer(1, n, rate);
  const a = new Float32Array(n + cross);
  if (tone === 'air' || tone === 'leaves') breeze(a, tone === 'leaves');
  else splash(a, tone);
  // Join tail to head at constant power. Each voice also has an independent
  // time offset and playback rate so the mixed streams do not repeat in step.
  for (let i = 0; i < cross; i++) {
    const angle = (i * Math.PI) / (2 * cross);
    a[i] = a[n + i]! * Math.cos(angle) + a[i]! * Math.sin(angle);
  }
  let energy = 0,
    dc = 0;
  for (let i = 0; i < n; i++) {
    const v = a[i]!;
    energy += v * v;
    dc += v;
  }
  const mean = dc / n;
  const gain = 0.177 / Math.sqrt(energy / n - mean * mean);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) channel[i] = (a[i]! - mean) * gain;
  return buffer;
}

// One brief, irregular phrase. Gently curved partials in the daytime and a
// much fainter series of insect pulses after dark. No species attribution.
export function phrase(ctx: BaseAudioContext, night: boolean, random: () => number) {
  const buffer = ctx.createBuffer(1, Math.round(1.5 * rate), rate);
  const a = buffer.getChannelData(0);
  const base = night ? 3200 + random() * 550 : 1330 + random() * 605;
  const notes = night ? 6 + Math.floor(random() * 6) : 2 + Math.floor(random() * 3);
  let time = 0;
  for (let j = 0; j < notes; j++) {
    const hz = base * (night ? 1 + random() * 0.012 : 0.85 + random() * 0.21);
    const length = night ? 0.034 + random() * 0.042 : 0.083 + random() * 0.125;
    const arc = night ? 0.011 : 0.14 + random() * 0.26;
    const direction = night ? 0 : random() * 0.37 - 0.22;
    const level = (night ? 0.058 : 0.133) * (0.65 + 0.35 * random());
    const offset = Math.floor(time * rate);
    const duration = length * rate;
    let phase = 0;
    for (let i = 0; i < duration && offset + i < a.length; i++) {
      const t = i / duration;
      const curve = 1 + direction * t + (arc + 0.025 * Math.sin(27 * t)) * 4 * t * (1 - t);
      phase += (tau * hz * curve) / rate;
      const envelope = level * Math.sin(Math.PI * t) ** 1.65;
      a[offset + i] =
        envelope * (Math.sin(phase) + 0.105 * Math.sin(2.01 * phase) + 0.08 * (random() - 0.5));
    }
    time += length + (night ? (j === 3 ? 0.23 : 0.025) : 0.044 + random() * 0.131);
  }
  return buffer;
}
