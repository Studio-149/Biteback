import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { advanceShot, FAST_TICK_MS, fire, FRAME_MS, newGame, step, TICK_MS, togglePause, turn, WIDTH } from "./game.ts";
import { createPresenter } from "./display.ts";
import { createAudio, type Cue } from "./audio.ts";
import { canDrawOptional, estimateBudget, nextMoveAt } from "./cadence.ts";

const present = createPresenter(elements =>
  device.DisplayDraw({ application_name: manifest.id, priority: 50, elements }));
const BEST_KEY = "best-length-v1";
const SCORE_KEY = "best-points-v1";
const HUD_DELAY_MS = 220;
const SHOT_HUD_LIMIT_MS = 650;
const IMPACT_MS = 150;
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
  let effectsEnabled = false;
  const audio = createAudio(
    name => device.AudioPlay({ application_name: manifest.id, path: `sounds/${name}.snd` }, { timeout: 500 }),
    () => device.AudioStop({ timeout: 500 }),
    () => effectsEnabled,
  );
  void device.AppsSettingsGet({ app_id: manifest.id }, { timeout: 700 }).then(
    cfg => { effectsEnabled = cfg.values?.effects !== false; },
    () => { /* Fail silent; never touch the system volume. */ },
  );
  const lengthRecord = record(BEST_KEY, LEGACY_MAX_LENGTH);
  const scoreRecord = record(SCORE_KEY, 9_999);

  let game = newGame();
  let before = scoreRecord.value();
  let ready = true;
  let stopped = false;
  let drawing = false;
  let force = true;
  let optional = false;
  let hudAt = 0;
  let moveAt = 0;
  let flightAt = 0;
  let impactShown = false;
  let cue: Cue | undefined;
  let errorReported = false;
  let retryAt = 0;
  let renderBudget = 175;
  let tickTimer: number | undefined;

  function saveRecord() {
    lengthRecord.update(game.snake.length);
    scoreRecord.update(game.score);
  }

  function flushCue() {
    const sound = cue;
    cue = undefined;
    if (sound && !audio.effect(sound) && sound === "crash") void audio.silence();
  }

  async function draw(hud: boolean, optionalFrame = false): Promise<void> {
    drawing = true;
    optional = false;
    const began = Date.now();
    const impact = game.impact;
    const delivery = present(game, ready, lengthRecord.value(), scoreRecord.value(), before, hud);
    // Start the front render first; the sound never owns the next movement slot.
    flushCue();
    try {
      await delivery;
      if (!hud) renderBudget = estimateBudget(renderBudget, Date.now() - began);
      if (impact && game.impact === impact && !impactShown) {
        impactShown = true;
        flightAt = Date.now() + IMPACT_MS;
      }
      errorReported = false;
      retryAt = 0;
    } catch {
      if (!stopped) {
        if (!errorReported) console.error("Biteback: display unavailable; retrying.");
        errorReported = true;
        retryAt = Date.now() + (optionalFrame ? 200 : 500);
        force = true;
      }
    } finally {
      drawing = false;
      scheduleTick();
    }
  }

  function scheduleTick() {
    if (tickTimer !== undefined) clearTimeout(tickTimer);
    tickTimer = undefined;
    if (stopped || drawing) return;
    const now = Date.now();
    if (retryAt > now) {
      tickTimer = setTimeout(scheduleTick, retryAt - now);
      return;
    }
    const playing = !ready && game.status === "playing";
    if (force) {
      force = false;
      hudAt = 0;
      void draw(true);
      return;
    }
    if (!playing) return;
    const move = now >= moveAt;

    // Sweep each elapsed projectile slot, but don't queue a display write for every cell.
    if (flightAt && now >= flightAt && (!game.impact || impactShown)) {
      for (let n = 0; flightAt && now >= flightAt && n < 3; n++) {
        const changed = advanceShot(game);
        if (!changed) { flightAt = 0; break; }
        optional = true;
        impactShown = false;
        if (game.impact) { cue = "hit"; flightAt = 0; break; }
        flightAt = game.shot ? flightAt + FRAME_MS : 0;
      }
    }

    if (move) {
      const priorScore = game.score;
      const stage = game.stage;
      const wasCooling = game.cooldown > 0;
      step(game);
      moveAt = nextMoveAt(now, game.stage >= 2 ? FAST_TICK_MS : TICK_MS);
      if (game.score > priorScore || game.status !== "playing") {
        saveRecord();
        if (!hudAt) hudAt = now + HUD_DELAY_MS;
      }
      if (wasCooling && game.cooldown === 0 && !hudAt) hudAt = now + HUD_DELAY_MS;
      if (game.status === "over") cue = "crash";
      else if (game.stage > stage) cue = "milestone";
      else if (game.score - priorScore >= 10) cue = "food";
      const hud = game.status !== "playing" ||
        (hudAt !== 0 && now >= hudAt && (!game.shot || now >= hudAt + SHOT_HUD_LIMIT_MS));
      if (hud) hudAt = 0;
      void draw(hud);
      return;
    }

    if (optional && canDrawOptional(now, moveAt, renderBudget)) {
      void draw(false, true);
      return;
    }
    // A skipped projectile repaint isn't a skipped snake move.
    flushCue();
    const wake = flightAt ? Math.min(flightAt, moveAt) : moveAt;
    tickTimer = setTimeout(scheduleTick, Math.max(10, wake - Date.now()));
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
      void audio.silence().then(() => setTimeout(detach, 0));
      return;
    }
    if (event.key === "ok") {
      if (ready || game.status === "over" || game.status === "won") {
        game = newGame();
        before = scoreRecord.value();
        flightAt = 0;
        impactShown = false;
        ready = false;
      } else {
        togglePause(game);
        if (game.status === 'paused') { cue = undefined; void audio.silence(); }
      }
      const now = Date.now();
      if (game.status === "playing") {
        moveAt = nextMoveAt(now, game.stage >= 2 ? FAST_TICK_MS : TICK_MS);
        if (game.shot || game.impact) flightAt = now + FRAME_MS;
      }
      force = true;
      scheduleTick();
    } else if (event.key === "start" && !ready && game.status === "playing") {
      if (fire(game)) {
        cue = game.impact ? "hit" : "shoot";
        impactShown = false;
        flightAt = game.impact ? 0 : Date.now() + FRAME_MS;
        optional = true;
        hudAt = Date.now() + HUD_DELAY_MS;
        scheduleTick();
      }
    }
  });
  scheduleTick();
}

main();
