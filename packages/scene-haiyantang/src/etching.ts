// Camera-space engraving made only from the current model's rendered light.
// All distances below are image pixels. No historical scan enters the print.
export type Ink = 'etch' | 'wash' | 'colour';
export const inks: Ink[] = ['colour', 'etch', 'wash'];
export const methods = {
  etch: ['铜版', 'Etching'],
  wash: ['淡彩', 'Tinted'],
  colour: ['原色', 'Colour'],
} as const;
export const readInk = (key: string | null) => inks.find((k) => k === key) ?? 'colour';

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}
function smooth(x: number) {
  const s = clamp01(x);
  return s * s * (3 - 2 * s);
}

export function dice(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Constant cost box-filter pairs for the narrow outline and local adaptation.
// Repeat edge pixels rather than introducing an artificial frame at the crop.
function blur(src: Uint8Array, width: number, height: number, radius: number) {
  const temp = new Uint8Array(src.length),
    out = new Uint8Array(src.length);
  function axis(
    input: Uint8Array,
    output: Uint8Array,
    rows: number,
    cols: number,
    step: number,
    stride: number,
  ) {
    for (let i = 0; i < rows; i++) {
      const start = i * stride;
      let sum = input[start]! * (radius + 1);
      for (let j = 1; j <= radius; j++) sum += input[start + Math.min(cols - 1, j) * step]!;
      for (let j = 0; j < cols; j++) {
        output[start + j * step] = Math.round(sum / (radius * 2 + 1));
        sum +=
          input[start + Math.min(cols - 1, j + radius + 1) * step]! -
          input[start + Math.max(0, j - radius) * step]!;
      }
    }
  }
  axis(src, temp, height, width, 1, width);
  axis(temp, out, width, height, width, 1);
  return out;
}

export type Frame = Pick<ImageData, 'data' | 'width' | 'height'>;

function quantiles(values: Uint8Array) {
  const count = new Uint32Array(256);
  for (const v of values) count[v] = count[v]! + 1;
  function at(q: number) {
    let n = q * values.length;
    for (let i = 0; i < 255; i++) {
      n -= count[i]!;
      if (n < 0) return i;
    }
    return 255;
  }
  return [Math.min(at(0.015), 114), Math.max(115, at(0.972))] as const;
}

// Break a ruled hatch with the local slope. Each cut tapers to paper where
// it enters light. A second and third family cross only in deeper shadows.
function cut(t: number, strength: number, pitch: number) {
  const d = Math.abs(t - Math.floor(t) - 0.5);
  return smooth((strength * 0.5 - d) * pitch + 0.5) * Math.min(1, strength * pitch * 1.5);
}
export function prepareInk(frame: Frame) {
  const { width: w, height: h, data } = frame;
  const count = w * h;
  const l = new Uint8Array(count);
  for (let k = 0; k < count; k++) {
    const i = k * 4;
    l[k] = (data[i]! * 62 + data[i + 1]! * 163 + data[i + 2]! * 31 + 128) >> 8;
  }
  const [black, white] = quantiles(l);
  const scale = Math.max(0.75, Math.min(1.65, Math.sqrt(count) / 1400));
  const fine = blur(l, w, h, Math.max(1, Math.round(scale)));
  const broad = blur(fine, w, h, Math.round(5 * scale));
  const region = blur(broad, w, h, Math.round(19 * scale));
  return { l, black, white, scale, fine, broad, region };
}

export async function engrave(frame: Frame, mode: Exclude<Ink, 'colour'>, signal: AbortSignal) {
  signal.throwIfAborted();
  const { data, width: w, height: h } = frame;
  const { l, black, white, scale, fine, broad, region } = prepareInk(frame);
  const span = Math.max(54, white - black);
  const night = white < 163;
  const out = new Uint8ClampedArray(data.length);
  const wash = mode === 'wash';
  const pitch = 4.0 * scale;
  const noise = dice(1784);
  const size = 1 / pitch;
  let last = performance.now();
  for (let y = 0; y < h; y++) {
    if ((y & 31) === 0 && performance.now() - last > 26) {
      await new Promise<void>((r) => setTimeout(r, 0));
      signal.throwIfAborted();
      last = performance.now();
    }
    const line = y * size;
    const mod = 0.9 * Math.sin(line * 0.056) + 0.8 * Math.sin(line * 0.103);
    const before = Math.min(y, 1) * w,
      after = Math.min(h - y - 1, 1) * w;
    const top = Math.min(y, 4) * w,
      bottom = Math.min(h - y - 1, 4) * w;
    for (let x = 0; x < w; x++) {
      const k = x + w * y;
      const i = k * 4,
        left = Math.min(x, 1),
        right = Math.min(w - x - 1, 1);
      const value = l[k]!,
        mid = broad[k]!,
        mean = region[k]!;
      const random = noise(),
        tooth = noise() - 0.5;
      const linear = clamp01((value - black) / span);
      const tone = night ? 0.46 * linear + 0.54 * Math.sqrt(linear) : linear;
      const contrast = clamp01(0.57 + (value - mean) / Math.max(112, span));
      const depth = clamp01(1 - 0.64 * tone - 0.36 * contrast + 0.058 * tooth);
      const gx = fine[k + right]! - fine[k - left]!;
      const gy = fine[k + after]! - fine[k - before]!;
      const ex = Math.abs(gx) + Math.abs(gy);
      const dog = (fine[k]! - value) * 1.08 + (mid - value) * 0.56;
      const outline = smooth((ex * 0.47 + dog - 5) / 44);
      const relief = smooth((-dog - 11) / 48);
      const u = x * size;
      const warp = (mean - 128) * 0.0057 + (mid - mean) * 0.0036 + tooth * 0.082;
      const row =
        line +
        warp +
        0.15 * Math.sin(0.072 * u + mod) +
        0.07 * Math.sin(0.218 * u + 0.1 * line) +
        0.24 * Math.sin(0.048 * u + 0.17 * mod) +
        0.19 * Math.sin(0.079 * line + 0.009 * u);
      const col = u + warp * 0.89 + mod * 0.11;
      // Decide between vertical tooling on masonry and long horizontal
      // sky / water lines from a broad, stabilised orientation estimate.
      const dx = Math.abs(broad[k + Math.min(w - 1 - x, 4)]! - broad[k - Math.min(x, 4)]!);
      const dy = Math.abs(broad[k + bottom]! - broad[k - top]!);
      // Give open, blue-toned planes a quieter parallel ruling. Fade it out
      // at silhouettes and high-contrast texture instead of masking the sky.
      const open = smooth((data[i + 2]! - data[i]! - 3) / 29) * (1 - smooth((ex + dx + dy - 6) / 34));
      const vertical = smooth((dx - dy - 2) / 22) * (1 - open);
      const density = clamp01(depth * 1.06 - 0.079);
      const first =
        cut(row, density * 0.71, pitch) * (1 - vertical) + cut(col, density * 0.71, pitch) * vertical;
      const second =
        cut((col * 0.832 - row * 0.575) * 0.91 + 0.18, density * density * 0.66, pitch) *
        (1 - open * 0.72);
      const third =
        cut((col * 0.65 + row * 0.743) * 0.73, density * density * density * 0.62, pitch) *
        (1 - open * 0.94);
      const hatch = 1 - (1 - first * 0.89) * (1 - second * 0.87) * (1 - third * 0.8);
      const marks = hatch * 0.81 + (0.135 + tooth * 0.083) * depth + 0.045 * (0.5 - random);
      const key = clamp01(marks * (wash ? 0.82 : 1) + outline * 0.82 - 0.55 * relief);
      const ink = key * (1 - 0.085 * random);
      const paper = (random - 0.5) * 10 + (tooth - 0.08) * 13;
      const amount = wash ? (night ? 0.98 : 0.93) - 0.13 * depth : 0;
      const lum = wash ? 0.46 * (value - mean) : 0;
      for (let j = 0; j < 3; j++) {
        const base = j === 0 ? 249 : j === 1 ? 242 : 225;
        const pigment =
          night && wash ? (j === 0 ? 24 : j === 1 ? 34 : 46) : j === 0 ? 51 : j === 1 ? 44 : 34;
        const dye = data[i + j]! - value;
        const stain = night ? (j === 0 ? -32 : j === 1 ? -12 : 2) * depth : 0;
        const tinted =
          base +
          paper +
          lum +
          amount * ((night ? 1.4 : 1.21) * dye - (255 - value) * (night ? 0.47 : 0.34) + stain);
        out[i + j] = tinted + ink * (pigment - tinted);
      }
      out[i + 3] = 255;
    }
  }
  return out;
}
