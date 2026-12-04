import type { device } from "@shared/device";
import { WIDTH, HEIGHT, type Game } from "./game.ts";

type Elements = Parameters<typeof device.DisplayDraw>[0]["elements"];
const PANEL_W = WIDTH * 2;
const PANEL_H = HEIGHT * 2;
const COLORS = [
  ". c #000000", "s c #75C532", "g c #91E644", "h c #E7FFA2",
  "b c #D74C53", "r c #F27769", "f c #FFAF39", "a c #FFD668", "w c #F5F3DC",
];
const GLYPHS: Record<string, string> = {
  A: "0110/1001/1111/1001/1001", B: "1110/1001/1110/1001/1110",
  C: "0111/1000/1000/1000/0111", D: "1110/1001/1001/1001/1110",
  E: "1111/1000/1110/1000/1111", H: "1001/1001/1111/1001/1001",
  I: "1110/0100/0100/0100/1110", K: "1001/1010/1100/1010/1001",
  L: "1000/1000/1000/1000/1111", P: "1110/1001/1110/1000/1000",
  R: "1110/1001/1110/1010/1001", S: "0111/1000/0110/0001/1110",
  T: "1111/0110/0110/0110/0110", U: "1001/1001/1001/1001/0110",
};

function label(rows: string[][], word: string, x: number, y: number, colour: string, tall: boolean) {
  const scaleY = tall ? 2 : 1;
  for (let i = 0; i < word.length; i++) {
    const glyph = GLYPHS[word[i]].split("/");
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        if (glyph[row][col] !== "1") continue;
        for (let k = 0; k < scaleY; k++) rows[y + row * scaleY + k][x + i * 5 + col] = colour;
      }
    }
  }
}

function arena(game: Game, ready: boolean): string {
  const rows: string[][] = [];
  for (let y = 0; y < PANEL_H; y++) rows.push(Array<string>(PANEL_W).fill("."));

  function tile(x: number, y: number, tl: string, tr: string, bl: string, br: string) {
    const xx = x * 2, yy = y * 2;
    rows[yy][xx] = tl;
    rows[yy][xx + 1] = tr;
    rows[yy + 1][xx] = bl;
    rows[yy + 1][xx + 1] = br;
  }

  if (ready) {
    // A coiled snake and food establish the game before the player starts moving.
    const mark = [[1,5],[2,5],[3,5],[3,4],[3,3],[3,2],[4,2],[5,2],
      [6,2],[6,3],[6,4],[7,4],[8,4]];
    for (const point of mark) tile(point[0], point[1], "g", "s", "s", "s");
    tile(9, 4, "h", "h", "g", "s");
    tile(11, 4, ".", "w", "f", "f");
    label(rows, "BITEBACK", 29, 3, "h", true);
  } else {
    for (const block of game.blocks) tile(block.x, block.y, "r", "b", "b", "b");
    if (game.food) tile(game.food.x, game.food.y, ".", "w", "f", "f");

    if (game.shot) {
      const from = game.shot.from, to = game.shot.to;
      let x = from.x * 2, y = from.y * 2;
      const tx = to.x * 2, ty = to.y * 2;
      const dx = Math.sign(tx - x), dy = Math.sign(ty - y);
      while (x !== tx || y !== ty) {
        x += dx; y += dy;
        if (x >= 0 && x < PANEL_W && y >= 0 && y < PANEL_H) rows[y][x] = "a";
      }
      if (game.shot.hit && to.x >= 0 && to.x < WIDTH && to.y >= 0 && to.y < HEIGHT) {
        tile(to.x, to.y, "w", ".", ".", "r");
      }
    }

    for (let i = game.snake.length - 1; i > 0; i--) {
      const p = game.snake[i];
      tile(p.x, p.y, "g", "s", "s", "s");
    }
    const head = game.snake[0];
    // The light edge points along the heading, even for a stationary paused head.
    const d = game.direction;
    tile(head.x, head.y, d === 2 || d === 3 ? "h" : "g", d === 0 || d === 3 ? "h" : "g",
      d === 1 || d === 2 ? "h" : "g", d === 0 || d === 1 ? "h" : "g");

    const badge = game.status === "paused" ? "PAUSED" : game.status === "over" ? "CRASH" : game.status === "won" ? "CLEAR" : "";
    if (badge) {
      const w = badge.length * 5 - 1, left = Math.floor((PANEL_W - w) / 2);
      for (let y = 2; y <= 10; y++) rows[y].fill(".", left - 2, left + w + 2);
      label(rows, badge, left, 4, game.status === "over" ? "r" : "a", false);
    }
  }
  return ["! XPM2", PANEL_W + " " + PANEL_H + " " + COLORS.length + " 1",
    ...COLORS, ...rows.map(row => row.join(""))].join("\n");
}

function rearText(id: string, text: string, x: number, y: number, font: "bold" | "small", bright: boolean): Elements[number] {
  return { type: "text", id, display: "back", text, x, y, font, align: "top_left",
    color: bright ? "#FFFFFFFF" : "#AAAAAAFF", z_index: 1 };
}

export function frame(game: Game, ready: boolean, best: number): Elements {
  const playing = !ready && game.status === "playing";
  const paused = !ready && game.status === "paused";
  const title = ready ? "BITEBACK" : playing ? "HUNTING" : paused ? "PAUSED" : game.status === "won" ? "BOARD CLEAR" : "ROUND OVER";
  const line1 = ready ? "OK  Start round" : playing ? "TURN  Steer" : paused ? "OK  Resume" : "OK  Play again";
  const line2 = ready ? "TURN  Steer   START  Fire" : playing ? (game.cooldown ? "SHOT  Cooling down" : "START  Fire") :
    paused ? "TURN / START  After resume" : game.status === "won" ? "Every free cell filled" :
      game.reason === "self" ? "Hit your own tail" : game.reason === "block" ? "Hit a block" : "Hit the edge";
  const line3 = playing ? "OK  Pause   BACK  Exit" : "BACK  Exit";
  return [
    { type: "xpmbitmap", id: "arena", x: 0, y: 0, z_index: 0, data: arena(game, ready) },
    { type: "rectangle", id: "bb-back", display: "back", x: 0, y: 0, width: 148, height: 80,
      fill: "solid", fill_colors: ["#000000FF"], border_width: 0, z_index: 0 },
    rearText("bb-title", title, 2, 1, "bold", true),
    rearText("bb-run", "LENGTH  " + game.snake.length, 2, 19, "small", true),
    rearText("bb-best", "BEST  " + (best || "-"), 81, 19, "small", true),
    { type: "rectangle", id: "bb-rule", display: "back", x: 2, y: 32, width: 140, height: 1,
      fill: "solid", fill_colors: ["#555555FF"], border_width: 0, z_index: 1 },
    rearText("bb-prompt", line1, 2, 37, "small", true),
    rearText("bb-action", line2, 2, 50, "small", true),
    rearText("bb-exit", line3, 2, 65, "small", false),
  ];
}

/** A failed draw can be a lost reply. Invalidate the cache before sending so the next frame repairs it. */
export function createPresenter(send: (elements: Elements) => Promise<unknown>) {
  let shown: Record<string, string> | undefined;
  return async (game: Game, ready: boolean, best: number): Promise<void> => {
    const next: Record<string, string> = {};
    const changed = frame(game, ready, best).filter(element => {
      const signature = element.type === "xpmbitmap" ? element.data : JSON.stringify(element);
      next[element.id] = signature;
      return shown?.[element.id] !== signature;
    });
    if (!changed.length) return;
    shown = undefined;
    await send(changed);
    shown = next;
  };
}
