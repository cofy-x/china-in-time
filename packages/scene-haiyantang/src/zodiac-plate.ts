import { animals, observedHead } from './evidence.ts';
import { fonts, ground, fan, lettering, seal } from './mounting.ts';
import { engrave, type Frame, type Ink } from './etching.ts';

// C006. Work outward from the shell in both rows. The two busts in each
// pair turn from their own collar origins, never by mirroring a rubbing.
export const pairs = [
  ['ox', -39, 4],
  ['rat', 48, 8],
  ['rabbit', -54, 2],
  ['tiger', 37, 4],
  ['snake', -56, 3],
  ['dragon', 51, 5],
  ['goat', -44, 6],
  ['horse', 55, 5],
  ['rooster', -61, 3],
  ['monkey', 42, 8],
  ['pig', -47, 7],
  ['dog', 50, 6],
] as const;

type Page = CanvasRenderingContext2D;
const width = 1800,
  height = 3504,
  first = 316,
  row = 488;
const red = '#9c4024',
  black = '#352f26',
  blue = '#205450',
  gold = '#98764c';
const latin = 'px Georgia,"Times New Roman",serif';

export function portraitAt(x: number, y: number) {
  const i = Math.floor((y * height - first) / row);
  return i >= 0 && i < 6 && x > 0.036 && x < 0.964 && Math.abs(x - 0.5) > 0.024
    ? pairs[2 * i + (x > 0.5 ? 1 : 0)]![0]
    : undefined;
}

