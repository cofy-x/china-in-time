import * as T from 'three';
import type { Phase } from './route.ts';
import type { Lighting } from './lighting.ts';
import { heavens } from './firmament.ts';

export const sunDirection = new T.Vector3(-24, 35, 42).normalize();

// Diffuse sky and trees for rough specular surfaces. The water has its own
// geometric reflection. No panoramic image or third-party lighting data.
export function makeEnvironment(phase: Phase, light: Lighting = 'clear') {
  const w = 256,
    h = 128;
  const data = new Uint8Array(w * h * 4);
  const c = new T.Color();
  const winter = phase === 'site';
  const up = new T.Color(winter ? 0x87aacc : 0x7fb4ec);
  const horizon = new T.Color(0xffefd3);
  const ground = new T.Color(winter ? 0x97816e : 0xc6ac85);
  const hedge = new T.Color(winter ? 0x716455 : 0x4f563a);
  if (light === 'rain') {
    up.set(0x6998c8);
    horizon.set(0xffd89f);
    ground.set(0xb09a85);
    hedge.set(0x374732);
  } else if (light === 'moon') {
    up.set(0x496aa9);
    horizon.set(0x94acc9);
    ground.set(0x685248);
    hedge.set(0x313546);
  }
  for (let j = 0; j < h; j++) {
    const y = Math.sin(Math.PI * (j / h - 0.5));
    for (let i = 0; i < w; i++) {
      const edge = 0.037 * Math.sin(i * 0.63) + 0.05 * Math.sin(i * 0.19) + 0.02 * Math.sin(i * 1.34);
      if (y < -0.08) c.copy(ground);
      else if (y < 0.12 + edge) c.copy(hedge);
      else c.copy(horizon).lerp(up, Math.sqrt(y));
      const k = 4 * (j * w + i);
      data[k] = 255 * c.r;
      data[k + 1] = 255 * c.g;
      data[k + 2] = 255 * c.b;
      data[k + 3] = 255;
    }
  }
  const env = new T.DataTexture(data, w, h);
  env.mapping = T.EquirectangularReflectionMapping;
  env.magFilter = env.minFilter = T.LinearFilter;
  env.needsUpdate = true;
  return env;
}

// The sky, hedge, and ground are nearly invariant in azimuth. Integrate
// the first three zonal harmonics of the actual linear panorama, including
// the cosine kernel, for very rough surfaces on software WebGL.
export function diffuseBands(env: T.DataTexture) {
  const { data, width, height } = env.image;
  if (!(data instanceof Uint8Array)) throw Error('Court sky requires linear RGBA8 data');
  const bands = new T.Matrix3().multiplyScalar(0);
  for (let j = 0; j < height; j++) {
    const a = (j / height - 0.5) * Math.PI;
    const y = Math.sin(a);
    const weight = (Math.PI * Math.cos(a)) / (2 * height * width * 255);
    const moment = [1, 2 * y, (5 / 8) * (3 * y * y - 1)];
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0;
      for (let i = 0; i < width; i++) sum += data[(j * width + i) * 4 + channel]!;
      for (let k = 0; k < 3; k++) {
        const at = 3 * k + channel;
        bands.elements[at] = bands.elements[at]! + sum * weight * moment[k]!;
      }
    }
  }
  return bands;
}

export function directionFor(phase: Phase, light: Lighting) {
  return light === 'moon'
    ? new T.Vector3(-0.233, 0.204, -1).normalize()
    : light === 'rain'
      ? new T.Vector3(-27, 24, 42).normalize()
      : phase === 'site'
        ? new T.Vector3(38, 18, 43).normalize()
        : sunDirection.clone();
}

