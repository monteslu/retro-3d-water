#define PLANAR
// PALETTE
typedef unsigned char B;
typedef unsigned short U;
typedef unsigned long L;
#define REG(n) (*(volatile U *)(0xdff000 + (n)))
#define PTR(n) (*(volatile L *)(0xdff000 + (n)))
static const signed char wave[] __attribute__((aligned(2))) = {
    0,   26,  48,   64,   79,  89,  98,  103, 104, 98,  90,
    81,  68,  54,   36,   18,  0,   -18, -36, -54, -68, -81,
    -90, -98, -104, -103, -98, -89, -79, -64, -48, -26};
static const U melody[] = {532, 447, 355, 398, 474, 355, 316, 355,
                           532, 447, 355, 266, 299, 355, 398, 447};
static U copper[2][22];
static B *page;
static void sync(void) {
  while (((PTR(4) >> 8) & 511) >= 250) {
  }
  while (((PTR(4) >> 8) & 511) < 250) {
  }
}
static void init(void) {
  REG(0x8e) = 0x2c81;
  REG(0x90) = 0xf4c1;
  REG(0x92) = 0x38;
  REG(0x94) = 0xd0;
  REG(0x104) = 0;
  REG(0x108) = REG(0x10a) = 120;
  for (int i = 0; i < 16; i++)
    REG(0x180 + 2 * i) = palette[i];
  for (int p = 0; p < 2; p++) {
    U *list = copper[p];
    for (int i = 0; i < 4; i++) {
      list[i * 4] = 0xe0 + 4 * i;
      list[i * 4 + 1] = p + 1;
      list[i * 4 + 2] = 0xe2 + 4 * i;
      list[i * 4 + 3] = 40 * i;
    }
    list[16] = 0x102;
    list[18] = 0x100;
    list[19] = 0x4200;
    list[20] = 0xffff;
    list[21] = 0xfffe;
    PTR(0xa0 + p * 16) = (L)wave;
    REG(0xa4 + p * 16) = 16;
    REG(0xa6 + p * 16) = 500;
    REG(0xa8 + p * 16) = 0;
  }
  REG(0x96) = 0x8243;
}
extern const B actors[], maps[];
extern void expand(const B *, B *, int);
static inline void dot(int x, int y, int c) {
  if ((unsigned)x >= 320)
    return;
  B *dst = page + (L)y * 160 + (x >> 3);
  B mask = 128 >> (x & 7);
  if (c & 1)
    dst[0] |= mask;
  else
    dst[0] &= ~mask;
  if (c & 2)
    dst[40] |= mask;
  else
    dst[40] &= ~mask;
  if (c & 4)
    dst[80] |= mask;
  else
    dst[80] &= ~mask;
  if (c & 8)
    dst[120] |= mask;
  else
    dst[120] &= ~mask;
}
// SPANS
extern const B spans[];
static void pulse(int cx, int cy, int age, int echo) {
  if (echo || (unsigned)age >= 28)
    return;
  int n = age >> 1;
  const signed char *p = (const signed char *)spans + index[n],
                    *end = (const signed char *)spans + index[n + 1];
  for (; p < end; p += 8) {
    int x = (cx >> 4) + p[0], y = cy + p[1];
    if (x < -1 || x > 19 || y < 64 || y >= 200)
      continue;
    int shift = 16 - (cx & 15);
    L white = (L) * (const U *)(p + 2) << shift,
      dark = (L) * (const U *)(p + 4) << shift,
      rim = (L) * (const U *)(p + 6) << shift;
    if (x == 19) {
      x--;
      white >>= 16;
      dark >>= 16;
      rim >>= 16;
    } else if (x < 0) {
      x++;
      white <<= 16;
      dark <<= 16;
      rim <<= 16;
    }
    B *dst = page + y * 160 + x * 2;
    L mask = ~(white | dark | rim);
    *((L *)dst) = (*((L *)dst) & mask) | white | rim;
    *((L *)(dst + 40)) = (*((L *)(dst + 40)) & mask) | dark | rim;
    *((L *)(dst + 80)) = (*((L *)(dst + 80)) & mask) | rim;
    *((L *)(dst + 120)) = (*((L *)(dst + 120)) & mask) | white;
  }
}
// GAME
int main(void) {
  init();
  struct Swim swimmer;
  spawn(&swimmer);
  int frame = 0;
  for (;;) {
    U joy = REG(12);
    int fire = !(*(volatile B *)0xbfe001 & 128);
    int left = !!(joy & 512), right = !!(joy & 2), up = left ^ !!(joy & 256),
        down = right ^ !!(joy & 1);
    int t = swimmer.water;
    page = (B *)((frame & 1) ? 0x20000L : 0x10000L);
    expand(maps + (L)frame * 2000, page, t > 1);
    if (!(t & 3))
      REG(0xa6) = melody[(t >> 2) & 15];
    REG(0xa8) = 14 - (t & 3) * 3;
    REG(0xb8) = fire ? 10 : 0;
    REG(0xb6) = 620 + (t & 7) * 22;
    swim(&swimmer, right - left, down - up, fire, actors);
    sync();
    PTR(0x80) = (L)copper[frame & 1];
    REG(0x88) = 0;
    REG(0x96) = 0x8380;
    if (++frame == 24)
      frame = 0;
  }
}
