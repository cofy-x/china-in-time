import { lightPanel } from './light-panel.ts';
import type { Lighting } from './lighting.ts';
import type { Ink } from './etching.ts';
import {
  animals,
  categoryTitle,
  evidence,
  grades,
  introductions,
  periods,
  study,
  words,
  type Category,
  type Pair,
  type Language,
} from './evidence.ts';
import type { Flow } from './fountains.ts';
import type { Phase } from './route.ts';
import type { Journey, Passage } from './journey.ts';

type Stop = { title: Pair; short: Pair; note: Pair; about: Category };
export const between: Record<Passage, Omit<Stop, 'short'>> = {
  north: {
    title: ['上北阶', 'The north stair'],
    note: [
      '坐像渐隐在石栏后。顺着北阶，向楼前走去。',
      'The figures slip behind the rail as the stair curves towards the hall.',
    ],
    about: 'stairs',
  },
  basins: {
    title: ['栏下水杯', 'Below the rail'],
    note: [
      '一列小杯逐级落向池边。杯数和水势依图推想。',
      'Small basins step down towards the pool. Their number and flow are conjectural.',
    ],
    about: 'stairs',
  },
  terrace: {
    title: ['楼前', 'On the terrace'],
    note: [
      '两道石阶在楼前相会。向左看，西门就在眼前。',
      'The stairs meet on the terrace. The west door comes into view on the left.',
    ],
    about: 'stairs',
  },
  atDoor: {
    title: ['西门外', 'At the west door'],
    note: [
      '近看门上的花纹。铜版画留下轮廓，设色出自推想。',
      'Look closely at the door. The engraving suggests the pattern. The colours are imagined.',
    ],
    about: 'facade',
  },
  return: {
    title: ['向西回望', 'Turning west'],
    note: [
      '转身走向前栏。先看见树梢，再看见池水。',
      'Turn away from the door. First the treetops appear, then the pool below.',
    ],
    about: 'water',
  },
};
// A walker can follow either stair. Keep uphill directions separate
// from the guided camera, which approaches the north stair only.
export function annotation({ passage, phase, station, side }: Journey): Omit<Stop, 'short'> {
  if (passage) return between[passage];
  const stop = chapters[phase][station]!;
  if (!side) return stop;
  const north = side === 'north';
  if (station === 3)
    return {
      about: 'stairs',
      title: north ? ['北曲阶', 'North stair'] : ['南曲阶', 'South stair'],
      note: [
        '两道曲阶在楼前相会。临池一侧的石栏下，水杯逐级排开。',
        'Both stairs meet on the terrace. Small basins line the rail on the pool side.',
      ],
    };
  if (station === 2)
    return {
      about: stop.about,
      title: north ? ['池西偏北', 'Northwest bank'] : ['池西偏南', 'Southwest bank'],
      note:
        phase !== 'qing' || north
          ? stop.note
          : [
              '按此排法，从壳边向外数，南列首尊为鼠。',
              'In this proposed arrangement, the Rat sits closest to the shell on the south side.',
            ],
    };
  return stop;
}
export const chapters: Record<Phase, Stop[]> = {
  qing: [
    {
      title: ['池西望楼', 'The west front'],
      short: ['池西', 'West'],
      note: [
        '据十八世纪八十年代的铜版画推演。循贝壳向上看，正门在二层。',
        'This view draws on a 1780s engraving. Look above the shell for the upper doorway.',
      ],
      about: 'facade',
    },
    {
      title: ['石贝壳', 'The stone shell'],
      short: ['贝壳', 'Shell'],
      note: [
        '壳口有多少道褶？换到旧照，找一找这道弧。',
        'Trace the folds of the shell. Can you find the same curve in the old photographs?',
      ],
      about: 'shell',
    },
    {
      title: ['十二兽首', 'The zodiac fountains'],
      short: ['生肖', 'Zodiac'],
      note: [
        '按此排法，从壳边向外数，北列首尊为牛。',
        'In this proposed arrangement, the Ox sits closest to the shell on the north side.',
      ],
      about: 'zodiac',
    },
    {
      title: ['沿曲阶上行', 'Up the curving stairs'],
      short: ['曲阶', 'Stairs'],
      note: [
        '向右转身，俯看临池的石栏。栏外有一列小杯，沿水槽排开。',
        'Turn right and look down towards the pool. A row of basins runs along the rail.',
      ],
      about: 'stairs',
    },
    {
      title: ['西门外', 'At the west door'],
      short: ['西门', 'Door'],
      note: [
        '仰看门上冠饰。旧照里，门洞后能望见天光。',
        'Look up at the crest. In the photograph, daylight shows through the doorway.',
      ],
      about: 'facade',
    },
    {
      title: ['凭栏回望', 'Looking back'],
      short: ['回望', 'Return'],
      note: [
        '从高处看池中喷台，再向左右转，沿池岸找两列坐像。',
        'Look down at the central fountain. Turn left and right to find the two rows of figures.',
      ],
      about: 'water',
    },
  ],
  photo: [
    {
      title: ['枝隙里的西楼', 'Through the branches'],
      short: ['池西', 'West'],
      note: [
        '据旧照推演。1860 年劫掠焚毁后，门上冠饰仍在。',
        'Modelled on a photograph taken after the looting and fires of 1860. The crest still stands.',
      ],
      about: 'context',
    },
    {
      title: ['树影下的壳口', 'Behind the branches'],
      short: ['贝壳', 'Shell'],
      note: [
        '旧照里，枝干横过壳面，低处的池岸难以辨认。',
        'In the photograph, branches cross the shell and the near edge of the pool is hard to trace.',
      ],
      about: 'shell',
    },
    {
      title: ['遥看残座', 'Looking towards the plinths'],
      short: ['残座', 'Seats'],
      note: [
        '西面照 H 难辨成排坐像。转角照 I 可见一段上层栏杆。',
        'The seated figures are hard to see in west view H. Corner view I shows part of the upper rail.',
      ],
      about: 'zodiac',
    },
  ],
  site: [
    {
      title: ['壳后余石', 'Beyond the shell'],
      short: ['池西', 'West'],
      note: [
        '据 2021 年 2 月的照片推演。壳口后可见断柱与低墙。',
        'Modelled on photographs from February 2021. Broken columns and low walls stand behind the shell.',
      ],
      about: 'facade',
    },
    {
      title: ['凹腔与接缝', 'Joints in the stone'],
      short: ['贝壳', 'Shell'],
      note: [
        '沿着凹面看两道竖缝，再对照旧照中的轮廓。',
        'Find the vertical seams in the hollow and compare the earlier outline.',
      ],
      about: 'shell',
    },
    {
      title: ['残座与池底', 'An empty basin'],
      short: ['池底', 'Basin'],
      note: [
        '池底已经露地。石件历经整理，原位仍待逐块查证。',
        'The bed is dry. Some stones have been reset and their original positions are uncertain.',
      ],
      about: 'pool',
    },
  ],
};

