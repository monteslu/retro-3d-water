import { light, color } from './gba-light.js';
import { engine, casts, source } from './gba-water.js';
export function makeProject() {
  return {
    language: 'c',
    ext: 'gba',
    sources: { 'main.c': source('gba.c').replace('// GAME', engine(240, 160, 2)) },
    pack(code) {
      if (code.length > 65536) throw Error('overflow');
      let data = Buffer.alloc(4194304);
      code.copy(data);
      color.forEach((c, i) =>
        data.writeUInt16LE(((c >> 19) & 31) | ((c >> 6) & 992) | ((c << 7) & 31744), 65536 + 2 * i),
      );
      casts().copy(data, 66048);
      for (let i = 0; i < 80; i++) data.set(light(240, 160, i / 80), 131072 + i * 38400);
      return data;
    },
  };
}
