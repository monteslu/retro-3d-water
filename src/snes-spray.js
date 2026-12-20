// Bright droplets and specular glints sit above the half-add surface.
export function spray(poses, tile) {
  const { round, cos, sin, abs, PI } = Math;
  for (let i = 0; i < 8; i++) {
    tile(
      poses,
      192 + i,
      Uint8Array.from({ length: 64 }, (_, j) => {
        const x = (j % 8) - 3,
          y = (j >> 3) - 3;
        if (i < 4) return Math.hypot(x, y * 0.85) < 0.9 + 0.45 * i ? (y > 0 ? 7 : 9) : 0;
        return (x === 0 || y === 0) && abs(x + y) < i - 3 ? (x + y === 0 ? 9 : 8) : 0;
      }),
    );
    for (let k = 0; k < 2; k++)
      tile(
        poses,
        200 + i * 2 + k,
        Uint8Array.from({ length: 64 }, (_, j) => {
          const y = j >> 3,
            x = (j % 8) + k * 8 - 8 + round(2.4 * sin(y * 3 + i * 0.79));
          return y % 2 || abs(x) > 7 - y * 0.71 ? 0 : abs(x) < 3 ? 2 : 4;
        }),
      );
  }
  const offsets = [],
    points = [];
  for (let n = 0; n < 64; n++) {
    offsets.push(points.length);
    function point(x, y, tile) {
      points.push((round(x) - 3) & 255, (round(y) - 3) & 255, tile);
    }
    for (let i = 0; i < 21; i++) {
      const t = n - (i % 4);
      if (t < 0 || t >= 20) continue;
      const x = (i & 1 ? -1 : 1) * (4 + ((i * 5) % 8) + (0.4 + sin(i * 1.7) * 0.32) * t);
      const y = -t * (20 - t) * (0.08 + 0.14 * (1 + cos(i * 9)) * 0.5);
      point(x, y, 192 + (i + t < 12 ? 2 : 1));
    }
    if (n > 5 && n < 52)
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + 0.14 * sin(i * 4),
          r = 6 + 1.81 * n;
        const sparkle = sin(n * 0.31 + i * 1.3);
        if (sparkle > 0.08) point(r * cos(a), (r * sin(a)) / 2.16, 196 + round(sparkle * 2));
      }
    points.push(0, 0, 0);
  }
  return 'glintOffset: dw ' + offsets.join(',') + '\nglintPoints: db ' + points.join(',') + '\n';
}
