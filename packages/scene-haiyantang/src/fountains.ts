import { basins, cascadeContacts, lionFeeds, localPoint, returns } from './channels.ts';
import { type Animal, clockJets, meetsCup } from './clock-flow.ts';
import * as T from 'three';
import { type PoolLight, sunLight } from './water-optics.ts';
import plan from './layout.json' with { type: 'json' };
import taps from './assets/outlets.json' with { type: 'json' };

export type Flow = 'horse' | 'all' | 'still';
export type { Animal };
// A single selected mouth is local to the dial, never a global tour setting.
export type DialState = 'noon' | `dial.${Animal}`;
export type WaterState = Flow | DialState;
export const arcSteps = { full: 30, low: 18, softwareTravel: 12 } as const;
type Arc = { from: T.Vector3; to: T.Vector3; lift: number; radius: number; key: string; ribbon: number };
const point = (x: number, y: number, z: number) => new T.Vector3(x, z, -y);
const tau = Math.PI * 2;
const lowerLip = { first: 0.604, pitch: 0.052 };
const rockContact = [
  [0.946, 0.946, 0.946, 0.947, 0.949, 0.966],
  [0.914, 0.916, 0.93, 0.932, 0.933, 0.935],
] as const;

// The ends of the curtains are buried in the receiving stone. Place the
// secondary droplets near the first contact, keeping the full centre lines.
// See docs/blender/water-optics.md for the intersections with both GLBs.
export function splashContact(arc: Arc) {
  if ((arc.key === 'water.basin' || arc.key.startsWith('zodiac.')) && arc.to.y > 0) {
    // The plumes hit a thin sheet above the floor of the cup.
    return meetsCup(arc.from.y, arc.to.y, arc.lift);
  }
  if (arc.key === 'gutter') {
    const h = arc.to.y - arc.from.y + arc.lift;
    return (h + Math.sqrt(h * h - 4 * arc.lift * 0.038)) / (2 * arc.lift);
  }
  if (arc.ribbon > 1) {
    const i = Math.round((Math.abs(arc.from.x) - lowerLip.first) / lowerLip.pitch);
    return rockContact[arc.ribbon - 2]?.[i] ?? 1;
  }
  if (arc.ribbon) return 0.987;
  if (arc.key === 'shell.screen') return 0.985;
  return 1;
}

// Illustrative jets and cascades (C008–009, C049).
// With u = elapsed time / flight time, the vertical acceleration is -g.
export function flight(arc: Arc, u: number) {
  const p = arc.from.clone().lerp(arc.to, u);
  p.y += arc.lift * u * (1 - u);
  return p;
}

