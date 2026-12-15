import { optics } from './optics.ts';
import { lens } from './focus.ts';
import * as T from 'three';
import type { WaterState } from './fountains.ts';

// Static opaques and cutouts do not need to run again just to move the spray.
// The default WebGL framebuffer retains their depth (preserveDrawingBuffer).
// Restore its already display-encoded colour before painting the moving group.
export function backdrop(renderer: T.WebGLRenderer, software: boolean) {
  const last = new T.Matrix4();
  const current = new T.Matrix4();
  const quad = new T.Scene();
  const tex = { value: null as T.FramebufferTexture | null };
  const shader = new T.ShaderMaterial({
    uniforms: { back: tex },
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:
      'uniform sampler2D back; void main(){gl_FragColor=texelFetch(back,ivec2(gl_FragCoord.xy),0);}',
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), shader);
  mesh.frustumCulled = false;
  quad.add(mesh);
  let valid = false;
  let restored = false;
  let lastJets: WaterState | undefined;
  const filter = optics(renderer);
  let closeUp: ReturnType<typeof lens> | undefined;
  function focus(distance = 0, aperture = 1) {
    if (distance > 0) {
      if (!closeUp) {
        closeUp = lens(renderer, software);
        valid = false;
      }
      closeUp.set(distance, aperture);
    } else if (closeUp) {
      closeUp.dispose();
      closeUp = undefined;
      valid = false;
    }
  }
  function capture() {
    const { width, height } = renderer.domElement;
    let image = tex.value;
    if (!image || image.image.width !== width || image.image.height !== height) {
      image?.dispose();
      tex.value = image = new T.FramebufferTexture(width, height);
      image.magFilter = image.minFilter = T.LinearFilter;
      valid = false;
    }
    return image;
  }
  function finish(scene: T.Scene, camera: T.Camera) {
    if (scene.userData.light !== 'clear') filter.finish(capture(), camera, scene.userData.light);
  }
  function render(
    scene: T.Scene,
    camera: T.Camera,
    base: T.Group,
    flow: T.Group,
    jets: WaterState,
    shade?: () => void,
  ) {
    current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const image = capture();
    // The fixed plate includes the jets reflected in the wet paving.
    // Changing the active mouths renews both the mirror and this plate.
    restored = valid && jets === lastJets && last.equals(current);
    const sky = scene.background;
    const auto = renderer.autoClear;
    try {
      if (!restored) {
        flow.visible = false;
        shade?.();
        renderer.render(scene, camera);
        finish(scene, camera);
        renderer.state.activeTexture(renderer.getContext().TEXTURE0);
        renderer.copyFramebufferToTexture(image);
        last.copy(current);
        lastJets = jets;
        valid = true;
        flow.visible = true;
        closeUp?.measure(scene, camera, base, flow);
      }
      base.visible = false;
      renderer.autoClear = false;
      scene.background = null;
      if (closeUp) closeUp.restore(camera, image);
      else if (restored) renderer.render(quad, camera);
      renderer.render(scene, camera);
      closeUp?.finish(camera);
    } finally {
      base.visible = flow.visible = true;
      scene.background = sky;
      renderer.autoClear = auto;
    }
  }
  return {
    focus,
    render,
    finish,
    clear() {
      valid = false;
      restored = false;
    },
    restored: () => restored,
    dispose() {
      tex.value?.dispose();
      mesh.geometry.dispose();
      shader.dispose();
      filter.dispose();
      closeUp?.dispose();
    },
  };
}
