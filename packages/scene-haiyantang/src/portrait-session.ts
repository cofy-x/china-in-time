import * as T from 'three';
import { castings } from './castings.ts';
import { copper } from './copper.ts';
import type { Animal } from './fountains.ts';

// The original collar and the outlet share a coordinate frame in the walk
// and the cabinet. Only the metal parts are exchanged for a close-up.
// A pending or failed fetch always leaves the court version on screen.
export function portraitSession(
  hall: T.Group,
  field: T.Texture,
  exterior: number,
  decode: (asset: string, signal: AbortSignal) => Promise<T.Group>,
  release: (group: T.Group) => void,
  invalidate: () => void,
  redraw: () => void,
) {
  const surface = copper(field, exterior);
  const set = castings(async (asset, signal) => {
    const group = await decode(asset, signal);
    if (!signal.aborted) surface.dress(group);
    return group;
  }, release);
  const hidden: T.Mesh[] = [];
  let current: Animal | undefined;
  let mounted: T.Object3D | undefined;
  function clear() {
    if (!mounted) return;
    mounted.removeFromParent();
    mounted = undefined;
    for (const mesh of hidden) mesh.visible = true;
    hidden.length = 0;
    surface.mount(undefined, '');
    invalidate();
  }
  function select(name?: Animal) {
    if (current === name) return;
    clear();
    current = name;
    if (!name) return;
    function mount(source: T.Object3D) {
      if (current !== name || mounted) return;
      const original = hall.children.find((o) => o.userData.subject === 'zodiac.' + name);
      if (!original) return;
      original.traverse((o) => {
        if (o.visible && o instanceof T.Mesh && /^(bronze|dark)/.test(o.material.name)) {
          hidden.push(o);
          o.visible = false;
        }
      });
      mounted = source.clone();
      hall.add(mounted);
      surface.mount(mounted, name!);
      invalidate();
    }
    const cached = set.select(name, true, (piece) => {
      if (piece && name === current) {
        mount(piece);
        redraw();
      }
    });
    if (cached) mount(cached);
  }
  return {
    select,
    state: () => current && (mounted ? 'ready' : set.state()),
    dispose() {
      clear();
      current = undefined;
      set.dispose();
      surface.dispose();
    },
  };
}
