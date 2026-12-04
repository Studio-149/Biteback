import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { advanceShot, fire, FRAME_MS, newGame, step, TICK_MS, togglePause, turn, WIDTH } from "./game.ts";
import { createPresenter } from "./display.ts";
import { createAudio, type Cue } from "./audio.ts";

const present = createPresenter(elements =>
  device.DisplayDraw({ application_name: manifest.id, priority: 50, elements }));
const BEST_KEY = "best-length-v1";
const LEGACY_MAX_LENGTH = WIDTH * 8; // Older builds had one extra playable row.

function readBest(): number {
  const raw = localStorage.getItem(BEST_KEY);
  return raw !== null && /^\d{1,3}$/.test(raw) && Number(raw) <= LEGACY_MAX_LENGTH ? Number(raw) : 0;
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
  let best = 0;
  let savedBest = 0;
  try { savedBest = best = readBest(); } catch { /* Retry before the next record write. */ }

  let game = newGame();
  let ready = true;
  let stopped = false;
  let drawing = false;
  let dirty = false;
  let errorReported = false;
  let elapsed = 0;
  let tickTimer: number | undefined;
  let retryTimer: number | undefined;

  function saveRecord() {
    best = Math.max(best, game.snake.length);
    if (best <= savedBest) return;
    try {
      best = Math.max(best, readBest());
      localStorage.setItem(BEST_KEY, String(best));
      savedBest = best;
    } catch { /* The current record remains in memory. Retry on growth, round end or exit. */ }
  }

  async function draw(): Promise<void> {
    dirty = true;
    if (stopped || drawing || retryTimer !== undefined) return;
    drawing = true;
    dirty = false;
    try {
      await present(game, ready, best);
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
        const shotChanged = advanceShot(game);
        let cue: Cue | undefined = game.impact && shotChanged ? 'hit' : undefined;
        elapsed += FRAME_MS;
        const move = elapsed >= TICK_MS;
        if (move) {
          elapsed = 0;
          const priorLength = game.snake.length;
          step(game);
          if (game.snake.length > priorLength || game.status !== "playing") saveRecord();
          if (game.status === 'over') cue = 'crash';
          else if (game.snake.length > priorLength) cue = 'food';
        }
        if (cue === 'crash') {
          if (!audio.effect(cue)) void audio.silence(true);
        } else if (cue) audio.effect(cue);
        if (shotChanged || move) void draw();
      }
      if (game.status === 'playing') audio.pulse();
      scheduleTick();
    }, FRAME_MS);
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
        elapsed = 0;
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
