#ifdef GLOW
static inline void blend(int x, int y, int shade, int strength) {
  int sample = water(x, y);
  if (sample >= 16)
    dot(x, y, sample + (((shade - sample) * strength) >> 5));
}
#endif
struct Swim {
  int age, previous, x, y, dir, depth, water, ax, ay;
};
#if !defined(PLANAR) && !defined(SWELL)
// An underwater shadow, a refracted band and a crest on each side.
static void pulse(int cx, int cy, int age, int echo) {
  if (age < 0 || age >= 28)
    return;
  const unsigned char *p = lines + starts[age];
  int r = 7 + age * 4;
  for (int u = cx - r; u <= cx + r; u++) {
    if ((unsigned)u >= W) {
      p += 2;
      continue;
    }
    for (int side = 1; side >= -1; side -= 2) {
      int d = *p++, tone = d & 3, v = cy + side * (d >> 2);
      if (v <= H / 3 || v >= H - 6)
        continue;

#ifdef GLOW

      int alpha = age < 19 ? 8 : 27 - age;
      if (echo) {
        if (tone || age < 9) {
          blend(u, v, 242, alpha * 3);
          blend(u, v + side, 92, alpha * 3);
        }
        continue;
      }
      // A bright leading edge, a trough and the sun refracted across its face.
      blend(u, v - 3 * side, 95, alpha);
      blend(u, v - 2 * side, 174, alpha * 2);
      blend(u, v - side, 229, alpha * 2);
      blend(u, v, tone == 2 ? 255 : 242, alpha * 3);
      blend(u, v + side, 223 + tone * 11, alpha * 3);
      blend(u, v + 2 * side, 39, alpha * 2);
      blend(u, v + 3 * side, tone == 2 ? 70 : 32, alpha * 3);
      blend(u, v + 4 * side, 45 + tone * 35, alpha * 2);
#else
      if (age >= 22 && tone == 0)
        continue;
      if (echo) {
        if (tone && age < 22)
          dot(u, v, age > 16 ? 7 : 8);
        continue;
      }
      dot(u, v - side, age > 20 ? 4 : 2);
      dot(u, v, age > 21 ? 7 : tone ? 9 : 8);
      if (tone == 2)
        dot(u, v + side, 8);
      if (age < 18)
        dot(u, v - side * 2, tone == 2 ? 2 : 4);
      if (age < 14 && tone == 2)
        dot(u, v - side * 3, 6);
      if (age < 16 && tone == 1)
        dot(u, v + side, 7);
#endif
    }
  }
}
#endif
#ifdef SWELL
__attribute__((section(".iwram"),long_call))
#endif
static void swim(struct Swim *state, int dx, int dy, int dive,
                 const unsigned char *models) {
  int x = state->x, y = state->y, dir = state->dir, depth = state->depth,
      water = state->water, ax = state->ax, ay = state->ay;
  if (dx || dy)
    dir = dx > 0   ? (dy > 0 ? 1 : 2)
          : dx < 0 ? (dy > 0 ? 7 : 6)
          : dy < 0 ? 4
                   : 0;
  x += dx * SPEED;
  y += dy * SPEED;
  if (x < 18)
    x = 18;
  if (x > W - 19)
    x = W - 19;
  if (y < H * 42 / 100)
    y = H * 42 / 100;
  if (y > H - 20)
    y = H - 20;
  if (dive && depth < 5)
    depth++;
  if (!dive && depth)
    depth--;
#ifdef SWELL
  if ((state->age >= 32 && (dx || dy)) ||
#else
  if (state->age >= 28 ||
#endif
      (!dive && state->previous) ||
      (dive && !state->previous)) {
    ax = x;
    ay = y;
    state->age = 0;
  }
  state->previous = !!dive;
  int stage = state->age;
  pulse(ax, ay, stage, 0);
#ifndef SWELL
  pulse(ax, ay, stage - 3, 1);
  pulse(x, y, (water & 7) >> 1, 0);
#endif
#ifdef SWELL
  if (stage < 32) state->age++;
#else
  state->age += (SPEED <= 2 ? 1 : 2);
#endif
  const unsigned char *src =
      models +
      (long)(dir + ((water & 4) ? 8 : 0) + (y > H * 64 / 100 ? 16 : 0)) * 960;
  int bottom = y + 11 + ((water >> 2) & 1) + depth * 3;
#ifdef SWELL
  reflection(x,y,water,depth,src,bottom);
#endif
  for (int j = 0; j < 40; j++) {
    int v = bottom - 39 + j;
    for (int i = 0; i < 24; i++) {
      int c = *src++;
      if (!c || v >= H)
        continue;
      int u = x + i - 12;
      if (v >= y || depth >= 4) {
        if (!depth)
          continue;
        u += ((j + water) & 2) ? 1 : -1;
#ifdef SWELL
        int sample=waterPixel(u,v);
        c=(sample+3*(c==1?64:c==14?113:204))>>2;
#else
        c = c == 1 ? 1 : c == 14 ? 3 : 7;
#endif
      }
      dot(u, v, c);
    }
  }
  for (int i = 0; i < 7; i++) {
    int s = (water * 2 + i * 7) & 31;
    int u = x + ((i * 5 & 15) - 7) * (s + 8) / 16, v = y - s;
    if (depth && s < 29) {
      dot(u, v, 8);
      dot(u + 1, v, 9);
      dot(u, v + 1, 4);
    } else if (s < 13 && !depth) {
      u = x + ((i & 1) ? 1 : -1) * (9 + s);
      v = y - ((s * (13 - s)) >> 3);
      if ((unsigned)u >= W - 1)
        continue;
      dot(u, v, 9);
      dot(u + 1, v, 7);
    }
  }
#ifdef SWELL
  surfaceFX(x,y,water,stage,depth,ax,ay,dx||dy);
#endif
  water = (water + 1) & 32767;
  state->x = x;
  state->y = y;
  state->dir = dir;
  state->depth = depth;
  state->water = water;
  state->ax = ax;
  state->ay = ay;
}
static void spawn(struct Swim *s) {
  s->x = s->ax = W / 2;
  s->y = s->ay = H * 7 / 10;
  s->age = s->previous = s->depth = s->water = s->dir = 0;
}
