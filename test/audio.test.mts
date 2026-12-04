import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAudio } from '../src/audio.ts';

const flush = () => new Promise(resolve => setImmediate(resolve));

test('effects interrupt music and the next phrase returns only after the cue', async () => {
  let clock = 0;
  const heard: string[] = [];
  const audio = createAudio(async name => { heard.push(name); }, async () => {}, () => ({ effects: true, music: true }), () => clock);
  audio.pulse();
  await flush();
  clock = 200;
  assert(audio.effect('food'));
  await flush();
  clock = 400;
  audio.pulse();
  assert.deepEqual(heard, ['music-0', 'food']);
  clock = 500;
  audio.pulse();
  assert.deepEqual(heard, ['music-0', 'food', 'music-1']);
});

test('native toggles apply separately', async () => {
  const heard: string[] = [];
  const settings = { effects: false, music: true };
  const audio = createAudio(async name => { heard.push(name); }, async () => {}, () => settings);
  assert(!audio.effect('shoot'));
  audio.pulse();
  await flush();
  await audio.silence(true);
  settings.music = false;
  settings.effects = true;
  audio.pulse();
  assert(audio.effect('hit'));
  assert.deepEqual(heard, ['music-0', 'hit']);
});

test('pausing discards queued sounds and stops an in-flight play exactly once', async () => {
  const events: string[] = [];
  let release: () => void = () => {};
  const request = new Promise<void>(resolve => { release = resolve; });
  const audio = createAudio(name => { events.push(name); return request; }, async () => { events.push('stop'); },
    () => ({ effects: true, music: true }));
  audio.pulse();
  audio.effect('shoot');
  const silent = audio.silence();
  release();
  await silent;
  assert.deepEqual(events, ['music-0', 'stop']);
});