export function waterPaths() {
  const arcs: Arc[] = [];
  function add(from: T.Vector3, to: T.Vector3, lift: number, radius: number, key: string, ribbon = 0) {
    arcs.push({ from, to, lift, radius, key, ribbon });
  }
  for (const [animal, [x, y, z]] of Object.entries(taps) as [string, [number, number, number]][]) {
    const t = (Math.abs(x) - 2.9) / 5.76;
    const direction = Math.sign(x);
    // The outer ranks face more nearly across the pool.
    const end =
      animal === 'horse'
        ? point(0.64, -10.77, plan.water)
        : point(direction * (1.06 + t * 3.82), -6.22 - 2.72 * t, plan.water);
    add(point(x, y, z), end, 3.28 + 0.93 * t, animal === 'horse' ? 0.031 : 0.021, 'zodiac.' + animal);
  }
  const [x, y] = plan.fountain as [number, number];
  // Plate X places the most substantial plume in a raised urn. Its height
  // and the number of threads are artistic choices. Keep it off the shell.
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18;
    const polar = (r: number, z: number) => point(x + r * Math.cos(a), y + r * Math.sin(a), z);
    add(
      polar(0.04 + 0.035 * (i % 3), 1.628),
      polar(0.5 + 0.025 * (i % 4), 1.12),
      5.4 + (i % 5) * 0.62,
      0.016 + (i % 3) * 0.004,
      'water.basin',
    );
    add(
      polar(0.764, 1.125),
      polar(1.165 + 0.072 * Math.sin(i * 7), plan.water),
      1.78,
      0.042,
      'water.basin',
    );
  }
  add(point(0, -0.568, 4.39888), point(0, -0.94, 3.57), 0.87, 0.032, 'shell.screen');
  // Three groups of adjacent stream lines become continuous sheets of
  // water. A break in the lower lip straddles the central carved apron.
  for (let i = -5; i <= 5; i++) {
    add(
      point(i * 0.052, -1.223 + 0.076 * Math.abs(i / 5), 3.626),
      point(i * 0.064, -1.309, 1.97),
      1.87,
      0.034,
      'shell',
      1,
    );
  }
  // Let both lower curtains draw in slightly as they fall. A wider sheet
  // crossed a second ridge after entering the rock on the south side.
  for (const side of [-1, 1])
    for (let i = 0; i <= 5; i++) {
      const x = side * (lowerLip.first + i * lowerLip.pitch);
      add(
        point(x, -1.736 + x * x * 0.155, 2.176),
        point(x * 0.91, -2.416, 0.29),
        1.99,
        0.035,
        'shell',
        side < 0 ? 2 : 3,
      );
    }
  // C014. Each flight, the zodiac and the outer parapet have separate
  // short basins. A stream leaves its own collar and falls back into it.
  for (const seat of basins) {
    add(
      point(seat.x, seat.y, seat.z + seat.depth + 0.026),
      point(...seat.landing),
      seat.lift,
      0.017,
      'gutter',
    );
  }
  for (const f of lionFeeds)
    add(point(...f.from), point(...localPoint(f.to, f.end, 0)), 0.57, 0.026, 'gutter.lion');
  return arcs;
}

// The print and the account used by Guo Daiheng suggest a second reading:
// at noon the mouths converge on the raised vessel (S058, S066). Keep the
// heights and throw lengths of this experiment separate from the walk.
export const zodiacJet = (a: Arc) => a.key.startsWith('zodiac.');
// Depth still clear of the palate along the collar axis, in metres. The
// saved Jet is the launch point of the parabola, outside the dark recess.
const recess: Record<Animal, number> = {
  rat: 0.029,
  ox: 0.047,
  tiger: 0.047,
  rabbit: 0.014,
  dragon: 0.039,
  snake: 0.033,
  horse: 0.022,
  goat: 0.022,
  monkey: 0.014,
  rooster: 0.027,
  dog: 0.028,
  pig: 0.048,
};
function aimAtCup(arc: Arc): Arc {
  const { to, lift } = clockJets[arc.key.slice(7) as Animal];
  return {
    ...arc,
    to: point(...to),
    lift,
    radius: arc.key === 'zodiac.horse' ? 0.029 : 0.021,
  };
}

export function activePaths(arcs: Arc[], mode: WaterState) {
  if (mode === 'still') return [];
  if (mode === 'all') return arcs;
  if (mode === 'horse') return arcs.filter((a) => !zodiacJet(a) || a.key === 'zodiac.horse');
  return arcs
    .filter((a) =>
      zodiacJet(a)
        ? mode === 'noon' || a.key === 'zodiac.' + mode.slice(5)
        : a.key !== 'water.basin' || a.to.y <= 0,
    )
    .map((a) => (zodiacJet(a) ? aimAtCup(a) : a));
}

