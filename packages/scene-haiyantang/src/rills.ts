import * as T from 'three';
import {
  backwater,
  basins,
  extent,
  falls,
  lionFeeds,
  feeds,
  feedStrip,
  localPoint,
  returns,
  returnStrip,
  spillPoint,
  spillSteps,
} from './channels.ts';
import { splashContact, type waterPaths } from './fountains.ts';
import plan from './layout.json' with { type: 'json' };
import { sunLight, type PoolLight } from './water-optics.ts';

// One transparent draw for every little basin and spill. No extra reflection
// target. Each strip runs in local metric coordinates across a curved stair.
export function rills(
  arcs: ReturnType<typeof waterPaths>,
  seconds: T.IUniform<number>,
  field: T.Texture,
  light: PoolLight,
  low: boolean,
) {
  const pos: number[] = [],
    course: number[] = [],
    seed: number[] = [],
    idx: number[] = [];
  const put = (
    point: readonly [number, number, number],
    u: number,
    v: number,
    a: number,
    b: number,
    s: (typeof basins)[number],
  ) => {
    pos.push(point[0], point[2], -point[1]);
    course.push(u, v, a, b);
    seed.push(0.217 * s.x + 0.187 * s.y, s.dx, -s.dy);
  };
  const quad = (i: number, n: number) => idx.push(i, i + n, i + n + 1, i, i + n + 1, i + 1);
  const jets = arcs.filter((a) => a.key === 'gutter');
  for (const [i, s] of basins.entries()) {
    // The drop from above is upstream of the pipe. The upright jet lands
    // downstream. Both pressures radiate in the horizontal plane.
    const upper =
      falls.find((f) => f.to === s) ??
      returns.find((f) => f.to === s.key) ??
      feeds.find((f) => f.to === s) ??
      lionFeeds.find((f) => f.to === s);
    const along = s.reach * splashContact(jets[i]!);
    const k = pos.length / 3;
    for (const x of [-extent(s), extent(s)])
      for (const y of [-0.36 * s.width, 0.36 * s.width])
        put(localPoint(s, x, y), x, y, along, upper?.end ?? -4, s);
    quad(k, 2);
  }
  const steps = low ? spillSteps.low : spillSteps.full;
  for (const f of falls) {
    const s = f.from;
    for (let i = -1; i <= steps; i++) {
      const t = i < 0 ? -1 : i / steps;
      const k = pos.length / 3;
      for (const lane of [-1, 1])
        put(spillPoint(f, t, lane), lane, i < 0 ? -0.12 : t, 1 / f.seconds, 1, s);
      if (i >= 0) quad(k - 2, 2);
    }
  }
  function sheet(
    left: ReturnType<typeof feedStrip>,
    right: ReturnType<typeof feedStrip>,
    s: (typeof basins)[number],
    seconds: number,
    wet = false,
    width = 1,
  ) {
    for (const [i, { point, t }] of left.entries()) {
      const k = pos.length / 3;
      const bubbles = wet ? Math.exp(-12 * seconds * (t - left[0]!.t)) : 0;
      const lane = i ? 1 : width;
      put(point, -lane, t, 1 / seconds, 1 + bubbles, s);
      put(right[i]!.point, lane, t, 1 / seconds, 1 + bubbles, s);
      if (i > 0) quad(k - 2, 2);
    }
  }
  for (const f of feeds) sheet(feedStrip(f, steps, -1), feedStrip(f, steps, 1), f.to, f.seconds);
  for (const f of returns) {
    const left = returnStrip(f, steps, -1),
      right = returnStrip(f, steps, 1);
    let width = 1;
    if (f.to === 'pool') {
      // Two back corners, two shoulders, then the first two rows of the
      // moving sheet. Share their normals and texture coordinates.
      const k = pos.length / 3;
      const l = backwater(f, -1),
        r = backwater(f, 1);
      width = l.share;
      put(l.points[0], -1, l.t, 1 / f.seconds, 1, f.seat);
      put(r.points[0], 1, r.t, 1 / f.seconds, 1, f.seat);
      put(l.points[1], -1, left[0]!.t, 1 / f.seconds, 1.12, f.seat);
      put(r.points[1], 1, right[0]!.t, 1 / f.seconds, 1.12, f.seat);
      idx.push(
        k,
        k + 2,
        k + 4,
        k,
        k + 4,
        k + 5,
        k,
        k + 5,
        k + 3,
        k,
        k + 3,
        k + 1,
        k + 2,
        k + 6,
        k + 4,
        k + 3,
        k + 5,
        k + 7,
      );
    }
    sheet(left, right, f.seat, f.seconds, f.from !== f.seat.key, width);
    if (!f.to.startsWith('foot')) continue;
    // A still receiving surface on the inside arris of the foot bowl.
    // Put the ring disturbance at the computed impact, off-centre.
    const [a, y, z] = plan.outerFoot as [number, number, number];
    const x = a * Math.sign(f.seat.x);
    const [u, v] = f.target.centre;
    const origin = pos.length / 3;
    function surface(p: number, q: number) {
      put([p, q, z], p - u, q - v, 0, -4, f.seat);
    }
    surface(x, y);
    for (let i = 0; i < 18; i++) {
      const t = (Math.PI * i) / 9;
      surface(x + 0.306 * Math.cos(t), y + 0.3672 * Math.sin(t));
      idx.push(origin, origin + 1 + i, origin + 1 + ((i + 1) % 18));
    }
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  shape.setAttribute('course', new T.Float32BufferAttribute(course, 4));
  shape.setAttribute('seed', new T.Float32BufferAttribute(seed, 3));
  shape.setIndex(idx);
  shape.computeVertexNormals();
  const water = new T.Mesh(
    shape,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      fog: true,
      uniforms: {
        ...T.UniformsUtils.clone(T.UniformsLib.fog),
        ...light.uniforms,
        seconds,
        field: { value: field },
      },
      vertexShader: /* glsl */ `
    attribute vec4 course;
    attribute vec3 seed;
    varying vec4 stream;
    varying vec3 site,sheet;
    varying vec3 direction;
    #include <fog_pars_vertex>
    void main(){
      stream=course;
      direction=seed;
      sheet=normal;
      site=position;
      vec4 mvPosition=viewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
      fragmentShader: /* glsl */ `
    uniform sampler2D field;
    uniform float seconds;
    varying vec4 stream;
    varying vec3 direction;
    varying vec3 site,sheet;
    ${sunLight}
    #include <fog_pars_fragment>
    void main(){
      vec3 eye=normalize(cameraPosition-site);
      float phase=direction.x;
      vec3 slope;
      float foam,cover;
      if (stream.w<0.){
        vec2 xy=stream.xy;
        vec2 p=vec2(xy.x-(xy.x<.5*(stream.z+stream.w)?stream.w:stream.z),xy.y);
        float d=length(p);
        vec4 a=texture2D(field,site.xz*.47+seconds*vec2(-.065,.039));
        float impact=1.-smoothstep(.012,.103,d+.069*(a.r-.5));
        float ripple=sin(108.*d-17.2*seconds+phase+a.g*1.3)*exp(-4.2*d);
        vec2 pulse=p*(.29*ripple/max(d,.01));
        vec2 flow=direction.yz;
        vec2 wave=.49*(a.gb-.5)+pulse.x*flow+pulse.y*vec2(flow.y,-flow.x);
        slope=vec3(wave.x,0.,wave.y);
        foam=impact*(.53+.69*a.a+.32*ripple);
        cover=1.;
      }else{
        float lane=stream.x;
        float u=stream.y;
        float advance=u-seconds*stream.z;
        vec2 uv=vec2(.142*lane+phase,.37*advance);
        vec4 a=texture2D(field,uv);
        vec4 b=texture2D(field,uv*vec2(2.7,1.3)+.048*a.gb);
        float stripe=sin(18.*lane+5.6*a.g+4.1*b.r+1.6*sin(advance*12.+lane*2.));
        float crest=.19*stripe+.71*a.r+.58*b.r-.38;
        float fall=smoothstep(.0,.57,u);
        float edge=smoothstep(.71,.99,abs(lane));
        // The falling film streaks in the direction of acceleration.
        // Average the fine strands before they become sub-pixel.
        float detail=1.-smoothstep(.032,.27,fwidth(lane));
        float thread=sin(31.*lane+stripe+.74*sin(6.*advance+phase)+6.4*b.g);
        float gleam=smoothstep(.67,.98,thread)*detail;
        float breakup=fall*smoothstep(.17,.66,crest+.21*gleam);
        float arrival=(stream.w-1.)*(.54+.49*a.b);
        slope=vec3(a.g-.5,b.r-.5,b.b-.5)*(.74+.59*fall)+
              vec3(thread,.38*stripe,-thread)*(.14*detail*fall);
        foam=.79*breakup+.31*gleam*fall+.42*edge+arrival;
        cover=mix(1.,.41+.64*smoothstep(.03,.56,crest)+.46*edge+.32*gleam,fall);
      }
      vec3 n=normalize(sheet+slope);
      vec3 ray=reflect(-eye,n);
      float glancing=1.-abs(dot(n,eye));
      float highlight=pow(max(0.,dot(ray,lightDirection)),108.);
      vec3 sun=sunColour*direct(site);
      vec3 white=skyColour*1.24+sun*.84;
      vec3 mirror=mix(white*vec3(.12,.188,.172),skyColour*1.28,smoothstep(.06,.74,ray.y));
      vec3 colour=mix(mirror,white,min(1.,.86*foam))+sun*5.*highlight;
      float alpha=.285+.39*glancing*glancing+.47*foam+.49*highlight;
      if(stream.w>0.)alpha+=.14;
      gl_FragColor=vec4(colour,clamp(alpha*cover,0.,.94));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
    }),
  );
  water.onBeforeRender = light.bind;
  water.userData.subject = 'gutter';
  water.renderOrder = 1;
  return water;
}
