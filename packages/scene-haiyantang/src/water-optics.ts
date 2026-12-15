import * as T from 'three';
import plan from './layout.json' with { type: 'json' };

// The limestone bed in court.paving has its top at -0.69 + 0.075 m.
// Neither this depth nor the clarity of the water is a measured value.
const depth = plan.water - (-0.69 + 0.075);
const eta = 1 / 1.333;
const tile = 3.6;
const size = 256; // The periodic lookup wraps with a power-of-two mask.
const step = tile / size;
const tau = 2 * Math.PI;

// Signed bank distance for ambient occlusion and for refracted sight lines.
// The outline is symmetric. Use the inner 13 cm of the lip and a round base
// for the central urn, stopping the distance field at 1.5 metres.
export function shoreDistance() {
  const edges = plan.basin.slice(1).map(([x, y], i) => {
    const [x0, y0] = plan.basin[i] as [number, number];
    const dx = x! - x0,
      dz = y0 - y!;
    return { x0, z0: -y0, dx, dz, scale: 1 / (dx * dx + dz * dz), lip: i < 16 ? 0.13 : 0 };
  });
  const coast = new Uint8ClampedArray(size * size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size / 2; i++) {
      const x = 10 - ((i + 0.5) * 20) / size;
      const z = ((j + 0.5) * 20) / size;
      const urn = Math.hypot(x, z + plan.fountain[1]!) - 0.78;
      let nearest = 4,
        shift = 0,
        inside = false;
      for (const e of edges) {
        const u = x - e.x0,
          v = z - e.z0;
        // Cast toward +X on the symmetric half of the outline.
        const spans = e.dz > 0 ? v >= 0 && v < e.dz : v < 0 && v >= e.dz;
        if (spans && u < (v * e.dx) / e.dz) inside = !inside;
        const along = Math.min(1, Math.max(0, (u * e.dx + v * e.dz) * e.scale));
        const ax = u - along * e.dx,
          az = v - along * e.dz;
        const d = ax * ax + az * az;
        if (d < nearest) {
          nearest = d;
          shift = e.lip;
        }
      }
      const bank = (inside ? 1 : -1) * Math.sqrt(nearest) - shift;
      const at = j * size;
      coast[at + i] = coast[at + size - 1 - i] = 255 * (0.25 + 0.5 * Math.min(bank, urn));
    }
  }
  return coast;
}

// A periodic surface in physical units. Each constituent wave has an integer
// wave vector in tile space so translation across a seam preserves the slope.
// Refract parallel rays through the field into a second array and count their
// density on the bed to estimate the caustic pattern.
function waterTile(direction: T.Vector3) {
  const n = size * size;
  const sx = new Float32Array(n),
    sz = new Float32Array(n);
  const caustic = new Float32Array(n);
  const disturbance = new Float32Array(n);
  const data = new Uint8ClampedArray(n * 4);
  const lut = new Float32Array(size);
  let seed = 1792;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let wave = 0; wave < 42; wave++) {
    const phase = rand() * tau;
    const angle = wave < 14 ? 1.03 + (rand() - 0.5) * 1.77 : Math.PI * rand();
    const scale = wave < 14 ? 3 + 8 * rand() : 12 + 17 * rand();
    const kx = Math.round(Math.sin(angle) * scale),
      kz = Math.round(Math.cos(angle) * scale);
    const strength = (wave < 14 ? 0.015 : 0.0078) / scale;
    for (let i = 0; i < size; i++) lut[i] = Math.sin((tau * i) / size + phase) * strength;
    let at = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const w = lut[(x * kx + y * kz) & (size - 1)]!;
        sx[at] = sx[at]! + w * kx;
        sz[at] = sz[at]! + w * kz;
        if (wave >= 14) disturbance[at] = disturbance[at]! + w * scale;
        at++;
      }
    }
  }
  const tap = (x: number, y: number, density: number) => {
    const at = (y & (size - 1)) * size + (x & (size - 1));
    caustic[at] = caustic[at]! + density;
  };
  const light = direction.clone().negate();
  const transmit = (out: T.Vector3, n: T.Vector3) => {
    const cos = -light.dot(n);
    const bend = eta * cos - Math.sqrt(1 - eta * eta * (1 - cos * cos));
    return out.copy(light).multiplyScalar(eta).addScaledVector(n, bend);
  };
  const flat = transmit(new T.Vector3(), new T.Vector3(0, 1, 0));
  const normal = new T.Vector3(),
    ray = new T.Vector3();
  for (let i = 0; i < n; i++) {
    normal.set(sx[i]!, 1, sz[i]!).normalize();
    transmit(ray, normal);
    // Omit the constant translation due to oblique incidence here. It is
    // applied separately to both moving layers by the fragment shader.
    const x = (i % size) + ((flat.x / flat.y - ray.x / ray.y) * depth) / step;
    const y = Math.floor(i / size) + ((flat.z / flat.y - ray.z / ray.y) * depth) / step;
    const x0 = Math.floor(x),
      y0 = Math.floor(y);
    const a = x - x0,
      b = y - y0;
    tap(x0, y0, (1 - a) * (1 - b));
    tap(x0 + 1, y0, a * (1 - b));
    tap(x0, y0 + 1, (1 - a) * b);
    tap(x0 + 1, y0 + 1, a * b);
  }
  for (let i = 0; i < n; i++) {
    data[i * 4] = 127.5 + sx[i]! * 990;
    data[i * 4 + 1] = 127.5 + sz[i]! * 990;
    data[i * 4 + 2] = 63.75 * caustic[i]!;
    data[i * 4 + 3] = 127.5 + disturbance[i]! * 1000;
  }
  const texture = new T.DataTexture(new Uint8Array(data.buffer), size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return { texture, flat };
}

