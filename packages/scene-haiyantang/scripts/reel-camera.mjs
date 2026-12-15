// Vite review module only. It is never imported by the public entry.
import '../src/atelier.css';
import { createViewer } from '../src/viewer.ts';
import { engrave } from '../src/etching.ts';
import { fonts, fan, lettering, seal, ground } from '../src/mounting.ts';
import { cues, fps } from './reel-cues.mjs';

const width = 1920,
  height = 1080;
const ink = '#332c21';
const paper = '#fff5dc';
const ease = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const captions = {
  west: ['乾隆图景 · 依铜版画推演', 'After a Qianlong-era engraving', 'S001'],
  cup: ['池心承水杯', 'Water spills over the central cup', 'C087'],
  horse: ['南列第四 · 马首出水推演', 'South row, fourth figure · A study of the Horse jet', 'C049'],
  steps: ['循北阶而上', 'The northern stair', 'C012'],
  gate: ['月下西门 · 灯火设想', 'The west door · Imagined lamplight', 'C067'],
  return: ['回望 · 齐喷设想', 'Looking back · All jets, as imagined', 'C008'],
  qing: ['乾隆图景 · 马首出水推演', 'After the engraving · A study of the Horse jet', 'S001'],
  photo: ['19 世纪旧照推演', 'After 19th-century photographs', 'S002 · S057 · S063'],
  site: ['遗址观察 · 2021', 'After photographs of the ruins in 2021', 'S014 · S027'],
};
function type(g, text, x, y, size, tracking, zh = false, align = 'center') {
  g.font = size + 'px ' + (zh ? '"West Court Text"' : 'Georgia') + ',serif';
  g.textAlign = align;
  g.letterSpacing = tracking + 'px';
  g.fillText(text, x, y);
  g.letterSpacing = '0px';
}
function caption(g, t, cue) {
  const [cn, en, id] = captions[cue.key];
  const run = ['qing', 'photo', 'site'].includes(cue.key);
  const opening = cue.key === 'west';
  const start = opening ? 5.25 : 0;
  const end = cue.seconds - (cue.key === 'site' ? 2 : 0);
  const t1 = run && cue.key !== 'qing' ? 1 : ease((t - start) / 0.54);
  const t2 = run && cue.key !== 'site' ? 1 : ease((end - t) / 0.52);
  if (!t1 || !t2) return;
  g.save();
  g.globalAlpha = t1 * t2;
  const wash = g.createLinearGradient(0, 758, 0, height);
  wash.addColorStop(0, '#0a1a1d00');
  wash.addColorStop(1, '#071720da');
  g.fillStyle = wash;
  g.fillRect(0, 758, width, height - 758);
  g.translate(104, 947 + 7 * (1 - t1));
  g.fillStyle = paper;
  type(g, cn, 0, 0, 49, 5, true, 'left');
  type(g, en, 1, 53, 32, 1, false, 'left');
  g.fillStyle = '#e7d19c';
  type(g, id, 1713, 49, 28, 3, false, 'right');
  g.restore();
}

function opening(g, t) {
  const op = 1 - ease((t - 2.35) / 0.77);
  if (!op) return;
  g.save();
  g.globalAlpha = op;
  const veil = g.createLinearGradient(0, 0, 0, 366);
  veil.addColorStop(0, '#faf2deef');
  veil.addColorStop(0.49, '#faf2deec');
  veil.addColorStop(1, '#faf2de00');
  g.fillStyle = veil;
  g.fillRect(0, 0, width, 366);
  g.fillStyle = ink;
  g.translate(960, 151 - 9 * ease(t / 3.1));
  type(g, '圆明园 · 西洋楼', 0, -69, 29, 8, true);
  for (const [i, c] of Array.from('海晏堂').entries()) lettering(g, c, (i - 1) * 133, 13, 121, true);
  seal(g, 233, 24, 60);
  type(g, 'HAIYANTANG     /     YUANMINGYUAN', 0, 122, 25, 6);
  g.restore();
}
function portrait(g) {
  g.save();
  g.translate(1470, 482);
  g.fillStyle = '#e3c690';
  type(g, '南列  ·  午', 0, -99, 32, 9, true);
  g.fillStyle = paper;
  type(g, '马  首', 0, 22, 91, 6, true);
  type(g, 'THE HORSE', 0, 86, 29, 7);
  g.fillStyle = '#dfd4bc';
  type(g, '依实物照片推演', 0, 197, 32, 3, true);
  type(g, 'A study from photographs', 0, 240, 26, 1);
  g.fillStyle = '#d3b47e';
  type(g, 'C073', 0, 309, 21, 4);
  g.restore();
}
function end(g, t) {
  const alpha = ease((t - 3.77) / 0.88);
  if (!alpha) return;
  g.save();
  g.globalAlpha = alpha;
  g.save();
  g.resetTransform();
  ground(g);
  g.restore();
  g.globalAlpha = ease((t - 4.03) / 0.71);
  g.translate(960, 505);
  fan(g, 0, -170, 96);
  g.fillStyle = ink;
  type(g, '重见山河', 0, -10, 83, 22, true);
  type(g, 'CHINA IN TIME', 0, 69, 33, 10);
  seal(g, 300, -67, 75);
  type(g, '001    圆明园 · 海晏堂', 0, 201, 34, 4, true);
  type(g, 'A digital interpretation of the west court', 0, 258, 28, 2);
  g.restore();
}

