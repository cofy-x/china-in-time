import type { Flow } from './fountains.ts';
import { stations, type View } from './route.ts';
import type { createViewer } from './viewer.ts';
import { icon } from './interface.ts';
import { bust, mountPortraits, pairs, portraitAt } from './zodiac-plate.ts';
import { animals, headGuide, periods, words } from './evidence.ts';
import { engrave, methods, type Frame, type Ink } from './etching.ts';
import { caption, mountLeaf, mountSeries, order, seriesName, type Legend } from './mounting.ts';

type Exposure = {
  chosen?: string;
  choose?: (name: string) => void;
  legend: Legend;
  view: View;
  clock: number;
  flow: Flow;
  seriesFlow: Flow;
  viewer: ReturnType<typeof createViewer>;
};

const styles = Object.keys(methods) as Ink[];
const nextPaint = () =>
  new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

export function printRoom(
  dialog: HTMLDialogElement,
  canvas: HTMLCanvasElement,
  resume: () => void,
  signal: AbortSignal,
) {
  const find = <T extends HTMLElement = HTMLElement>(key: string) => dialog.querySelector<T>(key)!;
  let subject: Exposure | undefined;
  let style: Ink = 'wash',
    leafStyle: Ink = 'wash',
    atlasStyle: Ink = 'colour';
  let paper = true;
  let series = false;
  const views: Frame[] = [];
  let capture: Frame | undefined;
  let version: { style: Ink; image: Frame } | undefined;
  let pending: AbortController | undefined;
  let file: string | undefined;
  let pan: { id: number; x: number; y: number; left: number; top: number } | undefined;
  let dragged = false;
  let match = -1;
  function pairOf(name: string) {
    return Math.floor(pairs.findIndex((p) => p[0] === name) / 2);
  }
  function pairAt(row: number) {
    if (!subject?.choose || views.length !== 12 || row < 0 || row === match || row > 5) return;
    match = row;
    for (const side of [0, 1]) {
      const id = row * 2 + side;
      const [name] = pairs[id]!;
      const button = find<HTMLButtonElement>('[data-side="' + side + '"]');
      button.dataset.member = name;
      const title = words(subject.legend.lang, animals[name]!);
      button.setAttribute('aria-label', t('近观', 'Inspect ') + title);
      const text = (s: string, copy: string) => (button.querySelector(s)!.textContent = copy);
      text('small', (side ? t('南列', 'South row') : t('北列', 'North row')) + '   ·   0' + (row + 1));
      text('strong', title);
      text('span', words(subject.legend.lang, headGuide[name]!));
      bust(button.querySelector('canvas')!, views[id]!);
    }
  }
  const t = (zh: string, en: string) => (subject?.legend.lang === 'en' ? en : zh);
  function discard() {
    pending?.abort();
    pending = undefined;
    if (file) URL.revokeObjectURL(file);
    file = undefined;
    capture = version = undefined;
    views.length = 0;
    series = false;
    match = -1;
    pan = undefined;
    dragged = false;
  }
  function close(restore = true) {
    if (!subject) return;
    if (subject.choose) atlasStyle = style;
    else leafStyle = style;
    subject = undefined;
    discard();
    dialog.close();
    dialog.replaceChildren();
    if (restore) resume();
  }
  function zoom(enlarge: boolean, event?: MouseEvent) {
    if (!file || !dialog.open) return;
    const stage = find('.easel');
    const image = find<HTMLImageElement>('img');
    const rect = image.getBoundingClientRect();
    const x = event ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = event ? (event.clientY - rect.top) / rect.height : 0.5;
    dialog.classList.toggle('enlarged', enlarge);
    const b = find('[data-proof="zoom"]');
    b.innerHTML =
      icon(enlarge ? 'exit' : 'lens') +
      '<span>' +
      (enlarge ? t('全幅', 'Fit') : t('细看', 'Zoom')) +
      '</span>';
    b.setAttribute('aria-label', enlarge ? t('显示全幅', 'Fit to screen') : t('放大细看', 'Zoom in'));
    b.setAttribute('aria-pressed', String(enlarge));
    if (enlarge) {
      stage.scrollLeft = image.offsetLeft + x * image.clientWidth - stage.clientWidth / 2;
      stage.scrollTop = image.offsetTop + y * image.clientHeight - stage.clientHeight / 2;
    } else stage.scrollTop = stage.scrollLeft = 0;
  }

  // Only the second tab fetches other periods. The raw views last for the
  // lifetime of this dialog so tint changes never request the same GLB twice.
  async function seriesSheet(
    { viewer, clock, seriesFlow, legend }: Exposure,
    method: Ink,
    message: HTMLElement,
    job: AbortSignal,
  ) {
    for (const phase of order.slice(views.length)) {
      message.textContent = views.length + 1 + ' / 3 · ' + words(legend.lang, periods[phase]);
      await nextPaint();
      job.throwIfAborted();
      const raw = await viewer.west(phase, stations[0]!, clock, seriesFlow, job);
      job.throwIfAborted();
      views.push(raw);
    }
    const plates: Frame[] = [];
    for (const raw of views) {
      message.textContent = plates.length + 1 + ' / 3 · ' + t('正在印制', 'Printing');
      if (method === 'colour') plates.push(raw);
      else {
        await nextPaint();
        job.throwIfAborted();
        const data = await engrave(raw, method, job);
        job.throwIfAborted();
        plates.push({ width: raw.width, height: raw.height, data });
      }
    }
    return mountSeries(plates, legend, method, seriesFlow);
  }

  async function gallery(
    { viewer, legend }: Exposure,
    method: Ink,
    message: HTMLElement,
    job: AbortSignal,
  ) {
    for (const [name, yaw, pitch] of pairs.slice(views.length)) {
      message.textContent = views.length + 1 + ' / 12 · ' + words(legend.lang, animals[name]!);
      await nextPaint();
      job.throwIfAborted();
      const frame = await viewer.portraitExposure(name, yaw, pitch, job);
      job.throwIfAborted();
      views.push(frame);
    }
    message.textContent = t('正在印制', 'Making the print');
    await nextPaint();
    job.throwIfAborted();
    return mountPortraits(views, method, job);
  }
  async function singleSheet(
    { legend, viewer, view, clock, flow }: Exposure,
    method: Ink,
    message: HTMLElement,
    job: AbortSignal,
  ) {
    capture ??= viewer.capture(view, clock, flow);
    message.textContent = t('正在印制', 'Making the print');
    if (method !== 'colour' && method !== version?.style) {
      const pixels = await engrave(capture, method, job);
      job.throwIfAborted();
      version = { style: method, image: { width: capture.width, height: capture.height, data: pixels } };
    }
    return mountLeaf(method === 'colour' ? capture : version!.image, legend, method, paper);
  }

  async function plate() {
    if (!subject) return;
    const { legend, seriesFlow, choose } = subject;
    pending?.abort();
    pending = new AbortController();
    const job = pending.signal;
    const image = find<HTMLImageElement>('img');
    const save = find<HTMLAnchorElement>('[download]');
    const message = find('[role=status]');
    const large = find<HTMLButtonElement>('[data-proof="zoom"]');
    const rim = find<HTMLButtonElement>('[data-proof="rim"]');
    if (file) zoom(false);
    save.removeAttribute('href');
    save.setAttribute('aria-disabled', 'true');
    large.disabled = true;
    dialog.classList.add('printing');
    dialog.classList.remove('press-error');
    rim.hidden = series || !!choose;
    rim.setAttribute('aria-pressed', String(paper));
    find('[data-proof="view"]').setAttribute('aria-pressed', String(!series));
    find('[data-proof="series"]').setAttribute('aria-pressed', String(series));
    find('.interpretation').textContent = choose
      ? t(
          '点选一件近观。B 参考传世实物，C 为推想。各首单独取景。',
          'Choose a head to inspect it. B draws on surviving heads. C is conjectural. Scales vary.',
        )
      : series
        ? t(
            '三期共用池西机位，光景随场地调整。原图视点有别。',
            'All three studies share a viewpoint west of the pool. Lighting varies by period. The source images use different viewpoints.',
          )
        : t(
            '取自眼前的三维推演，画意受西洋楼铜版画启发。',
            'Made from your view of the 3D interpretation, inspired by the Western Mansions engravings.',
          );
    for (const b of dialog.querySelectorAll('button[data-method]'))
      b.setAttribute('aria-pressed', String(b.getAttribute('data-method') === style));
    message.textContent = series
      ? t('西面三景', 'Three views')
      : capture
        ? t('正在印制', 'Making the print')
        : t('正在取景', 'Rendering your view');
    try {
      await nextPaint();
      if (job.aborted) return;
      const sheet = choose
        ? await gallery(subject, style, message, job)
        : series
          ? await seriesSheet(subject, style, message, job)
          : await singleSheet(subject, style, message, job);
      if (job.aborted) {
        sheet.width = sheet.height = 1;
        return;
      }
      const pixels = sheet.width + ' × ' + sheet.height;
      const content = await new Promise<Blob | null>((resolve) => sheet.toBlob(resolve, 'image/png'));
      sheet.width = sheet.height = 1;
      if (job.aborted) return;
      if (!content) throw Error('PNG unavailable');
      const url = URL.createObjectURL(content);
      try {
        const probe = new Image();
        probe.src = url;
        await probe.decode();
      } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
      }
      if (job.aborted) {
        URL.revokeObjectURL(url);
        return;
      }
      if (file) URL.revokeObjectURL(file);
      file = url;
      image.src = url;
      image.alt =
        t('海晏堂 · ', 'Haiyantang · ') +
        (choose
          ? t(
              '十二生肖图谱。由石贝壳向西读，左为北列，右为南列。',
              'Zodiac heads, from the shell westwards. North row on the left and south row on the right.',
            )
          : series
            ? t(
                '西面三景 · 乾隆图景、19 世纪旧照与 2021 年遗址的数字演绎',
                'Three views of the west front · Digital interpretations of the Qianlong engraving, 19th-century photographs and the ruins in 2021',
              )
            : caption(legend, style));
      image.hidden = false;
      if (choose && match < 0) pairAt(Math.max(0, pairOf(subject.chosen ?? '')));
      dialog.querySelector('.draft')?.remove();
      save.download = choose
        ? '001-Haiyantang-zodiac-' + style + '.png'
        : [
            '001-Haiyantang',
            series ? 'west' : legend.phase,
            legend.light,
            series ? seriesFlow : legend.water,
            !series && legend.partial ? 'layers' : '',
            style,
            series ? 'triptych' : paper ? 'folio' : 'view',
          ]
            .filter(Boolean)
            .join('-') + '.png';
      save.href = url;
      save.removeAttribute('aria-disabled');
      large.disabled = false;
      message.textContent = pixels + '  ·  PNG';
      dialog.classList.remove('printing');
    } catch (error) {
      if (job.aborted) return;
      dialog.classList.remove('printing');
      dialog.classList.add('press-error');
      dialog.querySelector('.draft')?.remove();
      image.hidden = true;
      message.textContent = t(
        '制图未完成，可重试或返回。',
        'Print unavailable. Retry or return to the court.',
      );
      console.warn('Print could not be prepared', error);
    }
  }

  function open(subjectView: Exposure, ink: Ink) {
    subject = subjectView;
    const gallery = !!subjectView.choose;
    style = gallery ? atlasStyle : ink !== 'colour' ? ink : leafStyle;
    dialog.className = gallery ? 'printing gallery' : 'printing';
    const title = gallery
      ? t('十二生肖图谱', 'Zodiac studies')
      : t('海晏堂 · 留影', 'Haiyantang · Prints');
    dialog.innerHTML = `<header>
      <button data-proof="exit" autofocus>${icon('back')}${t('返回', 'Back')}</button>
      <h2 id="proof-title" hidden>${title}</h2>
      <div class="editions" role="group" aria-label="${t('取景', 'Subject')}">
        <button data-proof="view">${t('当前取景', 'Your view')}</button>
        <button data-proof="series">${words(subjectView.legend.lang, seriesName)}</button>
      </div>
      ${
        gallery
          ? `<label class="portfolio">
        <span>${title}</span>
        <select aria-label="${t('选一件近观', 'Choose a head')}">
          <option value="">${t('选择近观', 'Inspect a head')}</option>
          ${pairs.map(([name]) => `<option value="${name}">${words(subjectView.legend.lang, animals[name]!)}</option>`).join('')}
        </select>
      </label>`
          : ''
      }
      <span role="status"></span>
    </header>
    <div class="easel" tabindex="0" role="region" aria-label="${t('图版预览', 'Print preview')}">
      ${
        gallery
          ? [0, 1]
              .map(
                (side) => `<button class="counterpart" data-side="${side}">
        <small></small><canvas aria-hidden="true"></canvas><strong></strong><span></span>
      </button>`,
              )
              .join('')
          : ''
      }
      <img hidden draggable="false" />
      <canvas class="draft" aria-hidden="true"></canvas>
      <div class="press-working"><span class="loader"></span></div>
      <button data-proof="retry">${t('重试', 'Retry')}</button>
    </div>
    <div class="bindery">
      <div class="inks" role="group" aria-label="${t('画风', 'Print style')}">${styles
        .map((k) => `<button data-method="${k}">${words(subjectView.legend.lang, methods[k])}</button>`)
        .join('')}</div>
      <div class="format">
        <button data-proof="rim">${icon('frame')}${t('装帧', 'Mount')}</button>
        <button data-proof="zoom" aria-label="${t('放大细看', 'Zoom in')}">${icon('lens')}<span>${t('细看', 'Zoom')}</span></button>
      </div>
      <a download="" aria-disabled="true">${icon('save')}${t('保存图版', 'Save PNG')}</a>
    </div>
    <div class="interpretation"></div>`;
    // Show the current frame immediately while preparing a separate,
    // higher-density exposure for paper and download.
    const draft = find<HTMLCanvasElement>('.draft');
    const scale = Math.min(1, 980 / Math.max(1, canvas.width, canvas.height));
    draft.width = Math.max(1, Math.round(canvas.width * scale));
    draft.height = Math.max(1, Math.round(canvas.height * scale));
    if (canvas.width && canvas.height)
      draft.getContext('2d')?.drawImage(canvas, 0, 0, draft.width, draft.height);
    dialog.showModal();
    void plate();
  }

  function inspect(name: string) {
    if (!subject?.choose || !pairs.some(([key]) => key === name)) return;
    const { choose } = subject;
    close();
    choose(name);
  }
  dialog.addEventListener(
    'change',
    (e) => {
      if (e.target instanceof HTMLSelectElement) inspect(e.target.value);
    },
    { signal },
  );

  // Touch keeps native kinetic scrolling. A mouse or pen can drag a print
  // without also triggering the image's click-to-fit action on release.
  dialog.addEventListener(
    'pointerdown',
    (e) => {
      dragged = false;
      if (
        !(e.target instanceof HTMLImageElement) ||
        e.pointerType === 'touch' ||
        e.button !== 0 ||
        !dialog.classList.contains('enlarged')
      )
        return;
      const stage = find('.easel');
      pan = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        left: stage.scrollLeft,
        top: stage.scrollTop,
      };
      e.target.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  dialog.addEventListener(
    'pointermove',
    (e) => {
      if (
        !pan &&
        subject?.choose &&
        e.pointerType === 'mouse' &&
        e.target instanceof HTMLImageElement &&
        !dialog.classList.contains('enlarged')
      ) {
        const b = e.target.getBoundingClientRect();
        const member = portraitAt((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
        if (member) pairAt(pairOf(member));
      }
      if (!pan || pan.id !== e.pointerId) return;
      const dx = pan.x - e.clientX,
        dy = pan.y - e.clientY;
      if (!dragged && Math.abs(dx) + Math.abs(dy) < 4) return;
      dragged = true;
      const stage = find('.easel');
      stage.scrollLeft = pan.left + dx;
      stage.scrollTop = pan.top + dy;
    },
    { signal },
  );
  dialog.addEventListener(
    'lostpointercapture',
    (e) => {
      if (pan?.id === e.pointerId) pan = undefined;
    },
    { signal },
  );
  dialog.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof Element)) return;
      const btn = e.target.closest('button');
      if (dragged && e.target instanceof HTMLImageElement) {
        dragged = false;
        return;
      }
      if (e.target instanceof HTMLImageElement && !dialog.classList.contains('printing')) {
        if (subject?.choose) {
          const b = e.target.getBoundingClientRect();
          const member = portraitAt((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
          if (member) return inspect(member);
        }
        return zoom(!dialog.classList.contains('enlarged'), e);
      }
      if (!btn) return;
      if (btn.dataset.member) return inspect(btn.dataset.member);
      const action = btn.dataset.proof;
      if (action === 'exit') return close();
      if (action === 'zoom') return zoom(!dialog.classList.contains('enlarged'));
      if (action === 'rim') paper = !paper;
      if (action === 'view' || action === 'series') {
        if (series === (action === 'series')) return;
        series = action === 'series';
      }
      const method = styles.find((x) => x === btn.dataset.method);
      if (method) {
        if (style === method) return;
        style = method;
      }
      void plate();
    },
    { signal },
  );
  dialog.addEventListener(
    'keydown',
    (e) => {
      if (
        subject?.choose &&
        match >= 0 &&
        !dialog.classList.contains('enlarged') &&
        e.target instanceof HTMLElement &&
        e.target.closest('.easel') &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        pairAt((match + (e.key === 'ArrowUp' ? 5 : 1)) % 6);
      }
      if (e.key === '+' || e.key === '=' || e.key === '-') {
        e.preventDefault();
        if (!dialog.classList.contains('printing')) zoom(e.key !== '-');
      }
    },
    { signal },
  );
  dialog.addEventListener(
    'cancel',
    (e) => {
      e.preventDefault();
      close();
    },
    { signal },
  );
  signal.addEventListener('abort', () => close(false), { once: true });
  return {
    open,
    close,
    info: () =>
      dialog.open
        ? {
            style,
            paper: !!subject?.choose || series || paper,
            series,
            ...(subject?.choose ? { gallery: true } : {}),
            ready:
              Boolean(file) &&
              !dialog.classList.contains('printing') &&
              !dialog.classList.contains('press-error'),
          }
        : null,
  };
}
