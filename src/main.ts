import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { fire, HEIGHT, newGame, step, TICK_MS, togglePause, turn, WIDTH } from "./game.ts";
import { createPresenter } from "./display.ts";

const present = createPresenter(elements =>
  device.DisplayDraw({ application_name: manifest.id, priority: 50, elements }));
const BEST_KEY = "best-length-v1";

function readBest(): number {
  const raw = localStorage.getItem(BEST_KEY);
  return raw !== null && /^\d{1,3}$/.test(raw) && Number(raw) <= WIDTH * HEIGHT ? Number(raw) : 0;
}

function main(): void {
  let best = 0;
  let savedBest = 0;
  try { savedBest = best = readBest(); } catch { /* Retry before the next record write. */ }

  let game = newGame();
  let ready = true;
  let stopped = false;
  let drawing = false;
  let dirty = false;
  let errorReported = false;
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
        const priorLength = game.snake.length;
        step(game);
        if (game.snake.length > priorLength || game.status !== "playing") saveRecord();
        void draw();
      }
      scheduleTick();
    }, TICK_MS);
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
      setTimeout(detach, 0);
      return;
    }
    if (event.key === "ok") {
      if (ready || game.status === "over" || game.status === "won") {
        game = newGame();
        ready = false;
      } else togglePause(game);
      void draw();
      scheduleTick();
    } else if (event.key === "start" && !ready && game.status === "playing") {
      fire(game);
      void draw();
    }
  });
  void draw();
}

main();
