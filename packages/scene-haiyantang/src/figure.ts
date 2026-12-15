import * as T from 'three';
import taps from './assets/outlets.json' with { type: 'json' };
import plan from './layout.json' with { type: 'json' };
import { clamp } from './route.ts';
import { pedestal } from './pedestal.ts';
import { prepareShadow } from './shadow.ts';
import { portrait } from './portrait.ts';
import type { copper } from './copper.ts';

// Broad area lights in a neutral, linear studio panorama. Moving the eye
// across these highlights reveals chisel cuts and ridges on the metal heads.
function showcase() {
  const width = 256,
    height = 128;
  const pixels = new Uint16Array(width * height * 4);
  const eye = new T.Vector3(),
    radiance = new T.Color();
  const sources = [
    {
      direction: new T.Vector3(-0.63, 0.71, 0.42).normalize(),
      tint: new T.Color(0xfff0d6),
      soft: 0.102,
      level: 5.8,
    },
    {
      direction: new T.Vector3(0.83, 0.23, -0.19).normalize(),
      tint: new T.Color(0xd0e9ff),
      soft: 0.059,
      level: 5.2,
    },
    {
      direction: new T.Vector3(-0.22, 0.04, -0.91).normalize(),
      tint: new T.Color(0xffcd96),
      soft: 0.054,
      level: 4.2,
    },
  ];
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const a = ((i + 0.5) / width - 0.5) * Math.PI * 2;
      const b = ((j + 0.5) / height - 0.5) * Math.PI;
      eye.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
      const c = 0.074 + 0.078 * Math.max(0, eye.y);
      const softbox =
        T.MathUtils.smoothstep(eye.z, 0.86, 0.918) *
        (1 - T.MathUtils.smoothstep(Math.abs(eye.x - 0.32), 0.056, 0.15));
      const bounce = 0.19 * T.MathUtils.smoothstep(-eye.y, 0.15, 0.56);
      const top = 1.42 * T.MathUtils.smoothstep(eye.y, 0.79, 0.96);
      const wall =
        0.37 * T.MathUtils.smoothstep(eye.x, 0.42, 0.78) * T.MathUtils.smoothstep(eye.z, -0.36, 0.1);
      const ambient = c + bounce + top + wall;
      radiance.setRGB(
        ambient + 1.49 * softbox,
        ambient * 0.984 + 1.56 * softbox,
        ambient * 0.97 + 1.6 * softbox,
      );
      for (const { direction, tint, soft, level } of sources) {
        const light = level * T.MathUtils.smoothstep(eye.dot(direction), 1 - soft, 1 - soft * 0.38);
        radiance.r += light * tint.r;
        radiance.g += light * tint.g;
        radiance.b += light * tint.b;
      }
      const k = 4 * (i + width * j);
      pixels[k] = T.DataUtils.toHalfFloat(radiance.r);
      pixels[k + 1] = T.DataUtils.toHalfFloat(radiance.g);
      pixels[k + 2] = T.DataUtils.toHalfFloat(radiance.b);
      pixels[k + 3] = 0x3c00;
    }
  const texture = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.HalfFloatType);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// The twelve carvings are the same GLB nodes as in the court. Clone only the