// A wash spreads from the cup. Its front follows the same paper fibres
// across frames. Nothing shifts either exposure relative to the other.
function dampPaper() {
  const mask = document.createElement('canvas');
  mask.width = width / 2;
  mask.height = height / 2;
  const ctx = mask.getContext('2d');
  const pixels = ctx.createImageData(mask.width, mask.height);
  const rises = new Float32Array(mask.width * mask.height);
  let seed = 123456789;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
  for (let hop = 122; hop >= 1; hop = Math.floor(hop * 0.48)) {
    const wide = Math.ceil(mask.width / hop) + 1;
    const field = Float32Array.from({ length: wide * (Math.ceil(mask.height / hop) + 1) }, random);
    const lift = 1.81 * hop ** 0.77;
    for (let j = 0; j < mask.height; j++) {
      const h = j / hop;
      const v = ease(h % 1);
      for (let i = 0; i < mask.width; i++) {
        const w = i / hop;
        const u = ease(w % 1);
        const left = Math.floor(h) * wide + Math.floor(w);
        const at = (k) => field[k] + (field[k + 1] - field[k]) * u;
        rises[i + j * mask.width] += lift * ((1 - v) * at(left) + v * at(left + wide));
      }
    }
  }
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 0; i < rises.length; i++) {
    const x = (i % mask.width) - mask.width / 2,
      y = Math.floor(i / mask.width) - 0.693 * mask.height;
    rises[i] += Math.hypot(0.77 * x, y) + random() * 5.9;
    lo = Math.min(lo, rises[i]);
    hi = Math.max(hi, rises[i]);
  }
  return (g, t) => {
    const u = (t - 2.98) / 2.63;
    if (u <= 0) return;
    const heightOfWash = lo - 5 + (hi - lo + 84) * (0.36 * u + 0.64 * ease(u));
    for (let i = 0; i < rises.length; i++) {
      const s = heightOfWash - rises[i];
      pixels.data[i * 4 + 3] = 255 * (0.32 * ease(s / 12) + 0.68 * ease(s / 79));
    }
    ctx.putImageData(pixels, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(mask, 0, 0, width, height);
    g.globalCompositeOperation = 'source-over';
  };
}
// Print the plate from the very same colour exposure. The fountain,
// shadows and water reflections stay in register down to a single pixel.
export async function cover() {
  const canvas = document.createElement('canvas');
  canvas.style = 'display:block;width:100vw;height:100vh';
  document.body.style = 'margin:0;overflow:hidden';
  document.body.replaceChildren(canvas);
  const viewer = createViewer(canvas, false, 'rain');
  const { signal } = new AbortController();
  const w = width * 2,
    h = height * 2;
  try {
    await viewer.load('qing', signal);
    await fonts();
    viewer.resize(width, height, 2);
    if (canvas.width !== w || canvas.height !== h) throw Error('Unexpected plate resolution');
    viewer.draw(
      { x: 0, y: -34.5, z: 4.96, yaw: 0, pitch: (1.75 * Math.PI) / 180, fov: 51 },
      1.7,
      'horse',
    );
    const colour = document.createElement('canvas');
    const print = document.createElement('canvas');
    colour.width = print.width = w;
    colour.height = print.height = h;
    const source = colour.getContext('2d', { willReadFrequently: true });
    source.drawImage(canvas, 0, 0);
    const gl = canvas.getContext('webgl2');
    if (gl.isContextLost() || gl.getError()) throw Error('WebGL error at cover');
    const plate = await engrave(source.getImageData(0, 0, w, h), 'etch', signal);
    const g = print.getContext('2d', { willReadFrequently: true });
    g.putImageData(new ImageData(plate, w, h), 0, 0);
    g.scale(2, 2);
    dampPaper()(g, 4.25);
    g.globalCompositeOperation = 'destination-over';
    g.drawImage(colour, 0, 0, width, height);
    g.globalCompositeOperation = 'source-over';

    // Reserve an uninked oval under the widely spaced Latin letters.
    g.save();
    g.translate(960, 247);
    g.scale(1, 0.2);
    const bridge = g.createRadialGradient(0, 3, 150, 0, 0, 485);
    bridge.addColorStop(0, '#faf2de');
    bridge.addColorStop(0.45, '#faf2dec9');
    bridge.addColorStop(1, '#faf2de00');
    g.fillStyle = bridge;
    g.fillRect(-500, -500, 1000, 1000);
    g.restore();
    opening(g, 0.6);
    const base = g.createLinearGradient(0, 947, 0, height);
    base.addColorStop(0, '#fff0d400');
    base.addColorStop(1, '#fff1d9ed');
    g.fillStyle = base;
    g.fillRect(0, 947, width, height - 947);
    g.fillStyle = '#432e1b';
    type(g, '重见山河', 56, 1044, 25, 8, true, 'left');
    type(g, 'CHINA IN TIME   /   001', 230, 1044, 17, 3, false, 'left');
    type(g, 'WEST FRONT   /   DIGITAL INTERPRETATION', 1594, 1044, 17, 3, false, 'right');
    type(g, '西面  ·  数字推演', 1863, 1044, 24, 4, true, 'right');
    fan(g, 960, 1035, 44);
    return print.toDataURL('image/png').split(',')[1];
  } finally {
    viewer.dispose();
  }
}

