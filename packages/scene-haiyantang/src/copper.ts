import * as T from 'three';
import { courtShadow } from './shadow.ts';
import { dice } from './etching.ts';

// Local metal surface for the inspection room. Only the Horse has a relief
// of discontinuous rounded hairs around the orbit (S040). Stroke positions,
// amplitudes and wear are illustrative. The scale is in metres at the collar.
function orbitRelief() {
  const width = 1024,
    height = 768,
    density = 3200;
  const random = dice(20191115);
  const hills = new Float32Array(width * height);
  // Work in the vertical plane through the muzzle. Lift a bead of material
  // with a rounded profile, tapering each end instead of cutting a notch.
  function bead(depth: number, rise: number, radius: number, value: number) {
    const u = (depth + 0.015) * density;
    const v = (rise - 0.104) * density;
    const left = Math.max(0, Math.floor(u - radius)),
      right = Math.min(width - 1, Math.ceil(u + radius));
    const low = Math.max(0, Math.floor(v - radius)),
      high = Math.min(height - 1, Math.ceil(v + radius));
    for (let x = left; x <= right; x++) {
      for (let y = low; y <= high; y++) {
        const q = 1 - ((x - u) ** 2 + (y - v) ** 2) / (radius * radius);
        if (q > 0) hills[x + y * width] = Math.max(hills[x + y * width]!, value * q * q);
      }
    }
  }
  for (const sign of [-1, 1]) {
    for (let row = 0; row < 34; row++) {
      let start = -0.012 + random() * 0.029;
      const dy = (row + random() * 0.7) * 0.00232;
      const phi = random() * 6.283;
      const low = sign === -1;
      while (start < 0.261) {
        const length = 0.008 + 0.03 * random();
        const strength = 0.39 + 0.53 * random();
        const r = 1.91 + random() * 1.06;
        const limit = Math.ceil(length * density * 1.7);
        for (let i = 0; i < limit; i++) {
          const t = i / limit;
          const z = start + length * t;
          const d = z - 0.074;
          const arc = 0.026 * Math.exp((-d * d) / (0.00135 + dy * 0.044));
          const fall = d > 0 ? 0.43 : 0.081;
          const y =
            0.273 -
            fall * d +
            (low ? -0.005 : 0.004) +
            sign * (arc + dy) +
            0.0011 * Math.sin(65 * z + phi) +
            0.00022 * Math.sin(426 * z + phi + row);
          const taper = Math.pow(Math.sin(t * Math.PI), 0.49);
          bead(z, y, r * (0.54 + 0.46 * taper), strength * taper);
        }
        start += length + 0.0009 + random() * 0.007;
      }
    }
  }
  const data = new Uint8Array(hills.length * 4);
  for (let i = 0; i < hills.length; i++) {
    data[i * 4] = Math.round(127.5 - 121 * ((hills[i + 1] ?? 0) - (hills[i - 1] ?? 0)));
    data[i * 4 + 1] = Math.round(127.5 - 121 * ((hills[i + width] ?? 0) - (hills[i - width] ?? 0)));
    data[i * 4 + 2] = Math.round(255 * hills[i]!);
    data[i * 4 + 3] = 255;
  }
  const map = new T.DataTexture(data, width, height);
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const metal = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vFaceNormal;
  uniform sampler2D uNoise,uOrbit;
  uniform bool uHorse;
  uniform mat4 uLocal;
`;

// Separate the look of the shoulders and face. The court bake is absent in
// this room. Use the local occlusion from the dedicated study export.
const colour = /* glsl */ `
  vec3 n=normalize(vFaceNormal);
  vec3 p=vLocal;
  vec3 a=n*n;
  vec4 s=texture2D(uNoise,p.zy*3.3)*a.x+texture2D(uNoise,p.xz*3.3)*a.y+
         texture2D(uNoise,p.xy*3.3)*a.z;
  vec4 detail=texture2D(uNoise,vec2(p.x+.74*p.z,p.y-.34*p.z)*12.6);
  vec4 tone=texture2D(uNoise,vec2(p.x+.37*p.z,p.y+.58*p.z)*.57);
  float grade=.37*tone.r+.36*s.r+.27*detail.r;
  float freckle=.47*s.a+.26*detail.a+.27*s.r;
  float deposit=smoothstep(.454,.662,grade+.24*(.73-vColor.r)+.37*(freckle-.5));
  float pit=smoothstep(.625,.84,freckle);
  vec3 marks=vec3(.5,.5,0.);
  float placement=0.;
  float burnish=0.;
  float muzzle=0.;
  if(uHorse){
    vec2 uv=(p.zy+vec2(.015,-.104))/vec2(.32,.24);
    marks=texture2D(uOrbit,uv).rgb;
    vec2 delta=p.zy-vec2(.074,.273);
    float ring=length(delta*vec2(.88,1.12));
    // The basis and radii follow patch() in horse.py. A smoother globe
    // catches the moving lamp. Its sheen and the warm muzzle are an
    // interpretation of S041, not a measured finish (C072).
    vec3 d=vec3(abs(p.x)-.087,delta.y,delta.x);
    float globe=length(vec2(dot(d,vec3(-.57,0.,.82)),d.y)/vec2(.0202,.0168));
    float eye=(1.-smoothstep(.76,1.08,globe))*(1.-smoothstep(.023,.036,length(d)));
    muzzle=smoothstep(.203,.292,p.z)*(1.-smoothstep(.204,.234,p.y));
    burnish=.795*eye+.32*muzzle;
    float distance=length((p.zy-vec2(.08,.253))*vec2(.78,1.15));
    placement=smoothstep(.022,.037,ring)*(1.-smoothstep(.077,.134,distance))
              *smoothstep(.14,.74,abs(n.x))*(1.-smoothstep(.302,.344,p.y));
    deposit*=1.-.92*burnish;
  }
  float crest=placement*marks.b;
  float polish=clamp(.48+(.63-grade)*1.7+(vColor.r-.85)*.37+crest*.44,.02,1.);
  diffuseColor.rgb*=vec3(1.,1.04,1.02)*(.71+.43*polish+.28*(detail.r-.5)-.29*pit);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.073,.067,.045),deposit*.87);
  diffuseColor.rgb*=1.+crest*.071;
  if(uHorse) diffuseColor.rgb*=mix(vec3(1.,.977,.99),vec3(1.128,.956,.944),max(muzzle,burnish));
