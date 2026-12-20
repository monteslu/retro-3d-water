import { readFileSync } from 'node:fs';
import { fox } from './fox.js';
import { ocean } from './nes-ocean.js';
// A bright leading ridge, the refracted blue face and a weaker trailing lip.
// Measure across the normal so the wave stays thick near the top of the ellipse.
function crest(z) {
  return (
    2.55 * Math.exp(-((z / 3.35) ** 2)) -
    1.95 * Math.exp(-(((z + 6.2) / 4.35) ** 2)) +
    1.38 * Math.exp(-(((z + 12.4) / 3.25) ** 2))
  );
}

// The two CIRAM nametables alternate. ExRAM supplies the bank and palette
// for each tile. All four CHR pages share the same ripple patterns.
export function makeProject() {
  const chr = Buffer.alloc(1 << 20),
    maps = Buffer.alloc(512 * 1024);
  function put(tile, fn) {
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const v = fn(x, y);
        for (let p = 0; p < 2; p++) chr[16 * tile + 8 * p + y] |= ((v >> p) & 1) << (7 - x);
      }
  }
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let f = 0; f < 24; f++) {
    const { ink, pal } = ocean(f / 24);
    for (let j = 0; j < 960; j++) {
      const bank = j < 256 ? 9 : 10 + ((j >> 8) - 1) * 6 + (f % 6);
      const base = (j % 32) * 8 + (j >> 5) * 2048;
      maps[f * 1024 + j] = bank + 64 * pal[j];
      put((Math.floor(f / 6) * 64 + bank) * 256 + (j & 255), (x, y) => ink[base + 256 * y + x]);
    }
  }
  // Give every patch along the wave its own tile, deduplicating identical pixels.
  const fronts = [],
    samples = [];
  for (let n = 0; n < 58; n += 2) {
    const r = 6 + n * 2.12,
      rows = [];
    for (let y = -9; y <= 9; y++) {
      const line = [];
      for (let x = -15; x <= 15; x++) {
        if (Math.abs(Math.hypot(x * 8, y * 14.8) - r) > 27) continue;
        const t = new Uint8Array(64);
        let energy = 0;
        for (let k = 0; k < 64; k++) {
          const u = 8 * x + (k % 8) - 1.5,
            v = (8 * y + (k >> 3) - 3.5) * 1.85,
            theta = Math.atan2(v, u);
          const z = Math.hypot(u, v) - r + 0.34 * Math.sin(theta * 5 + n * 0.07);
          const fade = Math.min(1, (58 - n) / 15);
          const sun = Math.sin(theta);
          const glint = Math.sin(0.29 * u + v * 0.75 + n * 0.41) + 0.45 * Math.cos(0.37 * u - v * 0.85);
          const light = 1.06 + 0.28 * sun + 0.18 * glint;

          const f = fade * crest(z / (1 + 0.29 * Math.sin(theta) ** 2));
          t[k] = Math.max(
            0,
            Math.min(96, Math.round(48 + 10 * sun + 5 * glint + f * 25 * (f > 0 ? light : 1 - 0.26 * sun))),
          );
          energy += Math.abs(f);
        }
        if (energy > 22) {
          samples.push(t);
          line.push([x, t]);
        }
      }
      rows.push(line);
    }
    fronts[n] = rows;
  }
  const patterns = new Map();
  for (const t of samples) {
    const pixels = t.map((v, i) =>
      Math.min(3, Math.max(0, Math.floor(v / 32 + (bayer[(i % 4) + 4 * ((i >> 3) % 4)] + 0.5) / 16))),
    );
    const key = pixels.join('');
    if (!patterns.has(key)) {
      const id = patterns.size;
      if (id >= 36 * 256) throw Error('Too many patches');
      patterns.set(key, id);
      for (let page = 0; page < 4; page++) put((page * 64 + 28) * 256 + id, (x, y) => pixels[x + 8 * y]);
    }
    t.id = patterns.get(key);
  }
  console.log('Wave tiles', patterns.size);
  // Odd banks restore the two shadow maps between splashes. Unroll the
  // copies to fit the rest of the rendering work into a single refresh.
  for (let phase = 0; phase < 24; phase++) {
    let cursor = (5 + 2 * phase) * 8192;
    for (let j = 0; j < 960; j++) {
      maps.set([0xa9, maps[phase * 1024 + j], 0x8d, j & 255, 3 + (j >> 8)], cursor);
      cursor += 5;
    }
    for (let j = 0; j < 256; j++) {
      maps.set([0xa9, j, 0x8d, j, 0x61, 0x8d, j, 0x62, 0x8d, j, 0x63], cursor);
      cursor += 11;
    }
    maps[cursor] = 0x60;
  }
  // Generate row programs for the expanding wave. Every frame gets an
  // 8 KiB PRG page with 6502 code and immediate tile selectors.
  for (let n = 0; n < 58; n += 2) {
    let off = (n + 4) * 8192;
    function emit(...ins) {
      for (const v of ins) maps[off++] = v;
    }
    for (let y = -9; y <= 9; y++) {
      const line = fronts[n][y + 9].map(([x, t]) => [x, t.id]);
      if (!line.length) continue;
      // indexed row pointers, clamped to a discard area outside the sea
      emit(
        0xbd,
        0x00 + 9 + y,
        7,
        0x85,
        9,
        0x85,
        23,
        0xbd,
        0x40 + 9 + y,
        7,
        0x85,
        10,
        0x18,
        0x69,
        0x5d,
        0x85,
        24,
      );
      let previous = -100;
      for (const [x, tile] of line) {
        if (x === previous + 1)
          emit(0xc8); // INY
        else emit(0xa5, 22, 0x18, 0x69, x + 16, 0xa8);
        emit(
          0xc0,
          16,
          0x90,
          12,
          0xc0,
          48,
          0xb0,
          8,
          0xa9,
          92 + (tile >> 8),
          0x91,
          9,
          0xa9,
          tile & 255,
          0x91,
          23,
        );
        previous = x;
      }
    }
    emit(0x60);
    if (off > (n + 5) * 8192) throw Error('ring bank overflow');
  }
  // Six poses in the first 1 KiB sprite page.
  for (let turn = 0; turn < 3; turn++)
    for (let pose = 0; pose < 2; pose++) {
      const pic = fox(15, pose, turn * 2);
      for (let k = 0; k < 9; k++)
        put(1 + (turn * 2 + pose) * 9 + k, (x, y) => pic[24 * (y + 8 * Math.floor(k / 3)) + (k % 3) * 8 + x]);
    }
  for (let i = 0; i < 8; i++)
    put(55 + i, (x, y) => (Math.abs(Math.hypot(x - 3.5, y - 3.5) - (1 + (i % 3))) < 0.55 ? 3 : 0));
  // Reserve the last sprite page for paws, a broken reflection and spray.
  for (let i = 0; i < 8; i++) {
    put(34 * 64 + i, (x, y) => {
      const d = Math.hypot((x - 3.5) * 0.68, y - 3.5);
      return d < 1.4 ? 3 : d < 2.25 ? 2 : d < 3.1 ? 1 : 0;
    });
    for (let side = 0; side < 2; side++)
      put(34 * 64 + 8 + 2 * i + side, (x, y) => {
        const u = x + 8 * side - 8 + Math.sin(i * 0.77 + y * 3) * 2.8;
        if (Math.abs(u) > 8 - y * 0.54 || y % 2 === 1) return 0;
        return y > 4 ? 1 : Math.abs(u) < 3 ? 2 : 1;
      });
    put(34 * 64 + 24 + i, (x, y) => {
      const d = Math.hypot(x - 3.5, (y - 4) / 1.32);
      if (d < 2.55 - i * 0.22) return 3;
      if (((x === 1 && y === 1) || (x === 6 && y === 6)) && i < 6) return 2;
      return 0;
    });
  }
  // Broken streaks below the swimmer narrow and flicker at their tips.
  for (let i = 0; i < 8; i++)
    put(34 * 64 + 52 + i, (x, y) => {
      const center = 3.5 + 1.9 * Math.sin(i * 0.78 + y * 1.3);
      if (y & 1 || Math.abs(x - center) > 3.3 - y * 0.34) return 0;
      return y < 3 ? 1 : 2;
    });
  for (let direction = 0; direction < 3; direction++) {
    const pic = fox(15, 2, direction * 2);
    for (let k = 0; k < 6; k++)
      put(
        34 * 64 + 32 + 6 * direction + k,
        (x, y) => pic[24 * (24 + y + 8 * ((k / 3) | 0)) + (k % 3) * 8 + x],
      );
  }
  // Draw each jet from ballistic droplets, keeping one sprite row clear for
  // the fox. Capture the rising sheet and its breakup in eight poses.
  for (let frame = 0; frame < 8; frame++) {
    const foam = new Uint8Array(32 * 16);
    for (let j = 0; j < 88; j++) {
      const side = j & 1 ? -1 : 1;
      const speed = 1.25 + 0.71 * Math.sin(j * 13.74);
      const t = Math.max(0, frame + 0.6 - 1.15 * Math.cos(23 * j));
      const x = Math.round(15.5 + side * (4 + 3 * Math.sin(j * 2.41) + t * speed));
      const y = Math.round(13 - (2.7 + 1.74 * Math.sin(5.19 * j)) * t + 0.4 * t * t);
      const size = frame < 4 && j % 3 === 0 ? 1 : 0;
      for (let v = y - size; v <= y + size; v++)
        for (let u = x - size; u <= x + size; u++)
          if (u >= 0 && u < 32 && v >= 0 && v < 16) foam[v * 32 + u] = v > y ? 2 : 3;
    }
    for (let i = 0; i < 8; i++)
      put(35 * 64 + frame * 8 + i, (x, y) => foam[32 * (y + 8 * (i >> 2)) + x + 8 * (i % 4)]);
  }
  let data = '';
  const ptr = [];
  // Build a sparse ring of sprite tiles. Limit to eight per row including
  // the swimmer, retaining both sides of the wave as it widens.
  for (let i = 0; i < 32; i++) {
    const r = 8 + i * 0.56,
      items = [];
    for (let y = -32; y < 32; y += 8) {
      const row = [];
      for (let x = -72; x < 72; x += 8) {
        const pixels = [];
        for (let k = 0; k < 64; k++) {
          const u = x + (k % 8),
            v = y + (k >> 3),
            a = Math.atan2(v * 2.17, u);
          const q =
            Math.hypot(u, v * 2.17) - r + 0.8 * Math.sin(a * 7 + i * 0.2) + 0.5 * Math.cos(a * 11 - i * 0.14);
          const sun = Math.cos(a * 5 + i * 0.17) + Math.sin(a * 8 + i * 0.11);
          pixels.push(
            q > -1.8 && q < 1.8 && sun > i / 21 - 1.6
              ? sun > 0.05
                ? 3
                : 2
              : q < -1.6 && q > -3.4 && sun > -0.7
                ? 1
                : 0,
          );
        }
        const strength = pixels.reduce((a, b) => a + b, 0);
        if (strength) row.push({ x, y, pixels, strength });
      }
      for (const side of [-1, 1])
        items.push(
          ...row
            .filter((p) => p.x * side > 0 || (p.x === 0 && side > 0))
            .sort((a, b) => b.strength - a.strength)
            .slice(0, y === -8 || y === 0 ? 3 : 4),
        );
    }
    ptr.push('ring' + i);
    data += 'ring' + i + ': .byte ' + items.length + '\n';
    items.forEach(({ x, y, pixels }, k) => {
      put(64 + i * 64 + k, (u, v) => pixels[v * 8 + u]);
      data += '.byte ' + [x + 80, y + 40, k + 64].join(',') + '\n';
    });
  }
  const bytes = (name, arr) => name + ': .byte ' + arr.join(',') + '\n';
  const asm =
    `.segment "HEADER"
 .byte $4e,$45,$53,$1a,32,128,$50,0,0,0,0,0,0,0,0,0
.segment "WATER"
.incbin "maps.bin",0,507904
.segment "CHR"
.incbin "water.chr"
.segment "AUX"
` +
    data +
    bytes(
      'ringLo',
      ptr.map((p) => '<' + p),
    ) +
    bytes(
      'ringHi',
      ptr.map((p) => '>' + p),
    ) +
    bytes(
      'rowsLo',
      Array.from({ length: 50 }, (_, j) => (j < 18 || j >= 38 ? 128 : ((j - 9) * 32 - 16) & 255)),
    ) +
    bytes(
      'rowsHi',
      Array.from({ length: 50 }, (_, j) => (j < 18 || j >= 38 ? 7 : 3 + (((j - 9) * 32 - 16) >> 8))),
    ) +
    bytes(
      'leaps',
      Array.from({ length: 39 }, (_, i) => Math.round(i * (38 - i) * 0.113)),
    ) +
    bytes(
      'pages',
      Array.from({ length: 24 }, (_, i) => (i / 6) | 0),
    ) +
    readFileSync(new URL('nes.s', import.meta.url), 'utf8');
  const cfg = `MEMORY {
 HEADER:start=0,size=16,file=%O;
 WATER:start=0,size=507904,file=%O,fill=yes;
 AUX:start=$c000,size=8192,file=%O,fill=yes;
 FIXED:start=$e000,size=8186,file=%O,fill=yes;
 VECTORS:start=$fffa,size=6,file=%O;
 CHR:start=0,size=1048576,file=%O;
 }
 SEGMENTS {
 HEADER:load=HEADER,type=ro;
 WATER:load=WATER,type=ro;
 AUX:load=AUX,type=ro;
 FIXED:load=FIXED,type=ro;
 VECTORS:load=VECTORS,type=ro;
 CHR:load=CHR,type=ro;
 }`;
  return { asm, cfg, files: { 'maps.bin': maps, 'water.chr': chr }, ext: 'nes' };
}
