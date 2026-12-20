// Project the current ocean through the ripple, two Mode 4 pixels at a time.
static const u8 *seaFrame;
extern void refract(u16 *, const u8 *, const unsigned *, int) __attribute__((long_call));
static __attribute__((section(".iwram"),long_call)) void pulse(int cx,int cy,int age,int echo){
  if((unsigned)age>=(echo?16:32)) return;
  int band = echo?3:cy<88?0:cy<119?1:2;
  const unsigned *table=(const unsigned *)0x08340000;
  const unsigned *run=(const unsigned *)(0x08000000+table[age+32*band]);
  cx &= ~1;
  for(;;){
    unsigned h=*run++;
    if(!h)break;
    int y=cy+((int)h>>24),x=cx+(short)(h>>8), len=(h&255)*2;
    const unsigned *lens=run;
    run+=len;
    if(y<51||y>=160||x>=240||x+len<=0)continue;
    if(x<0){lens-=x;len+=x;x=0;}
    if(x+len>240)len=240-x;
    int at=y*240+x;
    u16 *dst=screen+at/2;
    const u8 *src=seaFrame+at;
    // At the left and right margin keep the height shading but avoid
    // sampling colors from the opposite end of the scanline.
    if(x<6 || x+len>234) {
      unsigned clipped[240];
      for(int i=0;i<len;i++){
        unsigned ray=lens[i];
        clipped[i]=(x+i<6 || x+i>=234)?(ray&0xffff0000):ray;
      }
      refract(dst,src,clipped,len);
    } else refract(dst,src,lens,len);
  }
}

// Broken, tapering reflection and contact shadow below the swimmer.
static __attribute__((section(".iwram"),long_call)) void reflection(int x, int y, int t, int depth, const u8 *model, int bottom) {
  static const signed char drift[]={0,1,1,2,1,0,-1,-2,-2,-1,0,1,2,1,-1,-1};
  for (int j=0;j<15;j++) {
    int v=y+j, shift=drift[(t+j*5)&15];
    int row=39+y-bottom-j;
    for (int i=-12;i<12;i++) {
      int u=x+i+shift;
      int d=i*i+j*j*5;
      if (d<145) blend(u,v,49,(145-d)>>3);
      if (!depth && row>=0 && (j<4 || (j&1))) {
        int c=model[row*24+i+12];
        if(c)blend(u,v,c==1?48:c==14?99:214,23-j);
      }
    }
  }
}
static __attribute__((section(".iwram"),long_call)) void surfaceFX(int x,int y,int t,int age,int depth,int ax,int ay,int moving) {
  if(depth<3) {
    for(int u=-13;u<=13;u++){
      int v=y+3-((u*u)>>5)+(((u+t*2)&7)<3);
      if(((t+3*u)&15)<11) dot(x+u,v,210+((t+u)&7)*6);
      if(u*u>64 && ((u+t)&7)<4) dot(x+u,v-1,255);
    }
    if(moving)for(int i=0;i<14;i++){
      int m=(t*2+i*7)&15;
      int u=x+(i&1?1:-1)*(9+m),v=y+((i*5)&7)-4+(m>>2);
      dot(u,v,238-i*3);
    }
  }
  if(age<10)for(int i=0;i<34;i++){
    int vx=5+((i*19)&15),vy=9+((i*7)&15);
    int u=ax+((i&1)?1:-1)*(4+(age*vx>>3));
    int v=ay-((age*(vy-2*age))>>2)-((i*11)&3);
    dot(u,v,255);
    if((i&3) && age<7){dot(u,v+1,226);dot(u+1,v,241);}
  }
}

// Keep a history of stroke positions. A turn makes a fresh disturbance,
// while the last two are still expanding where the fox made them.
static void strokes(int x,int y,int dx,int dy,int depth){
  static int wx[3],wy[3],age[3]={16,16,16},cooldown,lastX,lastY;
  int moving=dx||dy;
  if(cooldown)cooldown--;
  if(moving && !depth && (!cooldown || (cooldown<=3 && (dx!=lastX||dy!=lastY)))){
    for(int i=2;i>0;i--){
      wx[i]=wx[i-1];wy[i]=wy[i-1];age[i]=age[i-1];
    }
    wx[0]=x;wy[0]=y;age[0]=0;
    cooldown=6;lastX=dx;lastY=dy;
  }
  for(int i=2;i>=0;i--)if(age[i]<16)pulse(wx[i],wy[i],age[i]++,1);
}
