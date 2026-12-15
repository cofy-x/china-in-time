// Web-only transport. The prefix contains a GLB header, its compressed
// octahedral normals and all index streams. Complete that ordinary GLB
// directly. Source GLBs, portraits and plain gzip also pass through here.
export const envelope = 0x32545948; // HYT2
export const headerBytes = 16;

export function unpackCourt(data: ArrayBuffer): ArrayBuffer {
  if (data.byteLength < headerBytes || new DataView(data).getUint32(0, true) !== envelope) return data;
  const src = new Uint8Array(data);
  const header = new DataView(data);
  const offset = header.getUint32(4, true);
  const count = header.getUint32(8, true);
  const unique = header.getUint32(12, true);
  if (
    offset % 4 ||
    offset < 28 ||
    unique > count ||
    count > 2e6 ||
    data.byteLength !== headerBytes + offset + count * 4 + unique * 6
  )
    throw Error('Invalid court data');
  const out = new Uint8Array(offset + count * 12);
  out.set(src.subarray(headerBytes, headerBytes + offset));
  const pos = new Uint16Array(out.buffer, offset, count * 4);
  const back = headerBytes + offset;
  const start = back + count;
  const colour = start + unique * 6;
  let j = 0,
    x = 0,
    y = 0,
    z = 0;
  for (let i = 0; i < count; i++) {
    const at = i * 4;
    const age = src[back + i]!;
    if (age) {
      if (age > i) throw Error('Invalid court reference');
      const prev = at - 4 * age;
      pos[at] = pos[prev]!;
      pos[at + 1] = pos[prev + 1]!;
      pos[at + 2] = pos[prev + 2]!;
    } else {
      if (j >= unique) throw Error('Invalid court vertex count');
      const next = start + j++;
      x += step(src, next, unique);
      y += step(src, next + 2 * unique, unique);
      z += step(src, next + 4 * unique, unique);
      pos[at] = x;
      pos[at + 1] = y;
      pos[at + 2] = z;
    }
    const rgba = offset + count * 8 + at;
    out[rgba] = src[colour + i]!;
    out[rgba + 1] = src[colour + i + count]!;
    out[rgba + 2] = src[colour + i + count * 2]!;
    out[rgba + 3] = 255;
  }
  if (j !== unique) throw Error('Invalid court vertex count');
  return out.buffer;
}
function step(bytes: Uint8Array, start: number, stride: number) {
  const d = bytes[start]! | (bytes[start + stride]! << 8);
  return (d >>> 1) ^ -(d & 1);
}