function rule(g: Page, x: number, y: number, w: number, h: number, weight = 1, tint = gold) {
  g.strokeStyle = tint;
  g.lineWidth = weight;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w, y + h);
  g.stroke();
}
function circle(g: Page, x: number, y: number, r: number, line: number, color: string) {
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.lineWidth = line;
  g.strokeStyle = color;
  g.stroke();
}
function cartouche(g: Page) {
  // Double-rule margin, returning at each corner.
  g.lineWidth = 1.85;
  g.strokeStyle = gold;
  for (const margin of [35, 50]) g.strokeRect(margin, margin, width - 2 * margin, height - 2 * margin);
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      g.save();
      g.translate(i === 1 ? 35 : width - 35, j === 1 ? 35 : height - 35);
      g.scale(i, j);
      g.stroke(new Path2D('M0 83H28V28H59V44H44V0 M83 0V28H28V59H44V44H0'));
      g.restore();
    }
}
function plateLabels(g: Page) {
  cartouche(g);
  g.fillStyle = black;
  for (const [i, ch] of Array.from('海晏堂').entries()) lettering(g, ch, 174 + i * 123, 146, 128, true);
  seal(g, 538, 150, 80);
  fan(g, width / 2 - 18, 142, 74);
  g.fillStyle = black;
  g.textAlign = 'right';
  g.font = '53px "West Court Text",serif';
  g.fillText('圆明园  ·  十二生肖图谱', width - 110, 151);
  g.fillStyle = '#665032';
  g.font = 27 + latin;
  g.fillText('HAIYANTANG     /     THE  TWELVE  ZODIAC  HEADS', width - 110, 201);
  rule(g, 90, 231, width - 180, 0, 2);
  for (const side of [-1, 1]) {
    g.fillStyle = blue;
    lettering(g, side < 0 ? '北列' : '南列', width / 2 + side * 459 - 70, 279, 34, false);
    g.font = 24 + latin;
    g.fillText(side < 0 ? 'N O R T H' : 'S O U T H', width / 2 + side * 459 + 51, 287);
  }
  g.fillStyle = black;
  lettering(g, '面东  ·  由石贝壳向池西', width / 2, 267, 26, false);
  g.font = 19 + latin;
  g.fillStyle = '#685231';
  g.fillText('FACING  EAST    /    FROM  THE  SHELL  WESTWARD', width / 2, 301);
  rule(g, 90, first + 6 * row + 4, width - 180, 0, 2);
  const y = first + 6 * row + 66;
  g.fillStyle = blue;
  lettering(g, '参照传世实物', 486, y, 32, false);
  g.font = 27 + latin;
  g.fillText('B    /    After photographs of surviving heads', 486, y + 50);
  g.fillStyle = red;
  lettering(g, '当代推想', width - 486, y, 32, false);
  g.font = 27 + latin;
  g.fillText('C    /    Conjectural designs', width - 486, y + 50);
  g.fillStyle = black;
  g.font = '23px "West Court Text",Georgia,serif';
  g.fillText(
    '数字演绎   /   每首单独取景   ·   非同比例       Digital studies   ·   Not to a common scale',
    width / 2,
    height - 83,
  );
  g.font = 19 + latin;
  g.textAlign = 'left';
  g.fillStyle = '#685032';
  g.fillText('CHINA  IN  TIME     /     001', 99, height - 83);
  g.textAlign = 'right';
  g.fillText('S001    ·    S009    ·    S030', width - 99, height - 83);
}
function medallion(g: Page, x: number, y: number) {
  g.save();
  g.translate(x, y);
  const glow = g.createRadialGradient(0, -42, 2, 0, 0, 207);
  glow.addColorStop(0, '#fffaf1c5');
  glow.addColorStop(0.91, '#c9ab7340');
  glow.addColorStop(1, '#9f805920');
  g.beginPath();
  g.arc(0, 0, 203, 0, Math.PI * 2);
  g.fillStyle = glow;
  g.fill();
  for (const r of [197, 204, 213]) circle(g, 0, 0, r, r === 204 ? 1.6 : 0.8, '#9f7e4fba');
  // A fine wave from the shell ribs. Under the silhouette, not part of the cast.
  g.lineWidth = 0.72;
  g.strokeStyle = '#9f7e4f75';
  g.beginPath();
  for (let i = 0; i < 14; i++) {
    for (let n = 0; n <= 624; n++) {
      const a = (n * Math.PI) / 312;
      const r = 190 + 15 * Math.sin(a * 26 + i * 0.25) + i * 0.58;
      const x = r * Math.cos(a),
        y = r * Math.sin(a);
      if (!n) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
  }
  g.stroke();
  g.restore();
}
function tag(g: Page, name: string, side: number, y: number) {
  const x = side < 0 ? 178 : width - 178;
  const known = observedHead(name),
    ink = known ? blue : red;
  const [zh, en] = animals[name]!;
  g.fillStyle = black;
  lettering(g, zh, x, y - 42, 99, false);
  g.font = 35 + latin;
  g.fillText(en, x, y + 57);
  for (const offset of [-1, 1]) rule(g, x + offset * 37, y + 114, 49 * offset, 0, 0.95, ink);
  g.fillStyle = ink;
  g.font = 30 + latin;
  g.fillText(known ? 'B' : 'C', x, y + 124);
  circle(g, x, y + 114, 25, 1.5, ink);
}
async function cutout(frame: Frame, mode: Ink, signal: AbortSignal) {
  const { data } = frame;
  const temp = new Uint8ClampedArray(data);
  // Give the engraver a light ground, keeping the renderer's true sample
  // coverage at the silhouette. Specular highlights must not punch holes.
  if (mode !== 'colour') {
    for (let i = 0; i < temp.length; i += 4) if (temp[i + 3] === 0) temp.fill(255, i, i + 4);
  }
  const out = mode === 'colour' ? temp : await engrave({ ...frame, data: temp }, mode, signal);
  signal.throwIfAborted();
  for (let i = 3; i < out.length; i += 4) out[i] = data[i]!;
  const tmp = document.createElement('canvas');
  bust(tmp, frame, out);
  return tmp;
}
// A larger study on each side of the sheet always uses the unprinted
// rendering. Keep the bronze visible against the dark ground of the gallery.
export function bust(tmp: HTMLCanvasElement, frame: Frame, out = new Uint8ClampedArray(frame.data)) {
  const { width: w, height: h } = frame;
  tmp.width = w;
  tmp.height = h;
  const ctx = tmp.getContext('2d')!;
  ctx.putImageData(new ImageData(out, w, h), 0, 0);
}
export async function mountPortraits(frames: Frame[], mode: Ink, signal: AbortSignal) {
  if (frames.length !== pairs.length) throw Error('Incomplete gallery');
  await fonts();
  signal.throwIfAborted();
  const sheet = document.createElement('canvas');
  // Keep small devices inside a four-megapixel paper allocation.
  const k = frames[0]!.width < 500 ? 0.75 : 1;
  sheet.width = k * width;
  sheet.height = k * height;
  const g = sheet.getContext('2d', { alpha: false });
  if (!g) throw Error('No paper');
  try {
    ground(g);
    g.scale(k, k);
    plateLabels(g);
    for (let i = 0; i < 6; i++) {
      const cy = first + row * (i + 0.5);
      for (const d of [-1, 1]) {
        rule(g, width / 2, cy + 41 * d, 0, d * (row / 2 - 48), 1.15, '#8e6b4399');
        if (i > 0) rule(g, width / 2 + 66 * d, cy - row / 2, 722 * d, 0, 0.82, '#926f407a');
      }
      g.fillStyle = '#715434';
      g.font = 24 + latin;
      g.textAlign = 'center';
      g.fillText('0' + (i + 1), width / 2, cy + 8);
      circle(g, width / 2, cy, 30, 1.1, gold);
      for (const side of [-1, 1]) {
        const x = width / 2 + side * 350;
        const id = 2 * i + (side > 0 ? 1 : 0);
        medallion(g, x, cy);
        tag(g, pairs[id]![0], side, cy);
        const head = await cutout(frames[id]!, mode, signal);
        g.save();
        g.globalCompositeOperation = 'multiply';
        g.drawImage(head, x - 285, cy - 230, 570, 460);
        g.restore();
        head.width = head.height = 1;
      }
    }
    return sheet;
  } catch (error) {
    sheet.width = sheet.height = 1;
    throw error;
  }
}
