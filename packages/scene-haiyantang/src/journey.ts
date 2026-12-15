import plan from './layout.json' with { type: 'json' };
import {
  clamp,
  commonStation,
  countFor,
  floorAt,
  move,
  radians,
  stations,
  type Phase,
  type View,
} from './route.ts';

export type Passage = 'north' | 'basins' | 'terrace' | 'atDoor' | 'return';
export type Side = 'north' | 'south';
type Cue = {
  view: View;
  duration: number;
  station?: number;
  passage?: Passage;
  curve?: (v: View, time: number) => void;
};
export type Axes = { walk: number; strafe: number; turn: number; tilt: number };
const tick = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

// Match derivatives across adjoining moves, including both halves of the
// turn at the door. Keep a steady pace in the middle of a long shot. A
// reversal or a reading pause always brings that component to rest.
function easeInto(a: number, b: number) {
  return a * b > 0 ? (2 * a * b) / (a + b) : 0;
}
function ramp(x: number) {
  // Integral of smoothstep. Both acceleration and speed join continuously.
  return x * x * x * (1 - x * 0.5);
}
function connect(list: Cue[]) {
  // Ease out of each stop without sprinting halfway to the next one.
  list.forEach((leg, i) => {
    if (leg.station !== undefined) return;
    if (list[i - 1]!.station !== undefined) leg.duration += 0.46;
    if (list[i + 1]!.station !== undefined) leg.duration += 0.46;
  });
  list.forEach((leg, i) => {
    if (leg.station !== undefined) return;
    const last = list[i - 1]!,
      after = list[i + 1]!;
    const a = last.view,
      b = leg.view;
    const axis = (key: keyof View) => {
      const r = Math.min(0.34, 0.92 / leg.duration);
      const delta = b[key] - a[key];
      if (!delta) return () => b[key];
      const speed = delta / leg.duration;
      const incoming =
        last.station !== undefined ? 0 : (a[key] - list[i - 2]!.view[key]) / last.duration;
      const outgoing = after.station !== undefined ? 0 : (after.view[key] - b[key]) / after.duration;
      const u = easeInto(incoming, speed) / speed;
      const v = easeInto(speed, outgoing) / speed;
      const cruise = (1 - r * 0.5 * (u + v)) / (1 - r);
      return (k: number) => {
        const t =
          k < r
            ? k * u + (cruise - u) * r * ramp(k / r)
            : k > 1 - r
              ? 1 - (1 - k) * v - (cruise - v) * r * ramp((1 - k) / r)
              : k * cruise + r * 0.5 * (u - cruise);
        return mix(a[key], b[key], t);
      };
    };
    const x = axis('x'),
      y = axis('y'),
      z = axis('z'),
      yaw = axis('yaw'),
      pitch = axis('pitch'),
      fov = axis('fov');
    const stairs = leg.passage === 'north' || leg.passage === 'terrace';
    leg.curve = (view, t) => {
      view.x = x(t);
      view.y = y(t);
      view.z = z(t);
      if (stairs) {
        // Let the local grade set the eye height. Average a short line of
        // support along the velocity, so a landing never jars the camera.
        const dx = ((x(t + 0.001) - x(t - 0.001)) * 5) / leg.duration;
        const dy = ((y(t + 0.001) - y(t - 0.001)) * 5) / leg.duration;
        const floor = floorAt('qing', view)!;
        let sum = floor;
        for (let j = 1; j <= 16; j++) {
          sum += floorAt('qing', { x: view.x + j * dx, y: view.y + j * dy }) ?? floor;
          sum += floorAt('qing', { x: view.x - j * dx, y: view.y - j * dy }) ?? floor;
        }
        view.z = plan.eye + sum / 33;
      }
      view.yaw = yaw(t);
      view.pitch = pitch(t);
      view.fov = fov(t);
    };
  });
}

function onFoot(x: number, y: number, yaw: number, pitch: number, fov = 56) {
  return {
    x,
    y,
    z: floorAt('qing', { x, y })! + plan.eye,
    yaw: yaw * radians,
    pitch: pitch * radians,
    fov,
  };
}

