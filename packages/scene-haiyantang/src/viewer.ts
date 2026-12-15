import { recess } from './recess.ts';
import { basins } from './channels.ts';
import { completeWalk } from './motion-detail.ts';
import { unpackCourt } from './unpack-court.ts';
import { visibleRuns } from './batches.ts';
import { livingPrint } from './living-print.ts';
import type { Ink } from './etching.ts';
import { movementPass } from './moving.ts';
import { figure } from './figure.ts';
import { prepareShadow } from './shadow.ts';
import { castings } from './castings.ts';
import { portraitSession } from './portrait-session.ts';
import { carvingStudy } from './carvings.ts';
import { copper } from './copper.ts';
import { facing } from './facing.ts';
import { travel } from './travel.ts';
import { windows } from './glass.ts';
import { backdrop } from './backdrop.ts';
import { mist, movingLeaves } from './mist.ts';
import { fresh, type Layers } from './interface.ts';
import type { Flow, WaterState } from './fountains.ts';
import { createWater } from './water.ts';
import { swifts } from './swifts.ts';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type View, type Phase, verticalField } from './route.ts';
import { makeField, dress, treadShadows, type CourtSurface } from './surface.ts';
import { diffuseBands, lightScene, travelSky } from './sky.ts';
import { createGarden, plantSources } from './garden.ts';

import { defaultLight, type Lighting } from './lighting.ts';
import ornamentURL from './assets/finish.webp?url';
import mineralURL from './assets/mineral.webp?url';
import cloudsURL from './assets/clouds.webp?url';
import qingFloor from './assets/qing-floor.png?url';
import photoFloor from './assets/photo-floor.png?url';
import siteFloor from './assets/site-floor.png?url';
import qing from './assets/qing.glb?url';
import photo from './assets/photo.glb?url';
import site from './assets/site.glb?url';
import qingWalk from './assets/qing-walk.glb?url';
import photoWalk from './assets/photo-walk.glb?url';
import siteWalk from './assets/site-walk.glb?url';

const assets = { qing, photo, site };
const receivers = { qing: qingFloor, photo: photoFloor, site: siteFloor };
const walkers = { qing: qingWalk, photo: photoWalk, site: siteWalk };

function free(scene: T.Scene) {
  const items = new Set<{ dispose(): void }>();
  if (scene.environment) items.add(scene.environment);
  if (scene.userData.floor) items.add(scene.userData.floor);
  scene.traverse((node) => {
    if (node instanceof T.DirectionalLight) items.add(node.shadow);
    if (!(node instanceof T.Mesh || node instanceof T.Points || node instanceof T.Line)) return;
    items.add(node.geometry);
    for (const m of [node.material].flat()) {
      if (items.has(m)) continue;
      items.add(m);
      for (const value of Object.values(m)) {
        if (value instanceof T.Texture) items.add(value);
      }
    }
  });
  for (const item of items) item.dispose();
  scene.clear();
}

// The simplifier can erase a narrow scroll long before it changes the
// surrounding wall. Keep both sets of reliefs exactly registered in motion
// by sharing the detailed vertex buffers. Copy materials before re-shading.
function protectReliefs(full: T.Group, travelModel: T.Group, phase: Phase) {
  completeWalk(full, travelModel);
  if (phase !== 'qing') return;
  const closeCarvings = ['gutter', 'gutter.lion', 'stairs', 'pool.lotus'];
  const near = new T.Group(),
    far = new T.Group();
  for (const key of closeCarvings) {
    const original = full.children.find((o) => o.userData.subject === key);
    const coarse = travelModel.children.find((o) => o.userData.subject === key);
    if (!original || !coarse) continue;
    const replacement = original.clone(true);
    replacement.traverse((o) => {
      if (o instanceof T.Mesh) o.material = o.material.clone();
    });
    near.add(replacement);
    far.add(coarse);
  }
  if (!near.children.length) return;
  travelModel.add(near, far);
  near.visible = false;
  return (camera: T.PerspectiveCamera) => {
    // Use the fifty water seats as fixed landmarks. Enter at 5.2 m,
    // leave at 6.5 m, and extend the range for narrow telephoto views.
    const range =
      (near.visible ? 6.5 : 5.2) * Math.max(1, 0.35 / Math.tan((camera.fov * Math.PI) / 360));
    const p = camera.position;
    near.visible = basins.some(
      ({ x, y, z }) => (x - p.x) ** 2 + (y + p.z) ** 2 + (z - p.y) ** 2 < range * range,
    );
    far.visible = !near.visible;
  };
}

