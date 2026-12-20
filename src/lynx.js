import { source, palette, sea } from './gba-water.js';
function crest(phase) {
  const data = Buffer.alloc(59 * 31 + 1);
  for (let j = 0; j < 59; j++) {
    data[j * 31] = 31;
    for (let i = 0; i < 116; i++) {
      const x = i - 58,
        y = (j - 29) * 2,
        r = Math.hypot(x, y),
        a = Math.atan2(x, y);
      const v = r - 7 - 3.2 * phase + Math.sin(5 * a + phase * 0.3) + 0.57 * Math.cos(12 * a + phase * 0.24);
      const c =
        v < 1 && v > -1
          ? 3
          : v >= 1 && v <= 2
            ? 2
            : v < -1 && v >= -3
              ? 1
              : v < -6 && v > -8 && Math.sin(a * 9 - phase) > 0.1
                ? 2
                : 0;
      data[j * 31 + 1 + (i >> 2)] |= c << (6 - (i & 3) * 2);
    }
  }
  return data;
}
export function makeProject() {
  const data = Buffer.alloc(524288);
  for (let n = 0; n < 48; n++) {
    const f = sea(160, 102, n / 48),
      start = 32768 + n * 10240;
    for (let i = 0; i < 8160; i++) data[start + i] = 16 * f[2 * i] + f[2 * i + 1];
    crest(n % 16).copy(data, start + 8192);
  }
  const pal = Buffer.from([
    ...palette.map((c) => (c >> 12) & 15),
    ...palette.map((c) => (c >> 20) | (c & 240)),
  ]);
  return {
    ext: 'lnx',
    sources: { 'main.s': source('lynx.s') },
    files: { 'music.inc': source('lynx-music.inc'), 'palette.bin': pal, 'fox.bin': actors() },
    pack(code) {
      if (code.readUInt16LE(4) !== 2048 || code.length > 32768) throw Error('unexpected loader');
      const rom = Buffer.concat([code.subarray(0, 64), data]);
      code.copy(rom, 64, 64);
      rom.fill(0, 10, 58);
      rom.write('Water', 10);
      rom.write('romdev', 42);
      return rom;
    },
  };
}
function actors() {
  const front = [
    'k..........k',
    'kk........kk',
    'kwk..rr..kwk',
    'kwrrrrrrrrwk',
    'krrrrrrrrrrk',
    'krrwkrrkwrrk',
    'krrkkrrkkrrk',
    'kwwwrkkwwwwk',
    '.kwwwwwwwwk.',
    '..kkkkkkkk..',
  ];
  const side = [
    '..k.....k...',
    '..kk...kk...',
    '..kwkkkrk...',
    '.kwwrrrrrk..',
    '.krrrrrrrrk.',
    '.krrrrrrkwk.',
    '.krrrrrrkkwk',
    '.krrwwwwwwwk',
    '..krwwwwwwk.',
    '...kkkkkk...',
  ];
  const back = [
    'k..........k',
    'kk........kk',
    'krk..kk..krk',
    'krrkkrrkkrrk',
    'krrrrrrrrrrk',
    'krrrrrrrrrrk',
    'krrrrrrrrrrk',
    'krrrrrrrrrrk',
    '.krrrrrrrrk.',
    '..kkkkkkkk..',
  ];
  const frames = [];
  for (let action = 0; action < 3; action++)
    for (let d = 0; d < 4; d++) {
      const belly = d === 2 ? 'rr' : d === 0 ? 'ww' : 'rw';
      const body = [
        '...krrrrk...',
        '..krr' + belly + 'rrk..',
        '.kkrr' + belly + 'rrkk.',
        'kwwkr' + belly + 'rkkk.',
        'kkkrkrrrkk..',
        '.kwkrkkrrk..',
        '..kkk..kkk..',
        '..kkk..kkk..',
      ];
      if (d === 2 || d === 1 || d === 3) {
        body[2] = 'wwkrrrrrrkk.';
        body[3] = 'kwwkrrrrrwk.';
        body[4] = '.krrkkrrrkk.';
        body[5] = '..krrkkrrk..';
      }
      if (action === 1) {
        body[6] = '.kkk...kkk..';
        body[7] = '......kkk...';
      }
      if (action === 2) {
        body[0] = 'ww.krrrrk.ww';
        body[1] = '.kkrr' + belly + 'rrkk.';
        body[3] = '...krwwrk...';
        body[6] = '.kkk....kkk.';
        body[7] = '............';
      }
      for (let row of [...(d === 0 ? front : d === 2 ? back : side), ...body]) {
        if (row.length !== 12) throw Error(row);
        if (d === 3) row = [...row].reverse().join('');
        for (let x = 0; x < 12; x += 4)
          frames.push([...row.slice(x, x + 4)].reduce((n, c) => n * 4 + '.krw'.indexOf(c), 0));
      }
    }
  return Buffer.from(frames);
}