export const flows: Record<Flow, Pair> = {
  horse: ['马首出水', 'Horse jet'],
  all: ['十二齐喷', 'All twelve'],
  still: ['静水', 'Still water'],
};
export const layers = {
  anchors: ['贝壳、石座与山石', 'Shell, plinths and rocks'],
  setting: ['主楼、阶道与周边推演', 'Hall, stairs and surroundings'],
  fence: ['当代围栏', 'Modern railings'],
  vegetation: ['树木与地被', 'Trees and ground cover'],
} as const;
export type Layer = keyof typeof layers;
export type Layers = Record<Layer, boolean>;
export const fresh = (): Layers => ({ anchors: true, setting: true, vegetation: true, fence: true });

const shapes = {
  dial: 'M12 2a10 10 0 1 0 .01 0M12 2v2M22 12h-2M12 22v-2M2 12h2M12 7v5l4 2',
  frame: 'M2 4h20v16H2zM6 8h12v8H6z',
  save: 'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  rain: 'M4 14a4 4 0 0 1 3-7 6 6 0 0 1 11 3 3 3 0 1 1 0 6H4m2 4h7m4 0h1M6 12h6',
  clear:
    'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M14 3a9 9 0 1 0 7 12A8 8 0 0 1 14 3ZM18 4v4m-2-2h4',
  print:
    'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0M19 10h.1',
  compare: 'M12 2v20M8 5H4v14h4M16 5h4v14h-4M8 10l-2 2 2 2m8-4 2 2-2 2',
  back: 'M15 5 8 12l7 7',
  next: 'm9 5 7 7-7 7',
  play: 'M7 5v14l12-7Z',
  pause: 'M8 5v14m8-14v14',
  audio: 'M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12',
  mute: 'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.3-1 2.2m0 3h.01',
  book: 'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1zm0 0v14',
  close: 'm6 6 12 12M6 18 18 6',
  open: 'M6 18 18 6M8 6h10v10',
  view: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  exit: 'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
  water: 'M3 19q2 1.5 4.5 0T12 19t4.5 0 4.5 0M12 15V7m0-3v-.5M9 15Q8 6 3 11m12 4q1-9 6-4',
  layers: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  reset: 'M4 6v5h5m-5 0a8 8 0 1 1 1.7 6',
  lens: 'M14.8 14.8 21 21M17 10A7 7 0 1 1 3 10a7 7 0 1 1 14 0ZM10 7v6m-3-3h6',
};
export type Icon = keyof typeof shapes;
export const icon = (name: Icon) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="${name === 'play' ? 'currentColor' : 'none'}" stroke-width="${name === 'pause' ? 3 : 1.7}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${shapes[name]}"/></svg>`;
export const screen = `
<div id="first-view" role="img"></div>
<canvas id="world" tabindex="0"></canvas>
<canvas id="departure" aria-hidden="true" hidden></canvas>
<div id="veil" aria-hidden="true"></div>
<header id="bar">
  <div class="identity">
    <a id="back" class="tool" href="../">${icon('back')}</a>
    <div class="brand"><h1 id="title"></h1><span id="collection"></span></div>
  </div>
  <nav id="periods">${Object.keys(periods)
    .map((phase) => `<button data-phase="${phase}"></button>`)
    .join('')}<button class="tool" data-action="compare">${icon('compare')}</button></nav>
  <div class="tools">
    <button class="tool" data-action="layers">${icon('layers')}</button>
    <button class="tool" data-action="sound"></button>
    <button class="tool" data-action="guide">${icon('help')}</button>
    <button class="float" data-action="atlas"></button>
    <button data-action="lang" class="tool lang"></button>
  </div>
