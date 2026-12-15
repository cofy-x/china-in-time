import { preparedFinish, preparedBump } from './relief.ts';
import { contactCode, type recess } from './recess.ts';
import { wetLight, paving, type Mirror } from './paving.ts';
import * as T from 'three';
import type { Lighting } from './lighting.ts';
import { illumination, lightMix } from './transport.ts';
import { courtShadow } from './shadow.ts';
import type { Phase } from './route.ts';

// A single tileable, linear data field for carving, wind on water, and clouds.
// R is a height field, GB its periodic gradient and A fine-grained inclusions.
export function makeField() {
  const size = 512;
  let seed = 1778;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const field = new Float32Array(size * size);
  for (let n = 4; n <= size; n *= 2) {
    const a = Float32Array.from({ length: n * n }, () => random() - 0.5);
    const amplitude = Math.pow(4 / n, 0.66);
    for (let y = 0; y < size; y++) {
      const v = (n * y) / size;
      const row = Math.floor(v);
      const bottom = ((row + 1) % n) * n;
      const top = row * n;
      const f = v - row;
      const t = f * f * (3 - 2 * f);
      for (let x = 0; x < size; x++) {
        const u = (n * x) / size;
        const i = Math.floor(u);
        const j = (i + 1) % n;
        const d = u - i;
        const k = d * d * (3 - 2 * d);
        const h0 = a[top + i]! * (1 - k) + a[top + j]! * k;
        const h1 = a[bottom + i]! * (1 - k) + a[bottom + j]! * k;
        const index = y * size + x;
        field[index] = field[index]! + amplitude * (h0 + (h1 - h0) * t);
      }
    }
  }
  const data = new Uint8ClampedArray(field.length * 4);
  const at = (x: number, y: number) => field[((x + size) % size) + ((y + size) % size) * size]!;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (x + y * size) * 4;
      data[i] = 128 + at(x, y) * 155;
      data[i + 1] = 128 + (at(x + 1, y) - at(x - 1, y)) * 1150;
      data[i + 2] = 128 + (at(x, y + 1) - at(x, y - 1)) * 1150;
      data[i + 3] = 255 * random();
    }
  const fieldMap = new T.DataTexture(new Uint8Array(data.buffer), size, size);
  fieldMap.wrapS = fieldMap.wrapT = T.RepeatWrapping;
  fieldMap.magFilter = T.LinearFilter;
  fieldMap.minFilter = T.LinearMipmapLinearFilter;
  fieldMap.generateMipmaps = true;
  fieldMap.needsUpdate = true;
  return fieldMap;
}

// Roughness, grain and reflectance share the same band-limited fields.
// IDs are local to these shaders. They never imply a historic identification.
export function finishGroup(name: string) {
  if (/^(marble|trim)/.test(name)) return 1;
  if (/^(bronze|patina|iron|gold)/.test(name)) return 2;
  if (/^(wood|lacquer|timber)/.test(name)) return 3;
  if (/^(jade|ochre|blue)/.test(name)) return 4;
  if (/^(ashlar|paving|granite|limestone)/.test(name)) return 5;
  if (/^(plaster|gardenPlaster)/.test(name)) return 6;
  if (name === 'rock') return 7;
  if (name === 'earth' || name === 'grass') return 8;
  if (/^(worn|ruin|brick)/.test(name)) return 9;
  return 0;
}

// Ohlmer H obscures the water's edge. This low, uneven dusting is a
// material study. It does not mark a measured water level or identify a stone.
export function bankDust(name: string, phase: Phase, fast = false) {
  if (phase !== 'photo') return '';
  const group = finishGroup(name);
  if (name !== 'stone' && group !== 1 && group !== 5) return '';
  // Software travel keeps the mineral relief and uses the mean of the broad field.
  const pattern = fast ? '.5' : 'textureLod(uField,uv,1.8).r';
  return /* glsl */ `
    #define BANK_DUST
    float deposit(vec3 p,float up,float mineral){
      if(!uCourt || p.y>.58) return 0.;
      // Keep the broad field in world space for both travel and rest.
      vec2 uv=p.xz*vec2(.117,.171)+p.y*vec2(.17,.39);
      float patches=${pattern};
      float hollow=1.-smoothstep(.19,.34,mineral);
      float foot=1.-smoothstep(.04,.48,p.y+.195*(patches-.5));
      float bevel=1.-smoothstep(.57,.99,up);
      float cover=uGroup==5?.155+.23*bevel:.427+.072*bevel;
      return foot*clamp(cover+.39*(patches-.5)+.125*(hollow-.21),.045,.79);
    }
    vec3 pigment(float amount){
      return 1.-amount*vec3(.9,.908,.92);
    }
  `;
}

