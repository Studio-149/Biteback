import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const pins = JSON.parse(await readFile(new URL('versions.json', import.meta.url), 'utf8'));
assert(process.argv.length <= 3 && [undefined, 'smoke'].includes(process.argv[2]), 'Usage: node scripts/emulator.mjs smoke');
assert.equal(Number(process.versions.node.split('.')[0]), pins.nodeMajor, 'Run with the Node version in .nvmrc');
const emulator = resolve(process.env.BITEBACK_EMULATOR_DIR ||
  join(process.env.BITEBACK_TOOLS_DIR || join(homedir(), '.cache/studio149-biteback'), 'emulator'));
const { stdout: head } = await exec('git', ['-C', emulator, 'rev-parse', 'HEAD']);
assert.equal(head.trim(), pins.emulatorRevision, 'Emulator checkout must match scripts/versions.json');
await exec('git', ['-C', emulator, 'diff', '--quiet', 'HEAD', '--']);

const moduleAt = file => import(pathToFileURL(join(emulator, 'packages/server', file)));
const { startServer } = await moduleAt('server.mjs');
const { SCREENS, encodeScreenPng } = await moduleAt('capture/png.mjs');
const { checkCatalogPng } = await moduleAt('capture/catalog-png.mjs');
const { barLog } = await moduleAt('cli/system.mjs');
const { runOutcome } = await moduleAt('cli/app-log.mjs');
const { id, version } = JSON.parse(await readFile(join(root, 'src/appmeta/manifest.json'), 'utf8'));
const output = join(root, '.busy-artifacts');
await mkdir(output, { recursive: true });
const stateDir = await mkdtemp(join(tmpdir(), 'studio149-biteback-smoke-'));
const checks = [];
const report = { id, version, firmware: pins.firmware, apiVersion: pins.apiVersion, emulatorRevision: head.trim(), checks, passed: false };
const hash = data => createHash('sha256').update(data).digest('hex');
let server;
let since;

async function request(path, method = 'GET', body) {
  const response = await fetch(server.url + path, { method, signal: AbortSignal.timeout(5000),
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }) });
  if (!response.ok) throw Error(`${method} ${path} returned ${response.status}`);
  return response.text();
}

async function frame(name) {
  const { display, frameBytes } = SCREENS[name];
  const bytes = Buffer.from(await request(`/api/screen?display=${display}`), 'base64');
  assert.equal(bytes.length, frameBytes);
  return bytes;
}

async function capture(stage, front) {
  const frames = { front: front ?? await frame('front'), back: await frame('back') };
  for (const [name, raw] of Object.entries(frames)) {
    const png = encodeScreenPng(name, raw);
    assert.equal(checkCatalogPng(png, name).verdict, 'pass', `${stage} ${name} PNG`);
    await writeFile(join(output, `${stage}-${name}.png`), png);
  }
  return frames;
}

function checked(name, value) {
  assert.ok(value, name);
  checks.push(name);
}

// Read the device's native BGR screenshot. Counting occupied logical cells verifies growth
// and turns, even when the head/body use multiple shades on their 2x2 tiles.
function cells(bytes, matches) {
  const found = [];
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 36; x++) {
      let active = false;
      for (const pixel of [0, 1, 72, 73]) {
        const at = (72 + y * 144 + x * 2 + pixel) * 3;
        if (matches(bytes[at + 2], bytes[at + 1], bytes[at])) active = true;
      }
      if (active) found.push({ x, y });
    }
  }
  return found;
}

const green = (r, g, b) => g > 70 && g > r * 1.03 && g > b * 1.25;
const coral = (r, g, b) => r > 72 && r > g * 1.65 && r > b * 1.5 && b > g * .70;
const has = (points, x, y) => points.some(cell => cell.x === x && cell.y === y);
const press = key => request(`/api/input?key=${key}`, 'POST');
async function sounds() {
  const logs = await barLog(server.port);
  assert.ok(logs.lines, logs.failed || 'Missing native log');
  return JSON.stringify(logs.lines).match(/Audio: [^"\\]*dev\.studio149\.biteback\/sounds\/[^"\\]*?\.snd/g) || [];
}

async function waitFront(name, predicate, timeout = 4000) {
  const end = Date.now() + timeout;
  let current;
  do {
    current = await frame('front');
    if (predicate(current)) {
      checks.push(name);
      return current;
    }
    await delay(40);
  } while (Date.now() < end);
  await writeFile(join(output, 'unexpected-front.png'), encodeScreenPng('front', current));
  throw Error(`Timed out waiting for ${name}. See .busy-artifacts/unexpected-front.png.`);
}

async function verifyOutcome(label, exited) {
  for (let attempt = 0; attempt < 25; attempt++) {
    const logs = await barLog(server.port);
    assert.ok(logs.lines, logs.failed || 'Missing native runtime log');
    const outcome = runOutcome(logs.lines, id, since);
    assert.ok(!outcome.crashed && outcome.errors.length === 0, JSON.stringify(outcome));
    if (outcome.launched && Boolean(outcome.exited) === exited) {
      checks.push(label);
      return;
    }
    await delay(100);
  }
  throw Error(label);
}

