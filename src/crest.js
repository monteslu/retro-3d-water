// Cross section of a displaced sheet of water. Signed distance from
// crest, in pixels, is negative inside. Blue trough trails the sunlit lip.
export function crest(z) {
  const band = (c, w) => Math.max(0, 1 - Math.abs(z - c) / w);
  return 4.9 * band(0, 3.5) - 3.7 * band(-4.5, 4.2) + 2.4 * band(-9, 2.7);
}
