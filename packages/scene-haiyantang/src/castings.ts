import * as T from 'three';
import { animals } from './evidence.ts';
import first from './assets/heads-1.glb?url';
import second from './assets/heads-2.glb?url';
import third from './assets/heads-3.glb?url';

import study from './assets/dragon-study.glb?url';

const files = [first, second, third];
const other = 'dragon-study';
const order = Object.keys(animals);

// Open only on a request for close inspection. Each group is decoded once
// per studio visit. The alternative Dragon is only loaded on comparison.
// Leaving cancels pending requests and frees all retained groups.
export function castings(
  decode: (asset: string, signal: AbortSignal) => Promise<T.Group>,
  release: (group: T.Group) => void,
) {
  const abort = new AbortController();
  const groups = new Map<string, T.Group>();
  const waiting = new Map<string, Promise<void>>();
  const pieces = new Map<string, T.Object3D>();
  let selection = '';
  let state: 'court' | 'pending' | 'ready' | 'failed' = 'court';
  function request(name: string) {
    const file = name === other ? study : files[Math.floor(order.indexOf(name) / 4)]!;
    if (!file) throw Error('Unknown casting');
    if (groups.has(file)) return Promise.resolve();
    if (!waiting.has(file)) {
      const loading = decode(file, abort.signal)
        .then((group) => {
          if (abort.signal.aborted) {
            release(group);
            return;
          }
          groups.set(file, group);
          group.traverse((o) => {
            const key: string | undefined = o.userData.subject;
            if (key?.startsWith('zodiac.')) pieces.set(file === study ? other : key.slice(7), o);
          });
        })
        .finally(() => waiting.delete(file));
      waiting.set(file, loading);
    }
    return waiting.get(file)!;
  }
  async function plate(name: string, signal: AbortSignal) {
    signal.throwIfAborted();
    await request(name);
    signal.throwIfAborted();
    abort.signal.throwIfAborted();
    const piece = pieces.get(name);
    if (!piece) throw Error('Missing casting');
    return piece;
  }
  function select(
    animal: string,
    near: boolean,
    refresh: (piece?: T.Object3D) => void,
    alternate = false,
  ) {
    const name = alternate && animal === 'dragon' ? other : animal;
    selection = name;
    const found = pieces.get(name);
    if (!near || found) {
      state = found ? 'ready' : 'court';
      return found;
    }
    state = 'pending';
    const arrive = () => {
      if (abort.signal.aborted || name !== selection || state !== 'pending') return;
      const piece = pieces.get(name);
      state = piece ? 'ready' : 'failed';
      refresh(piece);
    };
    void request(name).then(arrive, arrive);
  }
  return {
    select,
    plate,
    state: () => state,
    dispose() {
      abort.abort();
      pieces.clear();
      for (const group of groups.values()) release(group);
      groups.clear();
    },
  };
}
