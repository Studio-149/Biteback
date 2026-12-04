import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fire, HEIGHT, newGame, SHOT_COOLDOWN_TICKS, step, togglePause, turn, WIDTH } from '../src/game.ts';

const make = () => newGame(() => 0.25);

test('the fresh round has four segments, a clear first meal and a breakable wall ahead', () => {
  for (const random of [0, 0.5, 0.999999]) {
    const g = newGame(() => random);
    assert.equal(g.status, 'playing');
    assert.deepEqual(g.snake, [{ x: 5, y: 4 }, { x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }]);
    assert.deepEqual(g.food, { x: 9, y: 4 });
    assert.equal(g.blocks.filter(p => p.y === 4).length, 1);
    assert(g.blocks.some(p => p.y === 4 && p.x === 15));
    assert(g.blocks.every(p => p.y >= 0 && p.y < HEIGHT && p.x >= 0 && p.x < WIDTH));
    assert.equal(new Set(g.blocks.map(p => p.y * WIDTH + p.x)).size, g.blocks.length);
  }
});

test('each food adds exactly one permanent segment and one point', () => {
  const g = make();
  for (let i = 0; i < 3; i++) step(g);
  assert.equal(g.snake.length, 4);
  step(g, () => 0.99);
  assert.equal(g.snake.length, 5);
  assert.equal(g.score, 1);
  assert(g.food);
  assert(![...g.snake, ...g.blocks].some(p => p.x === g.food.x && p.y === g.food.y));
  g.food = { x: 10, y: 4 };
  step(g);
  assert.equal(g.snake.length, 6);
  assert.equal(g.score, 2);
});

test('two detents buffer at most two relative turns, one per movement tick', () => {
  const g = make();
  turn(g, -4);
  turn(g, 1);
  assert.deepEqual(g.turns, [-1, -1]);
  assert.equal(g.direction, 0);
  step(g);
  assert.deepEqual(g.snake[0], { x: 5, y: 3 });
  assert.equal(g.direction, 3);
  step(g);
  assert.deepEqual(g.snake[0], { x: 4, y: 3 });
  assert.equal(g.direction, 2);
});

test('two opposite turns move a cell in each chosen direction', () => {
  const g = make();
  turn(g, 1);
  turn(g, -1);
  step(g);
  assert.deepEqual(g.snake[0], { x: 5, y: 5 });
  step(g);
  assert.deepEqual(g.snake[0], { x: 6, y: 5 });
});

test('fire breaks the nearest block in the current heading while preserving length and points', () => {
  const g = make();
  g.blocks.push({ x: 17, y: 4 });
  const before = g.snake.map(p => ({ ...p }));
  fire(g);
  assert.deepEqual(g.shot, { from: { x: 5, y: 4 }, to: { x: 15, y: 4 }, hit: true });
  assert.deepEqual(g.snake, before);
  assert.equal(g.score, 0);
  assert(g.blocks.some(p => p.x === 17 && p.y === 4));
  assert(!g.blocks.some(p => p.x === 15 && p.y === 4));
  // Food between shooter and target survives.
  assert.deepEqual(g.food, { x: 9, y: 4 });
});

test('repeated shots observe an exact cooldown; the next shot can clear the next block', () => {
  const g = make();
  g.blocks.push({ x: 17, y: 4 });
  fire(g);
  for (let tick = 0; tick < SHOT_COOLDOWN_TICKS; tick++) {
    assert.equal(g.cooldown, SHOT_COOLDOWN_TICKS - tick);
    fire(g);
    assert(g.blocks.some(p => p.x === 17 && p.y === 4));
    step(g);
  }
  assert.equal(g.cooldown, 0);
  fire(g);
  assert(!g.blocks.some(p => p.x === 17 && p.y === 4));
});

test('a shot stops at the body and never consumes or pierces it', () => {
  const g = make();
  g.snake = [{ x: 5, y: 4 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 7, y: 4 }];
  fire(g);
  assert.deepEqual(g.shot, { from: { x: 5, y: 4 }, to: { x: 6, y: 4 }, hit: false });
  assert(g.blocks.some(p => p.x === 15 && p.y === 4));
  assert.equal(g.snake.length, 5);
});

test('a missed shot reaches the arena edge and still uses the cooldown', () => {
  const g = make();
  g.direction = 3;
  fire(g);
  assert.deepEqual(g.shot?.to, { x: 5, y: 0 });
  assert.equal(g.shot?.hit, false);
  assert.equal(g.cooldown, SHOT_COOLDOWN_TICKS);
});

test('shooting opens a permanent route; the perimeter still ends the round', () => {
  const g = make();
  fire(g);
  for (let i = 0; i < WIDTH - 6; i++) step(g, () => 0.77);
  assert.equal(g.status, 'playing');
  assert.deepEqual(g.snake[0], { x: WIDTH - 1, y: 4 });
  step(g);
  assert.equal(g.status, 'over');
  assert.equal(g.reason, 'wall');
});

test('hitting an intact block ends the round and subsequent controls leave it frozen', () => {
  const g = make();
  while (g.status === 'playing') step(g, () => 0.8);
  assert.equal(g.reason, 'block');
  const final = JSON.stringify(g);
  turn(g, 1);
  fire(g);
  togglePause(g);
  step(g);
  assert.equal(JSON.stringify(g), final);
  const retry = make();
  assert.equal(retry.score, 0);
  assert.equal(retry.reason, null);
  assert(retry.blocks.some(p => p.x === 15 && p.y === 4));
});

test('touching the body ends a round, but the vacating tail cell is safe', () => {
  const g = make();
  g.snake = [{ x: 5, y: 4 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 6, y: 4 }];
  step(g);
  assert.equal(g.status, 'playing');
  assert.deepEqual(g.snake[0], { x: 6, y: 4 });
  const blocked = make();
  blocked.snake = [{ x: 5, y: 4 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 6, y: 4 }, { x: 7, y: 4 }];
  step(blocked);
  assert.equal(blocked.reason, 'self');
});

test('pause clears queued input and freezes the snake and cooldown until resumed', () => {
  const g = make();
  fire(g);
  turn(g, 1);
  togglePause(g);
  assert.equal(g.turns.length, 0);
  const paused = JSON.stringify(g);
  step(g);
  fire(g);
  turn(g, -1);
  assert.equal(JSON.stringify(g), paused);
  togglePause(g);
  step(g);
  assert.deepEqual(g.snake[0], { x: 6, y: 4 });
  assert.equal(g.cooldown, SHOT_COOLDOWN_TICKS - 1);
});

test('food prefers the accessible side of an obstacle partition', () => {
  for (const random of [0, 0.49, 0.99999]) {
    const g = make();
    g.blocks = Array.from({ length: HEIGHT }, (_, y) => ({ x: 8, y }));
    g.food = { x: 6, y: 4 };
    step(g, () => random);
    assert(g.food !== null && g.food.x < 8);
    assert(!g.snake.some(p => p.x === g.food.x && p.y === g.food.y));
  }
});

test('taking the last empty cell completes a round even with no place to spawn food', () => {
  const g = make();
  const tiles = Array.from({ length: WIDTH * HEIGHT }, (_, i) => ({ x: i % WIDTH, y: Math.floor(i / WIDTH) }));
  g.blocks = [];
  g.snake = [{ x: 0, y: 0 }, ...tiles.slice(2)];
  g.food = { x: 1, y: 0 };
  step(g);
  assert.equal(g.status, 'won');
  assert.equal(g.food, null);
  assert.equal(g.snake.length, WIDTH * HEIGHT);
});
