import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { advanceShot, FAST_TICK_MS, fire, FRAME_MS, newGame, step, TICK_MS, togglePause, turn, WIDTH } from "./game.ts";
import { createPresenter } from "./display.ts";
import { createAudio, type Cue } from "./audio.ts";

const present = createPresenter(elements =>
  device.DisplayDraw({ application_name: manifest.id, priority: 50, elements }));
const BEST_KEY = "best-length-v1";
const SCORE_KEY = "best-points-v1";
const CLOCK_MS = FRAME_MS / 2;
const LEGACY_MAX_LENGTH = WIDTH * 8; // Older builds had one extra playable row.

function record(key: string, maximum: number) {
  function read(): number {
    const raw = localStorage.getItem(key);
    return raw !== null && /^\d{1,4}$/.test(raw) && Number(raw) <= maximum ? Number(raw) : 0;
  }
  let saved = 0;
  try { saved = read(); } catch { /* Retry before the next write. */ }
  let best = saved;
  return {
    value: () => best,
    update(n: number) {
      best = Math.max(best, n);
      if (best <= saved) return;
      try {
        best = Math.max(best, read());
        localStorage.setItem(key, String(best));
        saved = best;
      } catch { /* Preserve the in-memory best and retry on the next save. */ }
    },
  };
}

function main(): void {
  let audioSettings = { effects: false, music: false };
  const audio = createAudio(
    name => device.AudioPlay({ application_name: manifest.id, path: `sounds/${name}.snd` }, { timeout: 500 }),
    () => device.AudioStop({ timeout: 500 }),
    () => audioSettings,
  );
  void device.AppsSettingsGet({ app_id: manifest.id }, { timeout: 700 }).then(
    cfg => { audioSettings = { effects: cfg.values?.effects !== false, music: cfg.values?.music !== false }; },
    () => { /* Fail silent; never touch the system volume. */ },
  );
  const lengthRecord = record(BEST_KEY, LEGACY_MAX_LENGTH);
  const scoreRecord = record(SCORE_KEY, 9_999);

  let game = newGame();
  let before = scoreRecord.value();
  let ready = true;
  let stopped = false;
  let drawing = false;
  let dirty = false;
  let errorReported = false;
  let elapsed = 0;
  let shotElapsed = 0;
  let tickTimer: number | undefined;
  let retryTimer: number | undefined;

  function saveRecord() {
    lengthRecord.update(game.snake.length);
    scoreRecord.update(game.score);
  }

  async function draw(): Promise<void> {
    dirty = true;
    if (stopped || drawing || retryTimer !== undefined) return;
    drawing = true;
    dirty = false;
    try {
      await present(game, ready, lengthRecord.value(), scoreRecord.value(), before);
      errorReported = false;
    } catch {
      if (!stopped) {
        if (!errorReported) console.error("Biteback: display unavailable; retrying.");
        errorReported = true;
        dirty = true;
        retryTimer = setTimeout(() => { retryTimer = undefined; void draw(); }, 500);
      }
    } finally {
      drawing = false;
      if (!stopped && dirty && retryTimer === undefined) void draw();
    }
  }

  function scheduleTick() {
    if (tickTimer !== undefined) clearTimeout(tickTimer);
    tickTimer = undefined;
    if (stopped || ready || game.status !== "playing") return;
    tickTimer = setTimeout(() => {
      tickTimer = undefined;
      // Never advance through invisible turns while the device is catching up.
      if (!drawing && !dirty && retryTimer === undefined) {
        shotElapsed += CLOCK_MS;
        const shotChanged = shotElapsed >= FRAME_MS && advanceShot(game);
        if (shotElapsed >= FRAME_MS) shotElapsed = 0;
        let cue: Cue | undefined = game.impact && shotChanged ? 'hit' : undefined;
        elapsed += CLOCK_MS;
        const move = elapsed >= (game.stage >= 2 ? FAST_TICK_MS : TICK_MS);
        if (move) {
          elapsed = 0;
          const priorScore = game.score;
          const stage = game.stage;
          step(game);
          if (game.score > priorScore || game.status !== "playing") saveRecord();
          if (game.status === 'over') cue = 'crash';
          else if (game.stage > stage) cue = 'milestone';
          else if (game.score - priorScore >= 10) cue = 'food';
        }
        if (cue === 'crash') {
          if (!audio.effect(cue)) void audio.silence(true);
        } else if (cue) audio.effect(cue);
        if (shotChanged || move) void draw();
      }
      if (game.status === 'playing') audio.pulse();
      scheduleTick();
    }, CLOCK_MS);
  }

  const detach = listen("input", event => {
    if (stopped) return;
    if (event.key === "encoder") {
      if (!ready && game.status === "playing") turn(game, event.delta);
      return;
    }
    if (event.action !== "short") return;
    if (event.key === "back") {
      stopped = true;
      if (!ready) saveRecord();
      if (tickTimer !== undefined) clearTimeout(tickTimer);
      if (retryTimer !== undefined) clearTimeout(retryTimer);
      void audio.silence(true).then(() => setTimeout(detach, 0));
      return;
    }
    if (event.key === "ok") {
      if (ready || game.status === "over" || game.status === "won") {
        game = newGame();
        before = scoreRecord.value();
        elapsed = shotElapsed = 0;
        ready = false;
      } else {
        togglePause(game);
        if (game.status === 'paused') void audio.silence();
      }
      void draw();
      scheduleTick();
    } else if (event.key === "start" && !ready && game.status === "playing") {
      if (fire(game)) { audio.effect(game.impact ? "hit" : "shoot"); void draw(); }
    }
  });
  void draw();
}

main();
