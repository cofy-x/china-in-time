import { basins, cascadeContacts, lionFeeds, localPoint } from './channels.ts';
import plan from './layout.json' with { type: 'json' };
import { type Animal, clockJets } from './clock-flow.ts';
import type { WaterState } from './fountains.ts';
import type { Lighting } from './lighting.ts';
import type { Phase, View } from './route.ts';
import { phrase, sequence, texture, type Bed } from './sound-textures.ts';

// The same south, east, height frame as the camera and Blender. Each stream
// represents a small group of contacts rather than every individual jet.
type Place = readonly [number, number, number, number?];
type Origin = Place | { points: readonly Place[] };
const [fx, fy] = plan.fountain as [number, number];
// scripts/acoustics.mjs checks the centroids against waterPaths().
export const sources = {
  basin: [fx, fy, plan.water],
  plume: [fx, fy, plan.fountainSurface],
  screen: [0, -0.93, 3.61],
  veil: [0, -1.31, 2.02],
  rocks: [0, -2.37, 0.516],
  horse: [0.64, -10.77, plan.water],
  row: [2.84, -7.49, plan.water],
} as const;

// In each row the jets end below the surface. Listen at the waterline
// and include the falling sheets where they meet the next trough.
export const stairWater = [-1, 1].map((sign) => {
  const row = (side: 'zodiac' | 'inside' | 'outside') => {
    const matches = (p: (typeof basins)[number]) => p.side === side && sign * p.x > 0;
    return [
      ...basins.filter(matches).map((p): Place => {
        const height = p.depth + 0.026 + (p.lift - 0.037) ** 2 / (4 * p.lift);
        return [p.landing[0], p.landing[1], p.z, height];
      }),
      ...lionFeeds
        .filter((f) => matches(f.to))
        .map((f): Place => [...localPoint(f.to, f.end, 0), f.from[2] - f.to.z]),
      ...cascadeContacts
        .filter((f) => f.side === side && sign * f.point[0] > 0)
        .map((f): Place => [...f.point, f.drop]),
    ];
  };
  return { zodiac: row('zodiac'), inside: row('inside'), outside: row('outside') };
});
const cupRows = [-1, 1].map((sign) => ({
  points: Object.values(clockJets)
    .filter(({ from }) => sign * from[0] > 0)
    .map(({ hit }) => hit),
}));

function atSide(place: Place, side: number): Place {
  return [place[0] * side, place[1], place[2]];
}

function bearing(view: View, place: Place, spread: number) {
  const x = place[0] - view.x,
    y = place[1] - view.y,
    z = place[2] - view.z;
  const s = Math.sin(view.yaw),
    c = Math.cos(view.yaw);
  const d = Math.hypot(x, y, z);
  const r = Math.hypot(d, spread);
  const right = (x * c - y * s) / r;
  const front = ((x * s + y * c) * Math.cos(view.pitch) + z * Math.sin(view.pitch)) / r;
  return { d, right, behind: Math.max(0, -front) };
}

// Each curved row gets one voice. Localise it by its nearest splashes,
// blending their directions smoothly as the listener passes each basin.
export function rowBearing(view: View, points: readonly Place[]) {
  let sum = 0,
    distance2 = 0,
    right = 0,
    behind = 0;
  for (const point of points) {
    const b = bearing(view, point, 0.86);
    const square = b.d * b.d;
    // A shallow return over a landing must not pull a whole row away
    // from a high jet. At equal flow its potential energy scales with
    // fall height. Use this only as an artistic cue to direction.
    const w = (point[3] ?? 1) / (1.3 + square) ** 2;
    sum += w;
    distance2 += square * w;
    right += b.right * w;
    behind += b.behind * w;
  }
  return { d: Math.sqrt(distance2 / sum), right: right / sum, behind: behind / sum };
}

// Start and stop ramps remain short when the camera changes discontinuously.
// Calling this while suspended should never play out the previous period.
function silenced(ctx: BaseAudioContext, gain: AudioParam) {
  const now = ctx.currentTime;
  const end = ctx.state === 'running' ? now + 0.038 : now;
  const current = gain.value;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(current, now);
  gain.linearRampToValueAtTime(0, end);
  return end;
}

