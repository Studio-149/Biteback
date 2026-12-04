export const WIDTH = 36;
export const HEIGHT = 8;
export const TICK_MS = 300;
export const SHOT_COOLDOWN_TICKS = 3;

export type Point = { x: number; y: number };
export type Direction = 0 | 1 | 2 | 3;
type Turn = -1 | 1;

export interface Game {
  snake: Point[];
  direction: Direction;
  blocks: Point[];
  food: Point | null;
  status: 'playing' | 'paused' | 'over' | 'won';
  reason: 'wall' | 'block' | 'self' | null;
  turns: Turn[];
  cooldown: number;
  shot: { from: Point; to: Point; hit: boolean } | null;
  score: number;
}

// Right, down, left, up. A positive detent turns clockwise.
const headings: Point[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

function inside(x: number, y: number): boolean {
  return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT;
}

function at(point: Point, x: number, y: number): boolean {
  return point.x === x && point.y === y;
}

export function newGame(random: () => number = Math.random): Game {
  // The opening teaches growth before the first shoot-or-turn decision.
  // The two later barriers vary, leaving a route around each and row 4 clear.
  const upperX = 21 + Math.floor(random() * 4);
  const lowerX = 28 + Math.floor(random() * 4);
  return {
    snake: [{ x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }],
    direction: 0,
    blocks: [
      { x: 15, y: 3 }, { x: 15, y: 4 }, { x: 15, y: 5 },
      { x: upperX, y: 1 }, { x: upperX, y: 2 }, { x: upperX + 1, y: 2 },
      { x: lowerX, y: 5 }, { x: lowerX, y: 6 }, { x: lowerX - 1, y: 6 },
    ],
    food: { x: 9, y: 4 },
    status: 'playing',
    reason: null,
    turns: [],
    cooldown: 0,
    shot: null,
    score: 0,
  };
}

export function turn(game: Game, delta: number): void {
  if (game.status !== 'playing' || !Number.isFinite(delta)) return;
  const count = Math.min(Math.floor(Math.abs(delta)), 2 - game.turns.length);
  for (let i = 0; i < count; i++) game.turns.push(delta < 0 ? -1 : 1);
}

export function togglePause(game: Game): void {
  if (game.status === 'playing') {
    game.status = 'paused';
    game.turns.length = 0;
  } else if (game.status === 'paused') {
    game.status = 'playing';
  }
}

export function fire(game: Game): void {
  if (game.status !== 'playing' || game.cooldown > 0) return;
  const from = game.snake[0];
  const heading = headings[game.direction];
  let x = from.x + heading.x;
  let y = from.y + heading.y;
  let to = from;
  let hit = false;

  while (inside(x, y)) {
    if (game.snake.some(p => at(p, x, y))) break;
    to = { x, y };
    const index = game.blocks.findIndex(p => at(p, x, y));
    if (index >= 0) {
      game.blocks.splice(index, 1);
      hit = true;
      break;
    }
    x += heading.x;
    y += heading.y;
  }
  game.shot = { from, to, hit };
  game.cooldown = SHOT_COOLDOWN_TICKS;
}

function nextFood(game: Game, random: () => number): Point | null {
  const marks = new Uint8Array(WIDTH * HEIGHT);
  for (const p of game.blocks) marks[p.y * WIDTH + p.x] = 1;
  for (const p of game.snake) marks[p.y * WIDTH + p.x] = 1;

  // Sample from cells currently reachable on foot, without routing through the snake.
  const head = game.snake[0];
  const cells = [head.y * WIDTH + head.x];
  for (let i = 0; i < cells.length; i++) {
    const x = cells[i] % WIDTH;
    const y = Math.floor(cells[i] / WIDTH);
    for (const heading of headings) {
      const nx = x + heading.x;
      const ny = y + heading.y;
      const index = ny * WIDTH + nx;
      if (inside(nx, ny) && !marks[index]) {
        marks[index] = 2;
        cells.push(index);
      }
    }
  }
  // If the only way out is via the moving tail, the empty cells can reopen.
  // A full board wins only when there is genuinely no free cell left.
  if (cells.length === 1) {
    for (let i = 0; i < marks.length; i++) {
      if (!marks[i]) cells.push(i);
    }
  }
  if (cells.length === 1) return null;
  const chosen = cells[1 + Math.floor(random() * (cells.length - 1))];
  return { x: chosen % WIDTH, y: Math.floor(chosen / WIDTH) };
}

export function step(game: Game, random: () => number = Math.random): void {
  if (game.status !== 'playing') return;
  game.shot = null;
  if (game.cooldown > 0) game.cooldown--;
  const pending = game.turns.shift();
  if (pending) game.direction = ((game.direction + pending + 4) % 4) as Direction;

  const head = game.snake[0];
  const heading = headings[game.direction];
  const x = head.x + heading.x;
  const y = head.y + heading.y;
  const growing = game.food !== null && at(game.food, x, y);
  // Moving into the current tail cell is legal if the tail vacates this tick.
  const occupied = growing ? game.snake.length : game.snake.length - 1;
  if (!inside(x, y)) game.reason = 'wall';
  else if (game.blocks.some(p => at(p, x, y))) game.reason = 'block';
  else if (game.snake.some((p, i) => i < occupied && at(p, x, y))) game.reason = 'self';
  if (game.reason) {
    game.status = 'over';
    return;
  }

  if (!growing) game.snake.pop();
  game.snake.unshift({ x, y });
  if (growing) {
    game.score++;
    game.food = nextFood(game, random);
    if (!game.food) game.status = 'won';
  }
}
