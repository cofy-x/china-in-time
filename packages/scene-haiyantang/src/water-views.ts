import { clamp, radians, type View } from './route.ts';
import type { Pair } from './evidence.ts';

// Independent study cameras in the same metre frame as the Blender model.
// The second tuple trims yaw, pitch and field of view for a tall screen
// before route.verticalField applies the usual portrait compensation.
type Detail = {
  id: string;
  stone?: 'gutter.lion' | 'pool.lotus' | 'pool.pendant' | 'water.basin';
  title: Pair;
  caption: Pair;
  position: [x: number, y: number, z: number, yaw: number, pitch: number, fov: number];
  portrait: [pan: number, tilt: number, scale: number];
  distance: number;
  aperture: number;
};

export const details: Detail[] = [
  {
    id: 'twin',
    title: ['双鱼', 'Intertwined fish'],
    caption: [
      '版画上，两尾鱼背向而卧，尾鳍在正中相交。',
      'In the engraving, two fish face outwards. Their tails cross at the centre.',
    ],
    position: [0, -8.84, 5.17, 0, -2, 25],
    portrait: [0, -2.1, 0.79],
    distance: 8.52,
    aperture: 2.37,
  },
  {
    id: 'channel',
    title: ['鱼口引泉', 'The channel'],
    caption: [
      '依郭黛姮的解读，试让水从鱼口沿石槽流进第一只小池。',
      'Following Guo Daiheng’s reading, water runs from the mouth of a fish into the first basin.',
    ],
    position: [3.63, -2.72, 7.53, -39.56, -34.65, 44],
    portrait: [0, -2.4, 0.87],
    distance: 3.63,
    aperture: 1.16,
  },
  {
    id: 'lion',
    stone: 'gutter.lion',
    title: ['阶上伏狮', 'The crouching lion'],
    caption: [
      '外阶尽头，版画上的伏兽在这里被塑成一头吐水的石狮。',
      'The low figure at the head of the outer stair is interpreted here as a stone lion spouting water.',
    ],
    position: [-4.66, 5.75, 6.6, -41, -2.5, 27],
    portrait: [7.9, -4.2, 1.16],
    distance: 3.4,
    aperture: 1.38,
  },
  {
    id: 'cups',
    title: ['层池', 'From cup to cup'],
    caption: [
      '小泉向上，溢水向下。每层水口的高度和落点都是推想。',
      'A small jet rises in each basin. The height and fall of the water are conjectural.',
    ],
    position: [-1.94, -4.13, 5.93, -24.85, -23.5, 32.7],
    portrait: [1.9, -3, 0.96],
    distance: 3.49,
    aperture: 1.47,
  },
  {
    id: 'horse',
    title: ['午马', 'The Horse'],
    caption: [
      '南列第四像前有一道浅弧。这里读作马口的水束，时刻难定。',
      'A fine arc by the fourth figure in the south row suggests a jet from the Horse. The hour is uncertain.',
    ],
    position: [5.25, -8.75, 2.27, 20.47, -2.2, 20.7],
    portrait: [2.38, -1.2, 1.12],
    distance: 2.35,
    aperture: 2.24,
  },
  {
    id: 'mask',
    title: ['环下承盘', 'The receiving dish'],
    caption: [
      '圆章中有一片心形叶。这里试从叶心引水，上面的圆点雕成小珠。',
      'A heart-shaped leaf fills the roundel. We set the spout at its centre and carved the dots as beads.',
    ],
    position: [1.8, -3.78, 4.18, -29.5, -2.8, 30.3],
    portrait: [1.64, -2, 0.91],
    distance: 3.62,
    aperture: 1.7,
  },
  {
    id: 'shell',
    title: ['石贝分流', 'Over the shell'],
    caption: [
      '水落进石贝壳，再从两侧落向山石。分流的形态是推演。',
      'Water spills into the shell and divides over the rocks. The two curtains are an interpretation.',
    ],
    position: [-1.72, -5.32, 3.27, 23.31, -16.25, 39],
    portrait: [0.5, -4.4, 1.06],
    distance: 4.13,
    aperture: 1.49,
  },
  {
    id: 'rocks',
    title: ['石间飞泉', 'The cascade'],
    caption: [
      '1803 年出版的图说写道，水从山石间多处跌下。这里依石面起伏推想水路。',
      'A commentary on the print, published in 1803, describes water tumbling down the rocks in many places. Here the streams follow the slopes we modelled.',
    ],
    position: [-1.635, -5.56, 0.24, 23, 1.4, 31],
    portrait: [-6.75, -2, 0.95],
    distance: 3.06,
    aperture: 0.95,
  },
  {
    id: 'lotus',
    stone: 'pool.lotus',
    title: ['阶下壳花', 'Shells and buds'],
    caption: [
      '顺水向下看，池沿上有三处壳花。这里试让水从花后越过池沿。',
      'Three sprays of flowers line the pool in the print. We imagine the water flowing behind them.',
    ],
    position: [4.734, -14.854, 1.08, 44.4, -4.565, 29],
    portrait: [0.9, -1.25, 1.02],
    distance: 5.025,
    aperture: 0.85,
  },
  {
    id: 'basin',
    stone: 'water.basin',
    title: ['池中喷台', 'The central fountain'],
    caption: [
      '看最上方的水柱散成珠滴。喷台轮廓见于版画，水势为演示。',
      'Watch the plume break into drops. The pedestal follows the engraving. The spray is imagined.',
    ],
    position: [-3.68, -15.12, 1.33, 61.84, 5.16, 53.5],
    portrait: [0, -8.78, 0.85],
    distance: 3.91,
    aperture: 1.28,
  },
  {
    id: 'pendant',
    stone: 'pool.pendant',
    title: ['卷叶垂珠', 'A pendant on the rim'],
    caption: [
      '正面看，垂珠和喷台叠在一起。点后面的喷泉，分辨两者的远近。垂珠的位置是推测。',
      'From here the pendant overlaps the fountain. Focus on the spray behind it to see the gap. Its position is conjectural.',
    ],
    position: [0, -21.42, 0.69, 0, 0.8, 24.5],
    portrait: [0, 0.78, 1.2],
    distance: 3.42,
    aperture: 2.1,
  },
  {
    id: 'return',
    title: ['回望西池', 'Looking west'],
    caption: [
      '站到双鱼背后，向西回望。版画没有画到的这一面由模型补出。',
      'Look back across the pool from behind the fish. The reverse of the carving is conjectural.',
    ],
    position: [1.02, 2.27, 6.68, -154.6, -19.1, 40],
    portrait: [-3.32, -5.2, 1.15],
    distance: 2.61,
    aperture: 1.48,
  },
];

export function detailView(d: Detail, aspect: number): View {
  const [x, y, z, yaw, pitch, fov] = d.position;
  const [turn, rise, scale] = d.portrait;
  const p = clamp((1.34 - aspect) / 0.88, 0, 1);
  return {
    x,
    y,
    z,
    yaw: radians * (yaw + turn * p),
    pitch: radians * (pitch + rise * p),
    fov: fov * (1 + (scale - 1) * p),
  };
}
