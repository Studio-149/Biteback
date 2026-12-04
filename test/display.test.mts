import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frame, scoreResult } from '../src/display.ts';
import { fire, newGame, SHOT_COOLDOWN_TICKS, step } from '../src/game.ts';

test('only an improvement is a PB; ties, short results and zero are distinct', () => {
  assert.equal(scoreResult(15, 0), 'NEW BEST');
  assert.equal(scoreResult(20, 15), 'NEW BEST');
  assert.equal(scoreResult(15, 15), 'TIED BEST');
  assert.equal(scoreResult(15, 20), '5 SHORT');
  assert.equal(scoreResult(0, 0), 'NO POINTS');
  const g = newGame();
  g.status = 'over';
  g.score = 15;
  const labels = frame(g, false, 9, 15, 10);
  assert(labels.some(e => e.id === 'bb-exit' && e.type === 'text' && e.text === 'NEW BEST'));
  assert(labels.some(e => e.id === 'bb-best-length' && e.type === 'text' && e.text === 'MAX 9'));
});

test('one shot-ready pixel disappears on firing and returns after the cooldown', () => {
  const g = newGame();
  const charged = () => {
    const item = frame(g, false, 0, 0, 0)[0];
    assert(item.type === 'xpmbitmap');
    return item.data.split('\n').slice(-16).join('').split('c').length - 1;
  };
  assert.equal(charged(), 1);
  fire(g);
  assert.equal(charged(), 0);
  for (let i = 0; i < SHOT_COOLDOWN_TICKS; i++) step(g);
  assert.equal(charged(), 1);
  g.status = 'paused';
  assert.equal(charged(), 0);
});
