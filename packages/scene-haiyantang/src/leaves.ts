import * as T from 'three';
import type { Lighting } from './lighting.ts';

const { sin, cos, PI } = Math;
const tau = 2 * PI;

export function stream(seed: number) {
  seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  return (min = 0, max = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return min + ((max - min) * seed) / 4294967296;
  };
}

export const columns = 6;
// Branches in the first row. Grass, distant scrub, a fern and one leaf below.
// The pale, almost transparent undercoat keeps the mip edges from going black.
export function foliage(low: boolean, software = false) {
  let rand = stream(1786);
  const tile = low ? 224 : 336;
  const canvas = document.createElement('canvas');
  canvas.width = tile * columns;
  canvas.height = tile * 2;
  // A single upload follows thousands of paths. Keep those strokes off
  // the shared emulated GPU queue on software WebGL.
  const c = canvas.getContext('2d', software ? { willReadFrequently: true } : undefined)!;
  c.fillStyle = 'rgba(192,192,176,.016)';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.lineCap = 'round';
  // Reuse the palette for small strokes instead of parsing a CSS colour per needle.
  const tones = Array.from({ length: 256 }, (_, i) => 'rgb(' + i + ' ' + i + ' ' + i + ')');
  const gray = (t: number) => tones[Math.min(255, Math.round(t))]!;
  function stroke(x: number, y: number, a: number, b: number, w: number, tone: number, bend = 0) {
    c.strokeStyle = gray(tone);
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo((x + a) * 0.5 + bend, (y + b) * 0.5, a, b);
    c.stroke();
  }
  // A dark petiole and two differently lit halves meet at the midrib.
  // Irregular spacing along each shoot keeps strips of sky between sprays.
  function blade(x: number, y: number, a: number, length: number, tone: number, taper = 1) {
    const dx = length * cos(a),
      dy = length * sin(a);
    const width = rand(0.22, 0.49) * taper,
      bend = rand(-0.14, 0.14) * taper;
    for (const sign of [-1, 1]) {
      const w = sign * width + bend;
      const side = sign > 0 ? rand(0.65, 0.92) : 1;
      c.fillStyle = gray(tone * side);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 0.4 * dx - w * dy, y + 0.4 * dy + w * dx, x + dx, y + dy);
      c.lineTo(x + 0.45 * dx - 0.25 * bend * dy, y + 0.45 * dy + 0.25 * bend * dx);
      c.fill();
    }
    if (!low && length > 13) {
      stroke(x, y, x + dx * 0.8, y + dy * 0.8, 0.46, Math.min(255, tone * 1.25));
      if (length > 15)
        for (const sign of [-1, 1]) {
          for (const t of [0.28, 0.54]) {
            const d = t + 0.16,
              shift = sign * width * 0.39;
            stroke(
              x + t * dx,
              y + t * dy,
              x + d * dx - shift * dy,
              y + d * dy + shift * dx,
              0.34,
              tone * 0.63,
            );
          }
        }
    }
  }
  function bough(cell: number) {
    const needle = cell > 1;
    const bend = (cell % 2 ? 1 : -1) * rand(16, 28);
    const mid = (y: number) => bend * (0.54 * sin(y * 0.041) + y / 225);
    let x = 0,
      y = 0;
    for (let i = 0; i < 10; i++) {
      const h = 25 + i * 19,
        end = mid(h),
        gain = i * 0.1;
      const s = i % 2 ? -1 : 1;
      const dx = s * rand(63, 104) * (1 - 0.5 * gain ** 2);
      const dy = rand(37, 59) * (1 - 0.19 * gain);
      stroke(x, y, end, h, 3.1 - 2 * gain, 116);
      const startX = (end + x) * 0.5,
        startY = (h + y) * 0.5;
      const u = Math.min(97, Math.max(-97, startX + dx));
      const v = startY + dy;
      const angle = Math.atan2(dy, u - startX);
      stroke(startX, startY, u, v, 1.8 - gain * 0.6, 116, 4 * s);
      const color = rand(168, 228) + gain * 20;
      for (let j = 0; j < 5; j++) {
        const t = 0.24 + j * 0.19;
        const a = startX + (u - startX) * t + 8 * s * t * (1 - t);
        const b = startY + dy * t;
        const heading = angle + (j % 2 ? 1 : -1) * s * rand(0.25, 1.02);
        const length = j === 4 ? 8 : rand(12, 24);
        const lx = Math.min(108, Math.max(-108, a + cos(heading) * length));
        const ly = Math.min(228, b + sin(heading) * length);
        stroke(a, b, lx, ly, 1.25, 151);
        const tone = color * rand(0.82, 1.12);
        if (needle) {
          for (let n = 0; n < 3; n++) {
            const along = 0.35 + n * 0.32;
            const px = a + (lx - a) * along;
            const py = b + (ly - b) * along;
            const fan = heading + rand(-0.47, 0.47);
            for (let k = 0; k < 17; k++) {
              const az = fan + rand(-1.13, 1.13);
              const l = rand(9, 19);
              stroke(
                px,
                py,
                px + l * cos(az),
                py + l * sin(az),
                rand(0.5, 1.5),
                tone * rand(0.52, 1.17),
              );
            }
          }
        } else {
          for (let n = 0; n < 9; n++) {
            const along = 0.14 + n * 0.106,
              side = n % 2 ? -1 : 1;
            const px = a + (lx - a) * along,
              py = b + (ly - b) * along;
            blade(px, py, heading + side * rand(0.33, 1.52), rand(9.4, 18.1), tone * rand(0.68, 1.19));
          }
        }
      }
      x = end;
      y = h;
    }
  }
  // Several unequal laterals grow from bends along the leader. Branches
  // flatten near the crown, with fine terminal shoots bending back up.
  function twig(x: number, y: number, angle: number, length: number, d: number, order: number) {
    const bend = rand(-0.38, 0.38);
    const midX = x + length * 0.54 * sin(angle + bend);
    const midY = y + length * 0.54 * cos(angle + bend);
    const endX = midX + length * 0.46 * sin(angle - bend);
    const endY = midY + length * 0.46 * cos(angle - bend);
    const tone = rand(176, 243);
    stroke(x, y, midX, midY, d, tone);
    stroke(midX, midY, endX, endY, d * 0.74, tone);
    if (order === 0 || d < 0.65 || length < 5.7) return;
    const turn = rand() < 0.5 ? -1 : 1;
    twig(endX, endY, angle * 0.74 + rand(-0.45, 0.45), length * rand(0.65, 0.83), d * 0.75, order - 1);
    twig(
      midX,
      midY,
      angle * 0.74 + turn * rand(0.44, 1.14),
      length * rand(0.46, 0.89),
      d * 0.55,
      order - 1,
    );
    if (order > 2 || rand() < 0.62) {
      const t = rand(0.19, 0.88);
      twig(
        midX + (endX - midX) * t,
        midY + (endY - midY) * t,
        angle * 0.74 - turn * rand(0.38, 1.01),
        length * rand(0.39, 0.87),
        d * 0.54,
        order - 1,
      );
    }
  }
  // A single leaf at larger scale, for free tips beside the ascent and a
  // little windfall under the trees. Curl the two lobes at unequal heights.
  function leaflet() {
    const edge = (t: number, sign: number) =>
      13 * sin(t * 4.2) + sign * (sign < 0 ? 92 : 79) * sin(PI * t) ** 0.91;
    function fiber(t: number, sign: number, tone: number, width: number) {
      const start = t * 0.79;
      c.lineWidth = width;
      c.strokeStyle = gray(tone);
      c.beginPath();
      c.moveTo(edge(start, 0), 15 + 229 * start);
      c.quadraticCurveTo(edge(t, sign) * 0.72, 15 + 229 * (start + 0.035), edge(t, sign), 15 + 229 * t);
      c.stroke();
    }
    for (const sign of [-1, 1]) {
      const wash = c.createLinearGradient(0, 0, sign * 87, 30);
      wash.addColorStop(0, gray(sign < 0 ? 210 : 167));
      wash.addColorStop(0.75, gray(sign < 0 ? 239 : 201));
      wash.addColorStop(1, gray(248));
      c.beginPath();
      c.moveTo(0, 15);
      for (let j = 1; j <= 48; j++) {
        const t = j / 48;
        c.lineTo(edge(t, sign) + (j % 2 ? 1.33 * sign : 0), 15 + 229 * t);
      }
      for (let j = 48; j >= 0; j--) c.lineTo(edge(j / 48, 0), 15 + (229 * j) / 48);
      c.fillStyle = wash;
      c.fill();
      for (let k = 0; k < 76; k++) {
        const t = 0.08 + (0.905 * k) / 76;
        fiber(t, sign, k % 8 ? rand(158, 243) : 253, k % 8 ? 0.41 : 1.89);
      }
    }
    stroke(0, 0, 0, 18, 5.5, 148);
    for (let k = 0; k < 21; k++) {
      const t = k / 21;
      stroke(
        edge(t, 0),
        15 + 229 * t,
        edge(t + 1 / 21, 0),
        15 + 229 * (t + 1 / 21),
        4.46 - 3.2 * t,
        248,
      );
    }
  }
  function fern() {
    // Asymmetric pairs of pinnae keep each frond readable against the turf.
    const stems = 3;
    for (let j = 0; j < stems; j++) {
      const u = (2 * j + 1) / stems - 1;
      const x = rand(-26, 26),
        tip = x * 0.34 + u * rand(82, 113);
      const h = rand(204, 234) * (1 - 0.49 * u * u);
      const curve = -tip * rand(0.28, 0.59);
      const w = rand(1.37, 2.94);
      stroke(x, 0, tip, h, w, rand(105, 184), curve);
      const color = rand(166, 230);
      const n = 20;
      for (let k = 0; k < n; k++) {
        const t = 0.137 + (k * 0.86) / n;
        const a = x * (1 - t) + t * tip + 2 * curve * t * (1 - t);
        const b = h * t;
        const heading = Math.atan2(h, tip - x + 2 * curve * (1 - 2 * t));
        const r = rand(24, 39) * (1 - 0.74 * t * t);
        for (const side of [-1, 1]) {
          const angle = heading + side * rand(0.87, 1.28);
          blade(a, b, angle, r, color * rand(0.72, 1.16), 0.51);
        }
      }
    }
  }
  for (let i = 0; i < 2 * columns; i++) {
    // Resume the former sequence after 24,600 draws for the S002 twigs.
    // This keeps their silhouette independent of summer foliage edits.
    if (i === 4) rand = stream(0x31c6d6e4);
    if (i === 10) rand = stream(171164);
    c.save();
    c.translate(((i % columns) + 0.5) * tile, (1 + Math.floor(i / columns)) * tile - 2);
    c.scale(tile / 256, -tile / 256);
    c.beginPath();
    c.rect(-127, 0, 254, 252);
    c.clip();
    if (i === 11) {
      leaflet();
    } else if (i === 10) {
      fern();
    } else if (i === 9) {
      // Smaller sprigs share a single fan in the distant tree belt.
      for (let j = 0; j < 5; j++) {
        const sign = j % 2 ? 1 : -1;
        const x = j === 4 ? 0 : 47 * sign;
        const y = 21 + j * 24;
        stroke(0, 0, x, y, 2.64, 109);
        c.save();
        c.translate(x, y);
        c.rotate(-0.19 * sign);
        c.scale(0.52, 0.54);
        bough(j % 2);
        c.restore();
      }
    } else if (i === 8) {
      // The distant belt has finer, bushier growth than a foreground spray.
      // Keep the base wide enough to see foliage between neighbouring stems.
      for (let k = 0; k < (low ? 48 : 64); k++) {
        const u = rand(-98, 98),
          a = u * 0.34 + rand(-17, 17);
        const h = rand(95, 193) * (1 - (u / 122) ** 2) + 22 * cos(u * 0.081 + i);
        const bend = rand(-24, 24);
        stroke(a, 0, u, h, rand(1.24, 3.42), rand(105, 177), bend);
        const value = rand(118, 222);
        for (let j = 0; j < 34; j++) {
          const t = rand(0.05, 1);
          const x = a * (1 - t) + u * t + 2 * bend * t * (1 - t);
          const y = h * t;
          const length = rand(4, 18);
          const end = x + (j % 2 === 0 ? -1 : 1) * length;
          const tip = y + rand(3, 16);
          stroke(x, y, end, tip, rand(1.2, 3.6), value * (0.85 + t * 0.17));
          for (let m = 0; m < 3; m++) {
            const g = rand(0.45, 1.16),
              px = x + (end - x) * g,
              py = y + (tip - y) * g;
            const tone = value * rand(0.71, 1.16);
            c.fillStyle = gray(tone);
            const radius = rand(1.52, 3.06);
            c.beginPath();
            c.ellipse(px, py, radius, radius * 1.63, (j % 2 === 0 ? 1 : -1) * t, 0, tau);
            c.fill();
          }
        }
      }
    } else if (i >= 6) {
      // Irregular fans, with a few arching seed heads above the main blades.
      for (let j = 0; j < 50; j++) {
        const seed = i === 7 && j % 6 === 1;
        const x = rand(-43, 43),
          a = x * 1.72 + rand(-35, 35);
        const y = seed ? rand(178, 226) : rand(61, 194) * (1 - Math.abs(a) * 0.003);
        const w = rand(0.65, 3.9),
          t = rand(154, 252);
        c.fillStyle = gray(t);
        c.beginPath();
        c.moveTo(x - w, 0);
        c.quadraticCurveTo(x, y * 0.8, a, y);
        c.quadraticCurveTo(x + w, y * 0.83, x + w, 0);
        c.fill();
        if (seed) {
          const slope = rand(-0.85, 0.85);
          stroke(a, y, a + 21 * slope, y + 21, 1.7, 199);
          for (let k = 0; k < 8; k++) {
            const d = k * 2.15,
              u = a + d * slope;
            stroke(
              u,
              y + d,
              u + 7 * slope + (k % 2 ? 4 : -4),
              y + d + rand(5, 10),
              rand(0.65, 1.9),
              rand(188, 245),
            );
          }
        }
      }
    } else if (i > 3) {
      twig(0, 0, i === 4 ? -0.16 : 0.22, i === 4 ? 61 : 57, 3.9, 5);
    } else {
      bough(i);
    }
    c.restore();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.anisotropy = 2;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function barkTexture(software = false) {
  const rand = stream(1837);
  const c = document
    .createElement('canvas')
    .getContext('2d', software ? { willReadFrequently: true } : undefined)!;
  c.canvas.width = 256;
  c.canvas.height = 512;
  // Fine bark scales follow interrupted longitudinal fissures. Carry major
  // ridges over both UV seams to soften the joins between repeating patches.
  c.fillStyle = '#b7aea2';
  c.fillRect(0, 0, 256, 512);
  c.lineCap = 'round';
  for (let i = 0; i < 3500; i++) {
    const x = rand(0, 256),
      y = rand(0, 512);
    const length = i < 360 ? rand(22, 135) : rand(3, 34);
    const w = length * rand(0.016, 0.096);
    const knot = length * rand(-0.15, 0.15);
    const light = rand() < 0.5;
    const tone = light ? 'rgba(252,242,217,.31)' : 'rgba(39,38,35,.38)';
    for (const u of x < 32 ? [x, x + 256] : x > 224 ? [x, x - 256] : [x]) {
      for (const v of y + length > 512 ? [y, y - 512] : [y]) {
        c.strokeStyle = tone;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(u, v);
        c.bezierCurveTo(
          u + knot,
          v + length * 0.45,
          u - w,
          v + length * 0.54,
          u + knot * 0.7,
          v + length,
        );
        c.stroke();
        if (i < 360) {
          c.strokeStyle = 'rgba(40,38,28,.5)';
          c.lineWidth = rand(0.28, 1.5);
          c.beginPath();
          c.moveTo(u - w * 0.66, v);
          c.quadraticCurveTo(u + knot - w, v + length * 0.25, u - w * 0.46, v + length * 0.72);
          c.stroke();
        }
      }
    }
  }
  // Broken, lighter colonies interrupt long shiny grooves.
  for (let i = 0; i < 52; i++) {
    const x = rand(0, 256),
      y = rand(0, 512);
    for (let j = 0; j < 24; j++) {
      c.fillStyle = j % 5 === 0 ? 'rgba(103,100,78,.47)' : 'rgba(211,225,197,.31)';
      c.fillRect(
        (x + rand(-9, 9) + 256) % 256,
        (y + rand(-12, 12) + 512) % 512,
        rand(0.42, 3.52),
        rand(0.64, 4.61),
      );
    }
  }
  const tex = new T.CanvasTexture(c.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

// The direct beam already includes the same filtered shadow as the trunks
// and stones. Only green tissue shows the thin-leaf transmission lobe.
export function throughLeaf(light: Lighting) {
  return /* glsl */ `
    #include <lights_lambert_pars_fragment>
    void throughLeaf(const in IncidentLight sun, const in vec3 p, const in vec3 n, const in vec3 eye,
        const in vec3 coat, const in LambertMaterial leaf, inout ReflectedLight result){
      float incidence = dot(n, sun.direction);
      float green = smoothstep(.0004, .018, leaf.diffuseColor.g - .93*leaf.diffuseColor.r);
      float forward = saturate(dot(-eye, sun.direction));
      float rim = pow(forward, 6.);
      float passing = green * max(0., -incidence) * (.24 + .89 * rim);
      vec3 through = ${light === 'moon' ? 'vec3(.92, 1., .87)' : 'vec3(1.28, 1.04, .54)'} * passing;
      vec3 diffuse = vec3(max(incidence, 0.) * .85 + .11) + through;
      result.directDiffuse += sun.color * diffuse * BRDF_Lambert(leaf.diffuseColor);
      vec3 halfRay = eye + sun.direction;
      float glint = saturate(dot(n,halfRay) * inversesqrt(max(.0001, dot(halfRay, halfRay))));
      float wet = ${light === 'rain' ? '.036' : '.012'} * green * pow(glint, 32.);
      result.directSpecular += sun.color * wet * max(0., incidence) * smoothstep(.04,.24,leaf.diffuseColor.g);
    }
    #undef RE_Direct
    #define RE_Direct throughLeaf
  `;
}