export function createViewer(
  canvas: HTMLCanvasElement,
  low: boolean,
  lighting: Lighting = defaultLight,
  onDetail?: () => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.info.autoReset = false;
  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const software = debug
    ? /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))
    : false;
  const contact = recess(renderer, low);
  const cache = backdrop(renderer, software);
  const folio = livingPrint(renderer);
  const motion =
    (software || low) && renderer.extensions.has('EXT_color_buffer_float')
      ? movementPass(renderer)
      : undefined;
  const camera = new T.PerspectiveCamera(44, 1.6, 0.055, 200);
  const air = mist(renderer, camera, low);
  let beam: T.DirectionalLight | undefined;
  let cone: ReturnType<typeof facing> | undefined;
  let zoomCarvings: ReturnType<typeof protectReliefs>;
  let relief: (() => void) | undefined;
  let setSky: ReturnType<typeof travelSky> | undefined;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const field = makeField();
  const glazing = windows(renderer, low, field);
  const plants = plantSources(software);
  const dataTextures = new Map<string, T.Texture>();
  async function texture(urlName: string, signal: AbortSignal, ground = false) {
    const cached = dataTextures.get(urlName);
    if (cached) return cached;
    const response = await fetch(urlName, { signal });
    if (!response.ok) throw Error('Data texture: ' + response.status);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    try {
      const sky = await new T.TextureLoader().loadAsync(url);
      if (signal.aborted) {
        sky.dispose();
        signal.throwIfAborted();
      }
      if (ground) {
        // The contact map holds visibility and height. Read only level 0
        // so a nearby vertical wall doesn't leak across a lower mip.
        sky.flipY = false;
        sky.format = T.RGFormat;
        sky.generateMipmaps = false;
        sky.minFilter = T.LinearFilter;
      } else {
        if (urlName === cloudsURL) sky.flipY = false;
        else sky.wrapT = T.RepeatWrapping;
        sky.wrapS = T.RepeatWrapping;
        dataTextures.set(urlName, sky);
      }
      return sky;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const useCourtSky = { value: true };
  const pickRay = new T.Raycaster();
  let scene = new T.Scene();
  pickRay.params.Points.threshold = 0.025;
  let study: ReturnType<typeof figure> | undefined;
  let casts: ReturnType<typeof castings> | undefined;
  let finish: ReturnType<typeof copper> | undefined;
  let drawn = false,
    drawCount = 0;
  let base = new T.Group(),
    full = new T.Group(),
    walk: T.Group | undefined;
  let planting = new T.Group(),
    fastPlanting: T.Group | undefined;
  let layersVisible: Layers = fresh();
  let water: ReturnType<typeof createWater> | undefined;
  let birds: ReturnType<typeof swifts> | undefined;
  let surface: CourtSurface | undefined;
  function resize(width: number, height: number, scale = 1) {
    const base = Math.min(
      window.devicePixelRatio,
      low ? 1.2 : 1.65,
      Math.sqrt((low ? 1050000 : 2350000) / (width * height)),
    );
    // A pixel cap avoids undersampling narrow software-rendered viewports.
    const density =
      software && scale < 1 ? Math.min(base * 0.85, Math.sqrt(288000 / (width * height))) : base * scale;
    const w = Math.max(1, Math.round(width * density)),
      h = Math.max(1, Math.round(height * density));
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false);
      cache.clear();
    }
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  // A change of light reuses the packed glTF of this period. Do not hold a
  // second decoded scene or cache neighbouring periods while comparing them.
  const packed = new Map<string, ArrayBuffer>();
  const invalid = new Set<string>();
  let period: Phase | undefined;
  async function modelAt(asset: string, signal: AbortSignal) {
    const hit = packed.get(asset);
    if (hit) return loader.parseAsync(unpackCourt(hit), '');
    try {
      const response = await fetch(asset, { signal, cache: invalid.has(asset) ? 'reload' : 'default' });
      if (!response.ok) throw Error('GLB: ' + response.status);
      // Static hosts need no special content-encoding rules. Some servers
      // transparently expand .gz, so detect the gzip header before inflating.
      let buffer = await response.arrayBuffer();
      if (buffer.byteLength >= 2 && new DataView(buffer).getUint16(0) === 0x1f8b) {
        const bytes = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
        buffer = await new Response(bytes).arrayBuffer();
      }
      signal.throwIfAborted();
      // A fallback HTML page can arrive with a 200 response. Only cache a
      // successfully decoded binary. Bypass a bad HTTP cache entry on retry.
      const glb = unpackCourt(buffer);
      const header = new DataView(glb);
      if (
        header.byteLength < 20 ||
        header.getUint32(0) !== 0x676c5446 ||
        header.getUint32(4, true) !== 2 ||
        header.getUint32(8, true) !== glb.byteLength
      )
        throw Error('GLB: invalid binary');
      const model = await loader.parseAsync(glb, '');
      if (!signal.aborted) {
        invalid.delete(asset);
        if (period && (asset === assets[period] || asset === walkers[period])) packed.set(asset, buffer);
      }
      return model;
    } catch (e) {
      if (!signal.aborted) invalid.add(asset);
      throw e;
    }
  }
  async function prepare(phase: Phase, signal: AbortSignal) {
    const [model, atlas, mineral, floor, ornament] = await Promise.all([
      modelAt(assets[phase], signal),
      texture(cloudsURL, signal),
      texture(mineralURL, signal),
      texture(receivers[phase], signal, true),
      texture(ornamentURL, signal),
    ]);
    const next = new T.Scene();
    next.userData.floor = floor;
    let nextWater: typeof water;
    const frame = new T.Group();
    next.add(frame);
    frame.add(model.scene);
    if (signal.aborted) {
      free(next);
      signal.throwIfAborted();
    }
    const hdr =
      renderer.extensions.has('EXT_color_buffer_float') ||
      renderer.extensions.has('EXT_color_buffer_half_float');
    const { sky, sun } = lightScene(next, phase, field, low, hdr, atlas, lighting);
    prepareShadow(sun.shadow, renderer.capabilities.maxTextureSize);
    const grove = createGarden(phase, low, false, lighting, plants);
    const shade = () => {
      if (nextWater && materials.assembled.value) glazing.render(next, camera, nextWater.node);
      contact.render(camera, model.scene, sun);
    };
    const materials: CourtSurface = {
      recess: contact,
      glazing,
      phase,
      low,
      lighting,
      field,
      mineral,
      ornament,
      atlas,
      floor,
      fence: { value: true },
      court: useCourtSky,
      assembled: { value: true },
      spill: { value: false },
      foliage: { value: true },
    };
    try {
      const skyApproximation =
        software && next.environment instanceof T.DataTexture
          ? diffuseBands(next.environment)
          : undefined;
      if (low) treadShadows(model.scene);
      if (phase === 'qing')
        nextWater = createWater(next, renderer, low, field, software, lighting === 'rain', model.scene);
      materials.mirror = nextWater;
      dress(model.scene, materials, skyApproximation);
      frame.add(sky);

      grove.userData.subject = 'planting';
      frame.add(grove);
      if (lighting === 'rain') air.bind(frame, sun);
      visibleRuns(frame, camera, software && phase === 'qing');
      next.updateMatrixWorld(true);
      next.traverse((o) => {
        o.matrixAutoUpdate = false;
      });
    } catch (e) {
      nextWater?.dispose();
      free(next);
      throw e;
    }
    return { model, next, nextWater, frame, grove, sun, sky, materials, shade };
  }
  async function load(phase: Phase, signal: AbortSignal, light: Lighting = lighting) {
    if (period !== phase) {
      packed.clear();
      period = phase;
    }
    lighting = light;
    const { model, next, nextWater, frame, grove, sun, sky, materials, shade } = await prepare(
      phase,
      signal,
    );
    if (signal.aborted) {
      nextWater?.dispose();
      free(next);
      signal.throwIfAborted();
    }
    closeStudy();
    water?.dispose();
    free(scene);
    scene = next;
    glazing.invalidate();
    beam = lighting === 'rain' ? sun : undefined;
    surface = materials;
    cache.clear();
    base = frame;
    full = model.scene;
    relief = shade;
    planting = grove;
    fastPlanting = undefined;
    setSky = undefined;
    cone = undefined;
    zoomCarvings = undefined;
    walk = undefined;
    layersVisible = fresh();
    if (software || low)
      void modelAt(walkers[phase], signal)
        .then((result) => {
          if (signal.aborted || scene !== next) {
            const unused = new T.Scene();
            unused.add(result.scene);
            free(unused);
            return;
          }
          const candidate = result.scene;
          const pending = new T.Scene();
          pending.add(candidate);
          try {
            const zoom = protectReliefs(full, candidate, phase);
            dress(candidate, materials);
            travel(candidate, sun, materials, software);
            if (software) {
              const simplified = createGarden(phase, true, true, lighting, plants);
              // In the software pass, draw foliage after the solid court.
              // The baked tint on each branch already varies along its length.
              simplified.renderOrder = 1;
              simplified.traverse((o) => {
                if (!(o instanceof T.Mesh)) return;
                const { alphaTest, map, side } = o.material;
                map.anisotropy = 1;
                o.material.dispose();
                o.material = new T.MeshBasicMaterial({
                  vertexColors: true,
                  alphaTest,
                  map,
                  side,
                  color: lighting === 'moon' ? 0x838fa1 : lighting === 'rain' ? 0xcacec7 : 0xd3d7ce,
                });
                if (lighting === 'rain') movingLeaves(o.material, sun);
              });
              simplified.userData.subject = 'planting';
              simplified.visible = false;
              base.add(simplified);
              fastPlanting = simplified;
              setSky = travelSky(renderer, sky);
              cone = facing(candidate);
            }
            candidate.updateMatrixWorld(true);
            candidate.traverse((o) => {
              o.matrixAutoUpdate = false;
            });
            candidate.visible = false;
            filter(candidate, layersVisible);
            base.add(candidate);
            walk = candidate;
            zoomCarvings = zoom;
          } catch (e) {
            free(pending);
            throw e;
          }
        })
        .catch((e) => {
          if (!signal.aborted) console.warn('Using full detail for travel', e);
        });
    water = nextWater;
    birds = water && lighting !== 'moon' ? swifts() : undefined;
    if (birds) water!.node.add(birds.mesh);
    renderer.shadowMap.needsUpdate = true;
    drawn = false;
  }
  function filter(root: T.Group, state: Layers) {
    root.traverse((o) => {
      const key: string | undefined = o.userData.subject;
      if (!key || key === 'ground') return;
      if (key === 'planting') o.visible = state.vegetation;
      else if (key === 'site.fence') o.visible = state.fence;
      else if (['shell', 'plinth', 'rockery'].includes(key)) o.visible = state.anchors;
      else if (key.startsWith('zodiac.')) o.visible = state.anchors && state.setting;
      else o.visible = state.setting;
    });
  }
  function layers(state: Layers) {
    layersVisible = state;
    filter(base, state);
    if (surface) {
      surface.assembled.value = state.anchors && state.setting;
      surface.foliage.value = state.vegetation;
      surface.fence.value = surface.phase !== 'site' || state.fence;
    }
    if (water) water.node.visible = state.setting && state.anchors;
    water?.invalidate();
    glazing.invalidate();
    cache.clear();
    renderer.shadowMap.needsUpdate = true;
  }
  function closeStudy() {
    study?.dispose();
    study = undefined;
    casts?.dispose();
    casts = undefined;
    finish?.dispose();
    finish = undefined;
  }
  function examine(
    name: string | undefined,
    panel: HTMLElement,
    head = false,
    alternate = false,
    keep = false,
  ) {
    cache.clear();
    if (name) {
      finish ??= copper(field);
      study ??= figure(full, scene.environment, panel, finish);
      casts ??= castings(
        async (asset, signal) => {
          const model = await modelAt(asset, signal);
          if (!signal.aborted) finish?.dress(model.scene);
          return model.scene;
        },
        (group) => free(new T.Scene().add(group)),
      );
      const piece = casts.select(
        name,
        head,
        (ready) => {
          if (ready) {
            study?.show(name, head, ready, true);
            renderer.shadowMap.needsUpdate = true;
          }
          onDetail?.();
        },
        alternate,
      );
      // Keep the previous version in view while the next one is fetched.
      // The independent study never substitutes into the court or the print.
      if (piece || !keep) study.show(name, head, piece, keep);
    } else {
      closeStudy();
    }
    renderer.shadowMap.needsUpdate = true;
    water?.invalidate();
  }
  function pose(v: View) {
    camera.position.set(v.x, v.z, -v.y);
    camera.rotation.set(v.pitch, -v.yaw, 0, 'YXZ');
    camera.fov = verticalField(v.fov, camera.aspect);
    if (shiftX || shiftY) {
      const { aspect } = camera;
      camera.setViewOffset(aspect, 1, aspect * shiftX, shiftY, aspect, 1);
    } else if (camera.view?.enabled) camera.clearViewOffset();
    else camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function draw(
    v: View,
    t = 0,
    show: WaterState = 'horse',
    moving = false,
    ink: Ink = 'colour',
    animated = false,
    lift?: import('./living-print.ts').Lift,
  ) {
    drawCount++;
    contact.clear();
    glazing.clear();
    useCourtSky.value = !study;
    if (study) {
      // A seat on the turntable can share its material with the court.
      air.start();
      renderer.info.reset();
      study.draw(
        renderer,
        canvas.clientWidth,
        canvas.clientHeight,
        software && moving ? motion?.render : undefined,
      );
      return false;
    }
    pose(v);
    renderer.info.reset();
    const fast = moving && (low || software) && !renderer.shadowMap.needsUpdate;
    full.visible = !walk || !fast;
    if (walk) walk.visible = fast;
    if (fast && walk) {
      zoomCarvings?.(camera);
      cone?.(camera);
    }
    setSky?.(fast);
    if (fastPlanting) {
      planting.visible = layersVisible.vegetation && !fast;
      fastPlanting.visible = layersVisible.vegetation && fast;
    }
    if (surface) surface.spill.value = !!water?.node.visible && show !== 'still';
    // Outside the basin's reflected field. Never freeze a passing bird into
    // an optical cache, reference study, comparison or printed exposure.
    if (birds) birds.mesh.visible = false;
    air.start(fast ? undefined : beam);
    const visible = water?.update(camera, t, show, fast);
    if (visible && animated && show !== 'still' && layersVisible.vegetation) birds?.update(t);
    if (visible && water && !moving && (show !== 'still' || focused))
      cache.render(scene, camera, base, water.node, show, relief);
    else {
      cache.clear();
      if (fast && motion) motion.render(scene, camera);
      else {
        if (!moving) relief?.();
        renderer.render(scene, camera);
        if (!moving || (!software && !low)) cache.finish(scene, camera);
      }
    }
    folio.show(ink, lighting, camera, fast, lift);
    drawn = true;
    return visible;
  }
  // Render one independent period into a disposable still using the same GL
  // context. No second loop, shadows or cross-period history on the divider.
  async function alternate(
    phase: Phase,
    v: View,
    t: number,
    show: Flow,
    layer: HTMLCanvasElement,
    signal: AbortSignal,
    forPrint = false,
  ) {
    const { next, nextWater, frame, materials, sun, shade } = await prepare(phase, signal);
    try {
      if (signal.aborted) return;
      pose(v);
      cache.clear();
      renderer.shadowMap.needsUpdate = true;
      // Reclaim the primary shadow target before drawing the second period.
      // Its depth depends on the period even when the two cameras coincide.
      scene.traverse((o) => {
        if (o instanceof T.DirectionalLight) {
          o.shadow.dispose();
          prepareShadow(o.shadow, renderer.capabilities.maxTextureSize);
        }
      });
      materials.spill.value = !!nextWater && show !== 'still';
      contact.clear();
      glazing.clear();
      air.start(lighting === 'rain' ? sun : undefined);
      // Match the primary view. The optical finish belongs to the opaque
      // court. Spray is layered on it even in a one-off comparator still.
      const visible = nextWater?.update(camera, t, show, false);
      if (visible && nextWater && show !== 'still')
        cache.render(next, camera, frame, nextWater.node, show, shade);
      else {
        shade();
        renderer.render(next, camera);
        cache.finish(next, camera);
      }
      layer.width = canvas.width;
      layer.height = canvas.height;
      const ctx = layer.getContext('2d', { alpha: false, willReadFrequently: forPrint });
      if (!ctx) throw Error('Comparison surface unavailable');
      ctx.drawImage(canvas, 0, 0);
    } finally {
      nextWater?.dispose();
      free(next);
      cache.clear();
      renderer.shadowMap.needsUpdate = true;
      if (!signal.aborted && !forPrint) draw(v, t, show);
    }
  }
  // Print from the live camera, at an independent pixel density. Keep the
  // exact aspect, layer mask and water instant, without the interface.
  function capture(view: View, time: number, show: Flow) {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const limit = low ? 1900 : 2560;
    const length = Math.min(
      limit,
      Math.sqrt((low ? 1_680_000 : 3_100_000) * Math.max(aspect, 1 / aspect)),
    );
    const w = Math.max(1, Math.round(length * Math.min(1, aspect)));
    const h = Math.max(1, Math.round(length * Math.min(1, 1 / aspect)));
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    cache.clear();
    draw(view, time, show);
    const pixels = document.createElement('canvas');
    pixels.width = w;
    pixels.height = h;
    const context = pixels.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!context) throw Error('2D canvas unavailable');
    try {
      context.drawImage(canvas, 0, 0);
      return context.getImageData(0, 0, w, h);
    } finally {
      pixels.width = pixels.height = 1;
    }
  }
  // Each print in the series uses a complete, independently lit period.
  // Restore the primary layer mask before yielding to any other UI event.
  async function west(phase: Phase, view: View, time: number, show: Flow, signal: AbortSignal) {
    signal.throwIfAborted();
    const w = low ? 1296 : 1944,
      h = low ? 576 : 864;
    const plate = document.createElement('canvas');
    plate.width = w;
    plate.height = h;
    const context = plate.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!context) throw Error('2D canvas unavailable');
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    cache.clear();
    try {
      if (phase === period) {
        const keep = layersVisible;
        try {
          layers(fresh());
          draw(view, time, show);
          context.drawImage(canvas, 0, 0);
        } finally {
          layers(keep);
        }
      } else {
        await alternate(phase, view, time, show, plate, signal, true);
        signal.throwIfAborted();
      }
      return context.getImageData(0, 0, w, h);
    } finally {
      plate.width = plate.height = 1;
    }
  }
  function focusAt(x: number, y: number) {
    if (!drawn || !focused) return;
    pickRay.setFromCamera(new T.Vector2(x * 2 - 1, 1 - 2 * y), camera);
    // Exclude the hidden movement mesh, foliage cards and point sprites.
    // A visible sheet or a jet can itself lie in front of the sculpture.
    const roots: T.Object3D[] = [full];
    if (water) roots.push(water.node);
    for (const hit of pickRay.intersectObjects(roots)) {
      if (!(hit.object instanceof T.Mesh)) continue;
      let parent: T.Object3D | null = hit.object;
      while (parent?.visible) parent = parent.parent;
      if (parent) continue;
      return -hit.point.applyMatrix4(camera.matrixWorldInverse).z;
    }
  }
  function pick(x: number, y: number) {
    if (!drawn) return;
    pickRay.setFromCamera(new T.Vector2(x * 2 - 1, 1 - 2 * y), camera);
    for (const hit of pickRay.intersectObjects(scene.children)) {
      // Alpha-tested cards include clear areas. Keep the solid trunks and
      // the floor pickable, and let branches reveal what lies underneath.
      if (hit.object instanceof T.Mesh && hit.object.material.alphaTest > 0) continue;
      let parent: T.Object3D | null = hit.object;
      while (parent?.visible) parent = parent.parent;
      if (parent) continue;
      for (let node: T.Object3D | null = hit.object; node; node = node.parent) {
        const subject: unknown = node.userData.subject;
        if (typeof subject === 'string') return subject;
      }
    }
  }
  function stats() {
    const { calls, triangles, points } = renderer.info.render;
    return {
      drawCount,
      calls,
      triangles,
      points,
      cached: cache.restored(),
      walk: walk?.visible,
      reflection: water?.stats(),
      glass: glazing.stats(),
      contact: contact.stats(),
      ...renderer.info.memory,
      width: canvas.width,
      height: canvas.height,
    };
  }
  function dispose() {
    closeStudy();
    water?.dispose();
    free(scene);
    packed.clear();
    invalid.clear();
    contact.dispose();
    glazing.dispose();
    cache.dispose();
    folio.dispose();
    motion?.dispose();
    for (const t of dataTextures.values()) t.dispose();
    dataTextures.clear();
    field.dispose();
    plants.dispose();
    air.dispose();
    renderer.dispose();
  }
  function orbit(yaw: number, pitch: number, zoom: number = 1) {
    study?.look(yaw, pitch, zoom);
  }
  async function portraitExposure(name: string, yaw: number, pitch: number, signal: AbortSignal) {
    if (!casts || !study) throw Error('No display');
    const piece = await casts.plate(name, signal);
    signal.throwIfAborted();
    const pixels = document.createElement('canvas');
    const w = (pixels.width = low ? 443 : 620);
    const h = (pixels.height = low ? 357 : 500);
    renderer.setSize(w, h, false);
    const ctx = pixels.getContext('2d', { alpha: true, willReadFrequently: true });
    if (!ctx) throw Error('No drawing surface');
    try {
      study.plate(renderer, name, piece, yaw, pitch);
      ctx.drawImage(canvas, 0, 0);
      return ctx.getImageData(0, 0, w, h);
    } finally {
      pixels.width = pixels.height = 1;
    }
  }
  let focused = false;
  let shiftX = 0,
    shiftY = 0;
  function invalidateStudy() {
    renderer.shadowMap.needsUpdate = true;
    water?.invalidate();
    glazing.invalidate();
    cache.clear();
  }
  const releaseStudy = (group: T.Group) => free(new T.Scene().add(group));
  return {
    focusAt,
    carvings(redraw: () => void) {
      return carvingStudy(
        full,
        async (asset, signal) => {
          const { scene: parts } = await modelAt(asset, signal);
          if (!signal.aborted && surface) {
            const sky =
              software && scene.environment instanceof T.DataTexture
                ? diffuseBands(scene.environment)
                : undefined;
            dress(parts, surface, sky);
            visibleRuns(parts, camera);
          }
          return parts;
        },
        releaseStudy,
        invalidateStudy,
        redraw,
      );
    },
    portraits(redraw: () => void) {
      return portraitSession(
        full,
        field,
        lighting === 'moon' ? 0.108 : 0.29,
        async (asset, signal) => (await modelAt(asset, signal)).scene,
        releaseStudy,
        invalidateStudy,
        redraw,
      );
    },
    focus(distance = 0, aperture = 1, offsetX = 0, offsetY = 0) {
      shiftX = offsetX;
      shiftY = offsetY;
      focused = distance > 0;
      cache.focus(distance, aperture);
    },
    draw,
    resize,
    load,
    pick,
    stats,
    layers,
    compare: alternate,
    capture,
    west,
    portraitExposure,
    dispose,
    software,
    examine,
    casting: () => casts?.state(),
    lamp: (degrees: number) => {
      study?.moveLight(degrees);
      renderer.shadowMap.needsUpdate = true;
    },
    orbit,
    resetFigure: () => study?.reset(),
  };
}