`;

// In the garden the sky cubemap is a low-frequency approximation of the
// horizon. Give the polished metal three elongated reflections, from open
// sky, the bright balustrade and the water below. Keep them in world space
// so that they cross the relief as the observer walks round the figure.
const courtyard = /* glsl */ `
  vec3 eyeDir=normalize(vViewPosition);
  vec3 ray=transpose(mat3(viewMatrix))*reflect(-eyeDir,normal);
  float fres=pow(1.-max(0.,dot(eyeDir,normal)),3.);
  float scatter=material.roughness;
  float width=.14+.45*scatter;
  float bright=pow(max(.0,dot(ray,vec3(-.731,.603,-.32))),7.);
  float azure=smoothstep(.19,.71,ray.y)*(.46+.54*ray.z);
  float arcade=1.-smoothstep(.031,width,abs(ray.y-.156));
  float pilaster=smoothstep(.25,.94,sin(17.*ray.x+13.*ray.z));
  float ripples=sin(46.*ray.y+3.*ray.x+.76*detail.g);
  float pool=(1.-smoothstep(.021,width,abs(ray.y+.39+.092*ray.x)))*(.67+.15*ripples);
  vec3 highlight=vec3(.54,.736,.96)*(azure*.87+bright*.91);
  highlight+=vec3(.94,.77,.52)*arcade*(.16+.29*pilaster)*smoothstep(-.47,.19,-ray.z);
  highlight+=vec3(.46,.73,.8)*pool*.27;
  vec3 patina=mix(vec3(.82,.72,.59),vec3(.63,.74,.76),deposit);
  float lustre=(.33+.24*polish+.72*fres+.46*burnish)*cavity*(1.-.69*deposit);
  outgoingLight+=highlight*patina*lustre*uExterior;