export const weather = /* glsl */ `
  #ifdef BANK_EDGE
    vec3 n = normalize(edgeNormal);
  #else
    vec3 n = normalize(vStoneNormal);
  #endif
  vec3 w = pow(abs(n),vec3(5.));
  w /= max(dot(w,vec3(1.)),0.0001);
  vec3 p = vStonePosition;
  vec2 uv1 = p.zy, uv2 = p.xz, uv3 = p.xy;
  vec4 grain = texture2D(uField, uv1*.81)*w.x
             + texture2D(uField, uv2*.81)*w.y
             + texture2D(uField, uv3*.81)*w.z;
  vec2 surfaceXY = vec2(p.x+.63*p.z, p.y+.087*p.x-.37*p.z);
  vec2 sweep = mix(vec2(p.x + .72*p.z, p.y + .16*p.z),p.xz*vec2(.81,2.76),w.y);
  vec4 stain = texture2D(uField, sweep*vec2(.19,.057));
  vec4 pores = texture2D(uField, (uv1*.38 + uv3*.75 + uv2*.88)*3.4);
  vec4 band = texture2D(uField, surfaceXY*vec2(.212,.36) + .072*(stain.r-.5)+.014*(grain.r-.5));
  float art = uFinish.x;
  float age = uFinish.y;
  float weathered = uFinish.z;
  float run = smoothstep(.51,.93, stain.r*.75 + grain.r*.25) * mix(1.,.14,w.y);
  float damp = (1.-smoothstep(-.6,.48, p.y + (stain.r-.52)*.44)) * weathered;
  float stone = .21*(grain.r-.5) + .16*(pores.r-.5) + .24*(grain.a-.5) + .14*(pores.a-.5);
  float bed = band.r+.27*(grain.r-.5)+.08*(pores.r-.5);
  float vein = 1.-smoothstep(.002,.038,abs(bed-.36));
  float mottling = stone - .061*vein - run*(.148+age*.39);
  float polish=0.;
  float patinated=0.;
  vec3 quarry=vec3(.304,.5,.5);
  float tooth=0.;
  float ponding=0.;
  float moisture=0.;
  if(art>2.2){
    // Compacted streaks, pale grit and iron oxides in the broken ground.
    float flecks = smoothstep(.64,.91,pores.a*grain.r+.22*pores.r);
    float grit = 1.-smoothstep(.02,.18,abs(grain.r-.6));
    mottling += (grit-.4)*.065 + flecks*.26 + (stain.r-.5)*.32;
    diffuseColor.rgb *= mix(vec3(.73,.81,.84),vec3(1.09,.94,.77),pores.r);
  } else if(uGroup==1){
    // Sparse veins following the bedding, with calcite and dark inclusions.
    float hairline=1.-smoothstep(.002,.010,abs(bed-.386));
    float pearl=1.-smoothstep(.01,.042,abs(bed-.438));
    mottling+=.11*(band.r-.5)-.057*vein-.08*hairline+.09*pearl;
    diffuseColor.rgb*=mix(vec3(.82,.94,1.02),vec3(1.02,.95,.84),smoothstep(.23,.78,bed))*.997+.045;
    polish = .047*pearl+.012;
  } else if(uGroup==2){
    float crust = smoothstep(.58,.80,bed+.22*(pores.r-.5));
    patinated=crust*min(1.,art*1.8);
    diffuseColor.rgb=mix(diffuseColor.rgb*1.10,vec3(.055,.115,.099),patinated*.47);
    mottling += (.56-band.r)*.41-.48*crust*(1.-grain.a);
    polish=.062-.14*patinated;
  } else if(uGroup==3){
    float fibre=texture2D(uField,sweep*vec2(5.72,.18)+.29*band.r).r;
    mottling += (fibre-.52)*.49+.16*(band.r-.5);
    polish=(fibre-.31)*.072;
  } else if(uGroup==4){
    float firing=1.-smoothstep(.018,.16,abs(bed-.43));
    diffuseColor.rgb*=mix(vec3(.79,.87,.94),vec3(1.05,1.12,.93),grain.r);
    diffuseColor.rgb*=.88+.23*band.r+.07*firing;
    polish=.035*vein-.025*band.r;
  } else if(uGroup==6){
    mottling+=.18*(band.r-.5)+.12*(stain.r-.5);
  }
  // Graded mineral strata and pitting from a CC0 survey of unrelated rock.
  // The packed channels are luminance and tangent Y/X. Project in metres
  // independently of the generated streaks, then return slopes to world axes.
  if(art>.83){
    float scale=uGroup==7?.48:uGroup==8?.24:.39;
    vec2 shift=.032*vec2(stain.r,band.r);
    quarry = texture2D(uMineral,uv1*scale+shift).rgb*w.x
           + texture2D(uMineral,uv2*scale+shift).rgb*w.y
           + texture2D(uMineral,uv3*scale+shift).rgb*w.z;
    float pits=1.-smoothstep(.143,.265,quarry.r+.036*(pores.r-.5));
    float aggregate=quarry.r-.304;
    float coarseness = uGroup==7?1.:uGroup==8?.77:uGroup==9?.61:uGroup==5?.52:uGroup==6?.36:uGroup==1?.19:.32;
    float abrasion=coarseness*(1.+.47*age);
    tooth=abrasion;
    diffuseColor.rgb*=clamp(1.+abrasion*(aggregate*2.94-pits*.24),.27,1.37);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.87,.88),pits*abrasion*.5);
    polish-=pits*coarseness*.13;
    if(uGroup==7){
      // Wet stone at the receiving channel. The spray is concentrated
      // beneath the broken shell lip. No moss species is assumed.
      float reach=1.-smoothstep(.06,.8,abs(abs(p.x)-(.725+.19*smoothstep(2.49,2.94,p.z)))-.16*grain.r);
      float wet=uSpill?max(damp,reach*(1.-smoothstep(.42,1.31,abs(p.z-2.52)))*(1.-smoothstep(.61,1.18,p.y))):.28*damp;
      float scaleTint=smoothstep(.38,.94,bed+.11*(pores.r-.5));
      vec3 slate=mix(vec3(.55,.72,.91), vec3(.98,.89,.81),scaleTint);
      diffuseColor.rgb*=slate*mix(vec3(1.),vec3(.247,.34,.48),wet);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.59,.86,.61),wet*pits);
      polish+=.075+wet*.415;
    }
  }
  if(uCourt && uTransport.z>.5){
    // A coarser drying pattern on top of the fine stone slope. Wetness
    // darkens pigment below the transparent film, including near the pool.
    float exposed = max(0.,n.y);
    moisture=(.025+exposed*(.32+.25*stain.r)+run*.19)*min(1.,art*2.);
    if(uGroup==5){
      vec4 streak=texture2D(uField,p.xz*vec2(.117,.171) + .01*grain.r);
      ponding=.46*streak.r+.21*band.r+.19*stain.r+.10*grain.r+.04*pores.r;
      moisture=(.27+.73*smoothstep(.38,.58,ponding))*exposed;
    }
    diffuseColor.rgb*=mix(vec3(1.),vec3(.51,.56,.63),moisture);
  }
  #ifdef BANK_DUST
    float dust=deposit(p,n.y,quarry.r);
    diffuseColor.rgb*=pigment(dust);
    polish-=dust*.205;
  #endif
  diffuseColor.rgb *= max(.15,1. + art * mottling);
  diffuseColor.rgb *= mix(vec3(1.), vec3(.51,.64,.58), damp*.8);
  diffuseColor.rgb *= mix(vec3(1.), vec3(.84,.81,.74), age*run);
`;

