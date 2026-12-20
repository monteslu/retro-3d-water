SECTION "Entry", ROM0[$100]
 nop
 jp Boot
 ds $134-@,0
 db "WATER"
 ds $143-@,0
IF DEF(DMG)
 db 0,0,0,0,$19
ELSE
 db $c0,0,0,0,$19
ENDC
 ds $150-@,0
SECTION "Scene", ROM0[$150]
Boot:
 di
 ld sp,$dfff
 call WaitVBlank
 xor a
 ldh [$ff40],a
 ldh [$ff42],a
 ldh [$ff43],a
DEF Xpos EQU $c000
DEF Ypos EQU $c001
DEF Face EQU $c002
DEF Dive EQU $c003
DEF Tick EQU $c004
DEF Page EQU $c005
DEF Rx EQU $c006
DEF Ry EQU $c007
DEF SplashSize EQU $c008
DEF Age EQU $c009
IF DEF(DMG)
 ld a,$1b
 ldh [$ff47],a
 ld a,$2c
 ldh [$ff48],a
 ld a,$1c
 ldh [$ff49],a
ELSE
 ld a,$80
 ldh [$ff68],a
 ld hl,Colors
 ld b,64
.bg
 ld a,[hli]
 ldh [$ff69],a
 dec b
 jr nz,.bg
 ld a,$80
 ldh [$ff6a],a
 ld b,16
.obj
 ld a,[hli]
 ldh [$ff6b],a
 dec b
 jr nz,.obj
 ld a,1
 ldh [$ff4f],a
 ld hl,Attributes
 ld de,$9800
 ld bc,576
 call Copy
 ld hl,Attributes
 ld de,$9c00
 ld bc,576
 call Copy
 xor a
 ldh [$ff4f],a
ENDC
 ld hl,Patterns
 ld de,$8800
 ld bc,4096
 call Copy
 ld hl,Actors
 ld de,$8000
 ld bc,1152
 call Copy
 ld a,1
 ld [$2000],a
 ld hl,$4000
 ld de,$9800
 ld bc,576
 call Copy
 ld hl,$4000
 ld de,$9c00
 ld bc,576
 call Copy
 ld hl,PushOam
 ld de,$ff80
 ld bc,PushOamEnd-PushOam
 call Copy
 ld hl,$c100
 ld b,160
.clear
 xor a
 ld [hli],a
 dec b
 jr nz,.clear
 ld a,$81
 ldh [$ff40],a
 ld a,$80
 ldh [$ff26],a
 ld a,$77
 ldh [$ff24],a
 ld a,$22
 ldh [$ff25],a
Reset:
 xor a
 ld [Tick],a
 ld [Face],a
 ld [Page],a
 ld [Dive],a
 ld [SplashSize],a
 ld [$c018],a
 ld a,80
 ld [Xpos],a
 ld a,101
 ld [Ypos],a
 call Splash
Loop:
 ld a,$20
 call Pad

 ld b,a
 ld hl,Xpos
 bit 0,b
 jr z,.left
 ld a,[hl]
 cp 148
 jr nc,.left
 inc [hl]
 inc [hl]
 ld a,1
 ld [Face],a
.left
 bit 1,b
 jr z,.up
 ld a,[hl]
 cp 12
 jr c,.up
 dec [hl]
 dec [hl]
 ld a,3
 ld [Face],a
.up
 ld hl,Ypos
 bit 2,b
 jr z,.down
 ld a,[hl]
 cp 70
 jr c,.down
 dec [hl]
 ld a,2
 ld [Face],a
.down
 bit 3,b
 jr z,.act
 ld a,[hl]
 cp 135
 jr nc,.act
 inc [hl]
 xor a
 ld [Face],a
.act
 ld a,$10
 call Pad
 bit 3,a
 jp nz,Reset
 and 3
 jr z,.compare
 ld a,1
.compare
 ld hl,Dive
 cp [hl]
 ld [hl],a
 jr z,.continue
 or a
 ld a,0
 jr nz,.set
 ld a,24
.set
 ld [SplashSize],a
 jr .splash
.continue
 ld hl,Age
 inc [hl]
 ld a,[hl]
 cp 24
 jr c,.compose
 xor a
 ld [SplashSize],a
.splash
 call Splash
.compose
 ld a,[Tick]
 inc a
 ld [$2000],a
 ld hl,$40c0
 ld de,$c2c0
 ld bc,384
 call Copy
 ld a,[SplashSize]
 ld b,a
 ld a,[Age]
 add b
 inc a
 ld [$2000],a
 ld hl,$4400
 ld a,[hli]
 or a
 jr z,.finish
 ld b,a
