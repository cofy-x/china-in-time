import { type Group, Mesh } from 'three';

// A travel GLB supplements the objects already loaded for the still court.
// Share paving to keep the joints steady. The present-day ground is a
// separate, denser survey hypothesis with very different terrain.
const common = ['shell.screen', 'plinth', 'site.fence', 'pool.pendant', 'water.basin'];
const paved = [...common, 'ground'];
const restored = [...paved, 'facade.roof', 'rockery'];
export const retained = (phase: string) =>
  phase === 'site' ? common : phase === 'qing' ? restored : paved;

export function completeWalk(full: Group, walk: Group) {
  for (const source of full.children) {
    if (!retained(source.userData.phase).includes(source.userData.subject)) continue;
    const clone = source.clone(true);
    clone.traverse((o) => {
      if (o instanceof Mesh) o.material = o.material.clone();
    });
    walk.add(clone);
  }
}
