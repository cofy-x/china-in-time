import { printRoom } from './print.ts';
import { waterStudy } from './water-study.ts';
import { waterDial } from './dial.ts';
import { seal } from './mounting.ts';
import { readLight, defaultLight, lights } from './lighting.ts';
import { inks, methods, readInk, type Ink } from './etching.ts';
import { registration } from './registration.ts';
import { comparison } from './comparison.ts';
import {
  animals,
  observedHead,
  headGuide,
  periods,
  topicOf,
  words,
  type Language,
  type Category,
} from './evidence.ts';
import {
  fresh,
  chapters,
  annotation,
  flows,
  screen,
  icon,
  panelBody,
  type Layer,
  type Panel,
} from './interface.ts';
import { input } from './input.ts';
import { Journey } from './journey.ts';
import { countFor, type Phase } from './route.ts';
import { soundscape } from './sound.ts';
import type { Flow, WaterState } from './fountains.ts';
import type { createViewer } from './viewer.ts';
import type { Lift } from './living-print.ts';
import { cropHeight } from './frontispiece.ts';
import './style.css';
import './registration.css';
import './atelier.css';

const figures = Object.keys(animals);
const phases = Object.keys(periods) as Phase[];

const number = (i: number) => String(i).padStart(2, '0');

export function mount(root: HTMLElement) {
  const local = location.protocol === 'file:';
  const params = new URLSearchParams(local ? location.hash.slice(1) : location.search);
  let lighting = readLight(params.get('light'));
  let ink = readInk(params.get('ink'));
  const first = phases.find((k) => k === params.get('phase')) ?? 'qing';
  const initial = Number(params.get('view')) - 1;
  const trip = new Journey(
    first,
    Number.isInteger(initial) && initial >= 0 && initial < countFor(first) ? initial : 0,
  );
  let lang: Language = params.get('lang') === 'en' ? 'en' : 'zh';
  let flow: Flow = (Object.keys(flows).find((k) => k === params.get('water')) as Flow) ?? 'horse';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  let low =
    params.get('quality') === 'low' ||
    (params.get('quality') !== 'high' && (matchMedia('(pointer:coarse)').matches || innerWidth < 720));
  let visible = fresh();
  let viewOnly = false;
  let figure = '';
  let portrait = false;
  let alternateDragon = false;
  let photoOnStand = false;
  let viewer: ReturnType<typeof createViewer> | undefined;
  let audio: ReturnType<typeof soundscape> | undefined;
  let status: 'loading' | 'ready' | 'failed' | 'lost' | 'unsupported' = 'loading';
  let target = first;
  let panel: Panel | undefined;
  let topic: Category = 'context';
  let subject = '';
  let request: AbortController | undefined;
  const controller = new AbortController();
  const { signal } = controller;
  let lastTime = 0,
    lastPaint = 0,
    lastMotion = 0,
    lastAudio = 0,
    lastScale = 1;
  let frame = 0,
    clock = 0,
    noticeFrame = 0,
    noticeTimer = 0;
  let redraw = true,
    waterVisible = false;
  let trigger: HTMLElement | null = null;
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en);

  root.className = 'hai';
  root.innerHTML = screen;
  const el = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const action = (name: string) => el<HTMLButtonElement>('[data-action="' + name + '"]');
  const canvas = el<HTMLCanvasElement>('#world');
  const plate = el('#first-view');
  function fitPlate() {
    if (!root.hasAttribute('data-opening')) return;
    const aspect = root.clientWidth / Math.max(1, root.clientHeight);
    plate.style.setProperty('--crop', 100 * cropHeight(aspect) + '%');
  }
  const departure = el<HTMLCanvasElement>('#departure');
  let fade: Animation | undefined;
  let lift: Lift | undefined;
  let started = 0;
  function spread(from: Ink, opening = false) {
    started = 0;
    lift = { from, opening, progress: 0 };
  }
  let relighting = false;
  function clearDeparture() {
    fade?.cancel();
    fade = undefined;
    departure.hidden = true;
    departure.width = departure.height = 1;
  }
  function oldLight() {
    clearDeparture();
    const ctx = departure.getContext('2d', { alpha: false });
    if (!ctx || reduced) return;
    departure.width = canvas.width;
    departure.height = canvas.height;
    ctx.drawImage(canvas, 0, 0);
    departure.hidden = false;
  }
  const dialog = el<HTMLDialogElement>('#panel');
  const notice = el('#notice');
  const sheet = el<HTMLDialogElement>('#sheet');
  const prints = registration(
    sheet,
    canvas,
    () => {
      lastMotion = 0;
      lastTime = 0;
      resumeAudio();
      wake();
    },
    signal,
  );
  const split = el<HTMLDialogElement>('#comparison');
  const compare = comparison(
    split,
    () => lang,
    () => {
      resumeAudio();
      lastMotion = 0;
      lastTime = 0;
      wake();
    },
    signal,
  );
  const proof = el<HTMLDialogElement>('#proof');
  const detail = el<HTMLDialogElement>('#water-study');
  function waterSound(v: typeof trip.view | undefined, mode: WaterState = 'horse') {
    if (v) audio?.mix(v, 'qing', mode, lighting, visible.vegetation);
    void updateSound(v ? 'play' : 'pause');
  }
  function leaveWater() {
    lastTime = lastMotion = 0;
    listen();
    resumeAudio();
    wake();
  }
  const waterLens = waterStudy(detail, canvas, waterSound, leaveWater, signal);
  const dial = waterDial(detail, canvas, waterSound, leaveWater, signal);
  function studyWater(hours = false) {
    if (
      !viewer ||
      status !== 'ready' ||
      trip.phase !== 'qing' ||
      figure ||
      !visible.anchors ||
      !visible.setting
    )
      return;
    const initial = panel === 'evidence' ? (topic === 'shell' ? 5 : topic === 'stairs' ? 3 : 0) : 0;
    const name = panel === 'evidence' && subject.startsWith('zodiac.') ? subject.slice(7) : 'horse';
    close();
    clearDeparture();
    lift = undefined;
    dismissNotice();
    controls.clear();
    trip.pause();
    sync();
    cancelAnimationFrame(frame);
    frame = 0;
    if (hours) dial.open(viewer, lang, reduced, name);
    else waterLens.open(viewer, lang, reduced, initial);
  }
  const album = printRoom(
    proof,
    canvas,
    () => {
      lastMotion = lastTime = 0;
      resumeAudio();
      wake();
    },
    signal,
  );
  function makePrint() {
    if (!viewer || status !== 'ready' || proof.open) return;
    close();
    dismissNotice();
    controls.clear();
    trip.pause();
    sync();
    void updateSound('pause');
    cancelAnimationFrame(frame);
    frame = 0;
    album.open(
      {
        viewer,
        chosen: figure,
        choose: figure
          ? (name: string) => {
              portrait = true;
              examine(name);
              canvas.focus({ preventScroll: true });
            }
          : undefined,
        view: { ...trip.view },
        clock,
        flow: effectiveFlow(),
        seriesFlow: flow,
        legend: {
          lang,
          phase: trip.phase,
          light: lighting,
          partial:
            !visible.setting ||
            !visible.anchors ||
            !visible.vegetation ||
            (trip.phase === 'site' && !visible.fence),
          water: trip.phase === 'qing' && visible.anchors && visible.setting ? flow : undefined,
        },
      },
      ink,
    );
  }
  function changeInk(choice: Ink) {
    if (choice === ink || status !== 'ready') return;
    clearDeparture();
    // Animated fountains already have a cached plate. In a quiet view
    // fade the old frame once, without repainting the entire court.
    if (!reduced && waterVisible && effectiveFlow() !== 'still') spread(ink);
    else oldLight();
    ink = choice;
    sync();
    wake();
  }
  function studyPair() {
    if (!viewer || status !== 'ready' || figure) return;
    close();
    controls.clear();
    trip.pause();
    sync();
    void updateSound('pause');
    cancelAnimationFrame(frame);
    frame = 0;
    compare.open({ viewer, phase: trip.phase, view: trip.view, clock, flow, layers: visible });
  }

  function dismissNotice() {
    cancelAnimationFrame(noticeFrame);
    clearTimeout(noticeTimer);
    notice.hidden = true;
  }
  function tell(zh: string, en: string) {
    dismissNotice();
    notice.textContent = t(zh, en);
    notice.hidden = false;
    // Loading shaders for a new period can take longer than the notice.
    // Start the reading time only after the browser has had a chance to paint.
    noticeFrame = requestAnimationFrame(() => {
      noticeFrame = requestAnimationFrame(() => {
        noticeTimer = window.setTimeout(dismissNotice, 4800);
      });
    });
  }
  function url() {
    const u = new URL(location.href);
    // A file URL may only change its fragment via the History API.
    const query = local ? params : u.searchParams;
    const shown = status === 'ready' ? trip.phase : target;
    for (const [key, value] of [
      ['lang', lang === 'en' ? 'en' : ''],
      ['phase', shown === 'qing' ? '' : shown],
      ['view', trip.station && trip.station < countFor(shown) ? String(trip.station + 1) : ''],
      ['light', lighting === defaultLight ? '' : lighting],
      ['ink', ink === 'colour' ? '' : ink],
      ['water', flow === 'horse' ? '' : flow],
      ['quality', params.has('quality') ? (low ? 'low' : 'high') : ''],
    ] as const) {
      if (value) query.set(key, value);
      else query.delete(key);
    }
    if (local) u.hash = query.toString();
    history.replaceState(null, '', u);
  }
  function label(node: HTMLElement, value: string) {
    node.title = value;
    node.setAttribute('aria-label', value);
  }
  function sync() {
    const phase = trip.phase;
    const station = trip.station;
    const stop = annotation(trip);
    const ready = status === 'ready';
    root.classList.toggle('examining', Boolean(figure));
    el('#exhibit').hidden = !figure;
    el('#magnify').hidden =
      phase !== 'qing' || station !== 2 || !!trip.passage || !visible.anchors || !visible.setting;
    el('#magnify').innerHTML = icon('lens') + t('生肖近观', 'Examine figures');
    if (figure) {
      const i = figures.indexOf(figure);
      const known = observedHead(figure);
      const row = i % 2 === 0 ? t('南列', 'South row') : t('北列', 'North row');
      action('leave').innerHTML =
        icon('back') + '<span>' + t('返回前庭', 'Back to the court') + '</span>';
      label(action('leave'), t('返回前庭', 'Back to the court'));
      action('atlas').innerHTML = icon('print') + '<span>' + t('生肖图谱', 'Zodiac plate') + '</span>';
      label(action('atlas'), t('十二生肖图谱', 'Zodiac plate') + ' · P');
      const other = action('dragon-study');
      const detail = viewer?.casting();
      other.hidden = figure !== 'dragon';
      el('#closer').classList.toggle('dragon', !other.hidden);
      const requestStudy = detail === 'failed' ? alternateDragon : !alternateDragon;
      const version = requestStudy ? t('合影试案', 'Group photo') : t('前庭版', 'Court head');
      other.innerHTML = icon('compare') + '<span>' + version + '</span>';
      label(other, version + ' · B');
      action('figure-notes').innerHTML = icon('book') + t('考据', 'Notes');
      action('portrait').innerHTML =
        icon(portrait ? 'exit' : 'lens') + (portrait ? t('全身', 'Full figure') : t('兽首', 'Head'));
      label(
        action('portrait'),
        (portrait ? t('看全身', 'See full figure') : t('细看兽首', 'Examine head')) + ' · H',
      );
      label(action('straight'), t('还原角度和灯光', 'Reset angle and light'));
      el('.lamp span').textContent = t('移灯', 'Light');
      lampValue();
      el('#ordinal').textContent = number(i + 1) + ' / 12   ·   ';
      el('#row').textContent = row + ' ' + (Math.floor(i / 2) + 1);
      el('#animal').textContent = words(lang, animals[figure]!);
      el('#attribution').textContent = portrait
        ? words(lang, headGuide[figure]!)
        : known
          ? t(
              'B · 头形参考传世实物。C · 坐姿、衣褶与手持物为推想。',
              'B · Based on a surviving head. C · Dress, pose and accessories are conjectural.',
            )
          : t(
              'C · 依版画补形。头形、衣褶与姿态均属艺术演绎。',
              'C · An interpretation of the engraving. Head, costume and pose are speculative.',
            );
      if (figure === 'dragon' && portrait) {
        if (detail === 'pending')
          el('#attribution').textContent = alternateDragon
            ? t('正在载入合影试案…', 'Loading the group photo study…')
            : t('正在载入前庭版…', 'Loading the court version…');
        if (detail === 'failed')
          el('#attribution').textContent = t(
            '仍展示上一版。点「' + version + '」重新载入。',
            'Previous view retained. Select “' + version + '” to retry.',
          );
        if (alternateDragon && detail === 'ready')
          el('#attribution').textContent = t(
            'C · 据与谢满禄相关的合影试塑张口与额脊。D · 是否出自海晏堂仍有争议。',
            'C · The open jaw and crest follow a group photo linked to de Semallé. D · Attribution to Haiyantang is disputed.',
          );
      }
      el('#orbit').textContent =
        portrait && detail === 'pending'
          ? t('正在载入细节', 'Loading detail')
          : portrait && detail === 'failed'
            ? t('未能载入细节', 'Detail unavailable')
            : t('拖动旋转 · 缩放', 'Drag to turn · Zoom');
      el('#exhibit').dataset.detail = detail ?? 'court';
      const list = el('#twelve');
      if (list.dataset.lang !== lang) {
        list.dataset.lang = lang;
        list.innerHTML = figures
          .map((name) => `<button data-animal="${name}">${words(lang, animals[name]!)}</button>`)
          .join('');
      }
      for (const btn of list.children)
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-animal') === figure));
    }
    const masked = Object.values(visible).includes(false);
    root.classList.toggle('view-only', viewOnly && ready);
    root.classList.toggle('ready', ready || relighting);
    root.dataset.light = lighting;
    root.dataset.ink = ink;
    root.toggleAttribute('data-relighting', relighting);
    root.classList.toggle('reduce', reduced);
    root.dataset.phase = phase;
    root.dataset.status = status;
    root.dataset.preview = target;
    plate.hidden = ready || relighting;
    plate.setAttribute(
      'aria-label',
      words(lang, periods[target]) +
        (root.hasAttribute('data-opening')
          ? t(' · 西前庭模型铜版画意', ' · A digital etching of the model')
          : t(' · 西前庭模型静帧', ' · West forecourt model, still image')),
    );
    canvas.tabIndex = ready ? 0 : -1;
    canvas.setAttribute('aria-hidden', String(!ready));
    root.dataset.station = String(station + 1);
    document.documentElement.lang = t('zh-CN', 'en');
    document.title = t('海晏堂 · 重见山河', 'Haiyantang · China in Time');
    el('#title').textContent = t('海晏堂', 'Haiyantang');
    el('#collection').textContent = t('圆明园 · 西洋楼', 'Yuanmingyuan');
    const back = el<HTMLAnchorElement>('#back');
    back.hidden = local;
    back.href = t('../', '../#lang=en');
    label(back, t('返回重见山河目录', 'Back to China in Time'));
    label(
      canvas,
      t(
        '海晏堂西前庭。拖动观看，WASD 行走，E 查看考据。',
        'West forecourt. Drag to look, WASD to move, E for evidence.',
      ),
    );
    el('#periods').setAttribute('aria-label', t('对照时期', 'Compare periods'));
    for (const key of phases) {
      const btn = el<HTMLButtonElement>('[data-phase="' + key + '"]');
      btn.textContent = words(lang, periods[key]);
      btn.setAttribute('aria-pressed', String(key === target));
    }
    label(action('compare'), t('同机位对照 · C', 'Compare from this viewpoint · C'));
    action('compare').disabled = !ready;
    label(action('guide'), t('漫游指南', 'Visitor guide'));
    label(action('layers'), t('分层观察', 'Study the layers'));
    label(action('sound'), audio ? t('关闭环境声', 'Mute sound') : t('开启环境声', 'Enable sound'));
    action('sound').innerHTML = icon(audio ? 'audio' : 'mute');
    action('sound').setAttribute('aria-pressed', String(Boolean(audio)));
    action('lang').textContent = t('EN', '中');
    action('lang').lang = t('en', 'zh-CN');
    label(action('lang'), t('English', '切换到中文'));
    el('#show').hidden = !viewOnly || !ready;
    label(el('#show'), t('显示操作栏', 'Show controls'));
    el('#bar').inert = viewOnly && ready;
    if (figure)
      label(
        canvas,
        t(
          '拖动或用方向键旋转坐像。Esc 返回前庭。',
          'Drag or use arrows to turn the figure. Escape returns to the court.',
        ),
      );
    el('#controls').inert = viewOnly || !ready;
    action('layers').disabled = !ready;
    action('sound').disabled = !ready;
    label(action('view'), t('隐藏操作栏', 'Hide controls'));
    el('#number').textContent = number(station + 1) + ' / ' + number(countFor(phase));
    el('#name').textContent = words(lang, stop.title);
    const atWest = phase === 'qing' && station === 0 && trip.state === 'idle';
    el('#note').textContent = atWest
      ? t('据十八世纪八十年代的铜版画推演。', 'An interpretation of a 1780s engraving.') +
        '\n' +
        (matchMedia('(pointer: coarse)').matches
          ? t('拖动环顾，点选构件读考据。', 'Drag to look around. Tap a detail for notes.')
          : t(
              '拖动环顾，用 WASD 行走，点选构件读考据。',
              'Drag to look. Walk with WASD. Click for notes.',
            ))
      : words(lang, stop.note);
    el('#read').innerHTML = icon('book') + t('考据', 'Notes');
    label(action('prev'), t('上一处', 'Previous stop'));
    label(action('next'), t('下一处', 'Next stop'));
    el('#route').setAttribute('aria-label', t('导览视点', 'Tour stops'));
    const stops = el('#stops');
    const key = phase + '-' + lang;
    if (stops.dataset.key !== key) {
      stops.dataset.key = key;
      el('#choose select').innerHTML = chapters[phase]
        .map(
          (entry, i) => `<option value="${i}">${number(i + 1)} · ${words(lang, entry.title)}</option>`,
        )
        .join('');
      el('#choose select').setAttribute('aria-label', t('选择站点', 'Select a stop'));
      stops.innerHTML = chapters[phase]
        .map(
          (entry, i) =>
            `<button data-station="${i}" title="${i + 1} · ${words(lang, entry.title)}" aria-label="${i + 1} · ${words(lang, entry.title)}"><i></i><span>${words(lang, entry.short)}</span></button>`,
        )
        .join('');
    }
    el('#choose span').textContent = el('#number').textContent;
    el<HTMLSelectElement>('#choose select').value = String(station);
    for (const btn of stops.children)
      btn.setAttribute(
        'aria-current',
        btn.getAttribute('data-station') === String(station) ? 'step' : 'false',
      );
    const tour = trip.state === 'tour';
    const name = tour
      ? t('暂停导览', 'Pause')
      : trip.state === 'paused'
        ? t('继续导览', 'Resume')
        : t('开始导览', 'Take the tour');
    el('#tour').innerHTML = icon(tour ? 'pause' : 'play') + `<span>${name}</span>`;
    label(el('#tour'), name);
    action('light').innerHTML =
      icon(lighting) +
      '<span>' +
      words(lang, ink === 'colour' ? lights[lighting] : methods[ink]) +
      '</span>';
    label(
      action('light'),
      t('光景与画意', 'Light and style') +
        ' · ' +
        words(lang, lights[lighting]) +
        ' · ' +
        words(lang, methods[ink]) +
        ' · L',
    );
    action('print').innerHTML = icon('print') + '<span>' + t('留影', 'Print') + '</span>';
    label(action('print'), t('留影', 'Make a print') + ' · P');
    el('#flow').hidden = phase !== 'qing' || !visible.setting || !visible.anchors;
    const fountain = t('水法演示', 'Fountains');
    const flowLabel = words(lang, flows[flow]);
    el('#flow').innerHTML =
      icon('water') +
      (flow === 'horse'
        ? `<span>${fountain}<span> · ${flowLabel}</span></span>`
        : `<span>${flowLabel}</span>`) +
      icon('next');
    label(el('#flow'), fountain + ' · ' + flowLabel);
    el('#layers').hidden = !masked;
    el('#layers').innerHTML = icon('reset') + t('恢复全景', 'Restore scene');
    const banner = el('#status');
    banner.hidden = ready;
    // Keep a focused retry/read button connected when a modal opens.
    url();
    const frontispiece = root.hasAttribute('data-opening');
    const messageKey = [status, target, lang, lighting, relighting, frontispiece].join('-');
    if (banner.dataset.message === messageKey) return;
    banner.dataset.message = messageKey;
    if (relighting) {
      banner.innerHTML = `<span class="loader"></span><span>${words(lang, lights[lighting])}</span>`;
    } else if (frontispiece) {
      banner.innerHTML = `<canvas width="144" height="144" aria-hidden="true"></canvas>
        <span>${t('西前庭 · 铜版画意', 'West court · A digital etching')}</span>
        <small>${t('正在载入模型 · 拖动环顾，点选构件读考据', 'Loading the model · Drag to look, select a detail for notes')}</small>`;
      const stamp = banner.querySelector('canvas')!.getContext('2d');
      if (stamp) seal(stamp, 72, 72, 132);
    } else if (status === 'loading') {
      banner.innerHTML = `<span class="loader"></span><span>${t('正在载入', 'Loading')} · ${words(lang, periods[target])}</span><small>${t('拖动环顾 · 键盘或摇杆行走 · 点选构件看考据', 'Drag to look · Use WASD or the stick to walk · Select a detail for notes')}</small>`;
    } else if (!ready) {
      const message =
        status === 'lost'
          ? t('图形上下文已中断，可重新载入。', 'Graphics context lost. Reload to resume.')
          : status === 'unsupported'
            ? t(
                '浏览器无法开启 WebGL 2。仍可切换时期并阅读考据。',
                'WebGL 2 is unavailable. You can still switch periods and read the notes.',
              )
            : t(
                '场景资源未能载入。请检查本地服务或网络。',
                'The scene could not load. Check the server or your connection.',
              );
      banner.innerHTML = `<small>${words(lang, periods[target])} · ${t('模型静帧', 'Model preview')}</small><p>${message}</p><div><button data-action="retry">${t('重新载入', 'Retry')}</button><button data-action="read">${t('阅读考据', 'Read notes')}</button></div>`;
    }
  }
  function contents() {
    if (!panel) return;
    dialog.dataset.panel = panel;
    dialog.innerHTML = panelBody(panel, {
      lang,
      phase: status === 'ready' ? trip.phase : target,
      topic,
      subject,
      photoStudy: subject === 'zodiac.dragon' && photoOnStand,
      light: lighting,
      ink,
      flow,
      visible,
      reduced,
      low,
      canFrame: !figure && status === 'ready',
      canInspect: !figure && status === 'ready' && trip.phase === 'qing',
    });
    if (status === 'lost') {
      const quality = dialog.querySelector<HTMLInputElement>('[data-option="low"]');
      if (quality) quality.disabled = true;
    }
  }
  function open(next: Panel, category: Category = 'context', key = '') {
    if (lift) {
      lift = undefined;
      wake();
    }
    controls.clear();
    trip.pause();
    panel = next;
    topic = category;
    subject = key;
    sync();
    contents();
    if (!dialog.open) {
      trigger = document.activeElement as HTMLElement;
      dialog.showModal();
    }
    el<HTMLButtonElement>('#panel button').focus({ preventScroll: true });
  }
  function close() {
    if (dialog.open) dialog.close();
    panel = undefined;
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    trigger = null;
    lastTime = 0;
    wake();
  }
  dialog.addEventListener(
    'cancel',
    (e) => {
      e.preventDefault();
      close();
    },
    { signal },
  );
  dialog.addEventListener(
    'click',
    (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        close();
    },
    { signal },
  );
  function wake() {
    redraw = true;
    if (
      !signal.aborted &&
      !sheet.open &&
      !detail.open &&
      !proof.open &&
      !split.open &&
      !document.hidden &&
      status === 'ready' &&
      !frame
    )
      frame = requestAnimationFrame(paint);
  }
  const effectiveFlow = (): Flow => (!figure && visible.anchors && visible.setting ? flow : 'still');
  function paint(now: number) {
    frame = 0;
    if (
      signal.aborted ||
      detail.open ||
      proof.open ||
      sheet.open ||
      split.open ||
      !viewer ||
      document.hidden ||
      status !== 'ready'
    )
      return;
    const dt = lastTime ? Math.min(0.16, (now - lastTime) / 1000) : 0;
    lastTime = now;
    if (!reduced) clock += dt;
    const before = trip.station + '-' + trip.state;
    const priorPassage = trip.passage;
    const priorSide = trip.side;
    const axes = controls.axes();
    let moving = false;
    if (!panel && figure) {
      const turn = axes.turn + axes.strafe,
        tilt = axes.tilt + axes.walk;
      moving = Boolean(turn || tilt);
      if (moving) viewer.orbit(turn * dt * 1.8, tilt * dt);
    } else if (!panel) moving = trip.step(dt, axes, reduced);
    if (
      before !== trip.station + '-' + trip.state ||
      priorPassage !== trip.passage ||
      priorSide !== trip.side
    ) {
      sync();
      redraw = true;
    }
    if (audio && now - lastAudio > 120) {
      listen();
      lastAudio = now;
    }
    if (moving) lastMotion = now;
    // A software draw can exceed the idle timeout. Keep the same
    // pixel density until the visitor releases the sculpture or lamp.
    const held = !!figure && viewer.software && (canvas.matches(':active') || lamp.matches(':active'));
    const active = lastMotion > 0 && (now - lastMotion < 180 || held);
    if (lift && (active || panel || figure || reduced || trip.state === 'tour')) {
      lift = undefined;
      redraw = true;
    }
    const scale = active && (!figure || viewer.software) ? (low ? 0.76 : 0.9) : 1;
    const sceneFlow = effectiveFlow();
    const animate = () => !reduced && waterVisible && sceneFlow !== 'still' && !panel;
    if (
      redraw ||
      moving ||
      scale !== lastScale ||
      (animate() && now - lastPaint >= 1000 / (low ? 22 : 30))
    ) {
      viewer.resize(canvas.clientWidth, canvas.clientHeight, scale);
      if (lift && started) {
        // Initial shader compilation can take several refresh intervals.
        // Cap a jump without ever blocking navigation or a reduced view.
        lift.progress = Math.min(
          lift.progress + 0.14,
          Math.max(0, now - started) / (lift.opening ? 1750 : 1030),
        );
        if (lift.progress >= 1) lift = undefined;
      }
      waterVisible = Boolean(
        viewer.draw(trip.view, clock, sceneFlow, active, ink, !reduced && !panel, lift),
      );
      if (lift && !started) started = performance.now();
      if (!departure.hidden && !fade) {
        if (reduced) clearDeparture();
        else {
          fade = departure.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 560,
            easing: 'ease-in-out',
          });
          fade.onfinish = clearDeparture;
        }
      }
      lastScale = scale;
      lastPaint = now;
      redraw = false;
    }
    if (active || moving || animate() || (!panel && (audio || trip.state === 'tour')))
      frame = requestAnimationFrame(paint);
    else lastTime = 0;
  }
  const controls = input(
    canvas,
    el('#stick'),
    {
      enabled: () =>
        !detail.open && !proof.open && !sheet.open && !split.open && !panel && status === 'ready',
      fov: () => (figure ? 140 : trip.view.fov),
      look(yaw, pitch, zoom) {
        if (figure) {
          viewer?.orbit(yaw * 1.6, pitch, zoom);
          if (viewer?.software) lastMotion = performance.now();
          wake();
          return;
        }
        const prior = trip.state;
        trip.look(yaw, pitch, zoom);
        if (prior !== trip.state) sync();
        lastMotion = performance.now();
        wake();
      },
      pick(x, y) {
        if (figure) return;
        const key = viewer?.pick(x, y);
        if (key) open('evidence', topicOf(key), key);
      },
      shortcut(code) {
        if (figure) {
          if (code === 'Escape') examine('');
          else if (code === 'KeyH') frameFace();
          else if (code === 'KeyP') makePrint();
          else if (code === 'KeyB' && figure === 'dragon') otherDragon();
          else if (code === 'KeyE') open('evidence', 'zodiac', 'zodiac.' + figure);
          else if (code === 'Home') {
            resetCabinet();
          } else if (code === 'Equal' || code === 'Minus') {
            viewer?.orbit(0, 0, code === 'Equal' ? 0.85 : 1.17);
            wake();
          } else return false;
          return true;
        }
        const index = Number(code.match(/^Digit([1-6])$/)?.[1]) - 1;
        if (index >= 0 && index < countFor(trip.phase)) jump(index);
        else if (code === 'Home') jump(0);
        else if (code === 'KeyP') makePrint();
        else if (code === 'KeyL') open('light');
        else if (
          (code === 'KeyF' || code === 'KeyT') &&
          trip.phase === 'qing' &&
          visible.anchors &&
          visible.setting
        )
          studyWater(code === 'KeyT');
        else if (code === 'KeyI') changeInk(inks[(inks.indexOf(ink) + 1) % inks.length]!);
        else if (code === 'KeyC') studyPair();
        else if (code === 'Space') tour();
        else if (code === 'KeyE') open('evidence', annotation(trip).about);
        else if (code === 'KeyH' || (code === 'Escape' && viewOnly)) toggle();
        else if (code === 'Equal' || code === 'Minus') {
          trip.look(0, 0, code === 'Equal' ? 0.84 : 1.19);
          sync();
          wake();
        } else return false;
        return true;
      },
      interrupt() {
        trip.pause();
        lastTime = 0;
        resumeAudio();
        sync();
        wake();
      },
      wake,
    },
    signal,
  );
  async function load(phase: Phase, changeLight = false) {
    if (status === 'lost') return;
    controls.clear();
    const opening =
      !viewer &&
      status === 'loading' &&
      phase === 'qing' &&
      trip.station === 0 &&
      ink === 'colour' &&
      lighting === defaultLight &&
      flow === 'horse';
    root.toggleAttribute('data-opening', opening && !reduced);
    fitPlate();
    lift = undefined;
    dismissNotice();
    relighting = changeLight;
    if (changeLight) oldLight();
    else {
      clearDeparture();
      trip.stop();
    }
    target = phase;
    status = 'loading';
    void updateSound('pause');
    sync();
    request?.abort();
    const job = new AbortController();
    request = job;
    try {
      if (!viewer) {
        const { createViewer } = await import('./viewer.ts');
        if (job.signal.aborted) return;
        try {
          viewer = createViewer(canvas, low, lighting, () => {
            if (viewer?.casting() === 'ready') photoOnStand = alternateDragon;
            sync();
            wake();
          });
        } catch {
          root.removeAttribute('data-opening');
          status = 'unsupported';
          mute();
          return;
        }
      }
      if (changeLight)
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      job.signal.throwIfAborted();
      await viewer.load(phase, job.signal, lighting);
      if (job.signal.aborted) return;
      if (trip.phase !== phase) visible = fresh();
      else if (Object.values(visible).includes(false)) viewer.layers(visible);
      const relocated = !changeLight && trip.change(phase);
      relighting = false;
      status = 'ready';
      root.removeAttribute('data-opening');
      if (relocated)
        tell(
          '此期上层不通行，已移至池西公共视点。',
          'The upper walk is closed in this period. Moved to the west side of the pool.',
        );
      lastTime = 0;
      lastMotion = 0;
      if (!changeLight) clock = 0;
      if (opening && !reduced && !panel) spread('etch', true);
      sync();
      listen();
      resumeAudio();
      wake();
    } catch (error) {
      if (!job.signal.aborted) {
        console.error(error);
        relighting = false;
        clearDeparture();
        root.removeAttribute('data-opening');
        status = 'failed';
        mute();
      }
    }
  }
  const lamp = el<HTMLInputElement>('#glance');
  function lampValue() {
    lamp.setAttribute(
      'aria-valuetext',
      lamp.valueAsNumber === 0 ? t('初始方向', 'Initial direction') : lamp.value + '°',
    );
  }
  lamp.addEventListener(
    'input',
    () => {
      viewer?.lamp(lamp.valueAsNumber);
      // Leave single keyboard light adjustments at full resolution.
      if (viewer?.software && lamp.matches(':active')) lastMotion = performance.now();
      lampValue();
      wake();
    },
    { signal },
  );
  function resetCabinet() {
    lamp.value = '0';
    lampValue();
    viewer?.lamp(0);
    viewer?.resetFigure();
    lastMotion = 0;
    wake();
  }
  function frameFace() {
    if (!figure) return;
    portrait = !portrait;
    examine(figure);
  }
  function otherDragon() {
    if (figure !== 'dragon') return;
    const keep = portrait;
    portrait = true;
    const retry = viewer?.casting() === 'failed';
    examine(figure, retry ? alternateDragon : !alternateDragon, keep);
  }
  function examine(name: string, alternate = false, keep = false) {
    const wasOpen = dialog.open;
    const entering = !figure;
    if (wasOpen) close();
    controls.clear();
    trip.pause();
    figure = name;
    lastMotion = 0;
    alternateDragon = alternate;
    if (!name) {
      portrait = false;
      lamp.value = '0';
    }
    viewOnly = false;
    viewer?.examine(name || undefined, el('#closer'), portrait, alternate, keep);
    // Notes describe the version actually visible when opened. A failed
    // request or a second selection while the first is in flight can leave
    // the earlier sculpture on the stand.
    if (!keep || viewer?.casting() === 'ready')
      photoOnStand = alternate && viewer?.casting() === 'ready';
    listen();
    sync();
    wake();
    if (entering || !name || wasOpen) canvas.focus({ preventScroll: true });
  }
  function jump(i: number) {
    lift = undefined;
    controls.clear();
    trip.jump(i);
    sync();
    wake();
  }
  function tour() {
    controls.clear();
    trip.tour(reduced);
    sync();
    wake();
  }
  function toggle() {
    viewOnly = !viewOnly;
    sync();
    canvas.focus({ preventScroll: true });
  }
  function setLayer() {
    viewer?.layers(visible);
    listen();
    sync();
    wake();
  }
  function mute() {
    void audio?.dispose();
    audio = undefined;
    sync();
  }
  function listen() {
    audio?.mix(trip.view, trip.phase, effectiveFlow(), lighting, visible.vegetation);
  }
  function resumeAudio() {
    if (detail.open) return;
    const hold = document.hidden || proof.open || sheet.open || split.open || status !== 'ready';
    void updateSound(hold ? 'pause' : 'play');
  }
  function soundUnavailable() {
    mute();
    tell('此浏览器无法播放合成环境声。', 'Synthesised sound is unavailable in this browser.');
  }
  async function updateSound(action: 'pause' | 'play') {
    const current = audio;
    if (!current) return;
    try {
      await current[action]();
    } catch {
      // The browser can deny resumption after a successful first play.
      // A late rejection from a closed graph must not mute its replacement.
      if (!signal.aborted && current === audio) soundUnavailable();
    }
  }
  function sound() {
    if (audio) {
      mute();
      return;
    }
    dismissNotice();
    try {
      audio = soundscape();
      listen();
      void updateSound('play');
      sync();
      wake();
    } catch {
      soundUnavailable();
    }
  }
  function motionChanged(value: boolean) {
    reduced = value;
    waterLens.motion(value);
    dial.motion(value);
    trip.stop();
    sync();
    wake();
  }
  motion.addEventListener('change', () => motionChanged(motion.matches), { signal });
  root.addEventListener(
    'change',
    (e) => {
      const item = e.target;
      if (item instanceof HTMLSelectElement && item.closest('#choose')) {
        jump(Number(item.value));
        return;
      }
      if (item instanceof HTMLSelectElement && item.id === 'topic') {
        topic = item.value as Category;
        subject = '';
        contents();
        el('#topic').focus();
        return;
      }
      if (!(item instanceof HTMLInputElement)) return;
      const name = item.dataset.option;
      if (name === 'reduced') motionChanged(item.checked);
      else if (name === 'low') {
        if (status === 'lost') return;
        low = item.checked;
        params.set('quality', low ? 'low' : 'high');
        close();
        viewer?.dispose();
        viewer = undefined;
        void load(target);
      } else if (name && name in visible) {
        visible[name as Layer] = item.checked;
        setLayer();
      }
    },
    { signal },
  );
  root.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof Element)) return;
      const button = e.target.closest('button');
      if (!button) return;
      const d = button.dataset;
      if (d.phase && d.phase !== target && status !== 'lost') void load(d.phase as Phase);
      if (d.animal) examine(d.animal);
      if (d.station !== undefined) jump(Number(d.station));
      if (d.topic) open('evidence', d.topic as Category);
      if (d.ink && panel === 'light') {
        close();
        changeInk(readInk(d.ink));
      }
      if (d.light && panel === 'light') {
        close();
        const choice = readLight(d.light);
        if (choice !== lighting && status === 'ready') {
          lighting = choice;
          void load(trip.phase, true);
        }
      }
      if (d.flow) {
        flow = d.flow as Flow;
        listen();
        close();
        sync();
        wake();
      }
      switch (d.action) {
        case 'water-study':
          studyWater();
          break;
        case 'dial':
          studyWater(true);
          break;
        case 'frame':
          if (viewer && panel && !figure && status === 'ready') {
            void updateSound('pause');
            cancelAnimationFrame(frame);
            frame = 0;
            prints.open({ phase: trip.phase, lang, layers: visible, flow, clock, viewer });
          }
          break;
        case 'figures':
          examine(dialog.open && subject.startsWith('zodiac.') ? subject.slice(7) : 'ox');
          break;
        case 'leave':
          examine('');
          break;
        case 'straight':
          resetCabinet();
          break;
        case 'dragon-study':
          otherDragon();
          break;
        case 'portrait':
          frameFace();
          break;
        case 'figure-notes':
          open('evidence', 'zodiac', 'zodiac.' + figure);
          break;
        case 'atlas':
        case 'print':
          makePrint();
          break;
        case 'compare':
          studyPair();
          break;
        case 'return':
          compare.close();
          break;
        case 'recapture':
          void compare.capture();
          break;
        case 'translate':
        case 'lang':
          lang = lang === 'zh' ? 'en' : 'zh';
          dismissNotice();
          sync();
          compare.translate();
          if (figure) wake();
          break;
        case 'view':
          toggle();
          break;
        case 'tour':
          tour();
          break;
        case 'prev':
          jump(trip.station - 1);
          break;
        case 'next':
          jump(trip.station + 1);
          break;
        case 'read':
          open('evidence', status === 'ready' ? annotation(trip).about : 'context');
          break;
        case 'sound':
          sound();
          break;
        case 'close':
          close();
          break;
        case 'restore':
          visible = fresh();
          setLayer();
          close();
          break;
        case 'light':
        case 'flow':
        case 'layers':
        case 'guide':
          open(d.action);
          break;
        case 'retry':
          if (status === 'lost') location.reload();
          else void load(target);
          break;
      }
    },
    { signal },
  );
  const observer = new ResizeObserver(() => {
    fitPlate();
    wake();
  });
  observer.observe(canvas);
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      request?.abort();
      controls.clear();
      relighting = false;
      clearDeparture();
      root.removeAttribute('data-opening');
      status = 'lost';
      waterLens.close();
      dial.close();
      prints.close(false);
      compare.close(false);
      album.close(false);
      cancelAnimationFrame(frame);
      frame = 0;
      viewer?.dispose();
      viewer = undefined;
      alternateDragon = false;
      figure = '';
      portrait = false;
      viewOnly = false;
      close();
      mute();
      sync();
    },
    { signal },
  );
  if (params.has('inspect')) {
    Object.assign(window, {
      haiyantang: () => ({
        lift,
        phase: trip.phase,
        light: lighting,
        ink,
        station: trip.station,
        passage: trip.passage,
        view: { ...trip.view },
        state: trip.state,
        flow,
        low,
        reduced,
        clock,
        visible: { ...visible },
        lang,
        figure,
        portrait,
        alternateDragon,
        casting: viewer?.casting(),
        lamp: lamp.valueAsNumber,
        comparison: compare.info(),
        detail: waterLens.info(),
        dial: dial.info(),
        print: album.info(),
        reference: prints.info(),
        audio: Boolean(audio),
        software: viewer?.software,
        stats: viewer?.stats(),
      }),
    });
  }
  void load(first);
  return () => {
    clearDeparture();
    controller.abort();
    request?.abort();
    dismissNotice();
    cancelAnimationFrame(frame);
    observer.disconnect();
    void audio?.dispose();
    viewer?.dispose();
    Reflect.deleteProperty(window, 'haiyantang');
    root.replaceChildren();
  };
}