`;

export function copper(noise: T.Texture, exterior = 0) {
  const transform = { value: new T.Matrix4() },
    horse = { value: false };
  let relief: T.DataTexture | undefined;
  // Do not allocate the relief until the Horse is actually examined.
  const orbit: { value: T.Texture } = { value: noise };
  const spare = new Map<T.Material, T.MeshStandardMaterial>();
  function dress(group: T.Object3D, borrow = false) {
    const done = new Set<T.Material>();
    group.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      node.castShadow = node.receiveShadow = true;
      let m: T.MeshStandardMaterial = node.material;
      if (borrow) {
        if (!/^bronze/.test(m.name)) return;
        const match = spare.get(m);
        if (match) {
          node.material = match;
          return;
        }
        const copy = m.clone();
        spare.set(m, copy);
        m = node.material = copy;
      }
      if (done.has(m)) return;
      done.add(m);
      m.shadowSide = T.FrontSide;
      if (!/^bronze/.test(m.name)) return;
      m.color.set(m.name === 'bronzeLight' ? 0xa88157 : m.name === 'bronze' ? 0x885c39 : 0x6e503b);
      m.roughness = 0.41;
      m.metalness = 0.82;
      m.customProgramCacheKey = () => (exterior ? 'haiyantang-metal-outdoors' : 'haiyantang-portrait');
      m.onBeforeCompile = (source) => {
        Object.assign(source.uniforms, {
          uLocal: transform,
          uHorse: horse,
          uNoise: { value: noise },
          uOrbit: orbit,
        });
        source.vertexShader =
          metal +
          source.vertexShader.replace(
            '#include <begin_vertex>',
            `
          #include <begin_vertex>
          mat4 castModel=uLocal*modelMatrix;
          vLocal=(castModel*vec4(position,1.)).xyz;
          vFaceNormal=normalize(mat3(castModel)*normal);`,
          );
        if (exterior) {
          source.uniforms.uExterior = { value: exterior };
          source.fragmentShader =
            'uniform float uExterior;\n' +
            source.fragmentShader.replace(
              '#include <opaque_fragment>',
              courtyard + '\n#include <opaque_fragment>',
            );
        }
        source.fragmentShader =
          metal +
          courtShadow(source.fragmentShader, false)
            .replace('#include <color_fragment>', colour)
            .replace(
              '#include <roughnessmap_fragment>',
              `
            #include <roughnessmap_fragment>
            roughnessFactor=clamp(.47-.158*polish+.105*deposit+.11*pit+.094*(detail.r-.5),.27,.63);
            roughnessFactor=mix(roughnessFactor,.164,burnish);`,
            )
            .replace(
              '#include <metalnessmap_fragment>',
              `
            #include <metalnessmap_fragment>
            metalnessFactor=mix(.86,.27,deposit);`,
            )
            .replace(
              '#include <normal_fragment_maps>',
              `
            vec3 pores=vec3(s.g,s.b,s.r)*.104-vec3(.052)+vec3(detail.gb-.5,freckle-.5)*.14;
            pores*=1.-.97*burnish;
            vec3 raised=vec3(0.,marks.g-.5,marks.r-.5)*placement*.37;
            normal=normalize(normal+mat3(viewMatrix)*transpose(mat3(uLocal))*(pores+raised));`,
            )
            .replace(
              '#include <aomap_fragment>',
              `
            float cavity=mix(.22,1.,smoothstep(.045,.94,vColor.r));
            reflectedLight.indirectDiffuse*=cavity;
            reflectedLight.indirectSpecular*=cavity;`,
            );
      };
    });
  }
  return {
    dress,
    mount(piece: T.Object3D | undefined, name: string) {
      if (!piece) {
        transform.value.identity();
        horse.value = false;
        return;
      }
      piece.updateWorldMatrix(true, false);
      transform.value.copy(piece.matrixWorld).invert();
      horse.value = name === 'horse';
      if (horse.value) orbit.value = relief ??= orbitRelief();
    },
    dispose() {
      for (const m of spare.values()) m.dispose();
      spare.clear();
      relief?.dispose();
    },
  };
}
