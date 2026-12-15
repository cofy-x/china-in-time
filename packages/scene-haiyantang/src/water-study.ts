import { words, type Language } from './evidence.ts';
import { icon } from './interface.ts';
import { details, detailView } from './water-views.ts';
import { clamp, type View } from './route.ts';
import type { createViewer } from './viewer.ts';
import './water-study.css';

type Viewer = ReturnType<typeof createViewer>;
const duration = 6;
const ordinal = (n: number) => String(n).padStart(2, '0');

export function waterStudy(
  dialog: HTMLDialogElement,
  canvas: HTMLCanvasElement,
  sound: (v: View | undefined) => void,
  restore: () => void,
  parent: AbortSignal,
) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
    dialog.querySelector<T>(selector)!;
  let dispose: ((resume: boolean) => void) | undefined;
  let motion: ((value: boolean) => void) | undefined;
  let inspect: (() => unknown) | undefined;

  function open(viewer: Viewer, lang: Language, reduced: boolean, initial: number) {
    if (dialog.open || parent.aborted) return;
    const life = new AbortController();
    const { signal } = life;
    const t = (zh: string, en: string) => (lang === 'zh' ? zh : en);
    const title = t('水法特写', 'Water in detail');
    const tap = t('点按画面移焦', 'Tap to focus');
    const restoreFocus = t('复位焦点', 'Reset focus');
    const hud = t('隐藏操作栏', 'Hide controls');
    const returnText = t('返回前庭', 'Back to the court');
    let index = initial;
    let shot = details[index]!;
    let seconds = 0;
    let playing = !reduced;
    let rate = 0.25;
    let dry = false;
    let last = 0;
    let drawTime = 0;
    let frame = 0;
    let dirty = true;
    let hidden = false;
    let distance = shot.distance;
    let target = distance;
    let previous = distance;
    let pull = 0;
    let moved = false;
    let point: { id: number; x: number; y: number } | undefined;
    let mark: Animation | undefined;
    let view = detailView(shot, canvas.clientWidth / Math.max(1, canvas.clientHeight));

    dialog.innerHTML = `
     <header>
       <button data-study="exit" aria-label="${returnText}">${icon('back')}<span>${t('前庭', 'Court')}</span></button>
       <h2 id="study-title">${title}<small>${t('艺术演绎', 'Interpretation')}</small></h2>
       <button data-study="toggle" aria-label="${hud}" title="${hud} · H">${icon('view')}</button>
     </header>
     <button class="study-field" aria-label="${tap} · ${t('用上下键调焦，回车复位', 'Use ↑ and ↓ to focus. Enter to reset')}" aria-describedby="study-caption"></button>
     <span class="focus-mark" aria-hidden="true"></span>
     <div class="study-tools">
       <span>${tap}</span>
       <button data-study="reset" hidden>${icon('reset')}${restoreFocus}</button>
     </div>
     <div class="study-strip">
       <div class="study-page">
         <nav aria-label="${t('选择特写', 'Choose a detail')}">
           <button data-study="prev" title="${t('上一幅', 'Previous detail')}" aria-label="${t('上一幅', 'Previous detail')}">${icon('back')}</button>
           <label><span></span><b></b>${icon('next')}
             <select aria-label="${t('选择特写', 'Choose a detail')}">
               ${details.map((d, i) => `<option value="${i}">${ordinal(i + 1)} · ${words(lang, d.title)}</option>`).join('')}
             </select>
           </label>
           <button data-study="next" title="${t('下一幅', 'Next detail')}" aria-label="${t('下一幅', 'Next detail')}">${icon('next')}</button>
         </nav>
         <p id="study-caption" aria-live="polite"></p>
       </div>
       <div class="study-clock">
         <button data-study="play" autofocus></button>
         <span class="study-time" aria-hidden="true"></span>
         <input aria-label="${t('水流时间', 'Playback position')}" type="range" min="0" max="${duration}" step=".01" value="0">
         <button data-study="speed"></button>
         <button data-study="water">${icon('water')}<span></span></button>
       </div>
     </div>`;
    const btn = (key: string) => get<HTMLButtonElement>('[data-study="' + key + '"]');
    const selector = get<HTMLSelectElement>('select');
    const scrub = get<HTMLInputElement>('input');
    const field = get<HTMLButtonElement>('.study-field');
    const indicator = get('.focus-mark');
    const readout = get('.study-time');
    const portraits = viewer.portraits(redraw);
    const stone = viewer.carvings(redraw);

    function tellTime() {
      const value = seconds.toFixed(2);
      readout.textContent = value + ' s';
      scrub.value = value;
      scrub.style.setProperty('--fill', String((seconds / duration) * 100) + '%');
      scrub.setAttribute('aria-valuetext', value + t(' 秒', ' seconds'));
    }
    function update() {
      const play = btn('play');
      const replay = seconds >= duration;
      play.innerHTML = icon(playing ? 'pause' : replay ? 'reset' : 'play');
      play.title = playing ? t('停格', 'Pause') : replay ? t('重播', 'Replay') : t('播放', 'Play');
      play.setAttribute('aria-label', play.title);
      const speed = btn('speed');
      speed.textContent = rate === 1 ? '1×' : '¼×';
      speed.title =
        rate === 1
          ? t('切换为四分之一速', 'Play at quarter speed')
          : t('切换为原速', 'Play at normal speed');
      speed.setAttribute('aria-label', speed.textContent + ' · ' + speed.title);
      const water = btn('water');
      water.title = dry
        ? t('恢复水流', 'Restore water')
        : t('收起水流，观察石雕', 'Hide water to see the carving');
      water.setAttribute('aria-label', water.title);
      water.querySelector('span')!.textContent = dry ? t('放水', 'Show jets') : t('收水', 'Hide jets');
      scrub.disabled = play.disabled = speed.disabled = dry;
      dialog.toggleAttribute('data-dry', dry);
      sound(playing && !dry && !document.hidden ? view : undefined);
    }
    function framing() {
      view = detailView(shot, canvas.clientWidth / Math.max(1, canvas.clientHeight));
      redraw();
    }
    function choose(n: number) {
      index = (n + details.length) % details.length;
      shot = details[index]!;
      dialog.dataset.detail = shot.id;
      portraits.select(shot.id === 'horse' ? 'horse' : undefined);
      stone.select(shot.stone);
      distance = target = previous = shot.distance;
      mark?.cancel();
      pull = last = 0;
      moved = false;
      hint();
      if (seconds >= duration) seconds = 0;
      selector.value = String(index);
      get('nav label span').textContent = ordinal(index + 1) + ' / ' + ordinal(details.length);
      get('nav b').textContent = words(lang, shot.title);
      get('#study-caption').textContent = words(lang, shot.caption);
      framing();
      tellTime();
      update();
    }
    function hint() {
      btn('reset').hidden = !moved;
      get('.study-tools span').hidden = moved;
    }
    function refocus(z: number, reset = false) {
      moved = !reset;
      previous = distance;
      target = reset ? shot.distance : clamp(z, 0.45, 70);
      pull = reduced ? 0 : performance.now();
      if (!pull) distance = target;
      hint();
      redraw();
    }
    function togglePlay() {
      if (dry) return;
      playing = !playing;
      if (playing && seconds >= duration) seconds = 0;
      last = 0;
      update();
      redraw();
    }
    function chrome() {
      hidden = !hidden;
      dialog.toggleAttribute('data-unframed', hidden);
      const toggle = btn('toggle');
      toggle.innerHTML = icon(hidden ? 'exit' : 'view');
      toggle.title = (hidden ? t('显示操作栏', 'Show controls') : hud) + ' · H';
      toggle.setAttribute('aria-label', toggle.title);
      if (hidden) toggle.focus({ preventScroll: true });
    }
    function schedule() {
      if (!frame && !document.hidden && !signal.aborted && dialog.open)
        frame = requestAnimationFrame(paint);
    }
    function redraw() {
      dirty = true;
      schedule();
    }
    function paint(now: number) {
      frame = 0;
      if (document.hidden || signal.aborted || !dialog.open) return;
      if (!dirty && now - drawTime < 1000 / 30 - 1) {
        schedule();
        return;
      }
      if (playing && last) {
        seconds = Math.min(duration, seconds + rate * clamp((now - last) / 1000, 0, 0.2));
        if (seconds >= duration) {
          playing = false;
          update();
        }
      }
      if (pull) {
        const u = clamp((now - pull) / 520, 0, 1);
        const f = u * u * (3 - 2 * u);
        distance = 1 / ((1 - f) / previous + f / target);
        if (u === 1) pull = 0;
      }
      tellTime();
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      viewer.resize(w, h);
      viewer.focus(distance, shot.aperture);
      viewer.draw(view, seconds, dry ? 'still' : 'horse');
      dirty = false;
      // Don't count a cold frame, resize or lens setup as playback.
      last = last ? now : performance.now();
      drawTime = now;
      if (playing || pull) schedule();
    }
    scrub.addEventListener(
      'input',
      () => {
        playing = false;
        seconds = scrub.valueAsNumber;
        last = 0;
        tellTime();
        update();
        redraw();
      },
      { signal },
    );
    selector.addEventListener('change', () => choose(Number(selector.value)), { signal });
    dialog.addEventListener(
      'click',
      (e) => {
        if (!(e.target instanceof Element)) return;
        const action = e.target.closest('button')?.dataset.study;
        if (action === 'exit') dispose?.(true);
        if (action === 'prev') choose(index - 1);
        if (action === 'next') choose(index + 1);
        if (action === 'reset' || (e.target === field && !e.detail)) refocus(shot.distance, true);
        if (action === 'play') togglePlay();
        if (action === 'toggle') chrome();
        if (action === 'speed') {
          rate = rate === 1 ? 0.25 : 1;
          last = 0;
          update();
        }
        if (action === 'water') {
          dry = !dry;
          playing = false;
          last = 0;
          update();
          redraw();
        }
      },
      { signal },
    );
    field.addEventListener(
      'pointerdown',
      (e) => {
        if (point || !e.isPrimary || e.button !== 0) return;
        field.setPointerCapture(e.pointerId);
        point = { id: e.pointerId, x: e.clientX, y: e.clientY };
      },
      { signal },
    );
    field.addEventListener(
      'pointerup',
      (e) => {
        if (point?.id !== e.pointerId) return;
        const dx = e.clientX - point.x,
          dy = e.clientY - point.y;
        point = undefined;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          choose(index + (dx < 0 ? 1 : -1));
          return;
        }
        if (Math.hypot(dx, dy) > 12 || dirty) return;
        const r = canvas.getBoundingClientRect();
        const u = (e.clientX - r.left) / r.width,
          v = (e.clientY - r.top) / r.height;
        const z = viewer.focusAt(u, v);
        if (z === undefined) {
          refocus(shot.distance, true);
          return;
        }
        refocus(z);
        mark?.cancel();
        indicator.style.left = u * 100 + '%';
        indicator.style.top = v * 100 + '%';
        mark = indicator.animate(
          reduced
            ? [{ opacity: 1 }, { opacity: 1 }]
            : [
                { opacity: 0, scale: '1.5' },
                { offset: 0.19, opacity: 1, scale: '1' },
                { offset: 0.67, opacity: 1 },
                { opacity: 0 },
              ],
          { duration: 900 },
        );
      },
      { signal },
    );
    field.addEventListener(
      'lostpointercapture',
      () => {
        point = undefined;
      },
      { signal },
    );
    dialog.addEventListener(
      'keydown',
      (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.target === selector) return;
        const arrow = e.code.startsWith('Arrow');
        if (e.target === scrub && arrow) return;
        if (e.code === 'ArrowLeft') choose(index - 1);
        else if (e.code === 'ArrowRight') choose(index + 1);
        else if (e.code === 'ArrowUp' || e.code === 'ArrowDown')
          refocus(target * (e.code === 'ArrowUp' ? 1.09 : 1 / 1.09));
        else if (e.code === 'Home' && e.target !== scrub) refocus(shot.distance, true);
        else if (e.code === 'KeyH') chrome();
        else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement && e.target !== field))
          togglePlay();
        else return;
        e.preventDefault();
      },
      { signal },
    );
    dialog.addEventListener(
      'cancel',
      (e) => {
        e.preventDefault();
        dispose?.(true);
      },
      { signal },
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        last = 0;
        if (document.hidden) {
          cancelAnimationFrame(frame);
          frame = 0;
        } else redraw();
        update();
      },
      { signal },
    );
    const size = new ResizeObserver(framing);
    size.observe(canvas);
    motion = (value) => {
      reduced = value;
      if (!value) return;
      playing = false;
      pull = last = 0;
      distance = target;
      update();
      redraw();
    };
    inspect = () => ({
      index,
      id: shot.id,
      casting: portraits.state(),
      carving: stone.state(),
      view,
      seconds,
      playing,
      rate,
      dry,
      distance,
      target,
      hidden,
    });
    dispose = (resume) => {
      life.abort();
      size.disconnect();
      cancelAnimationFrame(frame);
      mark?.cancel();
      dialog.close();
      dialog.replaceChildren();
      dialog.removeAttribute('data-detail');
      dialog.removeAttribute('data-unframed');
      dialog.removeAttribute('data-dry');
      portraits.dispose();
      stone.dispose();
      viewer.focus();
      motion = inspect = dispose = undefined;
      if (resume) restore();
    };
    dialog.showModal();
    choose(initial);
  }
  parent.addEventListener('abort', () => dispose?.(false), { once: true });
  return {
    open,
    close: () => dispose?.(false),
    motion: (v: boolean) => motion?.(v),
    info: () => inspect?.(),
  };
}
