/** The recessed collar and first two free sections in the actual Three.js geometry.
 * The vertex animation is repeated in check_mouths.py. Fail on a changed
 * vertex program until its displacement has been checked again. */
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { arcSteps, spray, waterPaths } from '../src/fountains.ts';
import { Vector3 } from 'three';

function vector(buffer, index) {
  const v = new Vector3().fromBufferAttribute(buffer, index);
  return [v.x, -v.z, v.y];
}

export function mouths(groups) {
  const arcs = waterPaths();
  const extra = (arc) => arc.key.startsWith('zodiac.') && arc.key !== 'zodiac.horse';
  const sections = {};
  for (const batch of groups ?? [arcs.filter((a) => !extra(a)), arcs.filter(extra)]) {
    for (const [mode, count] of Object.entries(arcSteps)) {
      const group = spray(
        batch,
        { value: 0 },
        mode !== 'full',
        null,
        { uniforms: {}, bind() {} },
        mode === 'softwareTravel',
      );
      const surface = group.children[0];
      const geom = surface.geometry;
      const vertex = surface.material.vertexShader.replace(/\s+/g, '');
      const hash = createHash('sha256').update(vertex).digest('hex');
      assert.equal(
        hash,
        'fc6d71159569ce042535bcac64b33ef1e6a9cfe73fb99c268d1cc7880a0034db',
        'Review displacement against check_mouths.py, new hash ' + hash,
      );
      const { position, normal, stream, plume } = geom.attributes;
      for (const [id, arc] of batch.entries()) {
        if (!arc.key.startsWith('zodiac.')) continue;
        const samples = [];
        const lookup = new Map();
        for (let i = 0; i < stream.count; i++) {
          if (stream.getZ(i) !== -id - 1 || stream.getX(i) * count > 2.00001) continue;
          lookup.set(i, samples.length);
          samples.push({
            p: vector(position, i),
            n: vector(normal, i),
            u: stream.getX(i),
            lane: stream.getZ(i),
            frequency: stream.getW(i),
            turbulence: plume.getX(i),
          });
        }
        const triangles = [];
        const indices = geom.index.array;
        for (let i = 0; i < indices.length; i += 3) {
          const face = [indices[i], indices[i + 1], indices[i + 2]].map((k) => lookup.get(k));
          if (face.every((k) => k !== undefined)) triangles.push(face);
        }
        const sides = mode === 'full' ? 6 : mode === 'low' ? 4 : 3;
        assert.equal(samples.length, 4 * sides);
        assert.equal(samples.filter((p) => p.u === 0).length, 2 * sides);
        assert.equal(triangles.length, 6 * sides);
        (sections[arc.key] ??= {})[mode] = { samples, triangles };
      }
      for (const o of group.children) {
        o.material.dispose();
        o.geometry.dispose();
      }
    }
  }
  assert.equal(Object.keys(sections).length, 12);
  return sections;
}
