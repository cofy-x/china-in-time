import { periods, words, type Language } from './evidence.ts';
import { dice, methods, type Frame, type Ink } from './etching.ts';
import { lights, type Lighting } from './lighting.ts';
import type { Phase } from './route.ts';
import type { Flow } from './fountains.ts';

type Paper = CanvasRenderingContext2D;
export type Legend = { phase: Phase; light: Lighting; lang: Language; partial: boolean; water?: Flow };

const fountainCaption = {
  horse: ['马首推演', 'Horse jet study'],
  all: ['齐喷设想', 'All jets · conjecture'],
  still: ['停水观察', 'Jets off'],
} as const;

export function caption({ phase, light, lang, partial, water }: Legend, method: Ink) {
  const study = partial
    ? (['分层演绎', 'Layer study'] as const)
    : (['数字演绎', 'Digital interpretation'] as const);
  const fountain = phase === 'qing' && water ? [fountainCaption[water]] : [];
  return [periods[phase], lights[light], ...fountain, methods[method], study]
    .map((pair) => words(lang, pair))
    .join('  ·  ');
}

// Contemporary maker's mark, 重見山河. Cut as four paths inside one impression.
// Its slight rotation and uneven pickup belong to the paper, never the scene.
export function seal(g: Paper, x: number, y: number, size: number) {
  const random = dice(1863);
  g.save();
  g.translate(x, y);
  g.rotate(-0.032);
  g.scale(size * 0.01, size * 0.01);
  g.translate(-50, -50);
  g.fillStyle = '#a8412a';
  g.beginPath();
  g.roundRect(1, 1, 98, 98, 6);
  g.fill();
  g.strokeStyle = '#f8e9c6';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 2.7;
  g.strokeRect(6, 6, 88, 88);
  g.lineWidth = 3.1;
  const words = [
    'M59 16L87 12M55 21H90M59 27H87V39H59ZM60 33H86M73 15V45M56 45H90',
    'M60 54H86V75H60ZM61 61H85M61 68H84M68 76Q68 86 56 89M78 76V85Q78 89 82 89H87Q90 89 90 83',
    'M13 17V42Q13 44 16 44H39Q43 44 43 41V17M28 12V44',
    'M12 54L18 59M12 66L17 70M18 77L13 88M23 54H45M40 55V87Q40 89 37 89H32M23 62H33V77H23Z',
  ];
  for (const d of words) g.stroke(new Path2D(d));
  for (let j = 0; j < 175; j++) {
    g.fillStyle = j % 2 ? '#a8412a88' : '#fbedd496';
    g.fillRect(random() * 100, random() * 100, 0.55 + 2.5 * random(), 0.8 + random() * 1.4);
  }
  g.restore();
}

export function ground(g: Paper) {
  const { width: w, height: h } = g.canvas;
  const paper = g.createLinearGradient(0, 0, w, h);
  paper.addColorStop(0, '#eddcba');
  paper.addColorStop(0.42, '#f8eed6');
  paper.addColorStop(1, '#ecdfbf');
  g.fillStyle = paper;
  g.fillRect(0, 0, w, h);
  const pattern = document.createElement('canvas');
  pattern.width = pattern.height = 317;
  const ink = pattern.getContext('2d')!;
  const tile = ink.createImageData(pattern.width, pattern.height);
  const random = dice(1764);
  for (let i = 0; i < tile.data.length; i += 4) {
    const value = random();
    tile.data[i] = tile.data[i + 1] = tile.data[i + 2] = value > 0.49 ? 255 : 31;
    tile.data[i + 3] = Math.abs(value - 0.48) * 29;
  }
  ink.putImageData(tile, 0, 0);
  for (let i = 0; i < 230; i++) {
    ink.strokeStyle = i % 2 ? '#a06f371d' : '#fffff447';
    ink.lineWidth = 0.45 + random();
    ink.beginPath();
    const x = random() * 317,
      y = random() * 317;
    ink.moveTo(x, y);
    ink.quadraticCurveTo(x + 3, y + random() * 3 - 1.5, x + random() * 13, y + random() * 9 - 4.5);
    ink.stroke();
  }
  g.fillStyle = g.createPattern(pattern, 'repeat')!;
  g.fillRect(0, 0, w, h);
}