.patch
 ld a,[Rx]
 add [hl]
 inc hl
 sub 16
 ld c,a
 ld a,[Ry]
 add [hl]
 inc hl
 sub 8
 cp 6
 jr c,.skip
 cp 18
 jr nc,.skip
 ld e,a
 ld a,c
 cp 20
 jr nc,.skip
 ld a,e
 rrca
 rrca
 rrca
 ld d,a
 and $e0
 or c
 ld e,a
 ld a,d
 and 3
 add $c2
 ld d,a
 ld a,[hl]
 ld [de],a
.skip
 inc hl
 dec b
 jr nz,.patch
.finish
 call Draw
 ld a,[Page]
 xor 1
 ld [Page],a
 add a
 add a
 add $98
 ld d,a
 ld e,$c0
 ld hl,$c2c0
 ; Name tables have a 32-byte stride. Transfer the 20 visible
 ; columns only, six rows per vertical blank on both handhelds.
 REPT 2
  call WaitVBlank
  REPT 6
   REPT 20
    ld a,[hli]
    ld [de],a
    inc de
   ENDR
   ld a,l
   add 12
   ld l,a
   ld e,a
   jr nc,:+
   inc h
   inc d
:
  ENDR
 ENDR
 call $ff80
 ld a,[Page]
 add a
 add a
 add a
 or $83
 ldh [$ff40],a
 call Music
 ld a,[Tick]
 inc a
 cp 48
 jr nz,.store
 xor a
.store
 ld [Tick],a
 jp Loop
Splash:
 ld a,[Xpos]
 rrca
 rrca
 rrca
 and 31
 ld [Rx],a
 ld a,[Ypos]
 rrca
 rrca
 rrca
 and 31
 ld [Ry],a
 xor a
 ld [Age],a
 ret
Draw:
 ld a,[Face]
 ld b,a
 add a
 add b
 ld b,a
 ld a,[Dive]
 or a
 jr z,.above
 ld a,2
 jr .pose
.above
 ld a,[Tick]
 rrca
 rrca
 and 1
.pose
 add b
 ld b,a
 add a
 add b
 add a
 ld b,a
 ld hl,$c100
 ld c,0
.next
 ld a,[Ypos]
 sub 5
 ld d,a
 ld a,c
 and 6
 add a
 add a
 add d
 ld [hli],a
 ld a,c
 and 1
 add a
 add a
 add a
 ld d,a
 ld a,[Xpos]
 add d
 ld [hli],a
 ld a,b
 ld [hli],a
 inc b
 ld a,[Dive]
IF DEF(DMG)
 swap a
ENDC
 ld [hli],a
 inc c
 ld a,c
 cp 6
 jr nz,.next
 ret
; Run DMA from HRAM, keeping sprite updates atomic during VBlank.
PushOam:
 ld a,$c1
 ldh [$ff46],a
 ld a,40
.delay
 dec a
 jr nz,.delay
 ret
PushOamEnd:
Music:
 ld hl,$c018
 inc [hl]
 ld a,[hl]
 and 3
 ret nz
 ld a,[hl]
 rrca
 rrca
 and 15
 ld e,a
 ld d,0
 ld hl,Melody
 add hl,de
 ld a,$80
 ldh [$ff16],a
 ld a,$62
 ldh [$ff17],a
 ld a,[hl]
 ldh [$ff18],a
 ld a,$87
 ldh [$ff19],a
 ret
Melody: db 5,56,89,56,33,89,114,89,56,106,130,106,5,33,56,89
WaitVBlank:
 ldh a,[$ff44]
 cp 144
 jr nc,WaitVBlank
.wait
 ldh a,[$ff44]
 cp 144
 jr c,.wait
 ret
Copy:
 ld a,[hli]
 ld [de],a
 inc de
 dec bc
 ld a,b
 or c
 jr nz,Copy
 ret
Pad:
 ldh [$ff00],a
 ldh a,[$ff00]
 ldh a,[$ff00]
 ldh a,[$ff00]
 ldh a,[$ff00]
 cpl
 and 15
 ret
Patterns:
 INCBIN "patterns.bin"
Actors:
 INCBIN "actors.bin"
Colors:
 INCBIN "colors.bin"
Attributes:
 INCBIN "attributes.bin"
