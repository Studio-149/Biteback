import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newGame, step, WIDTH, HEIGHT, type Direction, type Point } from '../src/game.ts';

const route: Point[] = [];
for (let y = 0; y < HEIGHT; y++) {
  for (let x = 1; x < WIDTH; x++) route.push({ x: y % 2 ? WIDTH - x : x, y });
}
for (let y = HEIGHT - 1; y >= 0; y--) route.push({ x: 0, y });

const tag = (p: Point) => p.y * WIDTH + p.x;
function direction(a: Point, b: Point): Direction {
  if (a.y !== b.y) return a.y < b.y ? 1 : 3;
  return (a.x + 1) % WIDTH === b.x ? 0 : 2;
}

test('seeded pickups still choose reachable food on crowded and partitioned boards', () => {
  let seed = 1273981;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 2 ** 32;
  }
  let deadEnds = 0;
  let completions = 0;
  const total = route.length;
  for (const length of [4, 7, 11, 12, 24, 64, 100, 150, 185, 220, 239, 250, 251]) {
    for (let trial = 0; trial < 200; trial++) {
      const start = Math.floor(random() * total);
      const game = newGame(random);
      game.snake = Array.from({ length }, (_, i) => route[(start - i + total) % total]);
      const meal = route[(start + 1) % total];
      game.food = meal;
      game.direction = direction(game.snake[0], meal);
      game.stage = length >= 12 ? 2 : length >= 8 ? 1 : 0;
      const occupied = new Set(game.snake.map(tag));
      occupied.add(tag(meal));
      game.blocks = [];
      const trials = Math.min(14, total - occupied.size);
      for (let n = 0; n < trials; n++) {
        const p = route[Math.floor(random() * total)];
        if (!occupied.has(tag(p))) {
          game.blocks.push(p);
          occupied.add(tag(p));
        }
      }

      step(game, random);
      assert.notEqual(game.status, 'over');
      assert.equal(game.snake.length, length + 1);
      const placed = game.food;
      if (!placed) {
        assert.equal(game.status, 'won');
        assert.equal(game.snake.length + game.blocks.length, total);
        completions++;
        continue;
      }

      // Independent flood-fill oracle, not the production candidate search.
      const blocked = new Set([...game.snake, ...game.blocks].map(tag));
      assert(!blocked.has(tag(placed)));
      const seen = new Set<number>();
      const queue = [game.snake[0]];
      for (let i = 0; i < queue.length; i++) {
        const { x, y } = queue[i];
        const neighbors = [
          { x: (x + 1) % WIDTH, y }, { x: (x + WIDTH - 1) % WIDTH, y },
          { x, y: y + 1 }, { x, y: y - 1 },
        ];
        for (const p of neighbors) {
          const key = tag(p);
          if (p.y < 0 || p.y >= HEIGHT || blocked.has(key) || seen.has(key)) continue;
          seen.add(key);
          queue.push(p);
        }
      }
      if (seen.size) assert(seen.has(tag(placed)), 'Placed food behind a barrier despite a reachable alternative');
      else deadEnds++;
    }
  }
  assert(deadEnds > 0, 'Moving-tail fallback was not exercised');
  assert(completions > 0, 'Full-board completion was not exercised');
});
