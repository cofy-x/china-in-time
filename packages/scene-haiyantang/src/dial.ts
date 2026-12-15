import { animals, words, type Language } from './evidence.ts';
import { icon } from './interface.ts';
import { dialView, hours } from './dial-views.ts';
import { dialFace } from './dial-face.ts';
import { clamp, type View } from './route.ts';
import type { DialState } from './fountains.ts';
import type { createViewer } from './viewer.ts';
import './dial.css';

const noon = 12;
const period = 4.8;

export function waterDial(
  dialog: HTMLDialogElement,
  canvas: HTMLCanvasElement,
  sound: (view: View | undefined, mode: DialState) => void,
  restore: () => void,
  parent: AbortSignal,
) {
  let dispose: ((resume: boolean) => void) | undefined;
  let motion: ((value: boolean) => void) | undefined;
  let inspect: (() => unknown) | undefined;
  function open(
    viewer: ReturnType<typeof createViewer>,
    lang: Language,
    reduced: boolean,
    initial: string,
  ) {
    if (dialog.open || parent.aborted) return;
    const life = new AbortController();
    const { signal } = life;
    const get = <T extends HTMLElement = HTMLElement>(q: string) => dialog.querySelector<T>(q)!;
    const t = (zh: string, en: string) => (lang === 'zh' ? zh : en);
    const button = (key: string) => get<HTMLButtonElement>('[data-dial="' + key + '"]');
    const part = (i: number) => get<HTMLButtonElement>('[data-hour="' + i + '"]');
    const hide = t('隐藏操作栏', 'Hide controls');
    const help = t(
      '左右拖动画面环看。按左右键换时辰，上下键环看。',
      'Drag across the view to orbit. Use ← and → for hours, ↑ and ↓ to orbit.',
    );
    const notes = t('读图', 'Notes');
    const viewTitle = t('十二时辰', 'Hours of the fountain');
    dialog.dataset.dial = '';
    dialog.innerHTML = `
     <header>
       <button data-study="exit" data-dial="exit" aria-label="${t('返回前庭', 'Back to the court')}">${icon('back')}<span>${t('前庭', 'Court')}</span></button>
       <h2 id="study-title">${viewTitle}<small>${t('报时设想', 'A conjecture')}</small></h2>
       <button data-study="toggle" data-dial="toggle" aria-label="${hide}" title="${hide} · H">${icon('view')}</button>
     </header>
     <div class="dial-layout">
       <button class="dial-pane" aria-label="${help}" title="${help}"></button>
       <div class="dial-caption" aria-live="polite" aria-atomic="true">
          <strong></strong><div><span></span><small></small></div>
       </div>
       <div class="horary-face" role="group" aria-label="${t('拨动时辰，按圆心看正午齐喷', 'Select an hour or press the centre for noon')}">${dialFace(lang)}</div>
       <div class="dial-keys">
         <button data-dial="play"></button>
         <button data-dial="wide"></button>
         <button data-dial="sequence">${icon('reset')}${t('轮看', 'Cycle')}</button>
         <button data-dial="notes" aria-controls="dial-notes" aria-expanded="false">${icon('book')}${notes}</button>
       </div>
     </div>
     <section hidden id="dial-notes" aria-labelledby="dial-heading" tabindex="0">
       <button data-dial="dismiss" aria-label="${t('收起读图', 'Close notes')}">${icon('close')}</button>
       <h3 id="dial-heading">${t('午时与正午', 'Noon and the hour of the Horse')}</h3>
       <p>${t('午时跨过今天的十一点至十三点。点「午」只看南列第四尊马首，按圆心「正午」看十二首同出。左右拨盘换时辰，拖动画面环看。', 'The hour of the Horse spans 11 am to 1 pm. Choose 午 for the Horse alone, or the centre for all twelve at noon. Drag the dial to change hours. Drag the view to look around.')}</p>
       <p>${t('铜版画上，马首前的水弧叠在喷台的花叶间。郭黛姮将正午齐喷读作十二股水聚向承杯。时盘也让单首试投杯中。回到前庭可看另一种推演，水束落进大池，喷台另起高泉。', 'A curve by the Horse overlaps the flowers on the central fountain in the engraving. Guo Daiheng describes all twelve jets converging on the bowl at noon. We also aim each individual jet there. Return to the court to see another reading, with the jets falling into the pool and a plume rising from the centre.')}</p>
       <p>${t('时辰按今时作比。报时说仍有争议，日常是否按时供水难以证实。时盘和轮看速度均为本作设计，光景沿用前庭的选择。', 'The times are modern equivalents. Scheduled operation has yet to be established. The dial and the pace of the cycle are our own design. Lighting follows your choice in the court.')}</p>
       <small>${t('考据手记 · 水法与报时', 'Evidence notes · Fountains and timekeeping')}<br>S009 · S058 · S065 · S066</small>
     </section>`;
    const face = get('.horary-face'),
      pane = get('.dial-pane'),
      panel = get('#dial-notes');
    const portraits = viewer.portraits(redraw);
    const stone = viewer.carvings(redraw);
    let index = hours.findIndex((h) => h.animal === initial);
    if (index < 0) index = 6;
    let wide = false,
      hidden = false,
      playing = !reduced,
      sequence = false;
    let singleWide = false;
    let turn = 0,
      seconds = 1.25,
      dwell = 0,
      last = 0,
      frame = 0,
      drawn = 0,
      dirty = true;
    let mode: DialState;
    let camera: ReturnType<typeof dialView>;
    let pointer:
      | { id: number; x: number; y: number; angle: number; drag: boolean; ring: boolean }
      | undefined;
    function framing() {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const r = hidden ? { x: 0, y: 0, width: w, height: h } : pane.getBoundingClientRect();
      camera = dialView(index, wide, w, h, r, turn);
      redraw();
    }
    function listen() {
      sound(playing && panel.hidden && !document.hidden ? camera?.view : undefined, mode);
    }
    function update() {
      const run = button('play');
      run.innerHTML = icon(playing ? 'pause' : 'play');
      run.title = playing ? t('停格', 'Pause water') : t('播放', 'Play water');
      run.setAttribute('aria-label', run.title);
      button('wide').innerHTML = wide
        ? icon('lens') + t('近看', 'Detail')
        : icon('frame') + t('全池', 'Pool');
      button('wide').title = wide
        ? t('近看出水', 'See the water up close')
        : t('全池水路', 'See the whole pool');
      button('sequence').setAttribute('aria-pressed', String(sequence));
      button('sequence').title = t('依时辰轮看十二首和正午齐喷', 'Cycle through the hours and noon');
      dialog.toggleAttribute('data-noon', index === noon);
      dialog.toggleAttribute('data-wide', wide);
      listen();
    }
    function select(i: number, auto = false) {
      const focused = document.activeElement?.hasAttribute('data-hour');
      if (!auto) sequence = false;
      if (i !== index) {
        turn = 0;
        if (i === noon) wide = true;
        else if (index === noon) wide = singleWide;
      }
      index = i;
      dwell = last = 0;
      const hour = hours[i];
      mode = hour ? `dial.${hour.animal}` : 'noon';
      study();
      for (let k = 0; k <= noon; k++) {
        const b = part(k);
        b.setAttribute('aria-pressed', String(i === k));
        b.tabIndex = i === k || (k === noon && i !== noon) || (i === noon && k === 6) ? 0 : -1;
      }
      if (focused && !auto) part(i).focus({ preventScroll: true });
      if (hour) {
        const p = get('.horary-pointer');
        const current = parseFloat(p.style.rotate) || 0;
        p.style.rotate = 30 * i + 360 * Math.round((current - 30 * i) / 360) + 'deg';
      }
      get('.dial-caption strong').textContent = hour
        ? (lang === 'zh' ? hour.branch : '') + words(lang, animals[hour.animal]!)
        : t('正午', 'Noon');
      get('.dial-caption span').textContent = hour ? hour.time : '12:00';
      const position = Math.floor(i / 2);
      get('.dial-caption small').textContent = hour
        ? t(
            (i % 2 ? '北列' : '南列') + ' · 第' + '一二三四五六'[position] + '座',
            (i % 2 ? 'North' : 'South') + ' row · ' + (position + 1) + ' of 6',
          )
        : t('十二齐喷', 'All twelve');
      framing();
      update();
    }
    function step(sign: number) {
      const n = index === noon ? 6 : index;
      select((n + sign + 12) % 12);
    }
    function unframe() {
      hidden = !hidden;
      dialog.toggleAttribute('data-unframed', hidden);
      const b = button('toggle');
      b.title = (hidden ? t('显示操作栏', 'Show controls') : hide) + ' · H';
      b.setAttribute('aria-label', b.title);
      b.innerHTML = icon(hidden ? 'exit' : 'view');
      if (hidden) b.focus({ preventScroll: true });
      framing();
    }
    function note(show: boolean) {
      panel.hidden = !show;
      button('notes').setAttribute('aria-expanded', String(show));
      get('.dial-layout').inert = show;
      get('header').inert = show;
      (show ? panel : button('notes')).focus({ preventScroll: true });
      last = 0;
      listen();
      redraw();
    }
    function play() {
      playing = !playing;
      if (!playing) sequence = false;
      last = 0;
      update();
      redraw();
    }
    function schedule() {
      if (!frame && dialog.open && !signal.aborted && !document.hidden)
        frame = requestAnimationFrame(paint);
    }
    function redraw() {
      dirty = true;
      schedule();
    }
    function paint(now: number) {
      frame = 0;
      if (signal.aborted || !dialog.open || document.hidden || !camera) return;
      if (!dirty && now - drawn < 1000 / 30 - 1) {
        schedule();
        return;
      }
      if (playing && panel.hidden && last) {
        const dt = (now - last) / 1000;
        seconds += clamp(dt, 0, 0.2);
        if (sequence) {
          dwell += clamp(dt, 0, 0.8);
          if (dwell >= period) select(index === 6 ? noon : index === noon ? 7 : (index + 1) % 12, true);
        }
      }
      const { view, distance, aperture, sx, sy } = camera;
      viewer.resize(canvas.clientWidth, canvas.clientHeight);
      viewer.focus(distance, aperture, sx, sy);
      viewer.draw(view, seconds, mode);
      drawn = now;
      dirty = false;
      last = last ? now : performance.now();
      if (playing && panel.hidden) schedule();
    }

    function study() {
      portraits.select(wide ? undefined : hours[index]?.animal);
      stone.select(!wide && index === noon ? 'water.basin' : '');
    }
    function changePlan() {
      wide = !wide;
      if (index !== noon) singleWide = wide;
      turn = 0;
      study();
      framing();
      update();
    }
    function point(e: PointerEvent) {
      const r = face.getBoundingClientRect();
      const x = e.clientX - r.x - r.width / 2,
        y = e.clientY - r.y - r.height / 2;
      if (Math.hypot(x, y) < r.width * 0.21) return;
      const i = (Math.round((Math.atan2(x, -y) * 6) / Math.PI) + 12) % 12;
      if (i !== index) select(i);
    }
    for (const target of [face, pane]) {
      target.addEventListener(
        'pointerdown',
        (e) => {
          if (!e.isPrimary || e.button || pointer) return;
          pointer = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            angle: turn,
            drag: false,
            ring: target === face,
          };
        },
        { signal },
      );
      target.addEventListener(
        'pointermove',
        (e) => {
          if (e.pointerId !== pointer?.id) return;
          const dx = e.clientX - pointer.x;
          if (!pointer.drag && Math.hypot(dx, e.clientY - pointer.y) < 5) return;
          target.setPointerCapture(e.pointerId);
          pointer.drag = true;
          if (pointer.ring) point(e);
          else {
            const lim = wide ? 36 : index === noon ? 39 : 29;
            turn = clamp(pointer.angle + (72 * dx) / pane.clientWidth, -lim, lim);
            framing();
            if (playing) sound(camera.view, mode);
          }
        },
        { signal },
      );
    }
    const clear = (e: PointerEvent) => {
      if (e.pointerId !== pointer?.id) return;
      if (e.type === 'pointerup' && !pointer.drag && e.target === face) point(e);
      pointer = undefined;
    };
    for (const type of ['pointerup', 'pointercancel'] as const)
      window.addEventListener(type, clear, { signal });
    dialog.addEventListener(
      'click',
      (e) => {
        if (!(e.target instanceof Element)) return;
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.hour !== undefined) {
          select(Number(b.dataset.hour));
          return;
        }
        switch (b.dataset.dial) {
          case 'exit':
            dispose?.(true);
            break;
          case 'toggle':
            unframe();
            break;
          case 'play':
            play();
            break;
          case 'wide':
            changePlan();
            break;
          case 'notes':
            note(true);
            break;
          case 'dismiss':
            note(false);
            break;
          case 'sequence':
            sequence = !sequence;
            if (sequence) playing = true;
            dwell = last = 0;
            update();
            redraw();
            break;
        }
      },
      { signal },
    );
    pane.addEventListener(
      'dblclick',
      () => {
        turn = 0;
        framing();
        listen();
      },
      { signal },
    );
    dialog.addEventListener(
      'keydown',
      (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || !panel.hidden) return;
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') step(e.code === 'ArrowLeft' ? -1 : 1);
        else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
          turn = clamp(turn + (e.code === 'ArrowDown' ? -4 : 4), -29, 29);
          framing();
          listen();
        } else if (e.code === 'Home') select(0);
        else if (e.code === 'End') select(11);
        else if (e.code === 'KeyN') select(noon);
        else if (e.code === 'KeyH') unframe();
        else if (e.code === 'KeyV') changePlan();
        else if (e.code === 'Space' && e.target === pane) play();
        else return;
        e.preventDefault();
      },
      { signal },
    );
    dialog.addEventListener(
      'cancel',
      (e) => {
        e.preventDefault();
        if (!panel.hidden) note(false);
        else dispose?.(true);
      },
      { signal },
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        last = 0;
        pointer = undefined;
        if (document.hidden) {
          cancelAnimationFrame(frame);
          frame = 0;
        } else redraw();
        listen();
      },
      { signal },
    );
    const observer = new ResizeObserver(framing);
    motion = (reduced) => {
      if (reduced && playing) play();
    };
    inspect = () => ({
      index,
      mode,
      wide,
      seconds,
      playing,
      sequence,
      turn,
      hidden,
      camera,
      casting: portraits.state(),
      carving: stone.state(),
    });
    dispose = (resume) => {
      life.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      dialog.close();
      dialog.replaceChildren();
      for (const key of ['dial', 'unframed', 'wide', 'noon']) dialog.removeAttribute('data-' + key);
      portraits.dispose();
      stone.dispose();
      viewer.focus();
      dispose = motion = inspect = undefined;
      if (resume) restore();
    };
    dialog.showModal();
    select(index);
    part(index).focus({ preventScroll: true });
    observer.observe(canvas);
    observer.observe(pane);
  }
  parent.addEventListener('abort', () => dispose?.(false), { once: true });
  return {
    open,
    close: () => dispose?.(false),
    motion: (v: boolean) => motion?.(v),
    info: () => inspect?.(),
  };
}
