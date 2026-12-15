import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import { packCourt, planePacked } from '../../../packages/scene-haiyantang/scripts/pack-court.ts';

/** Both deliveries use the same evidence and the same compressed meshes. */
export function courtAssets(mode: 'portal' | 'portable'): Plugin {
  return {
    name: 'haiyantang-assets',
    enforce: 'pre',
    apply: 'build',
    async load(id) {
      // Screenshots and production credits belong to the editable asset
      // ledger. Adding a review image must not change the build under test.
      if (id.endsWith('/scene-haiyantang/records.json')) {
        const { sources, claims } = JSON.parse(readFileSync(id, 'utf8'));
        return JSON.stringify({ sources, claims });
      }
      if (!id.includes('/scene-haiyantang/src/assets/') || !id.endsWith('.glb?url')) return;
      const path = id.slice(0, -4);
      const raw = readFileSync(path);
      const packed = planePacked(basename(path));
      const source = gzipSync(packed ? await packCourt(raw) : raw, { level: 9 });
      if (mode === 'portable') {
        const url = 'data:application/octet-stream;base64,' + source.toString('base64');
        return 'export default ' + JSON.stringify(url);
      }
      const ref = this.emitFile({
        type: 'asset',
        name: basename(path) + (packed ? '-hyt2.gz' : '.gz'),
        source,
      });
      return `export default import.meta.ROLLUP_FILE_URL_${ref}`;
    },
  };
}
