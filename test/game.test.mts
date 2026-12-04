import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceShot, fire, HEIGHT, newGame, SHOT_COOLDOWN_TICKS, step, togglePause, turn, WIDTH } from '../src/game.ts';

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

test('each food adds exactly one permanent segment and ten points', () => {
  const g = make();
  for (let i = 0; i < 3; i++) step(g);
  assert.equal(g.snake.length, 4);
  step(g, () => 0.99);
  assert.equal(g.snake.length, 5);
  assert.equal(g.score, 10);
  assert(g.food);
  assert(![...g.snake, ...g.blocks].some(p => p.x === g.food.x && p.y === g.food.y));
  g.food = { x: 10, y: 4 };
  step(g);
  assert.equal(g.snake.length, 6);
  assert.equal(g.score, 20);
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

test('a moving shot hits the first block only after traveling there', () => {
  const g = make();
  g.blocks.push({ x: 17, y: 4 });
  const before = g.snake.map(p => ({ ...p }));
  assert(fire(g));
  assert.deepEqual(g.shot?.at, { x: 6, y: 4 });
  assert(g.blocks.some(p => p.x === 15 && p.y === 4));
  for (let frame = 0; frame < 4; frame++) advanceShot(g);
  assert.deepEqual(g.shot?.at, { x: 14, y: 4 });
  advanceShot(g);
  assert.equal(g.shot, null);
  assert.deepEqual(g.impact, { x: 15, y: 4 });
  assert.deepEqual(g.snake, before);
  assert.equal(g.score, 0);
  assert(g.blocks.some(p => p.x === 17 && p.y === 4));
  assert(!g.blocks.some(p => p.x === 15 && p.y === 4));
  assert.deepEqual(g.food, { x: 9, y: 4 });
  advanceShot(g);
  assert.equal(g.impact, null);
});

test('repeated shots observe the exact cooldown', () => {
  const g = make();
  fire(g);
  for (let tick = 0; tick < SHOT_COOLDOWN_TICKS; tick++) {
    assert.equal(g.cooldown, SHOT_COOLDOWN_TICKS - tick);
    assert.equal(fire(g), false);
    for (let frame = 0; frame < 3; frame++) advanceShot(g);
    step(g);
  }
  assert.equal(g.cooldown, 0);
  assert(fire(g));
});

test('a shot stops at the body without piercing it or a later block', () => {
  const g = make();
  g.snake = [{ x: 5, y: 4 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 7, y: 4 }];
  fire(g);
  assert.deepEqual(g.shot?.at, { x: 6, y: 4 });
  advanceShot(g);
  assert.equal(g.shot, null);
  assert.equal(g.impact, null);
  assert(g.blocks.some(p => p.x === 15 && p.y === 4));
  assert.equal(g.snake.length, 5);
});

test('a bullet wraps horizontally, hits a block across the seam, and cannot loop forever', () => {
  const g = make();
  g.snake = [{ x: WIDTH - 1, y: 4 }];
  g.blocks = [{ x: 2, y: 4 }];
  fire(g);
  assert.deepEqual(g.shot?.at, { x: 0, y: 4 });
  advanceShot(g);
  assert.deepEqual(g.impact, { x: 2, y: 4 });
  const miss = make();
  miss.blocks = [];
  fire(miss);
  for (let i = 0; i < 12; i++) advanceShot(miss);
  assert.equal(miss.shot, null);
  assert.equal(miss.impact, null);
});

test('shots unlike snakes simply disappear at the top and bottom walls', () => {
  const g = make();
  g.direction = 3;
  fire(g);
  advanceShot(g);
  assert.deepEqual(g.shot?.at, { x: 5, y: 1 });
  advanceShot(g);
  assert.equal(g.shot, null);
  assert.equal(g.cooldown, SHOT_COOLDOWN_TICKS);
});

test('the snake wraps both ways and still grows on food across the seam', () => {
  for (const [from, to, direction] of [[WIDTH - 1, 0, 0], [0, WIDTH - 1, 2]] as const) {
    const g = make();
    g.snake = [{ x: from, y: 4 }, { x: from + (direction === 0 ? -1 : 1), y: 4 }];
    g.direction = direction;
    g.food = { x: to, y: 4 };
    step(g);
    assert.equal(g.reason, null);
    assert.deepEqual(g.snake[0], { x: to, y: 4 });
    assert.equal(g.snake.length, 3);
  }
});

test('vertical walls and occupied wrapped destinations still end a round', () => {
  for (const [y, direction] of [[0, 3], [HEIGHT - 1, 1]] as const) {
    const g = make();
    g.snake = [{ x: 5, y }];
    g.direction = direction;
    step(g);
    assert.equal(g.reason, 'wall');
  }
  const g = make();
  g.snake = [{ x: WIDTH - 1, y: 4 }, { x: WIDTH - 1, y: 3 }, { x: 0, y: 3 }, { x: 0, y: 4 }, { x: 1, y: 4 }];
  step(g);
  assert.equal(g.reason, 'self');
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
  advanceShot(g);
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
    g.blocks = Array.from({ length: HEIGHT }, (_, y) => [{ x: 8, y }, { x: 0, y }]).flat();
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

test('shooting awards nothing; first successful passage pays five only once', () => {
  const g = make();
  g.blocks = [{ x: 7, y: 4 }];
  g.food = { x: 6, y: 4 };
  step(g);
  assert.equal(g.score, 10);
  assert(fire(g));
  assert.equal(g.score, 10);
  assert.equal(g.openings.length, 1);
  advanceShot(g);
  assert.equal(g.impact, null);
  g.food = null;
  step(g);
  assert.equal(g.score, 15);
  assert.equal(g.openings.length, 0);
  for (let i = 0; i < WIDTH; i++) step(g);
  assert.equal(g.score, 15);
});

test('passing a gap while eating still awards both points; a failed move never awards a gap', () => {
  const g = make();
  g.openings = [{ x: 6, y: 4 }];
  g.food = { x: 6, y: 4 };
  step(g);
  assert.equal(g.score, 15);
  const c = make();
  c.openings = [{ x: 6, y: 4 }];
  c.snake = [{ x: 5, y: 4 }, { x: 6, y: 4 }, { x: 7, y: 4 }];
  step(c);
  assert.equal(c.reason, 'self');
  assert.equal(c.score, 0);
});

test('length 8 and 12 hit 65 and 125 with one gap, and the gate leaves a clear opening', () => {
  for (const seed of [0, 0.25, 0.99999]) {
    const g = newGame(() => seed);
    g.openings = [{ x: 6, y: 4 }];
    for (let i = 0; i < 8; i++) {
      const head = g.snake[0];
      g.food = { x: head.x + 1, y: 4 };
      step(g, () => seed);
      assert.equal(g.status, 'playing');
      if (i === 3) {
        assert.equal(g.score, 65);
        assert.equal(g.stage, 1);
        assert.equal(g.flash, 2);
        assert.equal(g.blocks.length, 12);
        assert(g.blocks.every(b => b.x < head.x + 2 || b.x > head.x + 5 || b.y !== 4));
      }
    }
    assert.equal(g.score, 125);
    assert.equal(g.stage, 2);
    assert.equal(g.flash, 2);
    g.food = null;
    step(g);
    assert.equal(g.score, 125);
  }
});

test('food candidate can cross the wrap seam without crossing a block', () => {
  const g = make();
  g.snake = [{ x: 35, y: 1 }, { x: 34, y: 1 }, { x: 33, y: 1 }, { x: 32, y: 1 }];
  g.food = { x: 0, y: 1 };
  g.blocks = Array.from({ length: HEIGHT }, (_, y) => [{ x: 2, y }, { x: 30, y }]).flat();
  step(g, () => .99999);
  assert.deepEqual(g.food, { x: 35, y: 6 });
});

test('if the drawn candidate is inaccessible, fall back to reachable cells', () => {
  const g = make();
  g.blocks = Array.from({ length: HEIGHT }, (_, y) => [{ x: 8, y }, { x: 0, y }]).flat();
  g.food = { x: 6, y: 4 };
  let draws = 0;
  step(g, () => ++draws === 1 ? .9999 : .2);
  assert.equal(draws, 2);
  assert(g.food && g.food.x > 0 && g.food.x < 8);
});

test('a busy board can route around a corner when both simple paths are blocked', () => {
  const g = make();
  g.food = { x: 6, y: 4 };
  g.blocks = [{ x: 8, y: 4 }, { x: 6, y: 5 }];
  const target = 6 * WIDTH + 35;
  let draws = 0;
  step(g, () => { draws++; return .99999; });
  assert.equal(draws, 1);
  assert(g.food && g.food.y * WIDTH + g.food.x === target);
});