export const ridges = /* glsl */ `
  vec2 ridges=(grain.gb-.5)*.29 + (pores.gb-.5)*.25 + (band.gb-.5)*.12;
  vec3 bump = (w.x*vec3(0.,ridges.y,ridges.x)
             + w.y*vec3(ridges.x,0.,ridges.y)
             + w.z*vec3(ridges.x,ridges.y,0.)) * art*(1.-moisture*.42);
  vec2 normalData=(quarry.bg-.5)*1.95*tooth;
  vec3 chip=w.x*vec3(.0,normalData.y,normalData.x)
          + w.y*vec3(normalData.x,.0,normalData.y)
          + w.z*vec3(normalData.x,normalData.y,.0);
  bump+=chip*(1.-moisture*.37);
`;
const relief = /* glsl */ `
  ${ridges}
  normal = normalize(normal + mat3(viewMatrix)*bump);
`;

export function finish(name: string, phase: Phase) {
  const ruin = phase === 'qing' ? 0 : phase === 'photo' ? 0.75 : 1;
  if (/^(jade|glass|blue|ochre|gold|lacquer)/.test(name)) return new T.Vector3(0.14, ruin, 0);
  if (/^(bronze|patina|iron|wood|timber)/.test(name)) return new T.Vector3(0.64, ruin, 0);
  if (/^(earth|rock|grass)/.test(name)) return new T.Vector3(2.38, 0.67, 1);
  if (/^(worn|ruin|brick)/.test(name)) return new T.Vector3(1.92, 1, 1);
  if (/^(paving|granite|ashlar)/.test(name)) return new T.Vector3(1.53 + ruin * 0.55, ruin, 0);
  return new T.Vector3(0.9 + ruin * 0.72, ruin, 1);
}

