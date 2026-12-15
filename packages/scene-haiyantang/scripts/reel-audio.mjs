// For the local review film only. Render the same live sources as the
// interactive walk. Neither the PCM nor this module ships with the scene.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fps } from './reel-cues.mjs';

export async function score(page, cues) {
  const rate = 48000;
  const path = pathToFileURL(resolve(import.meta.dirname, '../src/sound-field.ts')).pathname;
  const samples = cues.reduce((n, cue) => {
    if (!cue.views.length || cue.views.length !== cue.seconds * fps)
      throw Error('Sound and picture disagree at ' + cue.key);
    return n + cue.seconds * rate;
  }, 0);
  const pcm = await page.evaluate(
    async ({ url, cues, fps, samples, rate }) => {
      const { acousticField } = await import(url);
      const ctx = new OfflineAudioContext(2, samples, rate);
      const master = ctx.createGain();
      master.connect(ctx.destination);

      // Keep each bed running across edits. Returning to the pool never
      // restarts a short sample or repeats the opening bird call.
      const beds = new Map();
      const incoming = Float32Array.from({ length: 129 }, (_, i) => {
        const x = i / 128;
        return Math.sin((Math.PI / 2) * x * x * (3 - 2 * x));
      });
      const outgoing = incoming.slice().reverse();
      master.gain.setValueCurveAtTime(incoming, 0, 0.86);
      master.gain.setValueCurveAtTime(outgoing, samples / rate - 2, 2);
      const frames = [];
      let previous;
      for (const cue of cues) {
        const { key, phase, flow, light, views } = cue;
        const dry = phase !== 'qing' || flow === 'still';
        const name = dry ? 'wind' : light;
        let field = beds.get(name);
        if (!field) {
          field = acousticField(ctx);
          beds.set(name, field);
          field.output.gain.value = previous ? 0 : 1;
          if (key === 'west') {
            // Bring out the high frequencies with the lifting engraving.
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.Q.value = -4;
            filter.frequency.setValueAtTime(1800, 0);
            filter.frequency.setValueAtTime(1800, 2.98);
            filter.frequency.exponentialRampToValueAtTime(21700, 5.61);
            field.output.connect(filter).connect(master);
          } else field.output.connect(master);
        }
        const mix = (view) => field.mix(view, phase, dry ? 'still' : flow, light, key !== 'bronze');
        if (previous && previous !== field) {
          // Allow a short tail in the studio. At the old photograph the
          // entire fountain bed must already be silent, even between frames.
          const archive = phase !== 'qing';
          const start = frames.length / fps - (archive ? 0.68 : 0.21);
          const span = archive ? 0.67 : key === 'bronze' ? 0.9 : 0.63;
          previous.output.gain.setValueCurveAtTime(outgoing, start, span);
          field.output.gain.setValueCurveAtTime(incoming, start, span);
          // Give the incoming sources a moment to settle before the cut.
          frames[Math.floor((start - 0.29) * fps)].push(() => mix(views[0]));
        }
        if (key === 'return') {
          // The camera leaves the shelter of the door as eleven jets join.
          // Let the new sources swell over the first fifteen frames instead
          // of taking the full 9 dB step in a fraction of a second.
          const opening = incoming.map((rise, i) => 1 - 0.57 * (1 - Math.exp(-i / 11)) * (1 - rise));
          field.output.gain.setValueCurveAtTime(opening, frames.length / fps, 15 / fps);
        }
        for (const view of views) frames.push([() => mix(view)]);
        previous = field;
      }

      // Gain envelopes use the sample clock. Camera changes take effect at
      // the nearest preceding Web Audio render quantum (128 samples).
      const step = (i) => frames[i].forEach((apply) => apply());
      step(0);
      const events = [];
      for (let i = 1; i < frames.length; i++) {
        events.push(
          ctx.suspend(i / fps).then(() => {
            step(i);
            return ctx.resume();
          }),
        );
      }
      const rendered = await ctx.startRendering();
      await Promise.all(events);
      for (const field of beds.values()) field.stop();
      master.disconnect();

      // One gain for both channels and the whole film. Preserve the quieter
      // dry court and leave peak headroom for the final audio codec.
      const l = rendered.getChannelData(0),
        r = rendered.getChannelData(1);
      let peak = 0,
        energy = 0;
      for (let i = 0; i < samples; i++) {
        peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
        energy += l[i] * l[i] + r[i] * r[i];
      }
      if (!Number.isFinite(peak) || peak === 0) throw Error('Invalid field render');
      const gain = Math.floor(32767 * Math.min(0.63 / peak, 0.063 / Math.sqrt(energy / (samples * 2))));
      const bytes = new Uint8Array(samples * 4);
      const data = new DataView(bytes.buffer);
      for (let i = 0; i < samples; i++) {
        data.setInt16(4 * i, Math.round(gain * l[i]), true);
        data.setInt16(4 * i + 2, Math.round(gain * r[i]), true);
      }
      const chunks = [];
      for (let i = 0; i < bytes.length; i += 0x4000)
        chunks.push(String.fromCharCode(...bytes.subarray(i, i + 0x4000)));
      return btoa(chunks.join(''));
    },
    { url: '/china-in-time/@fs' + path, cues, fps, samples, rate },
  );
  const size = samples * 4;
  const wav = Buffer.alloc(44 + size);
  wav.write('RIFF');
  wav.writeUInt32LE(36 + size, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(4 * rate, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(size, 40);
  if (wav.write(pcm, 44, 'base64') !== size) throw Error('Incomplete audio render');
  return wav;
}
