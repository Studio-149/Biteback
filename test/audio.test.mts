import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAudio } from '../src/audio.ts';

const flush = () => new Promise(resolve => setImmediate(resolve));

test('effects play only when explicitly triggered; the latest pending cue replaces stale cues', async () => {
  const heard: string[] = [];
  let release: () => void = () => {};
  const request = new Promise<void>(resolve => { release = resolve; });
  const audio = createAudio(name => {
    heard.push(name);
    return name === 'shoot' ? request : Promise.resolve();
  }, async () => {}, () => true);
  assert.deepEqual(heard, []);
  audio.effect('shoot');
  audio.effect('hit');
  audio.effect('food');
  release();
  await flush();
  assert.deepEqual(heard, ['shoot', 'food']);
});

test('native mute suppresses cues independently of gameplay', async () => {
  const heard: string[] = [];
  let enabled = false;
  const audio = createAudio(async name => { heard.push(name); }, async () => {}, () => enabled);
  assert(!audio.effect('shoot'));
  enabled = true;
  assert(audio.effect('hit'));
  await flush();
  assert.deepEqual(heard, ['hit']);
});

test('pausing discards queued sounds and stops an in-flight play exactly once', async () => {
  const events: string[] = [];
  let release: () => void = () => {};
  const request = new Promise<void>(resolve => { release = resolve; });
  const audio = createAudio(name => { events.push(name); return request; }, async () => { events.push('stop'); }, () => true);
  audio.effect('shoot');
  audio.effect('hit');
  const silent = audio.silence();
  release();
  await silent;
  assert.deepEqual(events, ['shoot', 'stop']);
});
