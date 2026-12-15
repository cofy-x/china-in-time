import * as T from 'three';
import runoff from './assets/runoff.json' with { type: 'json' };
import { type PoolLight, sunLight } from './water-optics.ts';

import { decode, resample, width } from './rill-path.ts';
export function runnels(time: T.IUniform<number>, light: PoolLight, low: boolean, field: T.Texture) {
  const data = new Float32Array(4 * width * runoff.length);
  const position: number[] = [],
    seeds: number[] = [];
  let seed = 1785;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const bounds = new T.Box3();
  const targets: T.Vector3[] = [];
  for (let i = 0; i < runoff.length; i++) {
    const path = decode(runoff[i]!);
    const length = path.at(-1)!.t;
    const points = resample(path);
    for (let k = 0; k < width; k++) {
      const p = points[k]!,
        idx = (i * width + k) * 4;
      p.toArray(data, idx);
      bounds.expandByPoint(p);
      data[idx + 3] = (k * length) / (width - 1);
    }
    const count = low ? 17 : 38;
    for (let j = 0; j < count; j++) {
      const phase = rand();
      position.push(...points[Math.floor(phase * (width - 1))]!.toArray());
      seeds.push(i, phase, length, rand());
    }
    const p = path.at(-1)!.p;
    for (let j = 0; j < (low ? 3 : 9); j++) {
      const inlet = j % 2 === 0;
      position.push(...(inlet ? path[1]!.p : p).toArray());
      seeds.push(
        -(inlet ? 0.07 + rand() * 0.219 : 0.036 + rand() * 0.158),
        rand(),
        rand() * 6.283,
        rand(),
      );
    }
    if (targets.every((q) => q.distanceToSquared(p) > 0.024)) targets.push(p);
  }
  const map = new T.DataTexture(data, width, runoff.length, T.RGBAFormat, T.FloatType);
  map.needsUpdate = true;
  const px = { value: 500 };
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('rill', new T.Float32BufferAttribute(seeds, 4));
  geometry.boundingSphere = bounds.expandByScalar(0.39).getBoundingSphere(new T.Sphere());
  const node = new T.Points(
    geometry,
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { ...light.uniforms, seconds: time, px, paths: { value: map }, coarse: { value: low } },
      vertexShader: /* glsl */ `
    attribute vec4 rill;
    uniform float seconds,px;
    uniform sampler2D paths;
    uniform bool coarse;
    varying vec3 axis;
    varying vec3 eyes;
    varying vec4 state;
    ${sunLight}
    void main(){
      bool eject=rill.x<0.;
      float life=eject?-rill.x:rill.z;
      float s=fract(rill.y+seconds/life);
      float k=s*${width - 1}.;
      ivec2 q=ivec2(int(k),int(max(.0,rill.x)));
      vec3 a=texelFetch(paths,q,0).xyz, b=texelFetch(paths,q+ivec2(1,0),0).xyz;
      vec3 p=mix(a,b,fract(k));
      float jitter=rill.w*121.+rill.y*78.;
      float live=jitter+seconds*22.+s*7.;
      float pulse=sin(live)*.5+.5;
      vec3 offset=vec3(sin(jitter*32.),cos(jitter*13.),sin(6.8*jitter));
      p+=offset*(.009+.02*pulse+.042*pow(1.-rill.w,3.))*smoothstep(.018,.29,s)*(.71+.29*smoothstep(.0,.1,1.-s));
      vec3 velocity=(b-a)*(${width - 1}./life);
      if(eject){
        float t=s*life;
        vec2 lateral=vec2(cos(rill.z),sin(rill.z))*(.13+.77*rill.w);
        velocity=vec3(lateral.x,4.905*(life-2.*t),lateral.y);
        p=position+vec3(lateral.x,4.905*(life-t),lateral.y)*t;
      }
      vec4 eye=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      vec3 v=mat3(viewMatrix)*velocity;
      vec2 motion=v.xy+eye.xy*v.z/max(.1,-eye.z);
      float speed=length(motion);
      float density=px*projectionMatrix[1][1]/max(.1,-eye.z);
      float size=eject?(.004+.009*rill.w):(.005+.009*rill.w*rill.w+.004*pulse);
      if(coarse)size*=1.32;
      float stretch=1.+min(3.3,speed*.74)*smoothstep(.75,4.,density*size);
      float diam=size*density;
      gl_PointSize=clamp(diam*stretch,1.,67.);
      axis=vec3(speed<.0001?vec2(1.,0.):motion/speed,stretch);
      float weight=smoothstep(.004,.04,s)*min(1.,diam)*(.86+.14*rill.w);
      if(eject)weight*=1.-s*s*s;
      eyes=cameraPosition-p;
      state=vec4(weight,pulse,live,direct(p));
    }
  `,
      fragmentShader: /* glsl */ `
    varying vec3 axis;
    varying vec4 state;
    varying vec3 eyes;
    ${sunLight}
    void main(){
      vec2 uv=gl_PointCoord*2.-1.;
      uv.y=-uv.y;
      vec2 s=axis.xy;
      vec2 t=vec2(-s.y,s.x);
      vec2 q=vec2(dot(uv,s),dot(uv,t)*axis.z);
      float r=dot(q,q);
      if(r>1.)discard;
      vec3 basis=vec3(s*(q.x/axis.z)+t*q.y,sqrt(1.-r));
      vec3 n=basis*mat3(viewMatrix);
      vec3 v=normalize(eyes);
      vec3 facet=normalize(n+.22*vec3(cos(q.x*10.+state.z),sin(q.y*7.-state.z),sin(state.z)));
      facet=faceforward(facet,-v,facet);
      vec3 refl=reflect(-v,facet);
      float edge=pow(1.-max(0.,dot(facet,v)),3.);
      float fill=smoothstep(-.1,.5,refl.y);
      float spot=smoothstep(.85,1.,dot(refl,lightDirection));
      float ice=pow(state.y,6.);
      vec3 key=sunColour*state.w;
      vec3 white=skyColour*1.41+key*.66;
      vec3 glass=mix(white*vec3(.008,.014,.022),skyColour*.85,fill);
      vec3 c=mix(glass,white,ice*.66)+key*spot*spot*8.+edge*white*1.5;
      float alpha=.126+edge*.47+.197*ice+.57*spot+.11*fill;
      gl_FragColor=vec4(c,alpha*state.x*(1.-smoothstep(.47,1.,r)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
    }),
  );
  node.onBeforeRender = (renderer) => {
    light.bind();
    px.value = (renderer.getRenderTarget()?.height ?? renderer.domElement.height) * 0.5;
  };
  node.renderOrder = 3;
  node.raycast = () => {};
  const pack = new T.Group();
  pack.add(node, film(low, time, light, field));
  return { node: pack, targets, dispose: () => map.dispose() };
}
// A thin unbroken core near the stone, loosening into threads and drops.
// Width is in metres. The noise travels with each individual streamline.
function film(low: boolean, time: T.IUniform<number>, light: PoolLight, field: T.Texture) {
  const vertices: number[] = [],
    directions: number[] = [],
    streams: number[] = [],
    tris: number[] = [];

  for (let row = 0; row < runoff.length; row += low ? 3 : 1) {
    const path = decode(runoff[row]!);
    const length = path.at(-1)!.t;
    const pts = path.map((v) => v.p);
    const div = pts.length - 1;
    const base = vertices.length / 3;
    const x = (row * 1.41421) % 1;
    for (let i = 0; i <= div; i++) {
      const k = i;
      const u = path[i]!.t / length;
      const p = pts[k]!;
      const ahead = pts[Math.min(div, k + 1)]!;
      const back = pts[Math.max(0, k - 1)]!;
      const dir = ahead.clone().sub(back).normalize();
      for (const side of [-1, 1]) {
        vertices.push(...p.toArray());
        directions.push(...dir.toArray());
        streams.push(side, path[i]!.t, u, x);
      }
      const j = base + i * 2;
      if (i < div) tris.push(j, j + 1, j + 3, j, j + 3, j + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('tangentAlong', new T.Float32BufferAttribute(directions, 3));
  g.setAttribute('lane', new T.Float32BufferAttribute(streams, 4));
  g.setIndex(tris);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { ...light.uniforms, seconds: time, detail: { value: field } },
      vertexShader: /* glsl */ `
    attribute vec3 tangentAlong;
    attribute vec4 lane;
    uniform float seconds;
    varying vec4 t;
    varying vec3 view;
    varying vec3 across;
    varying vec3 normal0;
    void main(){
      vec3 eye=normalize(cameraPosition-position);
      vec3 normal=cross(eye,tangentAlong);
      normal/=max(length(normal),.0001);
      float pulse=lane.y-seconds;
      float wave=sin(pulse*64.+lane.w*138.)+.53*sin(pulse*128.+lane.w*71.);
      float reach=lane.x*(.017+.006*wave)*(.72+.49*lane.w);
      reach+=.005*wave*smoothstep(.0,.22,lane.z);
      vec3 p=position+normal*reach;
      view=cameraPosition-p;
      t=vec4(lane.x,pulse,lane.z,lane.w);
      normal0=cross(tangentAlong,normal);
      across=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }
  `,
      fragmentShader: /* glsl */ `
    varying vec4 t;
    varying vec3 view;
    varying vec3 across;
    varying vec3 normal0;
    uniform sampler2D detail;
    ${sunLight}
    void main(){
      float lane=t.w;
      vec4 n=texture2D(detail,vec2(lane+t.x*.106,t.y*1.87+lane*1.62));
      vec4 fine=texture2D(detail,vec2(t.y*4.76+lane*3.82,t.x*.249)+n.gb*.115);
      float reach=t.z;
      float ridge=n.r-.5+.43*(fine.r-.5);
      float breaks=smoothstep(-.22,.085,ridge-reach*.235+.071*(lane-.5));
      float join=(1.-smoothstep(.05,.76,reach))*.48;
      float fade=(1.-smoothstep(.66,1.,abs(t.x)))*smoothstep(.0,.043,reach);
      float weight=fade*mix(join,1.,breaks);
      if(weight<.008)discard;
      vec3 eye=normalize(view);
      vec3 world=cameraPosition-view;
      vec3 facet=normalize(normal0*sqrt(max(.0,1.-t.x*t.x))+across*t.x+
         (n.rgb-.5)*1.91+(fine.rgb-.5)*1.62);
      facet=faceforward(facet,-eye,facet);
      vec3 r=reflect(-eye,facet);
      vec3 sun=direct(world)*sunColour;
      vec3 lit=skyColour*1.82+sun*.68;
      float top=smoothstep(-.19,.49,r.y);
      float gloss=pow(max(.0,dot(r,lightDirection)),42.);
      float rim=1.-dot(facet,eye);
      vec3 c=mix(vec3(.012,.021,.028)*lit,skyColour*1.43,top)+sun*gloss*8.;
      float froth=smoothstep(.12,.366,ridge+fine.g*.36-.16);
      c+=lit*(froth*.52+rim*rim*.61);
      float alpha=(.163+.17*rim+.31*gloss+.24*froth)*weight;
      gl_FragColor=vec4(c,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
    }),
  );
  mesh.renderOrder = 2;
  mesh.onBeforeRender = light.bind;
  return mesh;
}
