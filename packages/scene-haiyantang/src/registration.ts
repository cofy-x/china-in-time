import { grades, words, type Language, type Pair } from './evidence.ts';
import { fresh, icon, type Layers } from './interface.ts';
import { radians, verticalField, type Phase, type View } from './route.ts';
import outlets from './assets/outlets.json' with { type: 'json' };
import plan from './layout.json' with { type: 'json' };
import type { Flow } from './fountains.ts';
import type { createViewer } from './viewer.ts';
import records from '../records.json' with { type: 'json' };

// The full composition uses the source aspect. Detail views are independent
// eye-level cameras within the walk and always use a 16:10 frame.
type Pose = [number, number, number, number, number, number];
type Landmark = [number, number, number];
type Mark = {
  pin?: 'left' | 'right';
  close: Pose;
  model: { claim: string; detail: Pair };
  at: [number, number];
  compare?: { point: Landmark; title: Pair };
  claim: string;
  title: Pair;
  detail: Pair;
};
// The reference frame is displayed at the source aspect, but its internal
// framebuffer has a rounded height. Apply the camera's actual field before
// expressing a model landmark in source pixels. A correspondence is not a
// surveyed tie point. In particular, the Horse is compared to a jet.
function frameSize(v: ImageView) {
  const w = Math.min(1440, v.size[0]);
  return [w, Math.round((w * v.size[1]) / v.size[0])] as const;
}
export function project(v: ImageView, xyz: Landmark) {
  const [width, height] = frameSize(v);
  const aspect = width / height;
  const [x, y, z, theta, phi, fov] = v.pose;
  const yaw = theta * radians,
    pitch = phi * radians;
  const dx = xyz[0] - x,
    dy = xyz[1] - y,
    dz = xyz[2] - z;
  const right = dx * Math.cos(yaw) - dy * Math.sin(yaw);
  const forward = dy * Math.cos(yaw) + dx * Math.sin(yaw);
  const up = dz * Math.cos(pitch) - forward * Math.sin(pitch);
  const depth = dz * Math.sin(pitch) + forward * Math.cos(pitch);
  const h = 2 * depth * Math.tan(0.5 * radians * verticalField(fov, aspect));
  return [v.size[0] * (0.5 + right / (h * aspect)), v.size[1] * (0.5 - up / h)] as const;
}
type ImageView = {
  source: string;
  gallery?: string;
  size: [number, number];
  title: Pair;
  pose: Pose;
  marks: Mark[];
};
// All marker coordinates are approximate readings on the *reference*, before
// any browser resize. Do not move a point to make a reconstruction look closer.
const modern = (first: boolean): Mark[] => [
  {
    at: first ? [2025, 1542] : [2378, 1550],
    close: first ? [-3.2, -18.6, 1.62, 10, 2.8, 13] : [3.2, -18.6, 1.62, -10, 2.8, 13],
    claim: 'C043',
    model: {
      claim: 'C061',
      detail: [
        '凹面贝壳两侧还立着竖板。若壳宽约 3.50 米，连两翼合计约 6.4 米。照片可以比宽窄，实际尺寸尚待测量。',
        'Slabs flank the shell. If the shell is 3.50 m wide, they span about 6.4 m together. These are relative proportions scaled from photographs.',
      ],
    },
    title: ['壳背上缘', 'Upper edge of the shell backing'],
    detail: [
      '两张照片都能看见凹面贝壳。试配取壳背两角的中点。两次拍摄相隔 57 秒，数码变焦不同。',
      'Both photographs show the hollow shell. We use the midpoint between its upper rear corners. The digital zoom changed in the 57 seconds between shots.',
    ],
  },
  {
    at: first ? [1453, 2088] : [1183, 2113],
    close: first ? [-8.12, -17.24, 1.62, 15, -5, 20] : [-2.55, -18.9, 1.62, -12, -4.8, 21],
    claim: 'C059',
    model: {
      claim: 'C065',
      detail: [
        '框角向内收拢，花叶围着一块空地。卷叶深浅是试刻，四块相连的关系比每块的确切位置更有把握。',
        'The corner leaves turn inwards around a plain centre. Carving depth is speculative. The sequence of four is clearer than the position of each panel.',
      ],
    },
    title: ['四块相连', 'Four in a row'],
    detail: [
      '看画面左侧，四块雕花板连在一起。向外隔着一个缺口，还能看到一块斜板。',
      'Four carved panels meet on the left. Look further out for a single angled panel beyond a gap.',
    ],
  },
  {
    at: first ? [2960, 2465] : [1958, 2558],
    compare: {
      point: [plan.fountain[0]!, plan.fountain[1]!, -0.26],
      title: ['圆片中心', 'disk centre'],
    },
    close: first ? [-2.35, -18.95, 1.62, 22, -16.6, 18] : [2.35, -18.95, 1.62, -22, -16.6, 18],
    claim: 'C063',
    model: {
      claim: 'C063',
      detail: [
        '从步道看，圆片落在模型中轴。双图试算曾得到偏南约 0.8 米的结果，尚不能认定它就是旧喷台的基座。',
        'The model centres this disk. One calculation placed it about 0.8 m to the south. Its possible link to the earlier fountain remains open.',
      ],
    },
    title: ['池底圆片', 'The disk on the basin floor'],
    detail: [
      '围栏已隐去。模型圆片暂居中轴，原图落点偏离圆心。小幅改动取点就能改变偏移的方向。',
      'The railings are hidden. We centre the disk on the axis, but the point falls off centre. A small shift in the reference points can reverse the offset.',
    ],
  },
];
export const images: Record<Phase, ImageView[]> = {
  qing: [
    {
      source: 'S001',
      size: [3245, 2139],
      title: ['海晏堂西面十', 'West front · Plate 10'],
      pose: [0, -34.5, 4.96, 0, -0.96, 60.3],
      marks: [
        {
          at: [1625, 1170],
          close: [-4.75, -18.35, 1.62, 16, 4.8, 21],
          claim: 'C004',
          model: {
            claim: 'C033',
            detail: [
              '贝壳横宽接近高度的两倍。模型暂取宽 3.50 米、高 1.76 米。只凭一个正面，难以看准凹腔有多深。',
              'The shell is roughly twice as wide as it is tall. We use a provisional width of 3.50 m and a height of 1.76 m. The frontal view gives little sense of depth.',
            ],
          },
          title: ['从壳口找中轴', 'Finding the axis'],
          detail: [
            '点在壳上小盘附近。循中轴往上看正门，往下找另一处喷台。',
            'The point sits near the small dish above the shell. Trace the axis up to the entrance and down to a second fountain.',
          ],
        },
        {
          at: [415, 1335],
          close: [-16.8, -20.65, 1.62, 31.2, 5.2, 51],
          claim: 'C055',
          model: {
            claim: 'C058',
            detail: [
              '从斜侧看，正面的雕饰转过棱角，绕到另一面。版画没画清这些转角，模型借用了正面的花叶。',
              'From one side you can see the carving turn the corner. We carried the front ornament around the sides where the engraving offers few clues.',
            ],
          },
          title: ['池畔高饰', 'An ornament by the pool'],
          detail: [
            '版画两端各有一座高饰。单一透视很难同时对齐近处的高饰和后方的门面。',
            'Tall ornaments flank the pool. A single perspective struggles to align both the near ornaments and the distant façade.',
          ],
        },
        {
          at: [2165, 1320],
          compare: { point: outlets.horse as Landmark, title: ['马口', 'Horse’s mouth'] },
          close: [8.91, -16.01, 1.62, -15.8, 2.5, 15],
          claim: 'C049',
          model: {
            claim: 'C006',
            detail: [
              '在南列找龙与猴之间的马。数到第四尊，便能从侧面看出兽首朝池心转动的角度。座次有据，朝向是估计。',
              'Find the Horse between the Dragon and the Monkey, fourth in the south row. The order is documented more clearly than the angle of each head towards the pool.',
            ],
          },
          title: ['一道浅弧', 'A faint arc'],
          detail: [
            '此点标出版画浅弧的位置。模型马首在点的左上方，从壳口向右数第四尊。弧线不能定时，水势随演示选项变化。',
            'We read a faint arc in the print as a jet. In the model, look above and to the left of the marker for the Horse, fourth from the shell. The arc gives no time of day.',
          ],
        },
        {
          at: [1905, 1597],
          compare: { point: [1.95, -17.8571, 0.56], title: ['卷饰眼形', 'scroll eye'] },
          pin: 'right',
          close: [2.22, -20.75, 1.62, 0, -19.3, 35],
          claim: 'C064',
          model: {
            claim: 'C064',
            detail: [
              '近看两侧似有额角和翻起的叶脊，这些是对版画细线的一种解释。没有据此为它定名或另加喷水口。',
              'A raised horn and a leaf-like ridge are one reading of the engraved lines. We leave the creature unnamed and give it no water jet.',
            ],
          },
          title: ['池唇的卷饰', 'Scrolls on the rim'],
          detail: [
            '原图两组曲线向内回卷。模型中的这组卷饰在点的左上方。看似口眼的细线怎样转成立体，仍有多种可能。',
            'The scrolls curl inwards in the print. Look above and to the left for the modelled eye. The lines allow other readings.',
          ],
        },
        {
          at: [1626, 1502],
          compare: {
            point: [plan.fountain[0]!, plan.fountain[1]! - 0.94 * 0.79, -0.61 + 2.3 * 0.785],
            title: ['杯沿', 'cup rim'],
          },
          pin: 'left',
          close: [-1.3, -20, 1.62, 10.74, -6.32, 16],
          claim: 'C045',
          model: {
            claim: 'C087',
            detail: [
              '杯腹上两排尖瓣交错。选静水再来看，能分清杯肩的八组对卷。这些数目都是推定。',
              'Two staggered rows of petals ring the bowl. Return with the jets off to see eight pairs of scrolls on the shoulder. These counts are conjectural.',
            ],
          },
          title: ['池心的承水杯', 'A cup on the axis'],
          detail: [
            '点在版画的杯沿。沿中轴向上看，模型的杯沿略高。版画两侧的细线像两道垂下的水帘。',
            'The rim sits higher in the model. Fine lines in the print suggest water spilling over both sides of the cup.',
          ],
        },
        {
          at: [1127, 1210],
          compare: {
            point: [-5.75, -3.38, 3.082],
            title: ['长槽垂饰', 'pendant'],
          },
          close: [-3, -19, 1.62, -9.98, 5.26, 9],
          claim: 'C093',
          model: {
            claim: 'C096',
            detail: [
              '羊、蛇、兔身后，连续下降的小盆在这里转平。槽身借鉴燕园的移置件。垂饰试刻成扇瓣，槽长和原位待核。',
              'Behind the Goat, Snake and Rabbit the stepped basins level out. Stones at Peking University suggested the profile. We tried a fan of petals in the centre. The length and position are uncertain.',
            ],
          },
          title: ['北侧长槽', 'The northern trough'],
          detail: [
            '图左长槽的两端向上卷，中间垂下一簇纹样。它把左右两段斜落的小盆隔开。点在垂饰中心附近。',
            'On the left of the print, a long trough separates two runs of stepped basins. Its ends curl up. The point marks the pendant between them.',
          ],
        },
      ],
    },
  ],
  photo: [
    {
      source: 'S002',
      gallery:
        'https://visualizingcultures.mit.edu/garden_perfect_brightness_03/gallery/pages/ohlmer_1873_H_EuPav_ChMM.htm',
      size: [998, 800],
      title: ['奥尔末 · 西面照 H', 'Ohlmer · West view H'],
      pose: [0, -34.5, 6.49, 0, -6.82, 37.031],
      marks: [
        {
          at: [500, 114],
          pin: 'right',
          close: [0, -31.8, 1.62, 0, 11.7, 12],
          claim: 'C020',
          model: {
            claim: 'C110',
            detail: [
              '门冠两边的拱形小框里露出亮面。参照查尔德的较近视角，模型试作浅嵌板。左边的做法还要推敲。',
              'Light areas appear in the small arches beside the crest. Child’s closer view suggested recessed panels. The left side is particularly uncertain.',
            ],
          },
          title: ['门上冠饰', 'The crest above the door'],
          detail: [
            '先比对中间的冠顶，再看两端残饰。屋面只能循可辨的瓦垄试补。',
            'Compare the centre of the crest with its surviving ends. Only short runs of tiles guide the roof study.',
          ],
        },
        {
          at: [505, 358],
          close: [-9.9, -15.43, 1.62, 34, 3.5, 18],
          claim: 'C018',
          model: {
            claim: 'C039',
            detail: [
              '从侧边走近，枝干让出了壳口。旧照可以说明遮挡，不能据此确定每株树的生长位置。',
              'From the side the branches begin to clear the shell. The photograph records an obstruction, but it cannot locate every tree.',
            ],
          },
          title: ['枝条背后', 'Behind the branches'],
          detail: [
            '把冠顶放到相近高度，枝间壳口仍有偏差。树影遮挡了部分折纹。',
            'Even with the crest aligned, the shell is slightly off. Branches obscure some of its folds.',
          ],
        },
        {
          at: [277, 173],
          close: [-2.52, -22, 1.62, -15.9, 11.6, 12],
          claim: 'C020',
          model: {
            claim: 'C046',
            detail: [
              '看檐口上方的一小段瓦垄。近景补出了短短一截厚度，向后还能延续多远没有定论。',
              'Look for the short run of tiles above the cornice. We gave this edge some depth. How far the tiles extended behind it remains uncertain.',
            ],
          },
          title: ['檐线向北', 'The northern eaves'],
          detail: [
            '细密的明暗条带向北延续。不要凭这一条窄边补出整坡屋顶。',
            'A narrow band of light and shade runs north. It provides little evidence for the rest of the roof.',
          ],
        },
        {
          at: [662, 311],
          pin: 'right',
          compare: {
            point: [5.881, 3.951, 5.123],
            title: ['凹口中心', 'recess'],
          },
          close: [16, -18, 1.62, -24.7, 8.72, 12],
          claim: 'C098',
          model: {
            claim: 'C099',
            detail: [
              '模型特意把石面移到 H 图暗斑的位置，两点重合不能验证尺寸。凹口试作三十厘米深，背后封住。用途仍不明。',
              'We placed the stone to match the spot in view H. The alignment cannot confirm the dimensions. Our recess ends at a depth of 30 cm. Its purpose is unknown.',
            ],
          },
          title: ['南阶的暗斑', 'A spot on the south stair'],
          detail: [
            '从贝壳往右上看，斜石下的浅色端面有一处暗斑。穆尔和查尔德的照片里也能找到。这里按 H 图对位。',
            'Above and to the right of the shell, look for a dark spot on a pale stone below a tilted slab. Moore and Child also show it. Here we aligned the model to view H.',
          ],
        },
      ],
    },
    {
      source: 'S063',
      size: [2520, 1995],
      title: ['查尔德 · 205', 'Child · No. 205'],
      pose: [8.031, -34.426, 6.992, -8.088, 0.349, 20.82],
      marks: [
        {
          at: [1218, 408],
          compare: {
            point: [0, 16.89, 13.705],
            title: ['冠顶', 'crest'],
          },
          pin: 'left',
          close: [-3, -19.3, 1.62, 4.78, 15.93, 12],
          claim: 'C104',
          model: {
            claim: 'C105',
            detail: [
              '一束花叶从涡卷间向上展开。下方两道石带垂下，向左右翻出花心。厚度由阴影推敲，盾心留白。',
              'Leaves fan out above the scrolls. Two bands descend to flowers on either side. The shadows suggest depth. We left the shield blank.',
            ],
          },
          title: ['扇形门冠', 'The fan above the door'],
          detail: [
            '史密森学会藏幻灯片，原照约摄于 1877 年。点在门冠顶边。下方可见成对的小卷纹。按原有旧照层换机位，未另立时期。',
            'A Smithsonian slide after a photograph from about 1877. Look for twin scrolls below the top edge. This view uses the same model as the Ohlmer study.',
          ],
        },
        {
          at: [824, 1448],
          compare: {
            point: [0, -0.15, 4.06],
            title: ['凹缘', 'curved edge'],
          },
          close: [-10.5, -16.7, 1.62, 32.39, 7.1, 12],
          claim: 'C097',
          model: {
            claim: 'C103',
            detail: [
              '从步道的另一边斜看，石沿移到了门的右边。前后错位会随视点改变，不能用照片中的距离直接换算成米。',
              'From the other side of the pool, the curved edge moves to the right of the door. The gap on the photograph depends on the viewpoint.',
            ],
          },
          title: ['轴线错开了', 'A shift in the axis'],
          detail: [
            '沿正门往下看，贝壳上方的凹缘偏向左边。与奥尔末机位互换，看看这段石沿怎样移到门下。',
            'The curved edge above the shell falls well to the left of the door. Switch to Ohlmer’s view to see it move under the entrance.',
          ],
        },
        {
          at: [1475, 640],
          pin: 'right',
          close: [9.15, -30, 1.62, -8.11, 10.33, 12],
          claim: 'C106',
          model: {
            claim: 'C046',
            detail: [
              '柱上方石层的厚薄不一。残柱背面的断口、门洞之后的空间和倒石堆叠多有遮挡，形状仍属推演。',
              'The courses vary in thickness. The breaks behind the columns, the space beyond the door and the rubble are largely concealed. Their shapes here are conjectural.',
            ],
          },
          title: ['柱头的断边', 'Broken edges above the column'],
          detail: [
            '在门冠右侧，柱身上方的石块向外挑出。对照左侧，能看出两端断边的形状很不一样。',
            'Follow the right column up to a projecting block. Compare its broken edge with the one on the other side of the entrance.',
          ],
        },
        {
          at: [1681, 1299],
          compare: {
            point: [5.881, 3.951, 5.123],
            title: ['凹口中心', 'recess'],
          },
          pin: 'right',
          close: [16.67, -17.23, 1.62, -30.86, 8.26, 13.5],
          claim: 'C098',
          model: {
            claim: 'C108',
            detail: [
              '试配查尔德视角时只取门冠、柱脚等七个位置，留下这处复查。模型中的凹口比原照暗斑高约 33 像素。原图裁幅高 1995 像素。',
              'We fitted this camera using seven other points. In a crop 1,995 pixels high, the model recess falls about 33 pixels above the spot in the photograph.',
            ],
          },
          title: ['再看南阶', 'The south stair revisited'],
          detail: [
            '门洞右下方的浅色石件还有一处暗斑。与奥尔末的取景对读，两张照片里都能找到斜压在它上方的石边。',
            'Look below and to the right of the door. Both photographs show a sloping edge over the spot on the pale stone.',
          ],
        },
      ],
    },
  ],
  site: [
    {
      source: 'S014',
      size: [4000, 3000],
      title: ['2021 · 池西偏北', '2021 · From the northwest'],
      pose: [-8.59, -31.01, 4.003, 15.138, -0.754, 34.874],
      marks: modern(true),
    },
    {
      source: 'S027',
      size: [4000, 3000],
      title: ['2021 · 池西偏南', '2021 · From the southwest'],
      pose: [5.658, -32.424, 4.057, -14.098, -0.844, 30.07],
      marks: modern(false),
    },
  ],
};
type Settings = {
  phase: Phase;
  layers: Layers;
  lang: Language;
  flow: Flow;
  clock: number;
  viewer: ReturnType<typeof createViewer>;
};
export function registration(
  dialog: HTMLDialogElement,
  canvas: HTMLCanvasElement,
  resume: () => void,
  signal: AbortSignal,
) {
  const get = <T extends HTMLElement = HTMLElement>(id: string) => dialog.querySelector<T>('#' + id)!;
  const thumb = get<HTMLCanvasElement>('impression');
  const source = get<HTMLAnchorElement>('original');
  const panel = get('paper-view');
  let index = 0;
  let selected = 0;
  let detail = false;
  let state: Settings | undefined;
  const current = () => images[state!.phase][index]!;
  const t = (zh: string, en: string) => (state!.lang === 'zh' ? zh : en);
  function activate(i: number) {
    selected = i;
    const item = current().marks[i]!;
    const note = detail ? item.model : item;
    const claim = records.claims.find((c) => c.id === note.claim)!;
    const grade = claim.grade as keyof typeof grades;
    get('mark-count').textContent = i + 1 + ' / ' + current().marks.length;
    get('point-title').textContent = words(state!.lang, item.title);
    get('point-note').textContent = words(state!.lang, note.detail);
    get('point-code').textContent =
      claim.id + '   ·   ' + grade + ' ' + words(state!.lang, grades[grade]);
    const witness = get('match-line');
    const hint = get('pin-hint');
    witness.hidden = detail || !item.compare;
    if (!detail && item.compare) {
      const v = current();
      const [u, y] = item.at;
      const [w, h] = v.size;
      const [a, b] = project(v, item.compare.point);
      const name = words(state!.lang, item.compare.title);
      witness.style.left = (100 * u) / w + '%';
      witness.style.top = (100 * y) / h + '%';
      witness.style.width = (100 * Math.hypot(a - u, b - y)) / w + '%';
      witness.classList.toggle('aligned', Math.hypot(a - u, b - y) < 2);
      witness.style.setProperty('--angle', Math.atan2(b - y, a - u) + 'rad');
      hint.innerHTML =
        '<span class="dot-key">' +
        t('原图读点', 'Source point') +
        '</span><span class="diamond-key">' +
        t('模型参照', 'Model') +
        ' · ' +
        name +
        '</span>';
    } else {
      hint.textContent = detail
        ? t(
            '已移到步道上细看模型。返回全幅可核对原图落点。',
            'An eye-level view of the model. Return to the full frame for the source positions.',
          )
        : t(
            '数字标示原图落点。点选查看与模型的偏差。',
            'Numbers mark positions in the source. Select one to compare it with the model.',
          );
    }
    for (const btn of get('points').children)
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-point') === String(i)));
    dialog.querySelector('aside')!.scrollTo(0, 0);
  }
  function picture() {
    const { viewer, clock, flow } = state!;
    const v = current();
    const [w, h] = detail ? ([1440, 900] as const) : v.size;
    const [x, y, z, yaw, pitch, fov] = detail ? v.marks[selected]!.close : v.pose;
    const pose: View = { x, y, z, yaw: yaw * radians, pitch: pitch * radians, fov };
    get('points').hidden = detail;
    const mode = detail ? t('模型近景', 'Model detail') : t('模型试配', 'Model study');
    get('sheet-mode').innerHTML =
      '<span>' + t('循图取景', 'Framing the evidence') + '   /   </span>' + mode;
    get('mark-detail').innerHTML = detail
      ? icon('view') + t('返回全幅', 'Full frame')
      : icon('lens') + t('近看模型', 'Model detail');
    thumb.setAttribute(
      'aria-label',
      mode + ' · ' + words(state!.lang, detail ? v.marks[selected]!.title : v.title),
    );
    panel.style.aspectRatio = w + '/' + h;
    panel.style.setProperty('--ratio', String(w / h));
    const [width, height] = detail ? ([w, h] as const) : frameSize(v);
    viewer.resize(width, height);
    viewer.draw(pose, clock, flow);
    thumb.width = canvas.width;
    thumb.height = canvas.height;
    thumb.getContext('2d', { alpha: false })!.drawImage(canvas, 0, 0);
  }
  function draw() {
    const { lang } = state!;
    const v = current();
    const [w, h] = v.size;
    const entry = records.sources.find((r) => r.id === v.source)!;
    panel.dataset.source = v.source;
    get('sheet-title').textContent = words(lang, v.title);
    source.href = v.gallery ?? entry.locator;
    source.innerHTML = entry.id + ' · ' + t('原图', 'Source') + icon('open');
    source.setAttribute('aria-label', t('查看原图', 'View the source image') + ' · ' + entry.id);
    get('points').innerHTML = v.marks
      .map(
        ({ at: [u, v], title, pin }, i) =>
          '<button data-point="' +
          i +
          '" class="' +
          (pin ?? 'up') +
          '" aria-label="' +
          (i + 1) +
          ' · ' +
          words(lang, title) +
          '" style="left:' +
          (u / w) * 100 +
          '%;top:' +
          (v / h) * 100 +
          '%"><span>' +
          (i + 1) +
          '</span></button>',
      )
      .join('');
    picture();
    activate(selected);
    get('pair-flip').innerHTML = icon('compare') + t('另一视点', 'Other view');
  }
  function open(opts: Settings) {
    state = opts;
    index = selected = 0;
    get('sheet-exit').innerHTML = icon('back') + t('返回', 'Back');
    detail = false;
    get('mark-prev').innerHTML = icon('back');
    get('mark-next').innerHTML = icon('next');
    get('mark-prev').setAttribute('aria-label', t('上一个落点', 'Previous landmark'));
    get('mark-next').setAttribute('aria-label', t('下一个落点', 'Next landmark'));
    get('pair-flip').hidden = images[opts.phase].length < 2;
    dialog.showModal();
    opts.viewer.layers({ ...fresh(), fence: false });
    draw();
  }
  function close(restore = true) {
    if (!state) return;
    const prior = state;
    state = undefined;
    dialog.close();
    thumb.width = thumb.height = 0;
    if (restore) {
      prior.viewer.layers(prior.layers);
      resume();
    }
  }
  dialog.addEventListener(
    'cancel',
    (e) => {
      e.preventDefault();
      close();
    },
    { signal },
  );
  get('sheet-exit').addEventListener('click', () => close(), { signal });
  get('pair-flip').addEventListener(
    'click',
    () => {
      index = 1 - index;
      draw();
    },
    { signal },
  );
  get('points').addEventListener(
    'click',
    (e) => {
      if (e.target instanceof Element) {
        const btn = e.target.closest('button');
        if (btn) activate(Number(btn.dataset.point));
      }
    },
    { signal },
  );
  function step(amount: number) {
    const count = current().marks.length;
    activate((selected + amount + count) % count);
    if (detail) picture();
  }
  get('mark-detail').addEventListener(
    'click',
    () => {
      detail = !detail;
      activate(selected);
      picture();
    },
    { signal },
  );
  get('mark-prev').addEventListener('click', () => step(-1), { signal });
  get('mark-next').addEventListener('click', () => step(1), { signal });
  dialog.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
      if (!detail) get('points').querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus();
    },
    { signal },
  );
  signal.addEventListener('abort', () => close(false), { once: true });
  return { open, close, info: () => state && { source: current().source, selected, detail } };
}
