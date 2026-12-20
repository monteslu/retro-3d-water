// The player advances independently of the wave cycle. Store the
// splash position once so a swimmer can leave a ring behind.
volatile __at(0xc010) u8 x;
volatile __at(0xc011) u8 y;
volatile __at(0xc012) u8 face;
volatile __at(0xc013) u8 dive;
volatile __at(0xc014) u8 age;
volatile __at(0xc015) u8 tick;
volatile __at(0xc016) u8 rx;
volatile __at(0xc017) u8 ry;
volatile __at(0xc018) u8 flip;
volatile __at(0xc019) u8 step;
__at(0xc400) u8 screen[1536];
volatile __at(0xc01b) u8 surface;
#ifdef FLIP_STAMPS
volatile __at(0xc01c) u8 sx;
volatile __at(0xc01d) u8 sy;
volatile __at(0xc020) u8 wx[3];
volatile __at(0xc024) u8 wy[3];
volatile __at(0xc028) u8 life[3];
volatile __at(0xc02c) u8 cooldown;
volatile __at(0xc02d) u8 heading;
#endif
void reset(void){
#ifdef FLIP_STAMPS
 cooldown=heading=0;
 life[0]=life[1]=life[2]=16;
#endif
 surface=0; x=128;y=129;tick=dive=face=flip=step=0;
 rx=x>>3;ry=y>>3;age=0;
}
void swim(u8 pad){
 u8 d=(pad&48)!=0;
#ifdef FLIP_STAMPS
 u8 ox=x,oy=y;
#endif

 if((pad&1)&&y>YMIN){y--;face=2;}
 if((pad&2)&&y<YMAX){y++;face=0;}
 if((pad&4)&&x>XMIN){x-=2;face=3;}
 if((pad&8)&&x<XMAX){x+=2;face=1;}
#ifdef FLIP_STAMPS
 if(age<32)age++;
 if(dive!=d){
#else
 if(dive!=d||++age>=24){
#endif
   surface=dive&&!d;
   rx=x>>3;ry=y>>3;age=0;
 }
#ifdef FLIP_STAMPS
 if(cooldown)cooldown--;
 if(!d && (ox!=x||oy!=y) && (!cooldown || (cooldown<=3 && heading!=(pad&15)))){
   wx[2]=wx[1];wy[2]=wy[1];life[2]=life[1];
   wx[1]=wx[0];wy[1]=wy[0];life[1]=life[0];
   wx[0]=x>>3;wy[0]=y>>3;life[0]=0;
   cooldown=6;heading=pad&15;
 }
#endif
 dive=d;
 step=face*3+(dive?2:((tick>>2)&1));
 flip^=1;
 if(++tick==48)tick=0;
}
#ifdef FLIP_STAMPS
static void patch(void){
#else
void compose(void){

 // The horizon is persistent in both pages. Only copy the water rows.
 __builtin_memcpy(screen+256*BPP,(const u8*)(0x8000+256*BPP),512*BPP);
 BANK=age+BPP+(surface?24:0);
#endif
 // Patch a translated list of water tiles. X is biased by 16, Y by 8.
 // Keeping the inner loop in registers fits the largest splash in one
 // active frame even with the 16-bit Mode 4 name table.
 // .db 0x08 is EX AF,AF-prime. SDCC treats the quote as a character literal.
 __asm
 ld hl,#0x9000
 ld b,(hl)
 inc hl
 ld a,b
 or a
 ret z
#ifdef FLIP_STAMPS
 ld a,(_sx)
#else
 ld a,(_rx)
#endif
 sub #16
 ld c,a
#ifdef FLIP_STAMPS
 ld a,(_sy)
#else
 ld a,(_ry)
#endif
 sub #8
 .db 0x08
002$:
 ld a,(hl)
 inc hl
 add a,c
 cp #32
 jr nc,004$
 ld e,a
 .db 0x08
 ld d,a
 .db 0x08
 ld a,(hl)
 inc hl
 add a,d
 sub #8
 cp #16
 jr nc,005$
#if BPP==2
 rrca
 rrca
 ld d,a
 and #0xc0
 sla e
 or e
 ld e,a
 ld a,d
 and #3
 add a,#0xc6
 ld d,a
 ld a,(hl)
 ld (de),a
 inc de
#ifdef FLIP_STAMPS
 inc hl
 ld a,(hl)
 ld (de),a
 jr 006$
#else
 ld a,d
 cp #0xc8
 ld a,#1
 jr nc,003$
 ld a,#9
003$:
 ld (de),a
#endif
#else
 rrca
 rrca
 rrca
 ld d,a
 and #0xe0
 or e
 ld e,a
 ld a,d
 and #1
 add a,#0xc5
 ld d,a
 ld a,(hl)
 ld (de),a
#endif
 jr 005$
004$:
 inc hl
005$:
#ifdef FLIP_STAMPS
 inc hl
006$:
#endif
 inc hl
 djnz 002$
 __endasm;
}

#ifdef FLIP_STAMPS
// The large impulse survives independently of three shorter paddle wakes.
// Leave the next ocean copy to the slack time after uploading a hidden page.
static void prepare(void){
 BANK=tick==47?2:tick+3;
 __builtin_memcpy(screen+512,(const u8*)0x8200,1024);
}
static void compose(void){
 u8 slot=3;
 if(age<(surface?32:24)){
   sx=rx; sy=ry; BANK=age+2+(surface?24:0);
   patch();
 }
 do{
   slot--;
   if(life[slot]<16){
     sx=wx[slot];sy=wy[slot];BANK=life[slot]+2;
     life[slot]++;
     patch();
   }
 }while(slot);
}
#endif
