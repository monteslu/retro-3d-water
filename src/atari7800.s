.segment "FIXED"
.incbin "fixed.bin"
page=$43
timer=$5d
yaw=$90
beat=$91
pitch=$92
ptr=$93
slot=$95
ringRow=$96
foxRow=$97
ink=$98
boot:
 sei
 cld
 ldx #$ff
 txs
 lda #7
 sta $01
 lda #$60
 sta $3c
 lda #4
 sta $283
 lda #0
 sta $282
 sta $19
 sta $1a
 sta $8000
 sta timer
 sta beat
 sta pitch
 lda #$82
 sta $20
 ldx #0
: lda colors,x
 sta $21,x
 lda colors+1,x
 sta $22,x
 lda colors+2,x
 sta $23,x
 txa
 clc
 adc #4
 tax
 cpx #32
 bne :-
 lda #$40
 sta page
 ldx #100
: lda dll,x
 sta $2700,x
 lda dll2,x
 sta $2780,x
 dex
 bpl :-
 jsr init
 lda #29
 sta yaw
 lda #0
 sta swTime
loop:
 lda $280
 eor #$ff
 lsr
 lsr
 lsr
 lsr
 tax
 lda joy,x
 bit $08
 bpl :+
 ora #16
: bit $09
 bpl :+
 ora #16
: sta buttons
 jsr tick
 lda swTime
 and #1
 beq :+
 jmp loopWait
: inc yaw
 lda yaw
 cmp #30
 bcc :+
 lda #0
 sta yaw
: cmp #0
 beq newRing
 cmp #15
 bne prepare
newRing:
 jsr impact
prepare:
 lda swY
 and #7
 asl
 asl
 asl
 ora face
 tax
 lda sprLo,x
 sta $99
 lda sprHi,x
 sta $9a
 lda page
 eor #$10
 sta page
 sta ptr+1
 lda #0
 sta ptr
 lda ringY
 lsr
 lsr
 lsr
 sec
 sbc #3
 sta ringRow
 lda swY
 lsr
 lsr
 lsr
 sec
 sbc #2
 sta foxRow
 lda #0
 sta $9b
 ldx #0
zone:
 ldy #0
 .repeat 8,k
 lda lows,x
 clc
 adc #(5*k)
 sta (ptr),y
 iny
 stx slot
 ldx $9b
 lda $ab00+k,x
 ldx slot
 sta (ptr),y
 iny
 lda highs,x
 sta (ptr),y
 iny
 lda #20*k
 sta (ptr),y
 iny
 .endrepeat
 txa
 sec
 sbc ringRow
 cmp #7
 bcs actor
 stx slot
 tax
 lda offsets,x
 sta (ptr),y
 iny
 lda #226
 sta (ptr),y
 iny
 lda #$b0
 sta (ptr),y
 iny
 lda ringX
 sec
 sbc #60
 sta (ptr),y
 iny
 ldx slot
actor:
 txa
 sec
 sbc foxRow
 cmp #5
 bcs done
 asl
 asl
 sta ink
 lda $99
 clc
 adc ink
 sta (ptr),y
 iny
 lda deep
 beq :+
 lda #220
 bne :++
: lda #188
: sta (ptr),y
 iny
 lda $9a
 sta (ptr),y
 iny
 lda swX
 sec
 sbc #8
 sta (ptr),y
 iny
done:
 lda $9b
 clc
 adc #8
 sta $9b
 lda #0
 sta (ptr),y
 iny
 sta (ptr),y
 lda ptr
 eor #128
 sta ptr
 bne :+
 inc ptr+1
: inx
 cpx #26
 beq loopWait
 jmp zone
loopWait:
 bit $28
 bmi loopWait
: bit $28
 bpl :-
 lda yaw
 sta $8000
 lda #$27
 sta $2c
 lda page
 cmp #$40
 beq :+
 lda #128
 bne :++
: lda #0
: sta $30
 inc timer
 lda timer
 and #15
 bne :+
 inc beat
 lda beat
 and #15
 tax
 lda tune,x
 sta $17
 lda #12
 sta $15
: lda timer
 and #15
 eor #15
 lsr
 lsr
 sta $19
 lda #$40
 sta $3c
 jmp loop
joy: .byte 0,1,4,0,8,9,12,0,2,3,6,0,0,0,0,0
tune: .byte 21,17,14,12,14,17,21,28,24,19,15,12,15,19,24,28
offsets: .byte 0,30,60,90,120,150,180
lows:
.repeat 26,i
 .byte (i .mod 6)*40
.endrepeat
highs:
.repeat 26,i
 .byte $80+8*(i/6)
.endrepeat
inks:
.repeat 26,i
 .byte 27+32*((i>=17)+2*(i<8))
.endrepeat
irq:
 rti
colors:
 .byte $86,$98,$9e,0,$98,$ab,$0e,0,$98,$ac,$0e,0,$c4,$ac,$0e,0
 .byte $98,$c6,$cc,0,$00,$36,$0e,0,$80,$86,$ac,0,$72,$ae,$0f,0
empty: .byte 0,0
.macro list base
 .byte 15,>empty,<empty
 .repeat 26,i
 .byte 7,>(base+i*128),<(base+i*128)
 .endrepeat
 .repeat 4
 .byte 15,>empty,<empty
 .endrepeat
.endmacro
dll: list $4000
dll2: list $5000
.segment "VECTORS"
.byte $ff,$47
.word irq,boot,irq
.segment "FIXED"