// A metric distance map lets the surface shader form ripples and patches of
// bubbles at the actual landing sites without a loop over every jet per pixel.
export function impacts(arcs: Arc[], shore: Uint8ClampedArray, extra: T.Vector3[] = []) {
  const size = Math.sqrt(shore.length);
  const data = new Uint8Array(size * size * 4);
  const targets = arcs.map((a) => a.to).filter((p) => p.y <= plan.water + 0.01);
  targets.push(...extra);
  if (arcs.some((a) => a.key === 'gutter'))
    for (const f of returns) if (f.to === 'pool') targets.push(point(...f.target.centre));
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) * 20) / size - 10,
        z = ((j + 0.5) * 20) / size;
      let dx = 0,
        dz = 0,
        distSq = 4;
      for (const p of targets) {
        const a = x - p.x,
          b = z - p.z;
        if (a * a + b * b < distSq) {
          distSq = a * a + b * b;
          dx = a;
          dz = b;
        }
      }
      const k = (j * size + i) * 4;
      data[k] = 128 + dx * 63;
      data[k + 1] = 128 + dz * 63;
      data[k + 2] = Math.sqrt(distSq) * 127;
      data[k + 3] = shore[j * size + i]!;
    }
  const map = new T.DataTexture(data, size, size);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const flow = /* glsl */ `
  uniform float seconds;
  uniform sampler2D streaks;
  varying vec4 line;
  varying vec3 surface;
  varying vec3 view;
  varying vec3 profile;
  ${sunLight}
  #include <fog_pars_fragment>
  void main() {
    bool veil=line.z>0.;
    float spray=profile.x;
    float u=line.x;
    float t=u-seconds*line.w;
    // Travel in the local flight time. Two transverse
    // coordinates keep the streaks continuous around either side of a jet.
    vec2 lane=vec2(line.y,profile.y);
    vec2 weave=veil?vec2(lane.x,-lane.x):lane;
    vec2 shift=line.z*vec2(.361,.272);
    vec4 rib=texture2D(streaks,vec2(weave.x*1.89,t*.64+weave.y*.88)+shift);
    vec4 wave=texture2D(streaks,vec2(weave.y*3.46,t*1.85+weave.x*1.78)+shift+rib.gb*.038);
    vec4 bead=texture2D(streaks,vec2(weave.x*6.9-weave.y*2.7,t*6.09)+shift+wave.gb*.064);
    float grain=bead.r-.5;
    float broken=smoothstep(.19,.79,u+spray*.19);
    float froth=broken*(.33+spray*.58);
    float channel=(rib.r-.5)*.87+(wave.r-.5)*1.32+grain*1.01;
    float strand=sin(dot(weave,vec2(119.,-64.))+rib.r*13.+bead.r*4.);
    float thread=channel+strand*.17+grain*.42;
    float aerated=smoothstep(.09,.78,thread+froth*.49);
    float sparkle=smoothstep(.31,.84,thread+broken*.28);
    vec3 n=normalize(surface+vec3(bead.r-.5,wave.b-.5,rib.g-.5)*(.52+broken*1.13));
    vec3 eye=normalize(view);
    float edge=1.-smoothstep(.06,.82,abs(dot(eye,n)));
    vec3 reflection=reflect(-eye,n);
    float fill=smoothstep(-.38,.48,reflection.y);
    float key=direct(cameraPosition-view);
    vec3 sunlight=sunColour*key;
    vec3 white=skyColour*1.56+sunlight*.86;
    vec3 glass=mix(white*vec3(.077,.099,.085),skyColour*2.05,fill);
    float brilliance=clamp(dot(reflection,lightDirection),0.,1.);
    float glint=pow(brilliance,90.)*9.+pow(brilliance,17.)*.76;
    // A projected filament can be narrower than a pixel at the wellhead.
    // Blend its Fresnel rim and bright transmitted core before sampling it.
    float distanceFade=1.-smoothstep(.063,.394,profile.z);
    float nearAir=aerated*.78+edge*.34+max(.0,strand*.19);
    float farAir=(veil?.31:.77)+aerated*.35+strand*.17;
    float air=mix(nearAir,farAir,distanceFade)*(.95-.12*spray);
    vec3 c=mix(glass,white,air)+sunlight*glint+white*sparkle*sparkle*(.53+froth*1.36);
    float alpha=.13+.36*edge+.066*strand+.34*sparkle+.21*froth+.39*min(1.,glint)*key;
    alpha+=distanceFade*(.24-.12*spray);
    if(veil) {
      alpha+=.125+.049*strand+.04*broken;
      c=mix(white*(.081+.38*fill),c,.79+grain*.27);
    }
    // Dark bands of refracted ground alternate with brighter sky. Keep a
    // dark flank on each sunlit jet against the pale carved shell.
    float side=dot(eye,cross(n,lightDirection));
    float twist=veil?-.49*strand-channel:side+.27*grain;
    float daytime=smoothstep(.24,.69,sunColour.r);
    float band=smoothstep(-.005,.304,twist)*(1.-.56*aerated);
    band*=mix(.46,.85+.071*spray,distanceFade)*daytime;
    if (veil)band*=.822;
    c=mix(white*vec3(.03,.047,.057),c,(1.-band)*(1.-.82*band));
    alpha+=band*.198;
    alpha*=1.-broken*(.61+.36*spray)*smoothstep(-.18,.54,-thread+.15*grain);
    // When the crown changes direction, the slower jet loses coherence.
    // Keep only scattered glints across the apex. The smaller flying beads
    // keep following the same parabolas and fall through the gaps.
    float crown=step(.95,spray)*(1.-smoothstep(.031,.23,abs(u-.46)));
    float column=step(.95,spray);
    alpha*=1.-crown*(1.-.59*sparkle);
    alpha*=1.+column*(.14-.59*smoothstep(.19,.76,u));
    if(spray<.12){
      // Narrow jets in front of pale stone lose their edge in the distance.
      // Preserve a darker transmitted flank and an intermittent bright crest.
      float fleck=smoothstep(.02,.38,thread+sparkle*1.6);
      float flank=smoothstep(.14,.66,-twist);
      float beads=smoothstep(.14,.48,u)*(1.-smoothstep(.67,.94,u));
      vec3 silver=white*(1.12+sparkle*.7);
      c=mix(c,silver,(flank*.38+fleck*.53)*(1.-.77*band));
      alpha+=.084+.14*fleck+.09*beads*fleck;
    }
    // Keep the silhouettes of long, almost subpixel streams against the
    // sunlit stone. The far side reflects the pool as a dark sliver.
    if (spray>.14 && spray<.3 && line.w<1.6) {
      float fine=1.-smoothstep(.10,.37,profile.z);
      float flank=smoothstep(-.15,.25,side+(wave.r-.5)*.45);
      float crest=smoothstep(-.09,.34,thread-.24*bead.b);
      vec3 pearl=white*(1.2+.86*crest);
      vec3 cool=mix(vec3(.015,.053,.068),skyColour*.34,crest);
      c=mix(c,mix(cool,pearl,flank),fine*.76);
      alpha=mix(alpha,.64+.31*crest,fine*.77);
    }
    // Near round jets, approximate both refractions through a drop of
    // water. A soft horizon and the direct light separate a dark flank
    // from the bright rim. No second image of the court is required.
    if(spray<.3 && profile.z>.35){
      float detail=smoothstep(.35,.79,profile.z);
      // t/line.w is local flight time minus the scene clock. Among
      // round jets the zodiac arcs combine a low breakup rate with a
      // long flight. Their higher speed stretches the same ripple.
      float zodiac=spray>.14 && line.w<1.6 ? 1. : 0.;
      float stretch=1.+2.4*zodiac;
      vec2 xy=vec2(7.8*t/line.w+weave.y*.36,weave.x*1.6+weave.y*1.18)*stretch;
      vec3 ripple=textureLod(streaks,xy+shift+.086*wave.gb,2.31).rgb-.5;
      float wake=smoothstep(.007,.14,u);
      float fleck=.28*strand+1.55*ripple.x+.56*grain;
      vec3 facet=normalize(n+(.77+.98*wake)*ripple+vec3(.2,.52,.28)*fleck);
      facet=faceforward(facet,-eye,facet);
      // Refract into the sphere (eta = .75) and out at the far side.
      float ci=dot(facet,eye);
      float bend=sqrt(.4375+.5625*ci*ci)-.75*ci;
      vec3 path=eye-(1.5+2.*ci*bend)*(.75*eye+bend*facet);
      vec3 bounce=2.*ci*facet-eye;
      float pale=smoothstep(-.08,.45,path.y+.15*thread);
      vec3 through=mix(white*vec3(.014,.023,.031),skyColour*1.37,pale);
      float stars=smoothstep(.895,.998,dot(bounce,lightDirection));
      float flash=smoothstep(.82,.989,dot(path,lightDirection));
      // Cool shadows under the fast zodiac jets. Keep some direct
      // light on the rim. Approximate the darker pool with a tint.
      through*=mix(vec3(1.),vec3(.226,.35,.41),zodiac);
      float crestLight=smoothstep(.19+.093*zodiac,.54+.17*zodiac,fleck+(wave.r-.5)*.57+grain);
      vec3 ridges=through+white*crestLight*(.59+1.54*edge)+sunlight*(stars*3.8+flash*.83);
      float weight=detail*(1.-.39*broken)*(.81+.19*daytime);
      c=mix(c,ridges,.64*weight);
      float dim=weight*zodiac*(1.-crestLight);
      c*=1.-.34*dim;
      alpha+=weight*(.063+.34*crestLight+.23*(1.-pale)*ci+.36*stars+.16*flash);
      alpha*=1.-.095*dim;
      alpha*=1.-.79*weight*edge*smoothstep(.01,.44,-fleck+.12*strand);
      // A shorter throw places the recessed opening farther along its
      // normalised time. Ease the light in from under the lip.
      float stop=mix(.017,.33,smoothstep(1.5,2.94,line.w));
      float shade=detail*(1.-smoothstep(.0,stop,u));
      alpha=mix(alpha,zodiac>.5 ? .86 : .048*alpha,shade);
      c*=1.-mix(.916,.991,zodiac)*shade;
    }
    if(!gl_FrontFacing&&!veil)alpha*=.27;
    gl_FragColor=vec4(max(c,vec3(0.)),clamp(alpha,.0,.96));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

// Two submissions per group. Use time-parametrised parabolas so a visible
// detail accelerates with the falling water instead of moving at constant speed.
export function spray(
  arcs: Arc[],
  time: T.IUniform<number>,
  low: boolean,
  field: T.Texture,
  light: PoolLight,
  moving = false,
) {
  const group = new T.Group();
  group.userData.subject = 'water.show';
  const positions: number[] = [],
    streams: number[] = [],
    plume: number[] = [],
    indices: number[] = [];
  const dots: number[] = [],
    impulses: number[] = [],
    lives: number[] = [];
  let seed = 1749;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const axis = new T.Vector3(0, 1, 0);
  const steps = moving ? arcSteps.softwareTravel : low ? arcSteps.low : arcSteps.full,
    sides = moving ? 3 : low ? 4 : 6;
  function vertex(
    p: T.Vector3,
    u: number,
    lane: number,
    key: number,
    duration: number,
    spray: number,
    across = 0,
  ) {
    positions.push(...p.toArray());
    plume.push(spray, across);
    streams.push(u, lane, key, 1 / duration);
  }
  function quad(a: number, b: number, c: number, d: number) {
    indices.push(a, b, c, c, d, a);
  }
  for (const [k, arc] of arcs.entries()) {
    const span = arc.to.clone().sub(arc.from);
    const across = span.clone().cross(axis).normalize();
    const origin = positions.length / 3;
    const duration = Math.sqrt((2 * arc.lift) / 9.81);
    const cup = arc.key.startsWith('gutter');
    // The crown breaks up sooner and more strongly than the cup jets.
    const turbulence = arc.key === 'water.basin' ? (arc.to.y > 0 ? 1 : 0.52) : cup ? 0.085 : 0.23;
    const startSpeed = Math.hypot(span.x, span.y + arc.lift, span.z);
    const next = arcs[k + 1];
    const inset = zodiacJet(arc) ? 1 : 0;
    if (inset) {
      const x = arc.from.x;
      const seat = plan.seats.reduce((a, b) =>
        Math.abs(a[0]! - Math.abs(x)) < Math.abs(b[0]! - Math.abs(x)) ? a : b,
      );
      const collar = point(Math.sign(x) * seat[0]!, seat[1]!, arc.from.y);
      const forward = arc.from.clone().sub(collar).normalize();
      const centre = arc.from.clone().addScaledVector(forward, -recess[arc.key.slice(7) as Animal]);
      const transverse = forward.clone().cross(axis);
      const radius = arc.radius * 0.255;
      // One unperturbed section inside the casting bridges the dark
      // recess to the free jet. Its wall is included in mouths.mjs.
      for (let j = 0; j < sides; j++) {
        const a = (j * tau) / sides;
        const p = centre
          .clone()
          .addScaledVector(transverse, radius * Math.cos(a))
          .addScaledVector(axis, -radius * Math.sin(a));
        vertex(p, 0, 0.074 * Math.sin(a), -k - 1, duration, turbulence, 0.074 * Math.cos(a));
        const b = origin + j,
          c = origin + ((j + 1) % sides);
        quad(b, c, c + sides, b + sides);
      }
    }
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const centre = flight(arc, u);
      if (arc.ribbon) {
        const lane = centre.x - arc.from.x * 0.07 + 1.5;
        vertex(centre, u, lane, arc.ribbon, duration, 0.37);
        if (i < steps && next?.ribbon === arc.ribbon) {
          const a = origin + i;
          quad(a, a + steps + 1, a + steps + 2, a + 1);
        }
        continue;
      }
      const tangent = span.clone();
      tangent.y += arc.lift * (1 - 2 * u);
      // A falling stream narrows as it accelerates. Constrain widening
      // at the crest and preserve the checked clearance at the stair cups.
      const stretch = T.MathUtils.clamp(
        Math.sqrt(startSpeed / tangent.length()),
        0.57,
        cup ? 0.92 : 1.24,
      );
      const up = tangent.normalize().cross(across);
      const lip = arc.key.startsWith('zodiac.') ? 0.59 + 0.38 * T.MathUtils.smoothstep(u, 0, 0.085) : 1;
      const crest = turbulence > 0.95 ? T.MathUtils.smoothstep(Math.abs(u - 0.46), 0.03, 0.17) : 1;
      const radius = arc.radius * stretch * lip * (0.72 + 0.28 * crest);
      for (let j = 0; j < sides; j++) {
        const a = (j * tau) / sides;
        const p = centre
          .clone()
          .addScaledVector(across, radius * Math.cos(a))
          .addScaledVector(up, radius * Math.sin(a));
        vertex(p, u, 0.074 * Math.sin(a), -k - 1, duration, turbulence, 0.074 * Math.cos(a));
        if (i < steps) {
          const base = origin + (i + inset) * sides;
          const b = base + j,
            c = base + ((j + 1) % sides);
          quad(b, c, c + sides, b + sides);
        }
      }
    }
    // Velocity is inherited from the main jet for detached drops. Splashes
    // get a new upward impulse where they hit a cup or the pool.
    const landing = splashContact(arc);
    const count = (moving ? 8 : low ? 25 : 59) * (arc.key === 'water.basin' ? 2 : 1);
    for (let j = 0; j < count; j++) {
      const a = rand() * tau;
      const apex = turbulence > 0.95 && j % 3 === 1;
      const r = 0.04 + rand() * (cup ? 0.24 : apex ? 0.43 : arc.ribbon ? 0.7 : 1.13);
      const splash = j % 3 === 0;
      const u = splash ? landing : apex ? 0.28 + rand() * 0.19 : rand() * (landing - 0.14) + 0.08;
      const start = flight(arc, u);
      const v = splash ? new T.Vector3() : span.clone();
      if (!splash) {
        v.y += arc.lift * (1 - 2 * u);
        v.multiplyScalar(1 / duration);
      }
      v.x += Math.cos(a) * r;
      v.z += Math.sin(a) * r;
      v.y += splash ? 0.26 + (cup ? 0.72 : 1.97) * rand() : 0.64 * (rand() - 0.5);
      dots.push(...start.toArray());
      impulses.push(...v.toArray(), rand());
      const life = splash
        ? (2 * v.y) / 9.81
        : Math.min((landing - u) * duration, (apex ? 0.23 : 0.09) + 0.26 * rand());
      lives.push(life, rand(), splash ? (j % 6 === 0 ? -1.25 : 1.24) : apex ? 1.14 : 0.82);
    }
  }
  if (arcs.some((a) => a.key === 'gutter')) {
    // A little back-spray at the bottom of each receiving sheet. Keep it
    // in the existing point draw. Its size scales with the incoming speed.
    for (const {
      point: [x, y, z],
      drop,
    } of cascadeContacts) {
      const speed = Math.min(4, Math.sqrt(2 * 9.81 * drop));
      for (let i = 0; i < (moving ? 2 : low ? 6 : 13); i++) {
        const a = rand() * tau;
        const r = (0.018 + 0.052 * rand()) * speed;
        const h = (0.12 + 0.24 * rand()) * speed;
        dots.push(x, z, -y);
        impulses.push(r * Math.cos(a), h, r * Math.sin(a), rand());
        lives.push((2 * h) / 9.81, rand(), i % 4 ? 0.94 : -1.24);
      }
    }
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute('stream', new T.Float32BufferAttribute(streams, 4));
  shape.setAttribute('plume', new T.Float32BufferAttribute(plume, 2));
  shape.setIndex(indices);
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
        seconds: time,
        streaks: { value: field },
      },
      vertexShader: /* glsl */ `
      attribute vec4 stream;
      attribute vec2 plume;
      varying vec4 line;
      varying vec3 surface;
      varying vec3 view;
      varying vec3 profile;
      uniform float seconds;
      #include <fog_pars_vertex>
      void main(){
        float u=stream.x;
        float advect=u-seconds*stream.w;
        float lane=stream.z>0.?stream.y:stream.z;
        float sway=sin(lane*16.+advect*34.)+.43*sin(lane*11.+advect*49.);
        float width=sin(lane*9.+advect*56.)+.74*cos(lane*13.+advect*82.);
        vec3 p=position;
        float tremor=4.*u*(1.-u);
        p.xz+=vec2(sway,cos(lane*15.-advect*29.))*tremor*(.002+.009*plume.x);
        p+=normal*width*tremor*(.0013+.0041*plume.x);
        line=stream; surface=normal; view=cameraPosition-p;
        vec4 mvPosition=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mvPosition;
        profile=vec3(plume,projectionMatrix[1][1]/max(.1,-mvPosition.z));
        #include <fog_vertex>
      }
    `,
      fragmentShader: flow,
    }),
  );
  water.onBeforeRender = light.bind;
  water.renderOrder = 2;
  group.add(water);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(dots, 3));
  geometry.setAttribute('impulse', new T.Float32BufferAttribute(impulses, 4));
  geometry.setAttribute('life', new T.Float32BufferAttribute(lives, 3));
  const pixelScale = { value: 500 };
  const mist = new T.Points(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...light.uniforms, seconds: time, pixelScale },
      vertexShader: /* glsl */ `
      attribute vec4 impulse;
      attribute vec3 life;
      uniform float seconds, pixelScale;
      ${sunLight}
      varying vec4 tint;
      varying vec3 axis;
      void main(){
        float u=fract(impulse.w+seconds/max(.025,life.x));
        float t=u*life.x;
        vec3 p=position+impulse.xyz*t;
        p.y-=4.905*t*t;
        vec4 eye=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        vec3 v=mat3(viewMatrix)*(impulse.xyz-vec3(0.,9.81*t,0.));
        vec2 vel=v.xy+eye.xy*v.z/max(.1,-eye.z);
        float speed=length(vel);
        float density=pixelScale*projectionMatrix[1][1]/max(.3,-eye.z);
        float spume=1.-step(.0,life.z);
        float radius=.004+.016*life.y*life.y+spume*.021;
        float stretch=1.+min(2.35,speed*.44)*smoothstep(.48,2.7,density*radius);
        gl_PointSize=clamp(radius*density*stretch,1.16,9.8);
        axis=vec3(vel/max(.001,speed),stretch);
        float sparkle=.5+.5*sin(19.*t+62.*life.y+156.*impulse.w);
        float glint=pow(sparkle,5.);
        float key=direct(p);
        vec3 colour=skyColour*(1.39+.9*glint)+sunColour*key*(.68+glint*1.8);
        float alpha=(1.-u*u)*smoothstep(.0,.085,u)*(.51+.37*life.y+.26*glint)*abs(life.z)*(1.-.43*spume);
        tint=vec4(colour,alpha);
      }
    `,
      fragmentShader: /* glsl */ `
      varying vec4 tint;
      varying vec3 axis;
      void main(){
        vec2 q=gl_PointCoord-.5;
        vec2 f=vec2(dot(q,vec2(axis.x,-axis.y)),dot(q,axis.yx)*axis.z);
        float r=dot(f,f);
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.008,.25,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    }),
  );
  mist.onBeforeRender = (renderer) => {
    light.bind();
    pixelScale.value = (renderer.getRenderTarget()?.height ?? renderer.domElement.height) * 0.5;
  };
  mist.renderOrder = 3;
  group.add(mist);
  return group;
}