export function lightScene(
  scene: T.Scene,
  phase: Phase,
  field: T.Texture,
  low: boolean,
  hdr: boolean,
  clouds: T.Texture,
  light: Lighting,
) {
  const winter = phase === 'site';
  const rain = light === 'rain',
    moon = light === 'moon',
    silver = moon && phase === 'qing';
  scene.userData.light = light;
  const lightDir = directionFor(phase, light);
  const sky = new T.Mesh(
    new T.SphereGeometry(150, 36, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      defines: rain ? { RAIN: 1 } : moon ? { MOON: 1 } : {},
      uniforms: {
        cloudMap: { value: clouds },
        perlin: { value: field },
        lightDir: { value: lightDir },
        winter: { value: phase === 'site' ? 1 : 0 },
      },
      vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = position;
        gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }
    `,
      fragmentShader: heavens,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 8;
  scene.add(sky);
  const fog = moon ? 0x38567a : rain ? 0xb5a59a : 0xe2dfd5;
  scene.background = new T.Color(fog);
  scene.fog = new T.FogExp2(fog, moon ? 0.008 : rain ? 0.0051 : 0.005);
  if (hdr) scene.environment = makeEnvironment(phase, light);
  scene.environmentIntensity = silver ? 0.456 : moon ? 0.43 : rain ? 0.3 : 0.39;
  const ambient = new T.HemisphereLight(
    silver ? 0x76a7d8 : moon ? 0x759ed6 : rain ? 0x9bbfee : winter ? 0xc1d9ff : 0xdcebff,
    silver ? 0x7d706f : moon ? 0x877386 : rain ? 0xdbc3ac : winter ? 0xdec3ac : 0xe7c59e,
    (silver ? 0.658 : moon ? 0.68 : rain ? 0.81 : 1.14) * (hdr ? 1 : 1.34),
  );
  const sun = new T.DirectionalLight(
    moon ? 0xaacfff : rain ? 0xffc98d : winter ? 0xffdfb9 : 0xffebd3,
    silver ? 2.12 : moon ? 1.96 : rain ? 4.12 : winter ? 3.08 : 3.22,
  );
  sun.position.copy(lightDir).multiplyScalar(72);
  sun.castShadow = true;
  const frustum = 36;
  Object.assign(sun.shadow.camera, {
    left: -frustum - 2,
    right: frustum - 2,
    bottom: -27,
    top: 35,
    near: 4,
    far: 140,
  });
  const size = low ? 1536 : 3072;
  sun.shadow.mapSize.set(size, size);
  // Keep the physical filter width similar when the shadow texel doubles in width.
  sun.shadow.radius = low ? 0.86 : 1.8;
  sun.shadow.bias = -0.00014;
  sun.shadow.normalBias = low ? 0.049 : 0.024;
  scene.add(ambient, sun, sun.target);
  return { sky, sun };
}

// The sky at infinity depends only on the viewing ray and the selected
// illumination. Evaluate the same shader once for software travel. Store
// a compressed linear signal so a bright sun survives an RGBA8 target.
export function travelSky(renderer: T.WebGLRenderer, sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>) {
  const target = new T.WebGLRenderTarget(1280, 320, {
    depthBuffer: false,
    wrapS: T.RepeatWrapping,
    magFilter: T.LinearFilter,
  });
  const capture = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: sky.material.uniforms,
    defines: { ...sky.material.defines, CAPTURE: 1 },
    vertexShader: 'varying vec2 skyUv; void main(){skyUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: heavens,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), capture);
  quad.frustumCulled = false;
  const previous = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(target);
    renderer.render(quad, new T.Camera());
  } catch (error) {
    target.dispose();
    throw error;
  } finally {
    renderer.setRenderTarget(previous);
    capture.dispose();
    quad.geometry.dispose();
  }
  const dome = new T.Mesh(
    new T.SphereGeometry(150, 72, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { atlas: { value: target.texture } },
      vertexShader: `
     varying vec2 skyUv;
     void main(){
       skyUv=vec2(.25-uv.x,2.-2.*uv.y);
       gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);
       gl_Position.z=gl_Position.w;
     }`,
      fragmentShader: `
     varying vec2 skyUv;
     uniform sampler2D atlas;
     void main(){
       vec3 c=texture2D(atlas,skyUv).rgb;
       gl_FragColor=vec4(c*c/max(vec3(.01),1.-c*c),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = 8;
  dome.visible = false;
  dome.material.addEventListener('dispose', () => target.dispose());
  sky.parent?.add(dome);
  return (fast: boolean) => {
    sky.visible = !fast;
    dome.visible = fast;
  };
}