export async function camera(key, oversample) {
  const cue = cues.find((c) => c.key === key);
  const canvas = document.createElement('canvas');
  const notes = document.createElement('div');
  document.body.style = 'margin:0;overflow:hidden';
  canvas.style = 'display:block;width:100vw;height:100vh';
  notes.style = 'position:absolute;top:0;bottom:0;left:69vw;right:0';
  document.body.replaceChildren(canvas, notes);
  const exposure = document.createElement('canvas');
  exposure.width = innerWidth;
  exposure.height = innerHeight;
  const g = exposure.getContext('2d', { alpha: true, willReadFrequently: true });
  g.scale(innerWidth / width, innerHeight / height);
  const lift = key === 'west' ? dampPaper() : undefined;
  g.imageSmoothingQuality = 'high';
  const viewer = createViewer(canvas, false, cue.light);
  await viewer.load(cue.phase, new AbortController().signal);
  viewer.resize(innerWidth, innerHeight, oversample);
  if (canvas.width !== innerWidth * oversample || canvas.height !== innerHeight * oversample)
    throw Error('Unexpected film resolution');
  await fonts();
  if (key === 'bronze') {
    viewer.examine('horse', notes, true);
    const limit = performance.now() + 60000;
    while (viewer.casting() === 'pending' && performance.now() < limit)
      await new Promise((r) => setTimeout(r, 30));
    if (viewer.casting() !== 'ready') throw Error('Cast failed to load');
  }
  function frame(i) {
    const view = cue.views[i],
      t = i / fps,
      progress = i / (cue.views.length - 1);
    const draw = (ink) => viewer.draw(view, t + (key === 'west' ? 0 : 1.7), cue.flow, false, ink, true);
    if (key === 'bronze') {
      const f = ease(progress);
      viewer.resetFigure();
      viewer.orbit(0.43 - f * 0.99, 0.071 - 0.14 * f, 1.02 - 0.09 * f);
      viewer.lamp(-32 + 62 * f);
    }
    g.clearRect(0, 0, width, height);
    if (key === 'west' && t < 5.62) {
      draw('etch');
      g.drawImage(canvas, 0, 0, width, height);
      lift(g, t);
      if (t > 2.98) {
        draw('colour');
        g.globalCompositeOperation = 'destination-over';
        g.drawImage(canvas, 0, 0, width, height);
        g.globalCompositeOperation = 'source-over';
      }
      opening(g, t);
    } else {
      draw('colour');
      g.drawImage(canvas, 0, 0, width, height);
    }
    if (key === 'bronze') portrait(g);
    else caption(g, t, cue);
    if (key === 'site') end(g, t);
    const gl = canvas.getContext('webgl2');
    if (gl.isContextLost() || gl.getError()) throw Error('WebGL error at ' + key + ' ' + i);
    return exposure.toDataURL('image/png').split(',')[1];
  }
  return { frame, dispose: () => viewer.dispose() };
}