export function lettering(g: Paper, text: string, x: number, y: number, height: number, brush: boolean) {
  g.font = height + 'px ' + (brush ? '"West Court Brush"' : '"West Court Text"') + ',serif';
  g.textAlign = 'center';
  const m = g.measureText(text);
  g.fillText(text, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

function marks(
  g: Paper,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  tall: boolean,
  legend: Legend,
  method: Ink,
) {
  const { lang } = legend;
  g.fillStyle = '#39372c';
  if (tall) {
    for (const [i, ch] of Array.from('海晏堂').entries())
      lettering(g, ch, x + u * (0.71 + 1.56 * i), y - u * 1.34, u * 1.57, true);
    seal(g, x + 5.54 * u, y - u * 1.26, 0.98 * u);
    g.font = 0.39 * u + 'px Georgia,serif';
    g.textAlign = 'right';
    g.fillText('H A I Y A N T A N G', x + w, y - 1.25 * u, 0.48 * w);
    g.font = 0.254 * u + 'px Georgia,serif';
    g.fillText('CHINA  IN  TIME     /     001', x + w, y - 0.78 * u, 0.48 * w);
  } else {
    const cx = x + w + 1.18 * u;
    for (const [i, ch] of Array.from('圆明园').entries())
      lettering(g, ch, cx, y + u * (0.32 + 0.42 * i), 0.346 * u, false);
    for (const [i, ch] of Array.from('海晏堂').entries())
      lettering(g, ch, cx, y + u * (2.62 + 1.68 * i), u * 1.61, true);
    seal(g, cx, y + 7.8 * u, 0.95 * u);
    g.save();
    g.translate(cx, y + h - 0.08 * u);
    g.rotate(-Math.PI / 2);
    g.textAlign = 'left';
    g.font = 0.317 * u + 'px Georgia,serif';
    g.fillStyle = '#756144';
    g.fillText('H A I Y A N T A N G', 0, 0.12 * u, 4.1 * u);
    g.restore();
  }
  const baseline = y + h + u * 0.85;
  g.textAlign = 'left';
  g.fillStyle = '#4f4938';
  g.font = (lang === 'en' ? 0.315 : 0.331) * u + 'px "West Court Text",Georgia,serif';
  g.fillText(caption(legend, method), x, baseline, w * (tall ? 0.99 : 0.69));
  if (!tall) {
    g.textAlign = 'right';
    g.fillStyle = '#786345';
    g.font = 0.253 * u + 'px Georgia,serif';
    g.fillText('CHINA  IN  TIME        /        001', x + w, baseline, w * 0.28);
  }
}

export async function fonts() {
  if (!document.fonts) return;
  await Promise.allSettled([
    document.fonts.load('64px "West Court Brush"', '海晏堂'),
    document.fonts.load('30px "West Court Text"', '圆明园'),
  ]);
}

function rules(g: Paper, x: number, y: number, w: number, h: number, u: number) {
  for (const [distance, colour, weight] of [
    [0.142, '#8e714e', 0.011],
    [0.085, '#67563c', 0.022],
    [0.006, '#3e392c', 0.019],
  ] as const) {
    const d = distance * u;
    g.strokeStyle = colour;
    g.lineWidth = Math.max(0.8, u * weight);
    g.strokeRect(x - d, y - d, w + 2 * d, h + 2 * d);
  }
}

function impression(g: Paper, frame: Frame, x: number, y: number) {
  g.putImageData(new ImageData(frame.data, frame.width, frame.height), x, y);
}

export async function mountLeaf(frame: Frame, legend: Legend, method: Ink, border: boolean) {
  const { width: w, height: h } = frame;
  const tall = h > w * 0.94;
  const u = tall ? Math.min(w / 14, h / 13) : Math.min(w / 19, h / 14);
  const x = border ? Math.round(u * 0.77) : 0,
    y = border ? Math.round(u * (tall ? 2.67 : 0.77)) : 0;
  const sheet = document.createElement('canvas');
  sheet.width = x + w + (border ? (tall ? x : Math.round(u * 2.37)) : 0);
  sheet.height = y + h + (border ? Math.round(u * 1.39) : 0);
  const g = sheet.getContext('2d', { alpha: false });
  if (!g) throw Error('Drawing unavailable');
  if (border) {
    await fonts();
    ground(g);
    marks(g, x, y, w, h, u, tall, legend, method);
    rules(g, x, y, w, h, u);
  }
  impression(g, frame, x, y);
  return sheet;
}

// A printer's ornament based on the ribs of the shell, outside the image.
export function fan(g: Paper, x: number, y: number, u: number) {
  g.save();
  g.translate(x, y);
  g.scale(u / 100, u / 100);
  g.strokeStyle = '#81603e';
  g.lineWidth = 1.45;
  g.lineCap = 'round';
  for (const side of [1, -1]) {
    g.save();
    g.scale(side, 1);
    g.stroke(
      new Path2D(
        'M0 24Q-1 31 8 31Q17 31 14 27Q18 20 38 12C55 6 51 -3 41 -4Q46 -16 33 -17Q33 -30 19 -27Q13 -40 0 -32 M0 24Q-1 -3 5 -26M3 21Q10 0 16 -21M7 20Q19 2 27 -11M11 20Q21 10 38 2 M24 22C62 23 43 -29 87 -19Q106 -12 91 3Q79 12 72 3Q69 -4 78 -6 M53 1Q74 -17 98 7T133 5M99 1H232M109 -6H184',
      ),
    );
    g.restore();
  }
  g.restore();
}

export const order = ['qing', 'photo', 'site'] as const;
export const seriesName = ['西面三景', 'Three views'] as const;

export async function mountSeries(frames: Frame[], legend: Legend, method: Ink, water: Flow) {
  if (frames.length !== order.length) throw Error('Incomplete series');
  await fonts();
  const { width: w, height: h } = frames[0]!;
  const u = w / 24,
    x = Math.round(0.92 * u),
    top = Math.round(2.74 * u),
    row = h + Math.round(1.48 * u);
  const sheet = document.createElement('canvas');
  sheet.width = w + 2 * x;
  sheet.height = top + 3 * row + Math.round(0.72 * u);
  const g = sheet.getContext('2d', { alpha: false });
  if (!g) throw Error('Drawing unavailable');
  ground(g);
  g.fillStyle = '#352f25';
  for (const [i, ch] of Array.from('海晏堂').entries())
    lettering(g, ch, x + u * (0.72 + 1.48 * i), u * 1.38, u * 1.55, true);
  seal(g, x + 5.26 * u, u * 1.47, 0.92 * u);
  fan(g, x + w * 0.5, u * 1.44, 1.04 * u);
  g.textAlign = 'right';
  g.font = 0.49 * u + 'px "West Court Text",serif';
  g.fillText('圆明园  ·  西面三景', x + w, 1.31 * u);
  g.fillStyle = '#685337';
  g.font = 0.337 * u + 'px Georgia,serif';
  g.fillText('HAIYANTANG     /     THE  WEST  FRONT', x + w, 1.94 * u);
  const rows = [
    ['乾隆图景  ·  ' + fountainCaption[water][0], 'Qianlong  /  ' + fountainCaption[water][1], 'S001'],
    ['19 世纪旧照推演', 'After 19th-century photographs', 'S002  ·  S057  ·  S063'],
    ['遗址观察  ·  2021', 'The ruins in 2021', 'S014  ·  S027'],
  ] as const;
  for (const [i, frame] of frames.entries()) {
    const y = top + row * i;
    rules(g, x, y, w, h, u);
    impression(g, frame, x, y);
    const [title, description, source] = rows[i]!;
    const baseline = y + h + 0.82 * u;
    g.font = 0.38 * u + 'px "West Court Text",Georgia,serif';
    g.textAlign = 'left';
    g.fillStyle = '#3b362e';
    g.fillText(title, x, baseline);
    const left = g.measureText(title).width + 0.39 * u;
    g.font = 0.354 * u + 'px Georgia,serif';
    g.fillStyle = '#68583f';
    g.fillText(description, x + left, baseline, w * 0.78 - left);
    g.textAlign = 'right';
    g.fillStyle = '#893d25';
    g.font = 0.314 * u + 'px Georgia,serif';
    g.fillText(source, x + w, baseline);
  }
  const end = sheet.height - 0.6 * u;
  g.fillStyle = '#715c40';
  g.textAlign = 'left';
  g.font = 0.3 * u + 'px "West Court Text",Georgia,serif';
  const terms = [['数字演绎', 'Digital interpretations'], lights[legend.light], methods[method]];
  g.fillText(terms.map((pair) => pair.join('  ')).join('    /    '), x, end, 0.71 * w);
  g.textAlign = 'right';
  g.font = 0.28 * u + 'px Georgia,serif';
  g.fillText('CHINA  IN  TIME       /       001', x + w, end, 0.26 * w);
  return sheet;
}
