// Mode 4 water. Build sparse runs of lens displacement and light, leaving
// each location free to sample whatever is beneath it on this particular frame.
const { sin, cos, exp, hypot, round, abs, max, min } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
function profile(x, y, n, depth) {
  const scale = [0.76, 0.92, 1.07][depth];
  const radius = (8 + n * 3.95) * scale;
  const tilt = [0.35, 0.435, 0.5][depth];
  // Inverse projection of the horizontal sea plane, then slope of a
  // traveling wave packet. The second capillary wave falls behind the first.
  const k = 1 / (1 + y * 0.0026);
  const u = x * k,
    v = (y * k) / tilt;
  const d = max(0.1, hypot(u, v)),
    nx = u / d,
    ny = v / d;
  const wind = sin(u * 0.122 + v * 0.093 + n * 0.23) + cos(v * 0.176 - u * 0.084 - n * 0.26);
  const z = (d - radius) / scale + 0.62 * wind;
  if (z > 10 || z < -28) return 0;
  const fall = clamp((32 - n) / 10, 0, 1) ** 1.25 * min(1, d / 8);
  const g = (x, w) => exp(-((x / w) ** 2));
  const face = g(z, 3.65),
    back = g(z + 6.2, 4.6);
  const trail = g(z + 12.9, 3.35),
    tail = g(z + 18, 4.6);
  const normal = (face - back + 0.59 * trail - 0.42 * tail) * fall;
  const dx = round(-nx * normal * 6),
    dy = round(-(ny * 4 * normal + 2.5 * face * fall));
  const sun = 0.75 * ny - 0.39 * nx;
  const noise = sin(0.39 * x + 0.56 * y + wind + n * 0.51) + 0.65 * cos(0.71 * x - 0.24 * y + n * 0.33);
  const gleam = g(z + 1.1 + 0.65 * noise, 1.52) * (0.86 + 0.31 * sun + 0.2 * noise);
  const shade = round(
    fall *
      (face * (46 + 26 * sun) +
        gleam * 115 -
        back * (75 - 17 * sun) +
        trail * (52 - 15 * sun) +
        g(z + 13.4 + 0.4 * noise, 1.5) * 32 -
        tail * 36 -
        19 * g(z - 4.6, 3.1)),
  );
  if (abs(shade) < 3 && !dx && !dy) return 0;
  return ((shade << 16) | ((dx + 240 * dy) & 65535)) >>> 0;
}
export function bakeSwell(rom) {
  const base = 0x340000;
  let pos = base + 4 * 32 * 4;
  function emit(word) {
    rom.writeUInt32LE(word >>> 0, pos);
    pos += 4;
  }
  for (let depth = 0; depth < 4; depth++)
    for (let n = 0; n < (depth === 3 ? 16 : 32); n++) {
      rom.writeUInt32LE(pos, base + 4 * (32 * depth + n));
      for (let y = -70; y <= 94; y++) {
        const row = [];
        for (let x = -160; x < 160; x++) row.push(depth === 3 ? wake(x, y, n) : profile(x, y, n, depth));
        for (let i = 0; i < 320; ) {
          if (!row[i] && !row[i + 1]) {
            i += 2;
            continue;
          }
          let end = i + 2;
          while (end < 320 && (row[end] || row[end + 1])) end += 2;
          emit(((y & 255) << 24) | (((i - 160) & 65535) << 8) | ((end - i) / 2));
          for (; i < end; i++) emit(row[i]);
        }
      }
      emit(0);
    }
}

// Short ripples overlap the splash. Store only the parts that catch light.
function wake(x, y, n) {
  const v = y * 2.3;
  const r = hypot(x, v);
  const z = r - (8 + 1.75 * n) + 0.65 * sin(0.31 * x + v * 0.19 + n * 0.19);
  const g = (d, s) => exp(-(((z + d) / s) ** 2));
  const shimmer = 0.76 + 0.24 * sin(x * 0.39 + 0.25 * v + n * 0.34) + 0.15 * cos(x * 0.2 - v * 0.34);
  const gain = min(1, (16 - n) / 8) * shimmer;
  const shade = round((g(0, 2.15) * 118 - g(3.4, 2.55) * 57) * gain);
  if (abs(shade) < 10) return 0;
  return (
    ((shade << 16) |
      ((round(((-1.5 * x) / max(1, r)) * gain) + 240 * round((-v / max(1, r)) * gain)) & 65535)) >>>
    0
  );
}