// Keep the guided traveller inside the very same walk as the free camera.
// Each stop includes time to read, to look at the carving or to open the notes.
export function cues(phase: Phase, first: number, reduced: boolean) {
  const result: Cue[] = [];
  let passage: Passage | undefined;
  let last = stations[first]!;
  const go = (view: View, duration?: number) => {
    if (!reduced) {
      result.push({
        view,
        passage,
        duration: duration ?? Math.hypot(last.x - view.x, last.y - view.y) / 1.36,
      });
    }
    last = view;
  };
  const stop = (n: number) => {
    if (first !== n) go(stations[n]!, n === 5 ? 3.85 : n === 4 ? 2.1 : undefined);
    if (n === 3 && !reduced) {
      // The little cascade cannot be seen when looking straight up the
      // stairs. Turn in place on the landing, then face uphill again.
      const landing = stations[n]!;
      const side = { ...landing, yaw: 138 * radians, pitch: -11 * radians, fov: 51 };
      result.push({ view: landing, duration: 5.6, station: n });
      passage = 'basins';
      go(side, 3.7);
      result.push({ view: side, duration: 5.8, station: n, passage });
      go(landing, 3.7);
      result.push({ view: landing, duration: 1.25, station: n, passage: 'terrace' });
    } else result.push({ view: stations[n]!, duration: 8, station: n });
    passage = undefined;
  };
  for (let n = first; n < countFor(phase); n++) {
    if (n === first) {
      stop(n);
      continue;
    }
    if (n === 1) go(onFoot(-2.94, -23.3, 7, 7, 46), 8);
    if (n === 3 || n === 4) {
      passage = n === 3 ? 'north' : 'terrace';
      if (n === 3) go(onFoot(-9.9, -15.43, -14, 6), 2.35);
      const yaw = [-34, -31, -25, -18, -10, 0, 11, 23, 35, 49, 54, 60, 63, 67, 65, 57];
      for (const [i, [x, y]] of plan.stair.entries()) {
        if ((n === 3 && i < 9) || (n === 4 && i > 9)) go(onFoot(-x!, y!, yaw[i]!, i < 8 ? 4 : 6));
      }
      if (n === 4) go(onFoot(0, 6.48, 0, 12), 3.76);
    }
    if (n === 5) {
      passage = 'atDoor';
      go(onFoot(0, 16.38, 0, 12, 58));
      go(onFoot(0, 18.1, 0, 11, 62), 2);
      passage = 'return';
      go(onFoot(0, 18.1, 92, 1, 62), 3.95);
      go(onFoot(0, 18.1, 173, -4, 58), 3.95);
      go(onFoot(0.77, 13, 170, -5));
      go(onFoot(0.7, 6.48, 179, -8));
      go(onFoot(0.2, 3.17, 180, -13));
    }
    stop(n);
  }
  connect(result);
  return result;
}

