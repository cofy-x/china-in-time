import * as T from 'three';
import plan from './layout.json' with { type: 'json' };
import { flight, type waterPaths } from './fountains.ts';
import { sunLight, type PoolLight } from './water-optics.ts';

// S001 only shows the outline of a curtain on either side of the cup.
// Connect the visible surface inside the lip to the eighteen existing
// falling streams. Time down the skirt follows their gravitational arc.
export function overflow(
  arcs: ReturnType<typeof waterPaths>,
  seconds: T.IUniform<number>,
  field: T.Texture,
  light: PoolLight,
  low: boolean,
) {
  const edges = arcs.filter((a) => a.key === 'water.basin' && a.to.y === plan.water);
  const centre = new T.Vector3(plan.fountain[0]!, 0, -plan.fountain[1]!);
  const segments = edges.length * (low ? 4 : 8);
  const steps = low ? 9 : 16;
  const pos: number[] = [],
    tex: number[] = [],
    idx: number[] = [];
  const inside = [
    [0.341, 1.202, -0.26],
    [0.525, plan.fountainSurface, -0.147],
    [0.68, 1.208, -0.064],
    [0.769, 1.204, 0],
    [0.819, 1.19, 0.112],
    [0.849, 1.161, 0.205],
  ];
  const rows = inside.length + steps;
  for (let i = 0; i <= segments; i++) {
    const f = i / segments,
      angle = 2 * Math.PI * f;
    const k = Math.floor(f * edges.length);
    const a = edges[k % edges.length]!;
    const b = edges[(k + 1) % edges.length]!;
    const t = f * edges.length - k;
    const put = (r: number, z: number, u: number) => {
      const j = pos.length / 3;
      pos.push(centre.x + r * Math.cos(angle), z, centre.z - r * Math.sin(angle));
      tex.push(f, u);
      if (i > 0 && j % rows !== 0) idx.push(j - rows - 1, j - rows, j, j - rows - 1, j, j - 1);
    };
    for (const [r, z, u] of inside) put(r!, z!, u!);
    for (let j = 1; j <= steps; j++) {
      const u = 0.25 + (0.75 * j) / steps;
      const start = flight(a, u),
        end = flight(b, u);
      const radius = (p: T.Vector3) => Math.hypot(p.x - centre.x, p.z - centre.z);
      put(T.MathUtils.lerp(radius(start), radius(end), t), start.y, u);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(tex, 2));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    fog: true,
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      ...light.uniforms,
      hub: { value: centre },
      seconds,
      field: { value: field },
      count: { value: edges.length },
      rate: { value: Math.sqrt(9.81 / (2 * edges[0]!.lift)) },
    },
    vertexShader: /* glsl */ `
    varying vec2 course;
    varying vec3 site, sheet;
    #include <fog_pars_vertex>
    void main(){
      site=position;
      sheet=normal;
      course=uv;
      vec4 mvPosition=viewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
    fragmentShader: /* glsl */ `
    varying vec2 course;
    varying vec3 site, sheet;
    uniform sampler2D field;
    uniform float seconds,count,rate;
    uniform vec3 hub;
    ${sunLight}
    #include <fog_pars_fragment>
    void main(){
      float u=course.y;
      float fall=smoothstep(.07,.34,u);
      float travel=u-rate*seconds;
      vec4 broad=texture2D(field,vec2(4.*course.x,travel*.36));
      vec4 detail=texture2D(field,vec2(19.*course.x,travel*.73)+.036*broad.gb);
      // Use a wavelet centred on the nearest plunging stream on the
      // top of the cup. The advected vertical striations take over where
      // the film turns downwards.
      vec2 radial=site.xz-hub.xz;
      float sector=course.x*count;
      float lane=mod(floor(sector+.5),count);
      float theta=lane*6.2831853/count;
      vec2 ring=radial-(.50+.025*mod(lane,4.))*vec2(cos(theta),-sin(theta));
      float reach=length(ring);
      vec4 turned=texture2D(field,radial*.78-.41*seconds*vec2(.5,.21));
      float pulse=sin(74.*reach-16.8*seconds+2.8*turned.r+.31*lane);
      float impact=1.-smoothstep(.01,.105,reach+.04*(turned.r-.5));
      float angle=(sector+.33*(broad.r-.5))*6.2831853;
      float line=cos(angle);
      float rib=sin(7.*angle+3.*broad.r+4.*detail.r);
      float comb=.55*line+1.22*(broad.r-.5)+1.42*(detail.r-.5)+.21*rib;
      float skin=1.-smoothstep(.02,.34,u);
      float strands=smoothstep(.05,.75,comb+.24-u*.31);
      float coverage=mix(strands,1.,skin);
      vec3 eye=normalize(cameraPosition-site);
      vec2 wave=(turned.gb-.5)*1.35+ring/max(.015,reach)*pulse*(.225*impact+.093);
      vec3 slope=mix(vec3(wave.x,0.,wave.y),vec3(detail.g-.5,detail.b-.5,broad.g-.5)*.49,smoothstep(-.033,.18,u));
      vec3 n=normalize(sheet+slope);
      vec3 ray=reflect(-eye,n);
      float glancing=1.-abs(dot(n,eye));
      float highlight=pow(max(0.,dot(ray,lightDirection)),144.);
      float crest=smoothstep(.19,.74,ray.y);
      float back=direct(site);
      vec3 sun=sunColour*back;
      vec3 white=skyColour*1.39+sun*.77;
      vec3 water=mix(white*vec3(.091,.14,.128),skyColour*1.55,crest);
      float foam=impact*(.46+.41*turned.a+.33*pulse)+.45*smoothstep(.23,.81,comb)*fall;
      water=mix(water,white,foam*.77)+6.*highlight*sun;
      float alpha=.37+.36*glancing*glancing+.33*foam+.43*highlight;
      alpha*=coverage*(1.-.56*fall)*(gl_FrontFacing?1.:.47);
      gl_FragColor=vec4(water,clamp(alpha,.0,.87));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
  });
  const film = new T.Mesh(geometry, material);
  film.onBeforeRender = light.bind;
  film.userData.subject = 'water.basin';
  film.renderOrder = 1;
  return film;
}
