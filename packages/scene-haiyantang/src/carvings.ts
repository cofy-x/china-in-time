import type * as T from 'three';
import source from './assets/carvings.glb?url';

// Exchange an entire labelled group, including the supports. Mount exactly
// one version while the study is open. The high and low bodies have the
// same outlet, in the coordinate system of the walkthrough.
export function carvingStudy(
  court: T.Group,
  load: (url: string, signal: AbortSignal) => Promise<T.Group>,
  release: (mesh: T.Group) => void,
  invalidate: () => void,
  redraw: () => void,
) {
  const life = new AbortController();
  const hidden: T.Object3D[] = [];
  let group: T.Group | undefined;
  let wanted = '',
    mounted = '';
  let state: 'court' | 'pending' | 'ready' | 'failed' = 'court';
  function hide() {
    if (!mounted) return;
    group?.removeFromParent();
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
    mounted = '';
    invalidate();
  }
  function show() {
    if (!wanted || !group || mounted === wanted) return;
    const high = group.children.find((o) => o.userData.subject === wanted);
    const base = court.children.find((o) => o.userData.subject === wanted);
    if (!high || !base || !base.visible) {
      state = 'failed';
      return;
    }
    for (const child of group.children) child.visible = child === high;
    base.visible = false;
    hidden.push(base);
    court.add(group);
    mounted = wanted;
    state = 'ready';
    invalidate();
  }
  function select(key = '') {
    if (key === wanted) return;
    wanted = key;
    hide();
    if (!key) return;
    if (group) {
      show();
      return;
    }
    if (state === 'pending') return;
    state = 'pending';
    void load(source, life.signal).then(
      (scene) => {
        if (life.signal.aborted) {
          release(scene);
          return;
        }
        group = scene;
        state = 'court';
        show();
        if (mounted) redraw();
      },
      () => {
        state = 'failed';
      },
    );
  }
  return {
    select,
    state: () => (wanted ? state : undefined),
    dispose() {
      life.abort();
      hide();
      if (group) release(group);
      group = undefined;
    },
  };
}
