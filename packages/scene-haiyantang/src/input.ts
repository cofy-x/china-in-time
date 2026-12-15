import { clamp, radians, verticalField } from './route.ts';
import type { Axes } from './journey.ts';

export type Controls = {
  enabled: () => boolean;
  fov: () => number;
  look: (yaw: number, pitch: number, zoom?: number) => void;
  pick: (x: number, y: number) => void;
  shortcut: (code: string) => boolean;
  interrupt: () => void;
  wake: () => void;
};

const directions = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
]);
const dragDistance = 6; // CSS pixels, common boundary for looking and picking

export function input(
  canvas: HTMLCanvasElement,
  stick: HTMLElement,
  actions: Controls,
  signal: AbortSignal,
) {
  const keys = new Set<string>();
  const pointers = new Map<number, { x: number; y: number }>();
  let tracking: number | undefined;
  let strafe = 0,
    walk = 0;
  let moved = 0;
  let pinch = 0;

  function centre() {
    tracking = undefined;
    strafe = walk = 0;
    stick.style.setProperty('--dx', '0px');
    stick.style.setProperty('--dy', '0px');
  }
  function clear() {
    keys.clear();
    pointers.clear();
    pinch = 0;
    centre();
  }
  function axes(): Axes {
    const key = (code: string) => (keys.has(code) ? 1 : 0);
    return {
      walk: walk + key('KeyW') + key('ArrowUp') - key('KeyS') - key('ArrowDown'),
      strafe: strafe + key('KeyD') - key('KeyA'),
      turn: key('ArrowRight') - key('ArrowLeft'),
      tilt: key('PageUp') - key('PageDown'),
    };
  }

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || !actions.enabled()) return;
      if (e.target instanceof HTMLElement) {
        // Keep arrows, Home, End and PageUp/Down native on the lamp while
        // retaining the studio's shortcuts after a keyboard light adjustment.
        if (e.target.closest('input,select,textarea,[contenteditable]')) {
          if (
            e.target.id === 'glance' &&
            !e.repeat &&
            ['KeyP', 'KeyH', 'KeyE', 'KeyB', 'Escape'].includes(e.code) &&
            actions.shortcut(e.code)
          )
            e.preventDefault();
          return;
        }
        if (e.code === 'Space' && e.target.closest('button,a')) return;
      }
      if (directions.has(e.code)) {
        keys.add(e.code);
        actions.wake();
        e.preventDefault();
      } else if (!e.repeat && actions.shortcut(e.code)) e.preventDefault();
    },
    { signal },
  );
  window.addEventListener('keyup', (e) => keys.delete(e.code), { signal });
  function interrupt() {
    clear();
    actions.interrupt();
  }
  window.addEventListener('blur', interrupt, { signal });
  document.addEventListener('visibilitychange', interrupt, { signal });

  function spread() {
    const [a, b] = pointers.values();
    return a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || !actions.enabled()) return;
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      pinch = spread();
      moved = pointers.size > 1 ? dragDistance : 0;
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const last = pointers.get(e.pointerId);
      if (!last || !actions.enabled()) return;
      const dx = e.clientX - last.x,
        dy = e.clientY - last.y;
      last.x = e.clientX;
      last.y = e.clientY;
      moved += Math.hypot(dx, dy);
      if (pointers.size === 1) {
        const rate =
          (verticalField(actions.fov(), canvas.clientWidth / canvas.clientHeight) * radians) /
          canvas.clientHeight;
        if (moved >= dragDistance) actions.look(-dx * rate, dy * rate);
      } else {
        const next = spread();
        if (pinch > 5 && next > 5) actions.look(0, 0, pinch / next);
        pinch = next;
      }
    },
    { signal },
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!pointers.delete(e.pointerId)) return;
      if (moved < dragDistance && actions.enabled()) {
        const r = canvas.getBoundingClientRect();
        actions.pick((e.clientX - r.x) / r.width, (e.clientY - r.y) / r.height);
      }
    },
    { signal },
  );
  // A touch pick opens the notes on pointerup. Suppress the compatibility
  // click so it cannot activate a link or button in the new dialog.
  canvas.addEventListener(
    'touchend',
    (e) => {
      if (e.cancelable) e.preventDefault();
    },
    { passive: false, signal },
  );
  canvas.addEventListener('lostpointercapture', (e) => pointers.delete(e.pointerId), { signal });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!actions.enabled() || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 200 : 1);
      actions.look(0, 0, Math.exp(clamp(dy * 0.0017, -0.4, 0.4)));
    },
    { passive: false, signal },
  );

  function drag(e: PointerEvent) {
    if (tracking !== e.pointerId) return;
    const rect = stick.getBoundingClientRect();
    const x = e.clientX - rect.x - rect.width / 2,
      y = e.clientY - rect.y - rect.height / 2;
    const radius = rect.width * 0.34,
      scale = Math.max(radius, Math.hypot(x, y));
    strafe = x / scale;
    walk = -y / scale;
    stick.style.setProperty('--dx', strafe * radius + 'px');
    stick.style.setProperty('--dy', -walk * radius + 'px');
    actions.wake();
  }
  stick.addEventListener(
    'pointerdown',
    (e) => {
      if (!actions.enabled() || tracking !== undefined || e.button !== 0) return;
      tracking = e.pointerId;
      stick.setPointerCapture(tracking);
      drag(e);
    },
    { signal },
  );
  stick.addEventListener('pointermove', drag, { signal });
  stick.addEventListener(
    'lostpointercapture',
    (e) => {
      if (e.pointerId === tracking) centre();
    },
    { signal },
  );
  return { axes, clear };
}
