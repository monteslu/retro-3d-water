// Postprocess only romdev's native frame recordings. Never interpolate
// frames or change the playback clock.
import { execFileSync } from 'node:child_process';
import { renameSync, rmSync, mkdirSync } from 'node:fs';
import systems from '../systems.json' with { type: 'json' };
const id = process.argv[2];
if (!systems[id]) throw Error('Expected one system name');
mkdirSync('previews', { recursive: true });
const movie = 'downloads/Water-' + id + '.mp4';
const run = (...args) =>
  execFileSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-y', '-threads', '2', '-filter_complex_threads', '1', ...args],
    { stdio: 'inherit' },
  );
// The Amiga sends two horizontal samples per low-resolution pixel.
// Atari 2600 pixels are also wider than tall.
if (process.argv.includes('--native') && ['amiga', 'atari2600'].includes(id)) {
  const resized = 'build/' + id + '-display.mp4';
  const filter =
    id === 'amiga' ? 'crop=1280:400:80:36,scale=960:600:flags=neighbor' : 'scale=800:582:flags=neighbor';
  run(
    '-i',
    movie,
    '-vf',
    filter + ',setsar=1',
    '-threads',
    '2',
    '-vcodec',
    'libx264',
    '-crf',
    '14',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'copy',
    '-movflags',
    '+faststart',
    resized,
  );
  renameSync(resized, movie);
}
const filter =
  { c64: 'crop=960:600:96:105:exact=1,', msx: 'crop=768:576:24:72,', msx2: 'crop=768:576:24:72,' }[id] || '';
const sizes = {
  nes: 256,
  snes: 256,
  gb: 320,
  gbc: 320,
  gg: 320,
  lynx: 320,
  gba: 240,
  gametank: 256,
  msx: 256,
  msx2: 256,
  sms: 256,
  pce: 256,
};
run(
  '-ss',
  ['nes', 'sms', 'snes', 'genesis', 'gba'].includes(id) ? '0.19' : '2.54',
  '-t',
  '3.44',
  '-i',
  movie,
  '-filter_complex',
  filter +
    (['nes', 'gba', 'sms', 'snes', 'genesis'].includes(id) ? 'fps=30,scale=' : 'fps=20,scale=') +
    (sizes[id] || 320) +
    ':-1:flags=area,setsar=1,split[a][b];[a]palettegen=max_colors=128:reserve_transparent=0[p];[b][p]paletteuse=dither=none',
  '-an',
  '-loop',
  '0',
  'previews/' + id + '.gif',
);
rmSync('downloads/Water-' + id + '.json', { force: true });
