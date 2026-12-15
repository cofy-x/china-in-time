import * as T from 'three';
import type { createWater } from './water.ts';

export type Mirror = Pick<
  ReturnType<typeof createWater>,
  'reflectionMap' | 'reflectionMatrix' | 'pass' | 'useMirror' | 'historyWeight'
>;

// Only the almost-level flags at the foot of the stair share the basin mirror.
// The paving sits 10 cm above the pool. Project a virtual point reflected in
// the pool plane, then perturb it with the measured slope of the mineral field.
export const wetLight = /* glsl */ `
  uniform sampler2D uPuddle;
  uniform mat4 uMirrorView;
  uniform float uReflection; uniform bool uReflecting;
  vec3 puddle(vec3 p, vec3 n, float stain, float fleck, vec4 streak, vec3 light) {
    vec3 eye = normalize(cameraPosition - p);
    float f = 1. - clamp(dot(eye, n), .0, 1.);
    vec4 clip = uMirrorView * vec4(p.x, -.2-p.y, p.z, 1.);
    vec2 uv = .5 + .5 * clip.xy/max(.001,clip.w);
    vec2 margin = .5-abs(uv-.5);
    float inside = smoothstep(.0,.08,min(margin.x,margin.y))*step(.2,clip.w);
    float collected = smoothstep(.465,.53,stain);
    float wet = mix(.08,1.,collected);
    vec2 warp = vec2(.083,.171)*(streak.gb-.5) * (1.16-.8*wet)
              + vec2(.013,.025)*(vec2(streak.r,fleck)-.5);
    vec3 reflected = textureLod(uPuddle,clamp(uv + warp,.002,.998),2.76-2.12*wet).rgb;
    // Fill outside the mirror with a hazy ground-to-sky gradient broken by
    // the canopy. A uniform bright sky would wash out the shaded side walls.
    float canopy = uFoliage ? .27+.055*sin(eye.x*21.+eye.z*18.)+.062*(fleck-.5):.1;
    vec3 sky = mix(vec3(.065,.079,.054),vec3(.34,.414,.53),smoothstep(canopy-.16,canopy+.26,eye.y));
    reflected = mix(sky,reflected,mix(.7,1.,wet)*inside*uReflection);
    float fresnel = .036 + .964*(f*f*f*f*f);
    float gloss = clamp(.047 + 1.16*fresnel, .0,.81) * wet;
    return mix(light,reflected*vec3(.93,.986,1.),gloss);
  }
`;

export function paving(mirror: Mirror, field: T.Texture, mat: T.Material) {
  const source = { value: field };
  const amount = { value: 0 };
  // A WebGL feedback loop is illegal even when the shader branch is skipped.
  mat.onBeforeRender = () => {
    const weight = mirror.useMirror.value ? 1 : mirror.historyWeight.value;
    amount.value = mirror.pass.value ? 0 : weight;
    source.value = amount.value > 0 ? mirror.reflectionMap : field;
  };
  return {
    uReflecting: mirror.pass,
    uPuddle: source,
    uMirrorView: { value: mirror.reflectionMatrix },
    uReflection: amount,
  };
}
