export const WIDTH = 36;
export const HEIGHT = 7;
export const TICK_MS = 300;
export const FRAME_MS = 100;
export const FAST_TICK_MS = 250;
const SHOT_RANGE = 18;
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
  shot: { at: Point; direction: Direction; remaining: number } | null;
  impact: Point | null;
  score: number;
  openings: Point[];
  stage: number;
  flash: number;
}

// Right, down, left, up. A positive detent turns clockwise.
const headings: Point[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

function withinWalls(y: number): boolean {
  return y >= 0 && y < HEIGHT;
}

function wrap(x: number): number {
  return (x + WIDTH) % WIDTH;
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
    impact: null,
    score: 0,
    openings: [],
    stage: 0,
    flash: 0,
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

export function fire(game: Game): boolean {
  if (game.status !== 'playing' || game.cooldown > 0) return false;
  game.shot = { at: game.snake[0], direction: game.direction, remaining: SHOT_RANGE };
  game.cooldown = SHOT_COOLDOWN_TICKS;
  advanceShot(game, 1);
  return true;
}

/** Sweep each crossed cell so faster bullets cannot jump over a block. */
export function advanceShot(game: Game, stride = 2): boolean {
  if (game.status !== 'playing' || (!game.shot && !game.impact)) return false;
  game.impact = null;
  const shot = game.shot;
  if (!shot) return true;
  const heading = headings[shot.direction];
  for (let i = 0; i < stride; i++) {
    const x = wrap(shot.at.x + heading.x);
    const y = shot.at.y + heading.y;
    if (shot.remaining === 0 || !withinWalls(y) || game.snake.some(p => at(p, x, y))) {
      game.shot = null;
      break;
    }
    const index = game.blocks.findIndex(p => at(p, x, y));
    if (index >= 0) {
      game.blocks.splice(index, 1);
      game.impact = { x, y };
      game.openings.push(game.impact);
      game.shot = null;
      break;
    }
    shot.at = { x, y };
    shot.remaining--;
  }
  return true;
}

function nextFood(game: Game, random: () => number): Point | null {
  const marks = new Uint8Array(WIDTH * HEIGHT);
  for (const p of game.blocks) marks[p.y * WIDTH + p.x] = 1;
  for (const p of game.snake) marks[p.y * WIDTH + p.x] = 1;

  const head = game.snake[0];
  const count = WIDTH * HEIGHT;
  const start = head.y * WIDTH + head.x;
  const free = count - game.snake.length - game.blocks.length;
  if (free <= 0) return null;
  let rank = Math.floor(random() * free);
  let candidate = 0;
  for (; candidate < count; candidate++) {
    if (marks[candidate]) continue;
    if (rank === 0) break;
    rank--;
  }
  const tx = candidate % WIDTH;
  const ty = Math.floor(candidate / WIDTH);
  const target = { x: tx, y: ty };

  // With the sparse opening board a straight or L-shaped route usually proves reachability.
  // Choose the candidate uniformly first. If it is not reachable, the search below falls
  // back to a fresh uniform choice within the actually reachable part of the board.
  const rightward = wrap(tx - head.x);
  const dx = rightward <= WIDTH / 2 ? 1 : -1;
  function horizontal(y: number): boolean {
    let x = head.x;
    while (x !== tx) {
      x += dx;
      if (x === WIDTH) x = 0;
      else if (x < 0) x = WIDTH - 1;
      if (marks[y * WIDTH + x]) return false;
    }
    return true;
  }
  function vertical(x: number): boolean {
    let y = head.y;
    const dy = ty > y ? 1 : -1;
    while (y !== ty) {
      y += dy;
      if (marks[y * WIDTH + x]) return false;
    }
    return true;
  }
  if ((horizontal(head.y) && vertical(tx)) || (vertical(head.x) && horizontal(ty))) return target;

  const cells = [start];
  // Keep the search on flat indices. Avoid doing coordinate and bounds work four times per cell.
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const x = cell % WIDTH;
    const right = x === WIDTH - 1 ? cell - WIDTH + 1 : cell + 1;
    const down = cell + WIDTH;
    const left = x === 0 ? cell + WIDTH - 1 : cell - 1;
    const up = cell - WIDTH;
    if (!marks[right]) { if (right === candidate) return target; marks[right] = 2; cells.push(right); }
    if (down < count && !marks[down]) { if (down === candidate) return target; marks[down] = 2; cells.push(down); }
    if (!marks[left]) { if (left === candidate) return target; marks[left] = 2; cells.push(left); }
    if (up >= 0 && !marks[up]) { if (up === candidate) return target; marks[up] = 2; cells.push(up); }
  }
  // If the only way out is via the moving tail, the empty cells can reopen.
  // A full board wins only when there is genuinely no free cell left.
  if (cells.length === 1) return target;
  const chosen = cells[1 + Math.floor(random() * (cells.length - 1))];
  return { x: chosen % WIDTH, y: Math.floor(chosen / WIDTH) };
}

/** Add one gated obstacle well away from the head, snake and existing barriers. */
function addGate(game: Game): void {
  const head = game.snake[0];
  const distanceX = (x: number, other: number) => {
    const d = Math.abs(x - other);
    return Math.min(d, WIDTH - d);
  };
  for (let offset = 9; offset < WIDTH - 8; offset++) {
    const x = wrap(head.x + offset);
    for (const top of [1, HEIGHT - 4]) {
      const wall = [0, 1, 2].map(n => ({ x, y: top + n }));
      if (wall.some(p => game.snake.some(seg => at(seg, p.x, p.y)) ||
        game.openings.some(gap => at(gap, p.x, p.y)) ||
        game.blocks.some(b => distanceX(b.x, x) <= 1 && Math.abs(b.y - p.y) <= 1))) continue;
      game.blocks.push(...wall);
      return;
    }
  }
}

export function step(game: Game, random: () => number = Math.random): void {
  if (game.status !== 'playing') return;
  if (game.cooldown > 0) game.cooldown--;
  if (game.flash > 0) game.flash--;
  const pending = game.turns.shift();
  if (pending) game.direction = ((game.direction + pending + 4) % 4) as Direction;

  const head = game.snake[0];
  const heading = headings[game.direction];
  const x = wrap(head.x + heading.x);
  const y = head.y + heading.y;
  const growing = game.food !== null && at(game.food, x, y);
  // Moving into the current tail cell is legal if the tail vacates this tick.
  const occupied = growing ? game.snake.length : game.snake.length - 1;
  if (!withinWalls(y)) game.reason = 'wall';
  else if (game.blocks.some(p => at(p, x, y))) game.reason = 'block';
  else if (game.snake.some((p, i) => i < occupied && at(p, x, y))) game.reason = 'self';
  if (game.reason) {
    game.status = 'over';
    game.shot = null;
    game.impact = null;
    return;
  }

  if (!growing) game.snake.pop();
  game.snake.unshift({ x, y });
  const opening = game.openings.findIndex(p => at(p, x, y));
  if (opening >= 0) {
    game.openings.splice(opening, 1);
    game.score += 5;
  }
  if (growing) {
    game.score += 10;
    const length = game.snake.length;
    const stage = length >= 12 ? 2 : length >= 8 ? 1 : 0;
    if (stage > game.stage) {
      game.stage = stage;
      game.score += 20;
      game.flash = 2;
      if (stage === 1) addGate(game);
    }
    game.food = nextFood(game, random);
    if (!game.food) game.status = 'won';
  }
}
