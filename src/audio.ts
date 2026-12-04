export type Cue = 'shoot' | 'hit' | 'food' | 'crash' | 'milestone';
const duration: Record<Cue, number> = { shoot: 105, hit: 130, food: 180, crash: 300, milestone: 260 };
const musicDuration = 1_200;

/**
 * The Bar has one audio voice. A cue takes it immediately, then music returns
 * on the next phrase. Audio calls never block movement or display updates.
 */
export function createAudio(
  play: (name: string) => Promise<unknown>,
  stop: () => Promise<unknown>,
  enabled: () => { effects: boolean; music: boolean },
  now = () => Date.now(),
) {
  let phrase = 0;
  let next = 0;
  let until = 0;
  let pending: Promise<unknown> | undefined;
  let queued: Cue | undefined;
  let generation = 0;

  function request(name: string, milliseconds: number) {
    const time = now();
    until = time + milliseconds + 180; // Includes cold amplifier warm-up.
    next = time + milliseconds;
    const token = generation;
    const task = play(name).catch(() => undefined).then(() => {
      if (token !== generation) return;
      pending = undefined;
      const cue = queued;
      queued = undefined;
      if (cue) effect(cue);
    });
    pending = task;
  }

  function effect(cue: Cue): boolean {
    if (!enabled().effects) return false;
    if (pending) queued = cue;
    else request(cue, duration[cue] + 45);
    return true;
  }

  function pulse() {
    if (pending || !enabled().music || now() < next) return;
    request('music-' + phrase, musicDuration);
    phrase = (phrase + 1) % 4;
  }

  function silence(reset = false): Promise<unknown> {
    const active = pending;
    const mayPlay = active !== undefined || now() < until;
    const token = ++generation;
    queued = undefined;
    next = until = 0;
    if (reset) phrase = 0;
    const task = Promise.resolve(active)
      .then(() => mayPlay ? stop().catch(() => undefined) : undefined)
      .then(() => { if (token === generation) pending = undefined; });
    pending = task;
    return task;
  }

  return { effect, pulse, silence };
}
