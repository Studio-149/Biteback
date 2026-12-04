export type Cue = 'shoot' | 'hit' | 'food' | 'crash' | 'milestone';
const duration: Record<Cue, number> = { shoot: 105, hit: 130, food: 180, crash: 300, milestone: 260 };
/** Fire-and-forget gameplay cues only; never block a game tick on audio. */
export function createAudio(
  play: (name: string) => Promise<unknown>,
  stop: () => Promise<unknown>,
  enabled: () => boolean,
  now = () => Date.now(),
) {
  let until = 0;
  let pending: Promise<unknown> | undefined;
  let queued: Cue | undefined;
  let generation = 0;

  function flushAfter(token: number) {
    if (token !== generation) return;
    pending = undefined;
    const cue = queued;
    queued = undefined;
    if (cue) effect(cue);
  }

  function request(name: string, milliseconds: number) {
    const time = now();
    until = time + milliseconds + 180; // Includes cold amplifier warm-up.
    const token = generation;
    const task = play(name).catch(() => undefined).then(() => flushAfter(token));
    pending = task;
  }

  function effect(cue: Cue): boolean {
    if (!enabled()) return false;
    if (pending) queued = cue;
    else request(cue, duration[cue] + 45);
    return true;
  }

  function silence(): Promise<unknown> {
    const active = pending;
    const mayPlay = active !== undefined || now() < until;
    const token = ++generation;
    queued = undefined;
    until = 0;
    const task = Promise.resolve(active)
      .then(() => mayPlay ? stop().catch(() => undefined) : undefined)
      .then(() => flushAfter(token));
    pending = task;
    return task;
  }

  return { effect, silence };
}