</header>
<div id="controls">
  <div id="stick" aria-hidden="true"><div></div></div>
  <div class="inset">
    <button id="layers" class="float" data-action="restore" hidden></button>
    <button class="float" id="magnify" data-action="figures" hidden></button>
    <div class="art-tools">
      <button id="flow" class="float" data-action="flow"></button>
      <div class="float twins">
        <button data-action="light" aria-haspopup="dialog"></button>
        <i aria-hidden="true"></i>
        <button data-action="print" aria-haspopup="dialog"></button>
      </div>
    </div>
  </div>
  <footer>
    <section id="commentary">
      <div class="caption"><span id="number"></span><h2 id="name"></h2>
        <button data-action="read" id="read"></button>
      </div>
      <p id="note"></p>
    </section>
    <nav id="route">
      <button class="tool" data-action="prev">${icon('back')}</button>
      <div id="stops"></div>
      <label id="choose"><span></span><select></select></label>
      <button class="tool" data-action="next">${icon('next')}</button>
    </nav>
    <div class="ride">
      <button id="tour" data-action="tour"></button>
      <button class="tool" data-action="view">${icon('view')}</button>
    </div>
  </footer>
</div>
<section id="exhibit" hidden>
  <button class="float" data-action="leave"></button>
  <div id="closer">
    <div class="count"><span><span id="ordinal"></span><span id="row"></span></span><button data-action="dragon-study" hidden></button><button data-action="figure-notes"></button></div>
    <h2 id="animal"></h2>
    <p id="attribution"></p>
    <div id="twelve"></div>
    <div class="inspect-help">
      <button data-action="portrait"></button>
      <label class="lamp"><span></span><input id="glance" type="range" min="-168" max="168" step="2" value="0"></label>
      <button class="tool" data-action="straight">${icon('reset')}</button>
    </div>
    <small id="orbit" aria-live="polite"></small>
  </div>