async function nodeCommand(script, ...args) {
  const { stdout } = await exec(process.execPath, [join(root, 'node_modules', script), ...args],
    { cwd: root, timeout: 120000 });
  return stdout;
}

try {
  await nodeCommand('typescript/bin/tsc', '--noEmit');
  checks.push('TypeScript typecheck');
  const cli = '@busy-app/cli/dist/index.js';
  await nodeCommand(cli, 'build');
  const archive = await readFile(join(root, 'dist', id + '.tgz'));
  report.archive = { bytes: archive.length, sha256: hash(archive) };
  checks.push('Official CLI built the installable app');
  server = await startServer({ dataDir: stateDir, port: 0, firmware: pins.firmware, allowLocal: [] });
  const api = JSON.parse(await request('/api/version'));
  checked('Stock firmware reports the pinned API', api.api_semver === pins.apiVersion);
  const address = new URL(server.url).host;
  await nodeCommand(cli, 'app', 'install', '--addr', address);
  since = Date.now();
  await nodeCommand(cli, 'app', 'run', '--addr', address);
  await verifyOutcome('Installed app launched without runtime errors', false);
  await delay(1050);
  const rgb = (raw, x, y) => [...raw.subarray((y * 72 + x) * 3, (y * 72 + x) * 3 + 3)].reverse().join(',');
  const countRGB = (raw, expected) => {
    let count = 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 72; x++) if (rgb(raw, x, y) === expected) count++;
    return count;
  };
  const charged = raw => countRGB(raw, '201,154,86');
  const ready = await capture('ready');
  checked('The title renders the jade mark and warm wordmark', countRGB(ready.front, '121,201,170') > 0 && countRGB(ready.front, '238,230,207') > 0);
  checked('The title is silent before starting a round', (await sounds()).length === 0);
  await press('ok');
  const opening = await waitFront('OK starts a four-segment snake in front of the first block', raw =>
    cells(raw, green).length === 4 && has(cells(raw, coral), 15, 4));
  checked('Ready and game each draw a distinct front display', !ready.front.equals(opening));
  checked('The ready indicator is exactly one amber head pixel', charged(opening) === 1);
  checked('Top and bottom are single-pixel rails, not side walls',
    [0, 15].every(y => Array.from({ length: 72 }, (_, x) => rgb(opening, x, y)).every(c => c === '39,83,75')) &&
    [0, 71].every(x => rgb(opening, x, 7) === '0,0,0'));
  const savePath = '/ext/apps_data/jsrunner/' + id + '.localstorage.json';
  const record = async () => JSON.parse(await request('/api/storage/read?path=' + encodeURIComponent(savePath)));
  await waitFront('Eating the opening food grows four segments to five', raw => {
    const snake = cells(raw, green);
    return snake.length === 5 && has(snake, 9, 4);
  });
  checked('The first bite saves exactly ten points', Number((await record()).data?.['best-points-v1']) === 10);
  await delay(110); // Give the food cue time to begin before replacing it with the shot.
  await press('start');
  const amber = (r, g, b) => r === 255 && g === 242 && b === 136;
  const bulletPixels = raw => {
    const found = [];
    for (let i = 0; i < raw.length; i += 3) {
      if (amber(raw[i + 2], raw[i + 1], raw[i])) found.push(i / 3);
    }
    return found;
  };
  const fired = await waitFront('Start shows exactly two projectile pixels, no beam or lost segment', raw =>
    bulletPixels(raw).length === 2 && charged(raw) === 0 && cells(raw, green).length === 5 && has(cells(raw, coral), 15, 4));
  const first = bulletPixels(fired)[0];
  const traveled = await waitFront('A second frame shows the same two pixels farther ahead', raw =>
    bulletPixels(raw).length === 2 && bulletPixels(raw)[0] > first);
  await capture('shot', traveled);
  await waitFront('The target block disappears while both neighboring blocks remain', raw => {
    const blocks = cells(raw, coral);
    return !has(blocks, 15, 4) && has(blocks, 15, 3) && has(blocks, 15, 5);
  });
  await waitFront('Snake travels through the opening', raw => has(cells(raw, green), 16, 4), 5500);
  checked('The amber pixel returns after cooldown', charged(await frame('front')) === 1);
  const breakthrough = Number((await record()).data?.['best-points-v1']);
  checked('Crossing the shot-opened cell awards five points', breakthrough >= 15 && breakthrough % 10 === 5);
  await waitFront('Snake reaches the open right edge', raw => has(cells(raw, green), 35, 4), 11000);
  const wrapped = await waitFront('Head wraps from right to left with the tail still on the right', raw =>
    has(cells(raw, green), 0, 4) && has(cells(raw, green), 35, 4));
  if (process.env.BITEBACK_CAPTURE === '1') await capture('wrap', wrapped);
  await press('up');
  await waitFront('Clockwise detent turns a rightward snake down', raw =>
    cells(raw, green).some(cell => cell.x < 5 && cell.y === 5));
  await press('down');
  const bent = await waitFront('Counterclockwise detent steers the snake back toward the right', raw => {
    const lower = cells(raw, green).filter(cell => cell.y === 5);
    return lower.some(a => lower.some(b => a.x + 1 === b.x));
  });
  await capture('turn', bent);
  await press('ok');
  await delay(450);
  const paused = await capture('paused');
  const pausedAudio = await sounds();
  await press('start');
  await press('up');
  await delay(850);
  checked('No new sounds start during pause', (await sounds()).length === pausedAudio.length);
  checked('Wheel click freezes the board, including movement and firing', paused.front.equals(await frame('front')));
  await press('ok');
  await waitFront('Wheel click resumes movement', raw => !raw.equals(paused.front));

  // Turn south on the open left side. The rail itself remains a collision.
  await press('up');
  const crashed = await waitFront('A vertical wall collision displays the red crash badge',
    raw => cells(raw, coral).length > 16, 5000);
  const result = await capture('result', crashed);
  checked('The first run result has separate white score and gold PB pixels',
    countRGB(result.front, '245,243,220') > 0 && countRGB(result.front, '223,186,120') > 0);
  await delay(650);
  const cues = (await sounds()).map(path => path.split('/').at(-1));
  checked('Gameplay plays shot, impact, food and crash assets, but no background music',
    ['shoot.snd','hit.snd','food.snd','crash.snd'].every(cue => cues.includes(cue)) && !cues.some(cue => cue.startsWith('music-')));
  checked('Crash holds a separate end screen', result.front.equals(await frame('front')) && !result.back.equals(paused.back));
  await press('ok');
  await waitFront('Retry restores the starting length and the destroyed block', raw =>
    cells(raw, green).length === 4 && has(cells(raw, coral), 15, 4));
  await verifyOutcome('All game states ran without an exception', false);
  await press('back');
  await verifyOutcome('Back exits the app cleanly', true);
  const saved = await record();
  checked('The native storage record retains the grown length', Number(saved.data?.['best-length-v1']) >= 5);
  checked('Points and length have separate persistent records', Number(saved.data?.['best-points-v1']) >= breakthrough);
  const settingsPath = '/api/apps/settings?app_id=' + encodeURIComponent(id);
  const settings = JSON.parse(await request(settingsPath));
  checked('Native Setup offers sound effects only', Object.keys(settings.values || {}).join() === 'effects');
  await request(settingsPath, 'PUT', { version: settings.version, values: { effects: false } });
  const priorAudio = (await sounds()).length;
  since = Date.now();
  await nodeCommand(cli, 'app', 'run', '--addr', address);
  await waitFront('Relaunch returns to the title screen', raw => raw.equals(ready.front));
  // Compare the best-length portion of the rear panel on the two title screens.
  const returned = await frame('back');
  const changedBest = Array.from({ length: 13 }, (_, dy) => {
    const row = (dy + 18) * 80;
    return !ready.back.subarray(row + 40, row + 73).equals(returned.subarray(row + 40, row + 73));
  }).some(Boolean);
  checked('Relaunch displays the saved best length', changedBest);
  await press('ok');
  await waitFront('A fresh round still starts with audio disabled', raw => cells(raw, green).length === 4 && has(cells(raw, coral), 15, 4));
  await press('down');
  await waitFront('A shorter follow-up round turns toward the upper wall', raw => cells(raw, green).some(p => p.x <= 7 && p.y === 3));
  await press('start');
  const short = await waitFront('A below-record run renders cream shortfall text instead of gold PB',
    raw => cells(raw, coral).length > 12 && countRGB(raw, '238,230,207') > 0 && countRGB(raw, '223,186,120') === 0);
  await capture('shortfall', short);
  checked('The shorter run leaves the previous points and length records alone',
    JSON.stringify((await record()).data) === JSON.stringify(saved.data));
  checked('Native settings suppress gameplay cues', (await sounds()).length === priorAudio);
  await press('back');
  await verifyOutcome('A second launch exits cleanly', true);

  if (process.env.BITEBACK_CAPTURE === '1') {
    const files = { 'front-1': 'shot-front', 'front-2': 'turn-front', 'front-3': 'ready-front', 'front-4': 'result-front', 'front-5': 'wrap-front',
      'back-1': 'ready-back', 'back-2': 'result-back' };
    await mkdir(join(root, 'screenshots'), { recursive: true });
    for (const [target, src] of Object.entries(files)) {
      await copyFile(join(output, src + '.png'), join(root, 'screenshots', target + '.png'));
    }
  }
  report.passed = true;
  console.log(`PASS: ${checks.length} checks on ${pins.firmware}. Native frames and report in .busy-artifacts/.`);
} catch (error) {
  report.error = String(error);
  if (server) {
    const logs = await barLog(server.port).catch(() => undefined);
    if (logs) await writeFile(join(output, 'logs.json'), JSON.stringify(logs, null, 2));
  }
  throw error;
} finally {
  try {
    await server?.stop();
  } finally {
    await rm(stateDir, { recursive: true, force: true });
    await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  }
}
