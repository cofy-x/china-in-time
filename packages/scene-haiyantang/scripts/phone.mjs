// Package a separate local test surface. The gallery and portal stay untouched.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectTour, tourStats } from './timing.mjs';

function phone(collect, summary) {
  const url = new URL(location.href);
  const file = url.protocol === 'file:';
  const params = new URLSearchParams(file ? url.hash.slice(1) : url.search);
  const en = params.get('lang') === 'en';
  const high = params.get('quality') === 'high';
  const t = (zh, english) => (en ? english : zh);
  function prepare(full, english) {
    const q = new URLSearchParams({
      inspect: '',
      quality: full ? 'high' : 'low',
      lang: english ? 'en' : 'zh',
    });
    if (file) url.hash = q.toString();
    else url.search = q.toString();
    history.replaceState(null, '', url);
  }
  prepare(high, en);
  const board = document.querySelector('#device-check');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const quality = (full) => (full ? t('常规画质', 'Standard') : t('低画质', 'Low'));
  const el = (tag, text) => {
    const e = document.createElement(tag);
    e.textContent = text;
    board.append(e);
    return e;
  };
  function button(text, action) {
    const control = el('button', text);
    control.addEventListener('click', action);
    return control;
  }
  function restart(full, english = en) {
    prepare(full, english);
    location.reload();
  }
  function show(title) {
    board.replaceChildren();
    el('small', '001　/　' + quality(high));
    el('h2', title);
    if (!board.open) board.showModal();
  }
  function options() {
    button(t('切至', 'Switch to ') + quality(!high), () => restart(!high));
    button(t('关闭', 'Close'), () => board.close());
  }
  function stopped(message) {
    show(t('本次未计分', 'No result'));
    el('p', message);
    button(t('重试', 'Retry'), () => restart(high));
    options();
  }
  async function run() {
    const initial = window.haiyantang();
    if (motion.matches || initial.reduced) return;
    const start = [innerWidth, innerHeight, devicePixelRatio];
    let interrupted = false;
    const events = new AbortController();
    const interrupt = () => {
      interrupted = true;
    };
    for (const event of ['resize', 'pointerdown', 'keydown', 'blur', 'wheel']) {
      window.addEventListener(event, interrupt, { signal: events.signal });
    }
    document.addEventListener('visibilitychange', interrupt, { signal: events.signal });
    board.close();
    try {
      const sample = await collect(() => interrupted);
      const end = window.haiyantang();
      if (
        interrupted ||
        end.phase !== 'qing' ||
        end.state !== 'idle' ||
        end.low !== initial.low ||
        end.reduced
      )
        throw Error('changed');
      const tour = summary(sample);
      const { median, p95, count } = tour.walking;
      const still = initial.stats.width + '×' + initial.stats.height;
      show(t('六站完成', 'All six stops complete'));
      el('strong', median + ' ms　/　' + p95 + ' ms');
      el(
        'p',
        t('连续行走中位数与 P95', 'Walking median and P95') + ' · ' + count + t(' 个样本', ' samples'),
      );
      el(
        'p',
        t('停步 ', 'At rest ') + still + t('　移动 ', '　In motion ') + tour.movingSizes.join(' / '),
      );
      el(
        'p',
        t(
          '先保存数据，再换画质。另记机型、系统和浏览器。',
          'Save your data before switching. Note the phone, OS and browser separately.',
        ),
      );
      const data = el('textarea', '');
      data.readOnly = true;
      data.setAttribute('aria-label', t('可复制的测试结果', 'Results to copy'));
      data.value = JSON.stringify(
        {
          dateUTC: new Date().toISOString().slice(0, 10),
          viewport: start.slice(0, 2),
          dpr: start[2],
          quality: high ? 'high' : 'low',
          softwareDetected: initial.software,
          still,
          unit: 'ms',
          tour,
        },
        null,
        2,
      );
      data.addEventListener('click', () => data.select());
      options();
      button(t('重测', 'Run again'), () => restart(high));
    } catch {
      if (window.haiyantang?.()?.state === 'tour') document.querySelector('#tour').click();
      stopped(
        t(
          '请固定方向，不切出页面，不打断六站导览。',
          'Keep the page visible, stay in one orientation and let the tour finish.',
        ),
      );
    } finally {
      events.abort();
    }
  }
  show(t('六站行走复核', 'Six-stop walking test'));
  el(
    'p',
    t(
      '约两分钟。固定屏幕方向，保持页面可见，途中不点按。可暂停退出。结果仅在本机显示。',
      'Allow about two minutes. Stay on the page in one orientation. Pause to cancel. Results stay on this device.',
    ),
  );
  const start = button(t('载入中…', 'Loading…'), run);
  start.disabled = true;
  options();
  button(t('English', '中文'), () => restart(high, !en));
  const before = performance.now();
  function ready() {
    if (!board.open) return;
    const root = document.querySelector('#experience');
    const state = window.haiyantang?.();
    if (
      ['unsupported', 'failed', 'lost'].includes(root.dataset.status) ||
      performance.now() - before > 60000
    ) {
      stopped(t('三维场景或步行模型未能就绪。', 'The scene or walking mesh could not load.'));
      return;
    }
    if (!state?.stats?.drawCount || ((state.software || state.low) && state.stats.walk === undefined)) {
      requestAnimationFrame(ready);
      return;
    }
    const reason = el(
      'p',
      t(
        '设备启用了减少动态效果。保留此偏好时只作静态观察。',
        'Reduced motion is enabled. Only stationary views are available for this test.',
      ),
    );
    function syncMotion() {
      reason.hidden = !motion.matches;
      start.hidden = start.disabled = motion.matches;
    }
    start.textContent = t('开始测量', 'Start test');
    syncMotion();
    motion.addEventListener('change', syncMotion);
    board.addEventListener('close', () => motion.removeEventListener('change', syncMotion), {
      once: true,
    });
  }
  requestAnimationFrame(ready);
}

const panel = `
<style>
#device-check{box-sizing:border-box;color:#f7f2de;background:#122f2e;border:1px solid #a08c62;border-radius:18px;width:min(410px,94vw);max-height:88dvh;margin:auto;padding:clamp(16px,4vw,28px);font:15px/1.6 system-ui;overflow:auto}
#device-check::backdrop{background:#04191783}
#device-check small,#device-check strong{color:#e8cd94}
#device-check h2{margin:7px 0;font:600 24px/1.3 serif}
#device-check p{margin:8px 0 12px;color:#e3e4dd}
#device-check button{display:inline-block;position:static;background:#22413d;border:1px solid #526961;border-radius:24px;padding:0 14px;height:44px;font:inherit;margin:4px 6px 0 0;color:inherit}
#device-check button:first-of-type{background:#f2e9d4;color:#112e2e}
#device-check [hidden]{display:none}
#device-check textarea{display:block;box-sizing:border-box;width:100%;padding:8px;min-height:88px;border:1px solid #526961;background:#0a2221;color:inherit;font:13px/1.45 monospace}
</style>
<dialog id="device-check" aria-label="六站复核 · Six-stop test"></dialog>
<script>(${phone})(${collectTour},${tourStats});</script>`;
const folder = resolve(import.meta.dirname, '../dist');
const path = resolve(folder, '001-Haiyantang-Test.html');
const page = readFileSync(resolve(folder, '001-Haiyantang.html'), 'utf8');
writeFileSync(
  path,
  page.replace('</body>', () => panel + '</body>'),
);
console.log(path);