</section>
<button class="tool" id="show" data-action="view" hidden>${icon('exit')}</button>
<dialog id="proof" aria-labelledby="proof-title"></dialog>
<dialog id="water-study" aria-labelledby="study-title"></dialog>
<dialog id="comparison" aria-labelledby="compare-title">
  <canvas aria-hidden="true"></canvas>
  <div class="contrast" aria-hidden="true"></div>
  <input id="divider" type="range" min="0" max="100" step="1" value="50" autofocus>
  <div class="seam" aria-hidden="true"><span>${icon('back')}${icon('next')}</span></div>
  <div class="compare-head">
    <button class="float" data-action="return"></button>
    <h2 id="compare-title"></h2>
    <button class="tool lang" data-action="translate"></button>
  </div>
  <div class="compare-foot">
    <div class="fixed"></div>
    <div class="explain"><h3 id="drag"></h3><p id="alignment"></p></div>
    <label class="other"><select id="other"></select>${icon('next')}</label>
  </div>
  <div id="aligning" role="status"></div>
</dialog>
<div id="status" role="status" aria-live="polite"></div>
<div id="notice" role="status" aria-live="polite" hidden></div>
<dialog id="panel" aria-labelledby="panel-heading"></dialog>
<dialog id="sheet" aria-labelledby="sheet-title">
  <header><button id="sheet-exit" autofocus></button><span id="sheet-mode"></span><a id="original" target="_blank" rel="noreferrer"></a></header>
  <div id="framing">
    <div id="sheet-photo">
      <div id="paper-view"><canvas id="impression" role="img"></canvas><div id="match-line" aria-hidden="true" hidden></div><div id="points"></div></div>
    </div>
    <div id="mark-nav">
      <button id="mark-prev"></button><span id="mark-count"></span><button id="mark-next"></button>
      <button id="mark-detail"></button>
    </div>
  </div>
  <aside tabindex="0">
    <h2 id="sheet-title"></h2>
    <button id="pair-flip"></button>
    <p id="pin-hint"></p>
    <section aria-live="polite">
      <span id="point-code"></span>
      <h3 id="point-title"></h3>
      <p id="point-note"></p>
    </section>
  </aside>
