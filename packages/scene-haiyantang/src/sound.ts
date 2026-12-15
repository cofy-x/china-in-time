import { acousticField } from './sound-field.ts';

// Constructed only from the sound control. No background scheduler.
export function soundscape() {
  const ctx = new AudioContext();
  let field: ReturnType<typeof acousticField> | undefined = acousticField(ctx);
  const gain = field.output.gain;
  gain.value = 0;
  field.output.connect(ctx.destination);

  let revision = 0;
  let closing: Promise<void> | undefined;
  let cancelResume: (() => void) | undefined;
  const mix: typeof field.mix = (...args) => {
    if (!closing) field?.mix(...args);
  };
  function supersede() {
    cancelResume?.();
    cancelResume = undefined;
    return ++revision;
  }

  // Explicit transitions get a short fade. Suspend at once on a hidden tab.
  async function fade() {
    if (ctx.state !== 'running' || document.hidden || !gain.value) return;
    const now = ctx.currentTime;
    const level = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
    gain.linearRampToValueAtTime(0, now + 0.024);
    await new Promise<void>((resolve) => setTimeout(resolve, 31));
  }
  async function play() {
    if (closing) return;
    const token = supersede();
    // Without an output device a browser can leave resume pending indefinitely.
    // Cancel the timeout if pause, a newer play request or disposal wins.
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        ctx.resume(),
        new Promise<void>((resolve, reject) => {
          cancelResume = resolve;
          timer = setTimeout(() => {
            if (ctx.state === 'running') resolve();
            else reject(new Error('Audio output did not start'));
          }, 2400);
        }),
      ]);
    } catch (error) {
      if (token === revision) throw error;
    } finally {
      clearTimeout(timer);
      if (token === revision) cancelResume = undefined;
    }
    if (token !== revision) return;
    const now = ctx.currentTime;
    const level = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(level, now);
    gain.setTargetAtTime(0.75, now, 0.072);
  }
  async function pause() {
    if (closing) return;
    const token = supersede();
    await fade();
    if (token !== revision || ctx.state === 'closed') return;
    await ctx.suspend();
    if (token !== revision) return;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setValueAtTime(0, ctx.currentTime);
  }
  function dispose() {
    if (!closing) {
      supersede();
      closing = fade().then(() => {
        field?.stop();
        field = undefined;
        if (ctx.state !== 'closed') return ctx.close();
      });
    }
    return closing;
  }
  return { mix, play, pause, dispose };
}