// On matte stone the broad indirect specular lobe is close to the diffuse
// hemisphere. Keep PMREM for polished work and the independent studio lights.
const matteSky = /* glsl */ `
  #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_PMREM)
    if(uCourt){
      float y=transformNormalByInverseViewMatrix(geometryNormal,viewMatrix).y;
      vec3 diffuseSky=courtSky*vec3(1.,y,.5*(3.*y*y-1.))*envMapIntensity;
      iblIrradiance+=PI*diffuseSky;
      radiance+=diffuseSky;
    }else{
      #include <lights_fragment_maps>
    }
  #endif
`;

// The nearly parallel tread risers can shadow themselves on the 1536 map.
// Use the reverse side of this solid masonry as the caster. Isolate the
// materials shared with fine reliefs that still need front-side shadows.
export function treadShadows(model: T.Group) {
  const isolated = new Map<T.Material, T.Material>();
  model.children
    .find((child) => child.userData.subject === 'stairs')
    ?.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      const source = node.material;
      if (!isolated.has(source)) {
        const caster = source.clone();
        caster.shadowSide = T.BackSide;
        isolated.set(source, caster);
      }
      node.material = isolated.get(source);
    });
}

export type CourtSurface = {
  phase: Phase;
  low: boolean;
  lighting: Lighting;
  field: T.Texture;
  mineral: T.Texture;
  ornament: T.Texture;
  glazing: ReturnType<typeof import('./glass.ts').windows>;
  atlas: T.Texture;
  floor: T.Texture;
  fence: T.IUniform<boolean>;
  court: T.IUniform<boolean>;
  assembled: T.IUniform<boolean>;
  spill: T.IUniform<boolean>;
  foliage: T.IUniform<boolean>;
  mirror?: Mirror;
  recess: ReturnType<typeof recess>;
};

export function surfaceUniforms(name: string, scene: CourtSurface) {
  const { phase, lighting, field, mineral, atlas, court, assembled, spill, foliage } = scene;
  return {
    uCourt: court,
    uAssembled: assembled,
    uSpill: spill,
    uFoliage: foliage,
    uFloor: { value: scene.floor },
    uFence: scene.fence,
    uCloud: { value: atlas },
    uNight: { value: lighting === 'moon' },
    uGroup: { value: finishGroup(name) },
    uPane: { value: name === 'glass' },
    uTransport: { value: lightMix(phase, lighting) },
    uField: { value: field },
    uMineral: { value: mineral },
    uOrnament: { value: scene.ornament },
    uStone: { value: name === 'stone' },
    uFinish: { value: finish(name, phase) },
  };
}

