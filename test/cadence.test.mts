import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canDrawOptional, estimateBudget, nextMoveAt } from '../src/cadence.ts';

test('late movement gets one new deadline; no hidden catch-up', () => {
  assert.equal(nextMoveAt(510, 300), 810);
  assert.equal(nextMoveAt(510, 250), 760);
});

test('projectile can use spare time but cannot own the move slot', () => {
  assert(canDrawOptional(110, 300, 150));
  assert(!canDrawOptional(150, 300, 150));
  assert(!canDrawOptional(250, 300, estimateBudget(105, 150)));
});

test('measured hardware load raises a bounded render budget', () => {
  assert.equal(estimateBudget(175, 140), 175);
  assert.equal(estimateBudget(175, 225), 260);
  assert.equal(estimateBudget(175, 800), 290);
  assert.equal(estimateBudget(75, 4), 75);
});
