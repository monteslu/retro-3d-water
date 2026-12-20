import { target } from './targets.js';
// Use romdev's registered tools to play the built media and capture native frames.
import { server } from './server.js';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

import systems from '../systems.json' with { type: 'json' };
const platform = process.argv[2],
  info = systems[platform];
if (!info) throw Error('Unknown platform');
const tools = process.env.ROMDEVTOOLS_DIR
  ? pathToFileURL(resolve(process.env.ROMDEVTOOLS_DIR) + '/')
  : new URL('./', import.meta.resolve('romdevtools/package.json'));
const { buildToolRegistry, runTool } = await import(new URL('src/http/tool-registry.js', tools));
const { clearHost } = await import(new URL('src/mcp/state.js', tools));
const key = 'water-' + platform,
  http = server(key),
  registry = http ? null : buildToolRegistry(key);
const out = resolve('screenshots', platform);
await mkdir(out, { recursive: true });
async function call(name, args) {
  if (http) return http(name, args);
  const r = await runTool(registry.get(name), args, key);
  if (!r.ok) throw Error(r.error);
  return r.result;
}
const step = (frames, ...keys) => ({
  frames,
  input: { ports: [Object.fromEntries(keys.map((k) => [k, true]))] },
});
const seq = (...steps) => call('input', { op: 'sequence', steps });
const machine = target(platform);
const dive = (process.env.DIVE || (platform === 'atari5200' ? 'a' : platform === 'nes' ? 'b' : 'a,b')).split(
  ',',
);
const route = ['gba', 'sms'].includes(platform)
  ? [
      [20],
      [24, 'b'],
      [60],
      [28, 'up', 'right'],
      [20, 'up', 'left', 'b'],
      [18, 'left'],
      [42],
      [30, 'down', 'left'],
      [20, 'down', 'b'],
      [48],
      [38, 'right'],
      [18, 'right', 'b'],
      [26, 'up'],
      [30],
      [30, 'left'],
      [22, 'b'],
      [50],
    ]
  : platform === 'nes'
    ? [
        [20],
        [28, 'b'],
        [65],
        [35, 'right', 'a'],
        [14, 'right'],
        [45],
        [36, 'up', 'left'],
        [22, 'left', 'b'],
        [38, 'down', 'left'],
        [38],
        [34, 'right', 'a'],
        [38, 'down'],
        [20, 'b'],
        [50],
        [39, 'left'],
      ]
    : [
        [26],
        [42, 'right'],
        [28, 'up', 'right'],
        [28, 'up'],
        [20, 'left'],
        [32, 'left', ...dive],
        [21, 'down', ...dive],
        [24, 'down'],
        [38, 'left', 'down'],
        [23, 'down'],
        [34, 'right'],
        [28],
        [30, 'up', 'right'],
        [29, 'up', ...dive],
        [16, 'left', ...dive],
        [34, 'left'],
        [34, 'down'],
        [35],
      ];
const wakes = ['nes', 'sms', 'snes', 'gba', 'genesis'].includes(platform);
if (wakes)
  route.unshift(
    [42, 'left'],
    [24, 'left', 'up'],
    [52, 'right'],
    [24, 'right', 'down'],
    [30, 'right'],
    [40, 'left'],
    [20],
  );
const swim = route.map(([frames, ...buttons]) => step(Math.round((frames * info.fps) / 60), ...buttons));
const shot = (name) => call('frame', { op: 'screenshot', path: join(out, name + '.png') });
try {
  await call('loadMedia', {
    platform: machine.platform,
    ...machine.load,
    path: resolve('downloads/Water-' + platform + '.' + info.format),
  });
  await seq(step(+process.env.BOOT || machine.boot));
  if (process.argv.includes('--video')) {
    const v = await call('frame', {
      op: 'video',
      steps: swim,
      frames: swim.reduce((n, s) => n + s.frames, 0),
      path: resolve('downloads/Water-' + platform + '.mp4'),
      video: {
        scale: platform.startsWith('mac') ? 1 : platform === 'amiga' ? 2 : 3,
        crf: 15,
        preset: 'veryfast',
      },
    });
    console.log(platform, v.path, v.duration, v.audio?.peak);
  } else {
    await shot('surface');
    await seq(step(36, 'right'), step(21, 'up', 'right'));
    await shot('wake');
    await seq(step(30, 'left', ...dive));
    await shot('dive');
    if (['nes', 'snes', 'gba', 'sms'].includes(platform)) {
      await seq(step(6, 'down'));
      await shot('crest06');
      await seq(step(14, 'down'));
      await shot('crest20');
      await seq(step(15));
    } else await seq(step(20, 'down'), step(15));
    await shot('splash');
    if (['nes', 'snes', 'gba', 'sms'].includes(platform)) {
      await seq(step(12));
      await shot('crest47');
    }
    if (platform === 'nes') {
      await seq(step(19, 'a'));
      await shot('jump');
      await seq(step(20, 'right'), step(1, 'left', 'a'), step(12, 'left'));
      await shot('overlap');
      await seq(step(32));
      await shot('impact');
      await seq(step(13));
      await shot('rising');
      await seq(step(10));
      await shot('afloat');
    }
    const pics = await Promise.all(
      ['surface', 'wake', 'dive', 'splash'].map((x) => readFile(join(out, x + '.png'))),
    );
    assert(!pics[0].equals(pics[1]), 'Static output');
    console.log(platform, 'captured', out);
  }
} finally {
  if (http) await http('host', { op: 'shutdown' });
  else await clearHost(key);
}
