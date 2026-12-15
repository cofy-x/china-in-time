import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { envelope, headerBytes, unpackCourt } from '../src/unpack-court.ts';

export const planePacked = (file: string) =>
  /^(?:(?:qing|site|photo)(?:-walk)?|carvings|heads-[123]|dragon-study)\.glb$/.test(file);

type Stream = {
  byteOffset: number;
  byteLength: number;
  byteStride: number;
  count: number;
  mode: string;
};
type View = {
  buffer: number;
  byteOffset: number;
  byteLength: number;
  extensions?: { EXT_meshopt_compression: Stream };
};

// Repackage the first two decoded attributes used by this transport as
// ordinary GLB buffer views. Keep INDEX and OCTAHEDRAL streams unchanged.
// Never mutate the Blender export or quantize a value in this step.
export async function directCourt(glb: Buffer) {
  await MeshoptDecoder.ready;
  const n = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + n).toString());
  const views: View[] = json.bufferViews;
  const bin = 28 + n;
  let packed = 0;
  let fallback = 0;
  const preserved: Buffer[] = [];
  const raw: Buffer[] = [];
  for (const [i, v] of views.entries()) {
    const stream = v.extensions!.EXT_meshopt_compression;
    const { byteOffset, byteLength, byteStride, count, mode } = stream;
    const from = bin + byteOffset;
    if (i === 0 || i === 2) {
      if (
        byteStride !== (i === 0 ? 8 : 4) ||
        mode !== 'ATTRIBUTES' ||
        v.byteLength !== count * byteStride
      )
        throw Error('Unexpected court layout');
      const values = Buffer.alloc(v.byteLength);
      MeshoptDecoder.decodeVertexBuffer(
        values,
        count,
        byteStride,
        glb.subarray(from, from + byteLength),
      );
      raw.push(values);
      v.buffer = 0;
      delete v.extensions;
    } else {
      const length = (byteLength + 3) & ~3;
      preserved.push(glb.subarray(from, from + length));
      stream.byteOffset = packed;
      packed += length;
      v.byteOffset = fallback;
      fallback += v.byteLength;
    }
  }
  views[0]!.byteOffset = packed;
  views[2]!.byteOffset = packed + raw[0]!.length;
  if (raw[0]!.length !== raw[1]!.length * 2) throw Error('Mismatched court attributes');
  const size = packed + raw[0]!.length + raw[1]!.length;
  json.buffers[0].byteLength = size;
  json.buffers[1].byteLength = fallback;
  const text = Buffer.from(JSON.stringify(json));
  const padded = (text.length + 3) & ~3;
  const head = Buffer.alloc(28 + padded, 32);
  glb.copy(head, 0, 0, 20);
  head.writeUInt32LE(head.length + size, 8);
  head.writeUInt32LE(padded, 12);
  text.copy(head, 20);
  head.writeUInt32LE(size, 20 + padded);
  head.write('BIN\0', 24 + padded);
  return Buffer.concat([head, ...preserved, ...raw]);
}

// Split repeated vertex positions into short references or three signed
// deltas. Store all channels in separate byte planes for the gzip step.
export async function packCourt(glb: Buffer) {
  const direct = await directCourt(glb);
  const n = direct.readUInt32LE(12);
  const json = JSON.parse(direct.subarray(20, 20 + n).toString());
  const offset = 28 + n + json.bufferViews[0].byteOffset;
  const count = json.bufferViews[0].byteLength / 8;
  const pos = direct.subarray(offset, offset + count * 8);
  const colours = direct.subarray(offset + count * 8);
  const seen = new Map<number, number>();
  const back = Buffer.alloc(count);
  const parts = Array.from({ length: 6 }, () => Buffer.alloc(count));
  const rgb = Array.from({ length: 3 }, () => Buffer.alloc(count));
  const last = [0, 0, 0];
  let unique = 0;
  for (let i = 0; i < count; i++) {
    for (let lane = 0; lane < 3; lane++) rgb[lane]![i] = colours[i * 4 + lane]!;
    const key = pos.readUIntLE(i * 8, 6);
    const age = i - (seen.get(key) ?? -256);
    seen.set(key, i);
    if (age <= 255) {
      back[i] = age;
      continue;
    }
    for (let lane = 0; lane < 3; lane++) {
      const value = pos.readUInt16LE(i * 8 + lane * 2);
      const delta = ((value - last[lane]!) << 16) >> 16;
      const coded = (delta << 1) ^ (delta >> 31);
      parts[lane * 2]![unique] = coded;
      parts[lane * 2 + 1]![unique] = coded >> 8;
      last[lane] = value;
    }
    unique++;
  }
  const header = Buffer.alloc(headerBytes);
  for (const [i, value] of [envelope, offset, count, unique].entries())
    header.writeUInt32LE(value, i * 4);
  const data = Buffer.concat([
    header,
    direct.subarray(0, offset),
    back,
    ...parts.map((c) => c.subarray(0, unique)),
    ...rgb,
  ]);
  if (
    !direct.equals(
      new Uint8Array(
        unpackCourt(
          data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer,
        ),
      ),
    )
  )
    throw Error('Court GLB round-trip failed');
  return data;
}