export function poolLight(scene: T.Scene) {
  const light = scene.children.find((c): c is T.DirectionalLight => c instanceof T.DirectionalLight)!;
  const hemi = scene.children.find((c): c is T.HemisphereLight => c instanceof T.HemisphereLight);
  const moon = scene.userData.light === 'moon';
  const direction = light.position.clone().normalize();
  const radiance = light.color.clone().multiplyScalar(light.intensity / Math.PI);
  const sky =
    hemi?.color.clone().multiplyScalar(hemi.intensity / Math.PI) ?? new T.Color(0.24, 0.33, 0.49);
  const upper = new T.Color(moon ? 0x84a3cc : 0xb3cff0).multiplyScalar(scene.environmentIntensity * 0.7);
  sky.add(upper);
  const shadow = { value: null as T.Texture | null };
  const bind = () => {
    shadow.value = light.shadow.map?.depthTexture ?? null;
  };
  return {
    direction,
    bind,
    uniforms: {
      lightDirection: { value: direction },
      sunColour: { value: radiance },
      skyColour: { value: sky },
      sunCamera: { value: light.shadow.matrix },
      depthMap: shadow,
    },
  };
}

export type PoolLight = ReturnType<typeof poolLight>;

export const sunLight = /* glsl */ `
  uniform vec3 lightDirection, sunColour, skyColour;
  uniform mat4 sunCamera;
  uniform highp sampler2DShadow depthMap;
  float direct(vec3 p) {
    vec3 q=(sunCamera*vec4(p,1.)).xyz;
    if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;
    return texture(depthMap,vec3(q.xy,q.z-.00015));
  }
`;