export function acousticField(ctx: BaseAudioContext) {
  const buffers = new Map<Bed, AudioBuffer>();
  const output = ctx.createGain();
  const random = sequence(1771);
  const live = new Map<AudioBufferSourceNode, () => void>();

  function placeVoice(buffer: AudioBuffer, speed: number, offset?: number) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    source.loop = offset !== undefined;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = -4;
    const level = ctx.createGain();
    const side = ctx.createStereoPanner();
    level.gain.value = 0;
    source.connect(filter).connect(level).connect(side).connect(output);
    const release = () => {
      source.onended = null;
      live.delete(source);
      source.disconnect();
      filter.disconnect();
      level.disconnect();
      side.disconnect();
    };
    live.set(source, release);
    source.onended = release;
    source.start(ctx.currentTime, offset ?? 0);
    let lastGain = -1,
      lastPan = 2,
      lastCut = -1,
      lastRate = speed;
    function steer(gain: number, pan: number, cut: number) {
      const now = ctx.currentTime;
      const first = lastGain < 0;
      if (offset !== undefined) {
        // Do not let a prominent splash recur at sample-exact intervals.
        const drift =
          0.021 * Math.sin(now * (0.45 + offset) + 4 * speed) +
          0.009 * Math.sin(now * (1.47 - 0.28 * offset));
        const rate = speed * (1 + drift);
        if (Math.abs(rate - lastRate) > 0.003) {
          source.playbackRate.setTargetAtTime(rate, now, 0.228);
          lastRate = rate;
        }
      }
      if (first || Math.abs(cut - lastCut) > 10) {
        if (first) filter.frequency.value = cut;
        else filter.frequency.setTargetAtTime(cut, now, 0.109);
        lastCut = cut;
      }
      if (first || Math.abs(pan - lastPan) > 0.004) {
        if (first) side.pan.value = pan;
        else side.pan.setTargetAtTime(pan, now, 0.081);
        lastPan = pan;
      }
      if (first || Math.abs(gain - lastGain) > 0.00015) {
        if (first && !source.loop) level.gain.value = gain;
        else level.gain.setTargetAtTime(gain, now, first ? 0.043 : 0.105);
        lastGain = gain;
      }
    }
    return {
      steer,
      stop() {
        if (live.has(source)) source.stop(silenced(ctx, level.gain));
      },
    };
  }

  let night = 1;
  function stream(tone: Bed, speed: number, offset: number, place?: Origin) {
    let voice: ReturnType<typeof placeVoice> | undefined;
    const foliage = tone === 'leaves';
    const narrow = tone === 'thread';
    const water = !foliage && tone !== 'air';
    const stair = place && 'points' in place;
    const range = stair ? 3.6 : foliage ? 13 : narrow ? 7.8 : 8.5;
    const width = foliage ? 6 : narrow ? 1.1 : 2.1;
    return (view: View, level: number, fixedPan = 0, source = place) => {
      if (!level) {
        voice?.stop();
        voice = undefined;
        return;
      }
      if (!voice) {
        let sample = buffers.get(tone);
        if (!sample) {
          sample = texture(ctx, tone);
          buffers.set(tone, sample);
        }
        voice = placeVoice(
          sample,
          speed,
          (offset * sample.duration + ctx.currentTime * speed) % sample.duration,
        );
      }
      const { d, right, behind } = !source
        ? { d: 0, right: 0, behind: 0 }
        : 'points' in source
          ? rowBearing(view, source.points)
          : bearing(view, source, width);
      const above = water ? Math.min(1, Math.max(0, (view.y - 0.86) / 6)) : 0;
      const distance = 1 / Math.hypot(1, d / range);
      const direct = (1 - behind * 0.32) * (1 - above * 0.44);
      const shade = (0.25 + 0.75 * distance) * direct;
      const cutoff = (water ? 1100 + 8200 * shade : foliage ? 1700 + 5200 * shade : 1700) * night;
      const t = ctx.currentTime;
      const pulse = water
        ? 1 +
          0.123 * Math.sin(t * (3.4 * speed) + 9 * offset) +
          0.08 * Math.sin(t * (2.1 * offset) + 3 * speed)
        : 1;
      // Resolve broad cascades into paired contacts up close. Narrow the
      // spread with distance and as a source moves towards either ear.
      const span = water ? (1 - right * right) * 1.45 * distance : 1;
      voice.steer(level * distance * direct * pulse, 0.86 * right + span * fixedPan, cutoff);
    };
  }

  const air = [stream('air', 0.736, 0.31), stream('air', 0.984, 0.64)];
  const trees = [stream('leaves', 0.877, 0.72), stream('leaves', 1.023, 0.11)];
  const grove = [stream('leaves', 0.781, 0.41), stream('leaves', 1.101, 0.9)];
  const urn = stream('fall', 1.097, 0.36, sources.basin);
  const spray = stream('spray', 1.052, 0.42, sources.plume);
  const spout = stream('spray', 1.114, 0.24, sources.screen);
  const shell = stream('spray', 0.882, 0.94, sources.veil);
  const stones = stream('fall', 0.824, 0.62, sources.rocks);
  const horse = stream('thread', 1.154, 0.56, sources.horse);
  // Lower-pitched threads at the outer rail leave room for the brighter
  // impacts at the inner bends. All rows reuse the same spray and thread buffers.
  const cups = stairWater.map(({ zodiac, inside, outside }, i) => ({
    zodiac: stream('spray', i ? 1.083 : 0.967, i ? 0.77 : 0.11, { points: zodiac }),
    inside: stream('spray', i ? 1.099 : 1.169, i ? 0.63 : 0.47, { points: inside }),
    outside: stream('thread', i ? 0.976 : 0.894, i ? 0.32 : 0.74, { points: outside }),
  }));
  const rows = [
    stream('thread', 1.044, 0.091, atSide(sources.row, -1)),
    stream('thread', 0.88, 0.856, sources.row),
  ];

  let calls:
    | { voice: ReturnType<typeof placeVoice>; at: Place; end: number; light: Lighting; phase: Phase }
    | undefined;
  let next = 1.5 + random() * 3;
  function mix(view: View, phase: Phase, flow: WaterState, light: Lighting = 'rain', vegetation = true) {
    const now = ctx.currentTime;
    const moon = light === 'moon';
    night = moon ? 0.636 : 1;
    const qing = phase === 'qing';
    const running = qing && flow !== 'still';
    const selected = flow.startsWith('dial.') ? clockJets[flow.slice(5) as Animal] : undefined;
    const gust = (rate: number, shift: number) =>
      0.91 + 0.17 * Math.sin(now * rate + shift) + 0.096 * Math.sin(now * 0.795 + shift);
    const wind = (moon ? 0.73 : light === 'rain' ? 1 : 1.15) * (1 - 0.02 * Math.max(0, view.z - 1.6));
    for (const [i, sign] of [-1, 1].entries()) {
      const breeze = wind * gust(0.37 + 0.16 * i, 2.7 * i);
      air[i]!(view, breeze * 0.063, 0.73 * sign);
      const leaf = vegetation ? breeze * gust(0.52 + 0.14 * i, 0.73 + i) * (qing ? 1 : 0.38) : 0;
      trees[i]!(view, leaf * 0.089, 0, [21.3 * sign, -20, 7]);
      grove[i]!(view, leaf * 0.097, 0, qing ? [10 * sign, 12, 6] : [17.6 * sign, 10, 9]);
      const cup = cups[i]!;
      cup.zodiac(view, running ? 0.125 : 0);
      cup.inside(view, running ? 0.09 : 0);
      cup.outside(view, running ? 0.152 : 0);
      rows[i]!(
        view,
        running && (flow === 'all' || flow === 'noon') ? 0.213 : 0,
        0,
        flow === 'noon' ? cupRows[i] : undefined,
      );
    }
    const level = running ? (moon ? 0.82 : 1) : 0;
    urn(view, level * 0.213, -0.286);
    spray(
      view,
      flow === 'noon' ? 0 : level * (selected ? 0.063 : 0.143),
      selected ? 0 : 0.323,
      selected?.from,
    );
    stones(view, level * 0.204, 0.22);
    shell(view, level * 0.132, -0.306);
    spout(view, level * 0.057);
    horse(view, level * 0.121, 0, selected?.hit ?? (flow === 'noon' ? sources.plume : undefined));

    if (calls && (calls.end < now || calls.light !== light || calls.phase !== phase || !vegetation)) {
      calls.voice.stop();
      calls = undefined;
    }
    if (qing && vegetation && now >= next) {
      next = now + 10 + random() * 16;
      const at: Place = [random() < 0.5 ? -21.3 : 21.3, random() < 0.55 ? -20 : 2.1, moon ? 1.8 : 9];
      const voice = placeVoice(phrase(ctx, moon, random), 1);
      calls = { voice, at, end: now + 1.55, light, phase };
    }
    if (calls) {
      const { d, right, behind } = bearing(view, calls.at, 1.2);
      const level = ((moon ? 0.263 : 0.236) * (1 - 0.19 * behind)) / Math.hypot(1, d / 21);
      calls.voice.steer(level, right * 0.85, moon ? 6900 : 4960);
    }
  }
  return {
    output,
    mix,
    stop() {
      // Closing a context can precede the last ended events.
      for (const [source, release] of live) {
        source.stop();
        release();
      }
      output.disconnect();
      buffers.clear();
    },
  };
}
