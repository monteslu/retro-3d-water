// Precompose the double annulus into a sparse list of 16-pixel runs.
// Store only affected spans. A run encodes sky glint, trough and rim.
export function atlases() {
  let offsets = [0],
    bytes = [];
  for (let age = 0; age < 14; age++) {
    for (let y = -57; y <= 57; y++)
      for (let x = -128; x < 128; x += 16) {
        let light = 0,
          dark = 0,
          rim = 0;
        for (let i = 0; i < 16; i++) {
          let u = x + i,
            a = Math.atan2(y * 2.25, u);
          let f = Math.sin(a * 5 + age * 0.46) + 0.6 * Math.sin(a * 11 - age * 0.63);
          let d = Math.hypot(y * 2.25, u) - age * 8 - 9 + f;
          if (age > 10 && f < (age - 12) * 0.55 - 0.4) continue;
          const b = 32768 >> i;
          if (d >= -1.6 && d <= 1.1) light |= b;
          else if (d >= -4 && d < -1.6) dark |= b;
          else if ((d > 1.1 && d < 2.9) || (d < -9 && d > -11 && f > -0.3)) rim |= b;
        }
        if (!(light | dark | rim)) continue;
        bytes.push(x >> 4, y, light >> 8, light, dark >> 8, dark, rim >> 8, rim);
      }
    offsets.push(bytes.length);
  }
  return {
    ranges: 'static const unsigned short index[]={' + offsets + '};',
    wave: Buffer.from(bytes),
  };
}
