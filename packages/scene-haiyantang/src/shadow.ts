import * as T from 'three';

// The r187 PCF pass samples only depth. Keep its comparison, precision
// and filtering intact, with a smaller, renderable R8 colour attachment.
// map is a descriptor until first use, so a comparison never needs two
// allocated court shadow targets at the same time.
export function prepareShadow(shadow: T.DirectionalLightShadow, limit = 1024) {
  const size = Math.min(shadow.mapSize.x, limit);
  shadow.mapSize.set(size, size);
  const depth = new T.DepthTexture(size, size, T.UnsignedIntType);
  depth.compareFunction = T.LessEqualCompare;
  depth.minFilter = depth.magFilter = T.LinearFilter;
  shadow.map = new T.WebGLRenderTarget(size, size, { format: T.RedFormat, depthTexture: depth });
  shadow.camera.updateProjectionMatrix();
}

// Integrate a separable kernel at the fragment's fractional position
// in the light's texel grid. Each bilinear comparison joins two adjacent
// taps per axis. The pattern stays on the stone as the eye moves.
// Full resolution: [1 4 6 4 1]/16, effective width sigma = 1 texel.
// Half resolution: [1 6 1]/8, sigma = 0.5 texels for the same world width.
function kernel(low: boolean) {
  const positions = low
    ? `
      vec2 w0 = 7.0 - 6.0*f;
      vec2 w1 = 1.0 + 6.0*f;
      vec2 p0 = (base - (1.0-f)/w0)*texelSize;
      vec2 p1 = (base + 1.0 + f/w1)*texelSize;
    `
    : `
      vec2 w0 = 5.0 - 4.0*f;
      vec2 w1 = vec2(10.0);
      vec2 w2 = 1.0 + 4.0*f;
      vec2 p0 = (base - 1.0 - (1.0-f)/w0)*texelSize;
      vec2 p1 = (base + (4.0+2.0*f)/w1)*texelSize;
      vec2 p2 = (base + 2.0 + f/w2)*texelSize;
    `;
  const taps: string[] = [];
  const n = low ? 2 : 3;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      taps.push(`w${x}.x * w${y}.y * texture(shadowMap, vec3(p${x}.x,p${y}.y,shadowCoord.z))`);
  return `
    vec2 pixel = shadowCoord.xy * shadowMapSize - 0.5;
    vec2 base = floor(pixel) + 0.5;
    vec2 f = fract(pixel);
    ${positions}
    shadow = (${taps.join('+\n')}) / ${low ? '64.0' : '256.0'};
  `;
}

// Limit the replacement to the directional PCF branch of the local
// material. A Three revision with different syntax retains its own PCF.
const source = T.ShaderChunk.shadowmap_pars_fragment;
const disk =
  /vec2 radius = shadowRadius \* texelSize;\s*float phi = interleavedGradientNoise[\s\S]*?\) \* 0\.2;/;
const fine = source.replace(disk, kernel(false));
const light = source.replace(disk, kernel(true));
export function courtShadow(fragment: string, low: boolean) {
  return fragment.replace('#include <shadowmap_pars_fragment>', low ? light : fine);
}