const waterVertex = /* glsl */ `
  varying vec3 poolPosition;
  #include <fog_pars_vertex>
  void main(){
    poolPosition=position;
    vec4 mvPosition=viewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;

const waterFragment = /* glsl */ `
  varying vec3 poolPosition;
  uniform sampler2D uWaves, uLanding, uMirror, uTile;
  uniform float seconds, flowing, historyWeight, depth, scale;
  uniform vec2 fountain, shift;
  uniform bool useMirror;
  uniform mat4 reflectedCamera;
  ${sunLight}
  #include <fog_pars_fragment>

  vec2 mapCoord(vec2 at) {
    return (at+vec2(10.,0.))*.05;
  }

  // Outside the previous camera, fall back to broad bands of stone,
  // vegetation and sky. Reuse the ray and wall bounds from reprojection.
  vec3 horizon(vec3 hit,vec3 ray,vec2 distances,float nearUrn) {
    float across=smoothstep(-5.,6.,distances.y-distances.x);
    vec2 face=-sign(ray.xz)*vec2(across,1.-across);
    face.x-=.173*hit.x*(1.-across);
    face*=inversesqrt(max(.36,dot(face,face)));
    float facing=max(.0,dot(lightDirection.xz,mix(face,-ray.xz,nearUrn)));
    float west=(1.-across)*step(.0,ray.z);
    float height=mix(mix(4.7,1.58,across),.38,west);
    height=mix(height,1.5,nearUrn);
    float lintel=smoothstep(height-.64,height+.53,hit.y);
    vec2 uv=hit.xz*.213+hit.y*vec2(.395,.682);
    float detail=textureLod(uWaves,uv,1.81).r;
    vec3 rock=vec3(.38,.363,.31)*(skyColour+sunColour*facing);
    rock*=mix(.35,1.,smoothstep(.03,.56,hit.y))*(.15+1.62*detail);
    vec3 sky=skyColour*mix(vec3(.15,.18,.155),vec3(1.17,1.19,1.28),smoothstep(.03,.51,ray.y));
    return mix(rock,sky,lintel);
  }

  vec3 imageOfCourt(vec3 toEye,vec3 n){
    vec3 mirrorRay=vec3(-toEye.x,toEye.y,-toEye.z);
    vec3 ray=reflect(-toEye,n);
    vec2 walls=mix(vec2(-10.7,0.),vec2(10.7,19.),step(vec2(0.),mirrorRay.xz));
    vec2 d=abs(walls-poolPosition.xz)/max(abs(mirrorRay.xz),vec2(.0001));
    float travel=min(d.x,d.y);
    // A ripple immediately below the central stone reflects a much
    // shorter path than a ripple looking past it at the winding steps.
    vec2 offset=fountain-poolPosition.xz;
    float foot=dot(offset,mirrorRay.xz)/max(.01,dot(mirrorRay.xz,mirrorRay.xz));
    float miss=length(offset-mirrorRay.xz*foot);
    float nearUrn=(1.-smoothstep(.48,1.09,miss))*(1.-smoothstep(1.44,2.16,foot*mirrorRay.y));
    travel=mix(travel,min(travel,max(.06,foot-.61)),nearUrn*smoothstep(.01,.37,foot));
    // Continue the reflected ray to an approximate enclosing wall.
    // This works also for motion reprojected into the last full image.
    vec3 hit=poolPosition+ray*travel;
    vec4 p=reflectedCamera*vec4(hit,1.);
    vec2 uv=p.xy/max(.001,p.w)*.5+.5;
    float weight=useMirror?1.:historyWeight*step(.2,p.w);
    vec2 margin=.5-abs(uv-.5);
    weight*=smoothstep(0.,.052,min(margin.x,margin.y));
    // Preserve the thin reflected jets with a small bias. The mip chain
    // filters steeper derivatives at grazing angles.
    vec3 reflected=texture2D(uMirror,clamp(uv,.002,.998),-1.08).rgb;
    if(weight>=.999)return reflected;
    return mix(horizon(hit,ray,d,nearUrn),reflected,weight);
  }

  void main() {
    vec2 at=poolPosition.xz;
    vec3 eye=normalize(cameraPosition-poolPosition);
    vec4 broad=texture2D(uWaves,at*.083);
    vec2 advect=vec2(.126,.081)*seconds;
    mat2 turn=mat2(.80,.60,-.60,.80);
    vec2 layer1=at+advect, layer2=turn*at*1.38-seconds*vec2(.089,.225)+.195*broad.r;
    vec4 waves1=texture2D(uTile,layer1*scale);
    vec4 waves2=texture2D(uTile,layer2*scale);
    vec4 impact=texture2D(uLanding,mapCoord(at));
    float bank=max(0.,impact.a*2.-.5);
    float approach=smoothstep(.0,.59,bank);
    float reach=2.*impact.b;
    vec2 radial=(impact.rg-.5)*4./max(.09,reach);
    vec2 outer=at-fountain;
    float rho=length(outer);
    float jet=flowing*(1.-smoothstep(.0,2.,reach));
    float basin=flowing*(1.-smoothstep(1.15,4.65,rho));
    float grit=waves1.w+waves2.w-1.;
    float train=sin(20.5*reach-10.3*seconds+grit*.9);
    float secondary=sin(14.*rho-7.9*seconds+.43*train+1.32*grit+broad.r);
    vec2 slope=((waves1.xy-.5)+((waves2.xy-.5)*turn)*.58)*.14;
    slope*=mix(.19,1.,flowing)*mix(.62,1.,approach);
    slope+=radial*(train*.075*jet)+outer/max(.3,rho)*secondary*.034*basin;
    vec3 n=normalize(vec3(slope.x,1.,slope.y));
    vec3 ray=refract(-eye,n,.75019);
    // Follow the underwater ray. Where the ray crosses a submerged wall
    // before reaching the bed, use the shorter distance to that stone.
    vec2 offset=ray.xz*(depth/max(.2,-ray.y));
    float endBank=texture2D(uLanding,mapCoord(at+offset)).a*2.-.5;
    float wall=1.-smoothstep(-.12,.063,endBank);
    float through=mix(depth,clamp(depth*bank/max(.025,bank-endBank),.04,depth),wall);
    vec2 path=(offset-shift)*(through/depth);
    vec2 bed=at+offset*(through/depth);
    vec4 mineral=texture2D(uWaves,bed*.31);
    float mottling=1.+(mineral.r-.5)*.42+(mineral.a-.5)*.13+(broad.r-.5)*.39;
    vec3 scatter=vec3(.034,.087,.083);
    vec3 stone=mix(vec3(.46,.434,.34),vec3(.61,.51,.39),wall)*mottling;
    vec3 transmission=exp(-vec3(1.62,.93,.84)*through*(1./max(.1,-ray.y)+length(vec3(shift/depth,1.))));
    float sunlit=direct(poolPosition+vec3(path.x,0.,path.y));
    float a=texture2D(uTile,(layer1+path)*scale).b;
    float b=texture2D(uTile,(layer2+turn*path*1.38)*scale).b;
    float energy=1.+(a*b*16.-1.)*.54*flowing;
    vec3 day=sunColour*max(.0,lightDirection.y)*sunlit;
    vec3 incident=skyColour+day*energy;
    float occlusion=mix(.42,1.,approach);
    vec3 below=(stone*incident*transmission+scatter*(skyColour+day)*(1.-transmission))*occlusion;
    vec3 reflected=imageOfCourt(eye,n);
    float grazing=1.-clamp(dot(eye,n),.0,1.);
    float fresnel=.037+.923*pow(grazing,4.3);
    float visibility=direct(poolPosition);
    vec3 h=normalize(eye+lightDirection);
    float glancing=max(0.,1.-dot(h,n));
    float glint=exp2(-2700.*glancing)*1.95+exp2(-260.*glancing)*.1;
    vec3 colour=mix(below,reflected*vec3(.938,.98,1.),fresnel);
    colour+=sunColour*visibility*glint;
    vec3 white=(skyColour+sunColour*(.68*visibility))*vec3(.95,.977,1.);
    float pocket=(1.-smoothstep(3.6,4.55,at.y))*(1.-smoothstep(1.76,2.31,abs(at.x)));
    float broken=jet*(1.-smoothstep(.078-.06*pocket,.35-.19*pocket,reach+.12*grit));
    if (broken>.001) {
      vec4 froth=texture2D(uWaves,(at-radial*.023*train-slope*.19)*.085);
      // Air gathers densely at a landing and separates into tiny flecks
      // at its edge. Use only a hint of the light along outgoing ripples.
      float centre=1.-smoothstep(.03,.16,reach);
      float beads=smoothstep(.42,.88,froth.a+grit*.35);
      float bubble=.21+.34*centre+.41*beads;
      if(pocket>0.){
       vec2 cell=at*2.68+turn*advect*.8+.018*slope;
       vec4 spume=texture2D(uWaves,cell);
       vec4 gaps=texture2D(uWaves,at*.6-advect*.29);
       float airy=smoothstep(.29,.65,spume.a*.67+spume.g*.56+.37*(gaps.r-.5)-.16);
       bubble=mix(bubble,clamp(.038+.116*centre+.73*airy+.16*beads,.0,1.),pocket);
      }
      colour=mix(colour,white,broken*bubble);
    }
    float flicker=max(.0,train-.67)*jet+max(.0,secondary-.83)*basin;
    colour+=white*flicker*(.079+.12*grit);
    gl_FragColor=vec4(max(colour,vec3(0.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function waterSurface(light: PoolLight, uniforms: T.ShaderMaterialParameters['uniforms']) {
  const { texture, flat } = waterTile(light.direction);
  const { fountain } = plan;
  const material = new T.ShaderMaterial({
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      ...uniforms,
      ...light.uniforms,
      uTile: { value: texture },
      fountain: { value: new T.Vector2(fountain[0]!, -fountain[1]!) },
      depth: { value: depth },
      shift: { value: new T.Vector2(flat.x, flat.z).multiplyScalar(-depth / flat.y) },
      scale: { value: 1 / tile },
    },
    fog: true,
    vertexShader: waterVertex,
    fragmentShader: waterFragment,
  });
  material.addEventListener('dispose', () => texture.dispose());
  return material;
}
