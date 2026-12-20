import { bakeSwell } from './gba-swell.js';
import { bay, inks as color } from './gba-sky.js';
import { casts, source } from './gba-water.js';
export function makeProject() {
  return {
    language: 'c',
    ext: 'gba',
    sources: {
      'main.c': source('gba.c').replace(
        '// GAME',
        '#define W 240\n#define H 160\n#define SPEED 2\n#define SWELL\n' +
          '__asm__(' +
          JSON.stringify(source('gba-lens.s')) +
          ');\n' +
          source('gba-swell.h') +
          source('gba-water.h'),
      ),
    },
    pack(code) {
      if (code.length > 65536) throw Error('overflow');
      let data = Buffer.alloc(8388608);
      code.copy(data);
      color.forEach((c, i) =>
        data.writeUInt16LE(((c >> 19) & 31) | ((c >> 6) & 992) | ((c << 7) & 31744), 65536 + 2 * i),
      );
      casts().copy(data, 66048);
      for (let i = 0; i < 80; i++) {
        const base = 0x20000 + i * 40960;
        const frame = bay(i);
        data.set(frame, base);
        // Rays below the bottom of the screen reflect back into the sea.
        for (let y = 0; y < 8; y++)
          data.set(frame.subarray((159 - y) * 240, (160 - y) * 240), base + (160 + y) * 240);
      }
      bakeSwell(data);
      return data;
    },
  };
}
