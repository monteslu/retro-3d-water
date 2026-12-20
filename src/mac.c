#include "romdev_mac.h"
typedef unsigned char B;
typedef unsigned short U;
typedef unsigned long L;
#define back ((B *)0x40000)
static void dot(int x, int y, int c) {
#if MONO
  B *p = back + (L)y * 160 + (x >> 2);
  int s = 6 - (x & 3) * 2, mask = 3 << s;
  int v = c <= 2 ? 3 : c == 14 || c <= 6 ? 1 : 0;
  *p = (*p & ~mask) | (v << s);
  p[80] = (p[80] & ~mask) | ((v == 1 ? 2 : v) << s);
#else
  back[(L)y * 320 + x] = c;
#endif
}
#if !MONO
#define GLOW
static int water(int x, int y) { return back[(L)y * 320 + x]; }
#endif
// GAME
void main(void) {
#if !MONO
  GDHandle gd = GetMainDevice();
  if (!HasDepth(gd, 8, 1, 1) || SetDepth(gd, 8, 1, 1))
    return;
  PixMap *screen = *(*gd)->gdPMap;
  ColorSpec entries[256];
  for (int i = 0; i < 256; i++) {
    L c = palette[i];
    entries[i].value = i;
    entries[i].rgb.red = (c >> 16) * 257;
    entries[i].rgb.green = ((c >> 8) & 255) * 257;
    entries[i].rgb.blue = (c & 255) * 257;
  }
  SetEntries(0, 255, entries);
  PixMap src;
  src.pixelSize = 8;
  src.baseAddr = back;
  src.rowBytes = 0x8000 | W;
  SetRect(&src.bounds, 0, 0, W, H);
  Rect from, to;
  SetRect(&from, 0, 0, W, H);
  SetRect(&to, 0, 0, 640, 480);
#endif
  struct Swim player;
  spawn(&player);
  int a = 0;
  B map[16];
  for (;;) {
    L t = ticks();
    keys(map);
    int pad = map[15], dive = (map[6] & 2) || (map[1] & 32);
    if ((dive && !player.depth) || (!dive && player.depth == 5))
      chime();
    const L size = MONO ? 38400UL : 76800UL;
    const L *p = (const L *)(ROMDEV_DATA + 30720UL + a * size);
    L *out = (L *)back;
    for (L i = 0; i < size / 32; i++) {
      *out++ = *p++;
      *out++ = *p++;
      *out++ = *p++;
      *out++ = *p++;
      *out++ = *p++;
      *out++ = *p++;
      *out++ = *p++;
      *out++ = *p++;
    }
    swim(&player, !!(pad & 16) - !!(pad & 8), !!(pad & 32) - !!(pad & 64), dive,
         ROMDEV_DATA);
#if MONO
    volatile L *dst = *(volatile L *volatile *)0x824;
    p = (L *)back;
    for (int i = 0; i < 1200; i++) {
      *dst++ = *p++;
      *dst++ = *p++;
      *dst++ = *p++;
      *dst++ = *p++;
      *dst++ = *p++;
      *dst++ = *p++;
      *dst++ = *p++;
      *dst++ = *p++;
    }
#else
    CopyBits(&src, screen, &from, &to, 0, 0);
#endif
    if (++a == N)
      a = 0;
    while (ticks() - t < 4) {
    }
  }
}
