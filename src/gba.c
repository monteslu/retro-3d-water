#include <tonc.h>
static volatile unsigned ticks;
static void blank(void) { ticks++; }
static u16 *screen;
static __attribute__((section(".iwram"),long_call)) void dot(int x, int y, u16 c) {
  if ((unsigned)x >= 240 || (unsigned)y >= 160)
    return;
  u16 *p = screen + y * 120 + (x >> 1);
  *p = (x & 1) ? ((*p & 255) | (c << 8)) : ((*p & 0xff00) | c);
}
static void sound_init(void) {
  REG_SNDSTAT = 0x80;
  REG_SNDDMGCNT = 0xff77;
  REG_SNDDSCNT = 2;
  REG_SND3SEL = 0x40;
  REG_WAVE_RAM0 = 0xeffedb98;
  REG_WAVE_RAM1 = 0x9abccdef;
  REG_WAVE_RAM2 = 0x12123456;
  REG_WAVE_RAM3 = 0x76543211;
  REG_SND3SEL = 0x80;
}
static void music(int t, int pickup, int hop) {
  static const unsigned short notes[] = {1046, 1155, 1252, 1379, 1449,
                                         1547, 1602, 1650, 1714, 1750,
                                         1797, 1825, 1849, 1881};
  static const u8 tune[] = {8, 0, 10, 11, 0, 10, 8,  6,  5,  0,  6,  8,  7,
                            0, 5, 0,  8,  0, 10, 11, 12, 11, 10, 8,  6,  8,
                            7, 5, 6,  0,  0, 0,  10, 11, 12, 0,  11, 10, 8,
                            6, 8, 0,  11, 8, 10, 7,  5,  0,  6,  0,  8,  10,
                            8, 6, 5,  0,  7, 0,  10, 7,  8,  0,  0,  0};
  static const u16 bass[] = {1547, 1452, 1297, 1379, 1547, 1452, 1297, 1379,
                             1602, 1297, 1547, 1379, 1452, 1297, 1379, 1547};
  if (t % 6 == 0) {
    int k = (t / 6) & 63;
    if (tune[k]) {
      REG_SND2CNT = 0x6240;
      REG_SND2FREQ = 0x8000 | notes[tune[k]];
    }
    if (!(k & 3)) {
      REG_SND3CNT = 0x4070;
      REG_SND3FREQ = 0xc000 | bass[k >> 2];
    }
    if ((k & 3) == 2) {
      REG_SND1SWEEP = 0;
      REG_SND1CNT = 0x3280;
      REG_SND1FREQ = 0x8000 | notes[5 + ((k >> 2) & 3)];
    }
    if ((k & 7) == 6) {
      REG_SND4CNT = 0x2136;
      REG_SND4FREQ = 0xc036;
    }
  }
  if (pickup == 12 || pickup == 9 || pickup == 6 || hop) {
    REG_SND2CNT = 0x7240;
    REG_SND2FREQ = 0x8000 | notes[hop            ? 9
                                  : pickup == 12 ? 8
                                  : pickup == 9  ? 10
                                                 : 12];
  }
}
#define GLOW
static inline void blend(int,int,int,int);
static inline int waterPixel(int x, int y) {
  return (screen[y * 120 + (x >> 1)] >> ((x & 1) * 8)) & 255;
}
#define water(x,y) waterPixel(x,y)
// GAME
int main(void) {
  irq_init(NULL);
  irq_add(II_VBLANK, blank);
  sound_init();
  for (int i = 0; i < 256; i++)
    pal_bg_mem[i] = ((const u16 *)0x08010000)[i];
  REG_DISPCNT = 0x404;
  struct Swim player;
  spawn(&player);
  int page = 1, phase = 0;
  for (;;) {
    unsigned start = ticks;
    int k = ~REG_KEYS;
    screen = (u16 *)(0x06000000 + page * 0xa000);
    seaFrame = (const u8 *)(0x08020000 + phase * 40960);
    REG_DMA3SAD = (unsigned)seaFrame;
    REG_DMA3DAD = (unsigned)screen;
    REG_DMA3CNT = 0x84000000 | 9600;
    int dive = k & (KEY_A | KEY_B);
    music(player.water, 0, dive && !player.depth);
    swim(&player, !!(k & KEY_RIGHT) - !!(k & KEY_LEFT),
         !!(k & KEY_DOWN) - !!(k & KEY_UP), dive, (const u8 *)0x08010200);
    if (++phase == 80)
      phase = 0;
    do {
      VBlankIntrWait();
    } while (ticks - start < 2);
    REG_DISPCNT = 0x404 | (page << 4);
    page ^= 1;
  }
}