export function dress(model: T.Object3D, scene: CourtSurface, sky?: T.Matrix3) {
  const { phase, lighting, field, mirror } = scene;
  const materials = new Set<T.MeshStandardMaterial>();
  model.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.castShadow = obj.receiveShadow = true;
    const mat: T.MeshStandardMaterial = obj.material;
    if (materials.has(mat)) return;
    materials.add(mat);
    if (phase === 'site') {
      if (mat.name === 'grass') mat.color.set(0x9f8969);
      if (mat.name === 'earth') mat.color.set(0xa49991);
      if (mat.name === 'ruinLight') mat.color.set(0xd0cfc7);
      if (mat.name === 'rock') mat.color.set(0x989692);
    }
    // The two closed ground solids extend well below the visible terrain.
    // Casting their reverse faces prevents a fine grid of grazing acne.
    const group = finishGroup(mat.name);
    mat.shadowSide ??= group === 8 ? T.BackSide : T.FrontSide;
    const ground = mirror && lighting === 'rain' && group === 5 ? paving(mirror, field, mat) : undefined;
    const dust = bankDust(mat.name, phase);
    const matte = sky && mat.roughness > 0.47 && mat.metalness < 0.15;
    // Software stills spend most of their time shading stone and soil. Set
    // only invariant choices in the key, keeping all texture samples,
    // moving lights, layer visibility and reflection uniforms intact.
    if (sky) {
      const common = phase === 'qing' ? [0, 1, 5] : [5, 7, 8, 9];
      mat.defines = {
        ...mat.defines,
        COURT_LIGHT: `vec3(${lightMix(phase, lighting).toArray().join(',')})`,
        COURT_NIGHT: String(lighting === 'moon'),
        COURT_GLASS: String(mat.name === 'glass'),
        ...(common.includes(group) ? { COURT_SURFACE: group } : {}),
      };
    }
    if (mat.name === 'glass') mat.defines = { ...mat.defines, WEST_GLASS: 1 };
    const worked = [1, 4, 5, 6].includes(group) || mat.name === 'stone';
    mat.customProgramCacheKey = () =>
      (matte ? 'haiyantang-matte' : 'haiyantang-stone') +
      (worked ? '-worked' : '') +
      (dust ? '-bank' : '') +
      (ground ? '-wet' : '') +
      (scene.low ? '-light' : '');
    mat.onBeforeCompile = (shader) => {
      // The turntable can borrow court materials. Three already keys the two
      // programs by fog and light count. Keep the uniform path for any other rig.
      const court = sky && shader.fog && shader.numDirLights === 1;
      // Only the untonemapped mirror pass can cut the lower paving.
      const cut = ground && (!court || shader.toneMapping === T.NoToneMapping);
      shader.fragmentShader = courtShadow(shader.fragmentShader, scene.low);
      if (mat.name === 'glass') Object.assign(shader.uniforms, scene.glazing.uniforms);
      Object.assign(shader.uniforms, surfaceUniforms(mat.name, scene), scene.recess.uniforms, ground);
      if (matte) {
        shader.uniforms.courtSky = { value: sky };
        shader.fragmentShader =
          'uniform mat3 courtSky;\n' +
          shader.fragmentShader.replace('#include <lights_fragment_maps>', matteSky);
      }
      const varyings = 'varying vec3 vStonePosition; varying vec3 vStoneNormal;\n';
      shader.vertexShader =
        varyings +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
         #include <begin_vertex>
         vStonePosition = (modelMatrix * vec4(position,1.)).xyz;
         vStoneNormal = normalize(mat3(modelMatrix)*normal);
      `,
        );
      shader.fragmentShader =
        varyings +
        (court ? '#define COURT_VIEW\n' : '') +
        illumination +
        contactCode +
        (ground ? wetLight : '') +
        `
        #ifdef COURT_SURFACE
          const int uGroup = COURT_SURFACE;
        #else
          uniform int uGroup;
        #endif
        uniform sampler2D uField, uMineral, uOrnament;
        uniform bool uStone;
        uniform vec3 uFinish;
        ` +
        dust +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            (cut ? 'if(uReflecting && abs(vStonePosition.y)<.129) discard;' : '') +
              weather +
              (worked ? preparedFinish : ''),
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
          #include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + art*(grain.r-.5)*.23-damp*.14-polish-moisture*.51,.135,1.);
        `,
          )
          .replace('#include <normal_fragment_maps>', relief + (worked ? preparedBump : ''))
          .replace(
            '#include <opaque_fragment>',
            `outgoingLight+=scattered(p,n, vColor.rgb, diffuseColor.rgb) + glazing(p,n,grain.r,stain.r);
              if(uGroup==2){
                vec3 glint=uTransport.y>.5?normalize(n+.59*bump):n;
                outgoingLight+=metalLight(p,glint,patinated,vColor.r);
              }
              ${ground ? 'if(uCourt && abs(p.y)<.017 && n.y>.89)outgoingLight=puddle(p,n,ponding,pores.r,grain,outgoingLight);' : ''}
              #include <opaque_fragment>`,
          )
          .replace(
            '#include <aomap_fragment>',
            `
          // Cycles visibility is independent of the surface colour.
          float visibility = floorLight(p,n,mix(.34,1.,smoothstep(.02,.94,vColor.r)));
          vec2 rim=contact(vViewPosition.z);
          visibility*=1.-.67*rim.r;
          float touch=1.-rim.g;
          reflectedLight.directDiffuse*=touch;
          reflectedLight.directSpecular*=touch;
          reflectedLight.indirectDiffuse *= visibility;
          reflectedLight.indirectSpecular *= mix(visibility,1.,.16);
        `,
          );
    };
  });
}
