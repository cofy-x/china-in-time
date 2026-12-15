import * as T from 'three';
import { sunLight, type PoolLight } from './water-optics.ts';

// Scatter rays reflected by the very same wave slopes as the pool. Approximate
// their convergence near the foot of a wall with a single focal height. Use
// four bilinear samples per cell to keep bright ridges connected at grazing sun.
function reflected(light: T.Vector3, tile: T.DataTexture, scale: number) {
  const { width: n, data: slope } = tile.image;
  if (!(slope instanceof Uint8Array) || slope.length !== n * n * 4 || (n & (n - 1)) !== 0)
    throw Error('Expected a square power-of-two RGBA8 wave tile');
  const accum = new Float32Array(n * n);
  const size = 1 / scale;
  const height = 0.032 + 0.24 * light.y * light.y;
  const step = (height * n) / size;
  const row = (x: number, y: number) => (x & (n - 1)) + n * (y & (n - 1));
  const tap = (x: number, y: number, f: number) => {
    const k = row(x, y);
    accum[k] = accum[k]! + f;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = row(x, y) * 4,
        b = row(x + 1, y) * 4,
        c = row(x, y + 1) * 4,
        d = row(x + 1, y + 1) * 4;
      for (let dv = 0; dv < 1; dv += 0.5)
        for (let du = 0; du < 1; du += 0.5) {
          const blend = (k: number) =>
            (slope[a + k]! * (1 - du) + slope[b + k]! * du) * (1 - dv) +
            (slope[c + k]! * (1 - du) + slope[d + k]! * du) * dv;
          const sx = (blend(0) - 127.5) / 990,
            sz = (blend(1) - 127.5) / 990;
          const factor = (2 * (sx * light.x + light.y + sz * light.z)) / (1 + sx * sx + sz * sz);
          const up = factor - light.y;
          if (up < 0.06) continue;
          const tx = x + du + step * ((factor * sx - light.x) / up + light.x / light.y);
          const ty = y + dv + step * ((factor * sz - light.z) / up + light.z / light.y);
          const l = Math.floor(tx),
            t = Math.floor(ty),
            u = tx - l,
            v = ty - t;
          tap(l, t, (1 - u) * (1 - v));
          tap(l + 1, t, u * (1 - v));
          tap(l, t + 1, (1 - u) * v);
          tap(l + 1, t + 1, u * v);
        }
    }
  const texture = new T.DataTexture(
    Uint8Array.from(accum, (f) => Math.min(255, Math.round(f * 13))),
    n,
    n,
    T.RedFormat,
  );
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}

// Reuse the glTF quantization grid and the opaque pass's actual depth.
// A single copy of the lit faces suffices even when the gallery backdrop
// is cached. Never send stone hidden by a screen back through its PBR pass.
export function waterLight(model: T.Object3D, light: PoolLight, water: T.ShaderMaterial) {
  model.updateWorldMatrix(true, true);
  const matrix = new T.Matrix4();
  const pos: number[] = [],
    gain: number[] = [],
    idx: number[] = [];
  const ray = light.direction.clone();
  ray.y *= -1;
  const n = new T.Vector3();
  for (const root of model.children) {
    const name = root.userData.subject;
    if (!['plinth', 'rockery', 'water.basin'].includes(name)) continue;
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (!pos.length) matrix.copy(o.matrixWorld);
      // Packed meshes share an axis-aligned quantisation grid. An edited
      // scene may no longer share it. Drop the optional effect on such a
      // piece instead of projecting the bright ridges onto the wrong mesh.
      if (!matrix.equals(o.matrixWorld)) return;
      const { position, normal, color } = o.geometry.attributes;
      const index = o.geometry.index;
      if (
        !index ||
        !normal ||
        !color ||
        !position ||
        position.normalized ||
        !(position.array instanceof Uint16Array)
      )
        return;
      const opacity = new Float32Array(position.count);
      const address = new Uint32Array(position.count);
      for (let i = 0; i < position.count; i++) {
        const h = position.getY(i) * matrix.elements[5] + matrix.elements[13];
        if (h < -0.15 || h > 1.66) continue;
        const cosine = n.fromBufferAttribute(normal, i).dot(ray);
        opacity[i] =
          Math.max(0, cosine) * (0.12 + 0.88 * color.getX(i)) * (name === 'rockery' ? 0.55 : 1);
      }
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i),
          b = index.getX(i + 1),
          c = index.getX(i + 2);
        if (opacity[a]! + opacity[b]! + opacity[c]! < 0.37) continue;
        for (let corner = 0; corner < 3; corner++) {
          const j = corner === 0 ? a : corner === 1 ? b : c;
          if (!address[j]) {
            pos.push(position.getX(j), position.getY(j), position.getZ(j));
            address[j] = gain.push(Math.round(255 * opacity[j]!));
          }
          idx.push(address[j]! - 1);
        }
      }
    });
  }
  if (!idx.length) return;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Uint16BufferAttribute(pos, 3));
  geometry.setAttribute('strength', new T.Uint8BufferAttribute(gain, 1, true));
  geometry.setIndex(idx);
  const { uTile, uLanding, scale, seconds } = water.uniforms;
  const shine = reflected(light.direction, uTile!.value, scale!.value);
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthFunc: T.EqualDepth,
    toneMapped: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcColorFactor,
    uniforms: {
      ...light.uniforms,
      uShine: { value: shine },
      uTile: uTile!,
      uLanding: uLanding!,
      scale: scale!,
      seconds: seconds!,
    },
    vertexShader: `
      attribute float strength;
      varying vec3 site;
      varying float amount;
      void main(){
        amount=strength;
        site=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 site;
      varying float amount;
      uniform sampler2D uTile,uLanding,uShine;
      uniform float scale,seconds;
      ${sunLight}
      void main(){
        float h=max(.0,site.y+.10);
        vec2 at=site.xz+h*lightDirection.xz/lightDirection.y;
        float shore=texture2D(uLanding,(at+vec2(10.,0.))*.05).a;
        float sun=direct(vec3(at.x,-.1,at.y));
        vec2 u=(at+seconds*vec2(.126,.081))*scale;
        vec2 v=(mat2(.8,.6,-.6,.8)*at*1.38-seconds*vec2(.089,.225))*scale;
        vec4 p=texture2D(uTile,u);
        vec4 q=texture2D(uTile,v+(p.rg-.5)*.04);
        float density=texture2D(uShine,u+.022*(q.rg-.5)).r;
        float secondary=texture2D(uShine,v+.028*(p.rg-.5)).r;
        float focus=max(0.,density+.42*secondary-.178);
        float weight=sun*smoothstep(.25,.45,shore)*amount*(1.-smoothstep(.14,1.62,h));
        gl_FragColor=vec4(vec3(1.,.88,.63)*min(.54,weight*focus*1.31),0.);
      }
    `,
  });
  m.addEventListener('dispose', () => shine.dispose());
  const lightMesh = new T.Mesh(geometry, m);
  lightMesh.matrix.copy(matrix);
  lightMesh.matrixAutoUpdate = false;
  lightMesh.raycast = () => {};
  lightMesh.onBeforeRender = light.bind;
  return lightMesh;
}