// hierarchy. Geometry, baked visibility and material allocations stay shared.
export function figure(
  hall: T.Group,
  environment: T.Texture | null,
  panel: HTMLElement,
  finish: ReturnType<typeof copper>,
) {
  const stage = new T.Scene();
  if (environment) stage.environment = showcase();
  stage.environmentIntensity = 0.93;
  const camera = new T.PerspectiveCamera(33, 1, 0.012, 30);
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: `void main(){gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader: `
      uniform vec2 resolution;
      uniform vec2 centre;
      void main(){
        vec2 offset=(gl_FragCoord.xy-centre)/resolution.y;
        float radius=length((offset-vec2(-.083,.079))*vec2(1.,.93));
        vec3 c=mix(vec3(.075,.139,.119),vec3(.005,.016,.018),smoothstep(.0,.75,radius));
        vec2 light=offset*vec2(1.17,3.4)+vec2(.08,1.07);
        c+=vec3(.041,.057,.039)*exp(-dot(light,light));
        float tooth=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
        c+=c*tooth*.031;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
      uniforms: { resolution: { value: new T.Vector2() }, centre: { value: new T.Vector2() } },
      depthWrite: false,
    }),
  );
  sky.frustumCulled = false;
  const { floor, place } = pedestal();
  const key = new T.DirectionalLight(0xffecd5, 2.53);
  key.position.set(-3.1, 3.9, 2.31);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 1, far: 10 });
  key.shadow.bias = -0.000036;
  key.shadow.normalBias = 0.003;
  key.shadow.radius = 3.5;
  prepareShadow(key.shadow);
  const rim = new T.DirectionalLight(0xc2e4ff, 2.02);
  rim.position.set(1.7, 0.95, -3.35);
  const display = new T.Group();
  const swivel = new T.Group();
  swivel.add(display);
  stage.add(
    sky,
    floor,
    swivel,
    key,
    new T.HemisphereLight(0xe4efff, 0xffdfba, environment ? 0.48 : 1.1),
    rim,
  );
  if (!environment) {
    // Without floating-point render targets there is no studio panorama.
    // Restore the cheek and muzzle highlight from across the key light.
    const fill = new T.DirectionalLight(0xfff3df, 1.32);
    fill.position.set(2.9, 2, 3.5);
    stage.add(fill);
  }
  const up = new T.Vector3(0, 1, 0);
  const keyInitial = key.position.clone(),
    rimInitial = rim.position.clone();
  let lamp = 0,
    shown = '';
  function moveLight(degrees: number) {
    lamp = degrees;
    const angle = T.MathUtils.degToRad(degrees);
    key.position.copy(keyInitial).applyAxisAngle(up, angle);
    rim.position.copy(rimInitial).applyAxisAngle(up, angle);
    stage.environmentRotation.y = angle;
  }
  let turn = 0.53,
    tilt = 0.095,
    zoom = 1,
    height = 1;
  let close = false;
  let head: ReturnType<typeof portrait>;
  function reset() {
    // From the usual three-quarter view, the Monkey's staff covers its jaw.
    turn = !close ? 0.53 : shown === 'monkey' ? 1.16 : 0.91;
    tilt = close ? 0.045 : 0.095;
    zoom = 1;
  }
  function show(name: string, near: boolean, piece?: T.Object3D, keep = false) {
    shown = name;
    close = near;
    let node: T.Object3D | undefined;
    hall.traverse((o) => {
      if (o.userData.subject === 'zodiac.' + name) node = o;
    });
    if (!node) throw Error('Missing sculpture: ' + name);
    const copy = node.clone();
    copy.visible = true;
    const bounds = new T.Box3().setFromObject(copy, true);
    const pivot = bounds.getCenter(new T.Vector3());
    height = bounds.max.y - bounds.min.y;
    const [x, y] = taps[name as keyof typeof taps] as [number, number, number];
    const seat = plan.seats.reduce((a, b) =>
      Math.abs(a[0]! - Math.abs(x)) < Math.abs(b[0]! - Math.abs(x)) ? a : b,
    );
    display.clear().add(copy);
    if (piece) {
      // The lighter plinth and garment remain exactly where the walk left
      // them. The study mesh has its original collar origin and rotation.
      copy.traverse((o) => {
        if (o instanceof T.Mesh && /^(bronze|dark)/.test(o.material.name)) o.visible = false;
      });
      display.add(piece.clone());
    } else finish.dress(copy, true);
    display.position.copy(pivot).negate();
    swivel.rotation.y = -Math.atan2(x - Math.sign(x) * seat[0]!, seat[1]! - y);
    place(swivel, height);
    head = portrait(swivel);
    finish.mount(display.children[1], name);
    if (!keep) reset();
  }
  function look(yaw: number, pitch: number, scale: number) {
    turn += yaw;
    tilt = clamp(tilt + pitch, close ? -0.32 : -0.065, 0.91);
    zoom = clamp(zoom * scale, 0.48, 1.45);
  }
  function draw(
    renderer: T.WebGLRenderer,
    width: number,
    screenHeight: number,
    motion?: (scene: T.Scene, camera: T.Camera) => void,
  ) {
    // Fit between the return control and the actual notes, including
    // translated copy, dynamic browser bars and the device's safe area.
    const notes = panel.getBoundingClientRect();
    const portrait = notes.width > width * 0.6;
    const right = portrait ? width : notes.left;
    const compact = portrait || screenHeight < 400;
    const top = compact ? panel.previousElementSibling!.getBoundingClientRect().bottom + 4 : 0;
    const bottom = portrait ? notes.top : screenHeight;
    const centreX = (right * 0.5) / width;
    const centreY = 1 - (top + (bottom - top) * 0.47) / screenHeight;
    const fill = Math.max(
      0.17,
      Math.min((bottom - top) * (compact ? 0.84 : 0.68), right * 0.81) / screenHeight,
    );
    const tangent = Math.tan((camera.fov * Math.PI) / 360);
    const distance = close
      ? head.fit(
          turn,
          tilt,
          (tangent * 0.84 * right) / screenHeight,
          tangent * 0.77 * Math.max(0.17, (bottom - top) / screenHeight),
          zoom,
        )
      : (height / (2 * fill * tangent)) * zoom + 0.16;
    const y = close ? head.center.y : height * Math.max(0, 1 - zoom) * 0.61;
    const x = close ? head.center.x : 0;
    const z = close ? head.center.z : 0;
    camera.position.set(
      Math.sin(turn) * Math.cos(tilt) * distance + x,
      Math.sin(tilt) * distance + y,
      Math.cos(turn) * Math.cos(tilt) * distance + z,
    );
    camera.lookAt(x, y, z);
    camera.setViewOffset(
      width,
      screenHeight,
      (0.5 - centreX) * width,
      (centreY - 0.5) * screenHeight,
      width,
      screenHeight,
    );
    const { width: w, height: h } = renderer.domElement;
    sky.material.uniforms.resolution!.value.set(w, h);
    sky.material.uniforms.centre!.value.set(w * centreX, h * centreY);
    if (motion) motion(stage, camera);
    else renderer.render(stage, camera);
  }
  // A separate sitting for a printed plate. Work in the true local frame
  // of the collar. Nothing is reflected to get the two inward-facing rows.
  function plate(
    renderer: T.WebGLRenderer,
    name: string,
    piece: T.Object3D,
    azimuth: number,
    elevation: number,
  ) {
    const background = stage.background;
    const clear = renderer.getClearColor(new T.Color()),
      alpha = renderer.getClearAlpha();
    const model = piece.clone();
    const portraitGroup = new T.Group();
    model.position.set(0, -0.21, 0);
    model.quaternion.identity();
    model.traverse((child) => {
      if (child instanceof T.Mesh) child.castShadow = child.receiveShadow = true;
    });
    portraitGroup.add(model);
    stage.add(portraitGroup);
    const original = lamp;
    try {
      sky.visible = swivel.visible = floor.visible = false;
      stage.background = null;
      renderer.setClearColor(0, 0);
      moveLight(azimuth < 0 ? -20 : 46);
      finish.mount(model, name);
      const { width, height } = renderer.domElement;
      const view = new T.PerspectiveCamera(25, width / height, 0.018, 8);
      const angle = (azimuth * Math.PI) / 180,
        tilt = (elevation * Math.PI) / 180;
      const profile = portrait(portraitGroup);
      const tangent = Math.tan((view.fov * Math.PI) / 360);
      const d = profile.fit(angle, tilt, tangent * view.aspect * 0.92, tangent * 0.91, 1);
      view.position
        .set(Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt))
        .multiplyScalar(d)
        .add(profile.center);
      view.lookAt(profile.center);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(stage, view);
    } finally {
      stage.remove(portraitGroup);
      stage.background = background;
      renderer.setClearColor(clear, alpha);
      sky.visible = swivel.visible = floor.visible = true;
      moveLight(original);
      finish.mount(display.children[1], shown);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  function dispose() {
    display.clear();
    key.shadow.dispose();
    stage.environment?.dispose();
    for (const o of [floor, sky]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    stage.clear();
  }
  return { show, look, draw, reset, moveLight, plate, dispose };
}