</dialog>
`;

export type Panel = 'light' | 'guide' | 'layers' | 'evidence' | 'flow';
export type Options = {
  lang: Language;
  phase: Phase;
  topic: Category;
  subject: string;
  photoStudy: boolean;
  flow: Flow;
  light: Lighting;
  ink: Ink;
  visible: Layers;
  reduced: boolean;
  low: boolean;
  canInspect: boolean;
  canFrame: boolean;
};
export function panelBody(panel: Panel, opts: Options) {
  const { lang, phase, topic, flow, visible, subject } = opts;
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en);
  const label = (p: Pair) => words(lang, p);
  const header = (title: string) => `<div class="panel-head">
    <div><small>001 &nbsp; / &nbsp; ${label(periods[phase])}</small>
    <h2 id="panel-heading">${title}</h2></div>
    <button class="tool" aria-label="${t('关闭', 'Close')}" data-action="close" autofocus>${icon('close')}</button>
  </div>`;
  const check = (name: string, text: string, on: boolean) =>
    `<label class="check"><input type="checkbox" data-option="${name}" ${on ? 'checked' : ''}/><span>${text}</span></label>`;
  const notes = (k: Category) =>
    `<button class="paper-link" data-topic="${k}">${icon('book')}${t('查阅', 'Explore ')}${label(categoryTitle(phase, k))}${t('的依据', ' sources')}</button>`;
  const frame = opts.canFrame
    ? `<button class="paper-link" data-action="frame">${icon('view')}${t('循图取景 · 看原图落点', 'Compare landmarks with the source')}</button>`
    : '';
  const waterStudy =
    opts.canInspect && visible.setting && visible.anchors
      ? `<button class="solid" data-action="water-study" aria-haspopup="dialog">${icon('lens')}${t('水法特写 · 停格与慢放', 'Water in detail · Pause and slow motion')}</button>`
      : '';
  const dial = waterStudy
    ? `<button class="paper-link" data-action="dial" aria-haspopup="dialog">${icon('dial')}${t('拨时观水 · 十二时辰', 'Turn the dial · The twelve hours')}</button>`
    : '';
  if (panel === 'light')
    return header(t('光景与画意', 'Light and style')) + lightPanel(lang, opts.light, opts.ink);
  if (panel === 'guide') {
    const instructions = [
      [
        t('环顾', 'Look around'),
        t(
          '拖动画面，或按左右方向键。用 Page Up 和 Page Down 抬头、低头。',
          'Drag the view or turn with ← and →. Use Page Up and Page Down to look up and down.',
        ),
      ],
      [
        t('行走', 'Walk'),
        t(
          '用 WASD、上下方向键或左侧摇杆。起点和乾隆层回望处为抬高视点。行走时回到人眼高度。',
          'Use WASD, ↑ and ↓ or the left thumbstick. Walking lowers the opening view and the final view of the Qianlong tour to eye level.',
        ),
      ],
      [
        t('看细部', 'See details'),
        t(
          '滚轮、双指缩放或按 + 和 −。点构件查依据，按 E 读本站手记。',
          'Use the wheel, pinch, or press + and − to zoom. Tap a feature for its evidence, or press E for notes on this stop.',
        ),
      ],
      [
        t('水法特写', 'Water in detail'),
        t(
          '乾隆层按 F 或从水法演示进入。点画面移焦，滑动或按左右键换景，上下键微调焦点。拖时间条看水珠，按 H 隐藏操作栏。Esc 返回前庭。',
          'In the Qianlong view press F or open Fountain study. Tap to focus, swipe or use ← and → to change views, and fine-tune focus with ↑ and ↓. Drag the timeline to follow the drops. H hides controls. Esc returns to the court.',
        ),
      ],
      [
        t('拨时观水', 'Hours of the fountain'),
        t(
          '按 T 或从水法演示进入。拨时盘或按左右键选一首，按圆心或 N 看正午齐喷。拖动画面环看，按 V 切换远近，按 H 隐藏操作栏。',
          'Press T or open Fountain study. Turn the dial or use ← and →. Press the centre or N for noon. Drag across the view to orbit, V to change distance, H to hide the controls.',
        ),
      ],
      [
        t('生肖近观', 'Zodiac studies'),
        t(
          '乾隆图景第三站可近观坐像。拖动旋转，选“兽首”或按 H 看头部。拉动“移灯”让斜光照进眼窝和衣褶。选“生肖图谱”或按 P 对照两列。选龙时，按 B 对看合影试案。',
          'At stop 3 in the Qianlong view, choose Examine figures. Drag to turn, select Head or press H to move closer, and slide the light across the eyes and folds. Press P or choose Zodiac plate for the two rows. With Dragon selected, press B to compare a study based on a group photograph.',
        ),
      ],
      [
        t('比对', 'Compare'),
        t(
          '按 C 或用时期旁的对照键，拖动分界线。上层会临时借用池西视点。',
          'Press C or the button beside the periods and drag the divider. The upper walk temporarily uses a shared view by the pool.',
        ),
      ],
      [
        t('光景与留影', 'Light and prints'),
        t(
          '按 L 选择光景和画风。按 I 在原色、铜版与淡彩间切换。按 P 留下眼前的景色，或印制同一机位的《西面三景》。对照和循图取景始终用原色。',
          'L opens the light and style controls. I cycles through colour, etching and tint. Press P to print your view or all three periods from the west. Comparisons and source studies use full colour.',
        ),
      ],
      [
        t('换视点', 'Move between stops'),
        t(
          '选下方站点或按数字键。空格启停导览。环顾或缩放可暂停，继续时先转回原方向。自行走动会离开导览。Home 回起点，Esc 退出专注模式。',
          'Choose a stop below or press its number. Space pauses or resumes the tour. Looking around or zooming pauses it. Resume to turn back to the saved view. Walking leaves the tour. Home returns to the start. Esc restores the controls.',
        ),
      ],
    ];
    return (
      header(t('漫游指南', 'Visitor guide')) +
      `<section class="paper">
      <p class="lead">${t('海晏堂位于北京圆明园长春园的西洋楼景区。从池西出发，沿曲阶走到西门外，再凭栏回望。含停读约 3–5 分钟。', 'Haiyantang stood among the European Palaces in Changchun Yuan, part of Beijing’s Yuanmingyuan. Start west of the pool, climb the curving stairs and look back from the terrace. Allow 3–5 minutes with the notes.')}</p>
      <p>${t('切换时期可对照同一视线。旧照与遗址只开放池西，三期都含推演，尺寸未经现场测量。', 'Switch periods to compare the same view. Only the west forecourt is open in the later periods. All three models include interpretation and use estimated dimensions.')}</p>
      ${frame}<dl>${instructions.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      ${check('reduced', t('减少动效，导览逐站切换', 'Reduce motion and move between still views'), opts.reduced)}
      ${check('low', t('轻量画面，降低反射与远景精度', 'Lightweight graphics with simpler reflections and trees'), opts.low)}
      <p class="aside">${t('环境声由程序合成，默认关闭。喷水时间与水势仅供演示。', 'Sound is synthesised and off by default. Jet timing and strength are illustrative.')}</p>${notes('context')}
    </section>`
    );
  }
  if (panel === 'layers') {
    return (
      header(t('分层观察', 'Study the layers')) +
      `<section class="paper">
      <p class="lead">${t('单独观察壳口和台座，再把周边构件放回原处。各层都由模型重绘。', 'Isolate the shell and plinths, then restore their surroundings. All of the layers are modelled interpretations.')}</p>
      ${frame}<button class="paper-link" data-action="compare">${icon('compare')}${t('同机位对照', 'Compare from one viewpoint')}</button>
      ${(Object.keys(layers) as Layer[])
        .filter((k) => k !== 'fence' || phase === 'site')
        .map((k) => check(k, label(layers[k]), visible[k]))
        .join('')}
      ${phase === 'site' ? '<p class="aside">' + t('可隐藏围栏，比对照片中的近池缘。围栏位置为示意，观察点仍留在围栏外。', 'Hide the railings to compare the near rim with the photographs. Their position is approximate. Viewpoints stay outside the enclosure.') + '</p>' : ''}
      <p class="aside">${t('隐藏支撑时会同步收起关联的坐像和水景。分层只改变观察方式，通行边界保持不变。', 'Dependent statues and water are hidden with their supports. The walking boundaries stay in place.')}</p>
      <button class="solid" data-action="close">${t('返回观看', 'Return to the view')}</button>
      <button class="paper-link" data-action="restore">${icon('reset')}${t('恢复全部', 'Restore all')}</button>
    </section>`
    );
  }
  if (panel === 'flow') {
    const description: Record<Flow, Pair> = {
      horse: [
        '取自南列第四像前的一道浅弧，保留壳口和喷台水景。',
        'A faint arc near the fourth figure in the south row suggests the Horse was spouting. The shell and central fountain also run.',
      ],
      all: [
        '演示传说中的正午齐喷。实际启用条件与时序仍有争议。',
        'An illustration of the reported noon display. When and how it ran remains uncertain.',
      ],
      still: [
        '暂停水流，看清壳面的折纹和像座上的雕饰。',
        'Pause the water to study the folds of the shell and the carved seats.',
      ],
    };
    return (
      header(t('水法演示', 'Fountain study')) +
      `<section class="paper">
      <p class="lead">${t('前庭看水束落入大池，拨动时盘看它们汇向承杯。两种水路都是推演。', 'In the court the jets fall into the pool. Turn the dial to see them converge on the bowl. Both are interpretations.')}</p>
      ${waterStudy}${dial}
      ${(Object.keys(flows) as Flow[]).map((k) => `<button class="choice" aria-pressed="${k === flow}" data-flow="${k}"><b>${label(flows[k])}</b><span>${label(description[k])}</span></button>`).join('')}
      ${notes('water')}
    </section>`
    );
  }
  const animal = animals[subject.split('.')[1] ?? ''];
  const photo = opts.photoStudy && subject === 'zodiac.dragon';
  const intro = photo
    ? t(
        '据旧合影中的铜龙首试作。原件归属未定，此形只在近观中展示。前庭另据版画与清代龙饰补形。',
        'This study draws on a bronze head in an old group photograph. Its origin remains disputed. The separate court figure draws on the engraving and Qing dragon motifs.',
      )
    : label(introductions[phase]);
  return (
    header(t('考据手记', 'Evidence notes')) +
    `<div class="picker">
    <label for="topic">${t('构件', 'Subject')}</label>
    <select id="topic">${(Object.keys(study[phase]) as Category[]).map((k) => `<option value="${k}" ${k === topic ? 'selected' : ''}>${label(categoryTitle(phase, k))}</option>`).join('')}</select>
  </div><section class="paper notes" tabindex="0">
    ${['water', 'stairs', 'shell'].includes(topic) ? waterStudy : ''}
    ${['water', 'zodiac'].includes(topic) ? dial : ''}
    ${opts.canInspect && topic === 'zodiac' ? `<button class="solid" data-action="figures">${icon('lens')}${t('近观十二生肖', 'Examine the twelve figures')}</button>` : ''}
    ${animal ? `<h3>${label(animal)}${photo ? t(' · 合影试案', ' · Group photo') : ''}</h3>` : ''}
    <p class="lead">${intro}</p>
    ${frame}<details><summary>${t('如何读证据等级', 'How to read the evidence grades')}</summary>
    <ul>${Object.entries(grades)
      .map(([key, entry]) => `<li><span class="grade grade-${key}">${key}</span>${label(entry)}</li>`)
      .join('')}</ul>
    <p>${t('等级只针对下方这一条判断。图上有直接依据的轮廓，也可能配上演绎的颜色。', 'A grade applies to a single claim. An outline may be well documented even when its colour is speculative.')}</p></details>
    ${evidence(phase, topic, lang, subject, photo)
      .map(
        (item) => `<article>
      <div><span class="grade grade-${item.grade}">${item.grade}</span><b>${item.label}</b><small>${item.id}</small></div>
      <span class="claim-period">${item.period}</span>
      <p>${item.note}</p>
      ${item.links.map(({ key, href, title }) => `<a href="${href}" target="_blank" rel="noreferrer"><span>${key}</span><span>${title}</span>${icon('open')}</a>`).join('')}
    </article>`,
      )
      .join('')}
  </section>`
  );
}