export class Journey {
  phase: Phase;
  view: View;
  station: number;
  passage: Passage | undefined;
  state: 'idle' | 'tour' | 'paused' = 'idle';
  free = false;
  side: Side | undefined;
  private queue: Cue[] = [];
  private elapsed = 0;
  private settling = false;
  private levelPitch = 0;
  private heading?: View;
  private rewind?: (dt: number) => boolean;
  constructor(phase: Phase, station: number) {
    this.phase = phase;
    this.station = station;
    this.view = { ...stations[station]! };
  }
  jump(index: number) {
    this.stop();
    this.free = false;
    this.side = undefined;
    this.settling = false;
    this.levelPitch = 0;
    this.station = (index + countFor(this.phase)) % countFor(this.phase);
    this.view = { ...stations[this.station]! };
  }
  change(phase: Phase) {
    this.stop();
    this.phase = phase;
    const reset = floorAt(phase, this.view) === undefined;
    if (reset) this.jump(commonStation(this.view));
    else if (this.station >= countFor(phase)) this.station = commonStation(this.view);
    return reset;
  }
  pause() {
    if (this.state === 'tour') this.state = 'paused';
  }
  stop() {
    if (this.passage) this.locate();
    this.state = 'idle';
    this.passage = undefined;
    this.heading = undefined;
    this.rewind = undefined;
    this.elapsed = 0;
    this.queue = [];
  }
  tour(reduced: boolean) {
    if (this.state === 'tour') return this.pause();
    if (this.state === 'idle') {
      if (this.station === countFor(this.phase) - 1) this.jump(0);
      else if (this.free) this.jump(this.station);
      this.queue = cues(this.phase, this.station, reduced);
    }
    if (this.heading) {
      const a = { ...this.view },
        b = this.heading;
      const angle = b.yaw - a.yaw;
      const yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
      const duration = Math.max(0.27, Math.hypot(yaw, b.pitch - a.pitch), Math.abs(b.fov - a.fov) / 24);
      let time = 0;
      // Rejoin the saved gaze by the short arc before advancing the route.
      // Looking again halfway through this turn keeps the original target.
      this.rewind = (dt) => {
        time += dt;
        const k = tick(time / duration);
        const t = k * k * (3 - 2 * k);
        this.view.yaw = a.yaw + yaw * t;
        this.view.pitch = mix(a.pitch, b.pitch, t);
        this.view.fov = mix(a.fov, b.fov, t);
        if (k === 1 || reduced) {
          Object.assign(this.view, b);
          this.heading = undefined;
          this.rewind = undefined;
        }
        return !reduced;
      };
    }
    this.settling = false;
    this.state = 'tour';
  }
  look(yaw: number, pitch: number, zoom = 1) {
    if (this.state !== 'idle') {
      this.pause();
      this.heading ??= { ...this.view };
    }
    this.free = true;
    const v = this.view;
    if (pitch) this.levelPitch = 0;
    v.yaw += yaw;
    v.pitch = clamp(v.pitch + pitch, -1.36, 1.38);
    v.fov = clamp(v.fov * zoom, 12, 78);
  }
  private locate() {
    const { x, y } = this.view;
    const side = x < 0 ? 'north' : 'south';
    this.side = undefined;
    if (this.phase === 'qing' && y > -15.32) {
      if (Math.abs(x) > 4.45) {
        this.side = side;
        this.station = 3;
      } else this.station = y < 3.8 ? 5 : 4;
    } else if (Math.abs(x) > 6.7 && y > -21.5) {
      this.side = side;
      this.station = 2;
    } else this.station = y > -24.5 ? 1 : 0;
  }
  step(dt: number, axes: Axes, reduced = false): boolean {
    const v = this.view;
    const speed = Math.hypot(axes.walk, axes.strafe);
    if (speed || axes.turn || axes.tilt) {
      if (speed && this.state !== 'idle') this.stop();
      this.look(axes.turn * dt * 1.5, axes.tilt * dt * 1.08);
      if (speed) {
        if (!this.settling) {
          const anchor = stations[this.station]!;
          if (v.z === anchor.z && v.pitch === anchor.pitch) {
            // Keep the subject framed through the change of eye level.
            this.levelPitch =
              this.station === 0 ? 1.92 * radians : this.station === 5 ? 11.4 * radians : 0;
          }
        }
        this.settling = true;
        const distance = (dt * 2.08) / Math.max(1, speed);
        const c = Math.cos(v.yaw),
          s = Math.sin(v.yaw);
        move(
          this.phase,
          v,
          distance * (s * axes.walk + c * axes.strafe),
          distance * (c * axes.walk - s * axes.strafe),
        );
        this.locate();
      }
    } else if (this.state === 'tour') {
      if (this.rewind) return this.rewind(dt);
      const next = this.queue[0]!;
      this.passage = next.passage;
      this.elapsed += dt;
      const k = tick(this.elapsed / next.duration);
      const to = next.view;
      if (next.station !== undefined) {
        Object.assign(v, to);
        this.station = next.station;
        this.free = false;
      } else {
        next.curve!(v, k);
        this.free = true;
      }
      if (k === 1) {
        this.queue.shift();
        const left = this.elapsed - next.duration;
        this.elapsed = 0;
        if (!this.queue.length) this.stop();
        else if (left > 0) return this.step(left, axes, reduced);
      }
      return next.station === undefined;
    }
    // Turning on the elevated overlook keeps its composition. One short
    // stride starts a descent that must also finish after key release.
    if (this.settling) {
      const level = floorAt(this.phase, v)! + plan.eye;
      const start = v.z;
      v.z = reduced ? level : mix(v.z, level, 1 - Math.exp(-dt * (v.z - level > 1.5 ? 2.4 : 12)));
      if (Math.abs(v.z - level) < 0.002) {
        v.z = level;
        this.settling = false;
      }
      v.pitch = clamp(v.pitch + (start - v.z) * this.levelPitch, -1.36, 1.38);
      if (!this.settling) this.levelPitch = 0;
      return true;
    }
    return Boolean(speed || axes.turn || axes.tilt);
  }
}
