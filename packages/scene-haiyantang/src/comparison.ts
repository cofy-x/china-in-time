import { periods, words, type Language } from './evidence.ts';
import { icon, fresh, type Layers } from './interface.ts';
import { sharedView, type Phase, type View } from './route.ts';
import type { Flow } from './fountains.ts';
import type { createViewer } from './viewer.ts';

type Shot = {
  viewer: ReturnType<typeof createViewer>;
  phase: Phase;
  view: View;
  clock: number;
  flow: Flow;
  layers: Layers;
};

// The caller's journey stays untouched. Both sides get one projection and a
// fixed water time. Moving the handle only changes the CSS clipping rectangle.
export function comparison(
  dialog: HTMLDialogElement,
  language: () => Language,
  resume: () => void,
  signal: AbortSignal,
) {
  const el = <T extends HTMLElement = HTMLElement>(q: string) => dialog.querySelector<T>(q)!;
  const picture = el<HTMLCanvasElement>('canvas');
  const slider = el<HTMLInputElement>('#divider');
  const selector = el<HTMLSelectElement>('#other');
  const notice = el('#aligning');
  const t = (zh: string, en: string) => (language() === 'zh' ? zh : en);
  const label = (phase: Phase) => words(language(), periods[phase]);
  let shot: Shot | undefined;
  let alternate: Phase = 'photo';
  let shifted = false;
  let job: AbortController | undefined;
  let size = '';
  let timer = 0;
  let status: 'loading' | 'failed' | 'ready' = 'loading';

  function reveal() {
    if (!shot) return;
    const x = slider.valueAsNumber;
    dialog.style.setProperty('--divider', x + '%');
    slider.setAttribute(
      'aria-valuetext',
      label(shot.phase) + ' ' + x + '%, ' + label(alternate) + ' ' + (100 - x) + '%',
    );
  }
  function translate() {
    if (!shot) return;
    const phases = Object.keys(periods) as Phase[];
    el('[data-action=return]').innerHTML = icon('back') + t('返回漫游', 'Back to the court');
    const lang = el('[data-action=translate]');
    lang.textContent = t('EN', '中');
    lang.lang = t('en', 'zh-CN');
    lang.setAttribute('aria-label', t('English', '切换到中文'));
    el('#compare-title').textContent = t('同机位对照', 'Shared viewpoint');
    el('.fixed').textContent = label(shot.phase);
    el('#drag').textContent = t('拖动分界线', 'Drag the divider');
    el('#alignment').textContent = shifted
      ? t(
          '暂用池西机位。两侧均为推演，原图视点有别。',
          'A temporary view from the west. Both reconstructions draw on images from different angles.',
        )
      : t('两侧均为推演，原图视点有别。', 'Both reconstructions draw on images from different angles.');
    slider.setAttribute('aria-label', t('左侧画面比例', 'Share of the view on the left'));
    selector.setAttribute('aria-label', t('右侧时期', 'Period on the right'));
    selector.innerHTML = phases
      .filter((k) => k !== shot!.phase)
      .map((k) => `<option value="${k}">${label(k)}</option>`)
      .join('');
    selector.value = alternate;
    dialog.dataset.capture = status;
    slider.disabled = status !== 'ready';
    el('#drag').hidden = slider.disabled;
    notice.hidden = status === 'ready';
    if (status === 'loading')
      notice.textContent = t('正在对齐', 'Aligning views') + ' · ' + label(alternate);
    if (status === 'failed')
      notice.innerHTML = `<p>${t('另一时期的画面载入失败。', 'The other period could not be loaded.')}</p><button data-action="recapture">${t('重试', 'Retry')}</button>`;
    if (dialog.open) {
      const focused = document.activeElement;
      const onReturn = focused === el('[data-action=return]');
      if (status === 'failed' && (onReturn || !dialog.contains(focused)))
        el('button[data-action=recapture]').focus();
      if (status === 'ready' && (onReturn || !dialog.contains(focused) || focused === dialog))
        slider.focus({ preventScroll: true });
      if (status === 'loading' && !dialog.contains(focused))
        el('[data-action=return]').focus({ preventScroll: true });
    }
    reveal();
  }

  async function capture() {
    if (!shot || !dialog.open) return;
    const { viewer, view, flow, clock } = shot;
    job?.abort();
    clearTimeout(timer);
    const active = (job = new AbortController());
    status = 'loading';
    translate();
    try {
      const { clientWidth: w, clientHeight: h } = dialog;
      size = w + 'x' + h;
      viewer.resize(w, h);
      viewer.draw(view, clock, flow);
      await viewer.compare(alternate, view, clock, flow, picture, active.signal);
      if (active.signal.aborted) return;
      status = 'ready';
    } catch (err) {
      if (active.signal.aborted) return;
      console.error(err);
      status = 'failed';
    }
    translate();
  }

  const observer = new ResizeObserver(() => {
    if (!dialog.open || size === dialog.clientWidth + 'x' + dialog.clientHeight) return;
    job?.abort();
    status = 'loading';
    translate();
    clearTimeout(timer);
    timer = window.setTimeout(capture, 170);
  });
  function open(value: Shot) {
    const view = sharedView(value.view);
    shifted = view !== value.view;
    shot = { ...value, view: { ...view } };
    alternate = value.phase === 'qing' ? 'photo' : 'qing';
    status = 'loading';
    slider.value = '50';
    translate();
    value.viewer.layers(fresh());
    dialog.showModal();
    observer.observe(dialog);
    void capture();
  }
  function close(restore = true) {
    if (!shot) return;
    observer.disconnect();
    clearTimeout(timer);
    job?.abort();
    picture.width = picture.height = 0;
    if (dialog.open) dialog.close();
    const prior = shot;
    shot = undefined;
    if (restore) {
      prior.viewer.layers(prior.layers);
      resume();
    }
  }
  slider.addEventListener('input', reveal, { signal });
  selector.addEventListener(
    'change',
    () => {
      alternate = selector.value as Phase;
      void capture();
    },
    { signal },
  );
  dialog.addEventListener(
    'cancel',
    (event) => {
      event.preventDefault();
      close();
    },
    { signal },
  );
  signal.addEventListener('abort', () => close(false), { once: true });
  return {
    open,
    close,
    translate,
    capture,
    info: () =>
      shot && { phase: alternate, shifted, status, view: { ...shot.view }, split: slider.valueAsNumber },
  };
}
