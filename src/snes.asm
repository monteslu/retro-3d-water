lorom
org $00ffc0
 db "RETRO 3D WATER       "
 db $20,$00,$09,$00,$01,$33,$00
 dw $ffff,$0000
org $00fffc
 dw reset,reset
org $008000
reset:
 sei
 clc
 xce
 cld
 rep #$10
 ldx #$1fff
 txs
 sep #$20
 lda #$80
 sta $2100
 sta $2115
 stz $4200
 stz $420c
 lda #$01
 sta $2105
 sta $4200
 lda #$40
 sta $210b
 lda #$70
 sta $2107
 lda #$79
 sta $2108
 lda #$01
 sta $212d
 lda #$02
 sta $2130
 lda #$42
 sta $2131
 stz $2133
 lda #$13
 sta $212c
 lda #$03
 sta $2101
 stz $2121
 ldx #$0000
pal:
 lda colors,x
 sta $2122
 inx
 cpx #$00a0
 bne pal
 lda #$80
 sta $2121
 ldx #$0000
objpal:
 lda colors,x
 sta $2122
 inx
 cpx #$0020
 bne objpal
 ldx #$1801
 stx $4300
 ldx #$0000
 stx $2116
 ldx #$8000
 stx $4302
 stx $4305
 lda #$01
 sta $4304
 sta $420b
 ldx #$8000
 stx $4302
 stx $4305
 lda #$02
 sta $4304
 lda #$01
 sta $420b
 lda #$00
 ldy #$7000
 ldx #$0200
 jsr map
 jsr UploadTune
 ldx #$021f
clear:
 stz $0200,x
 dex
 bpl clear
 ldx #$01fc
 lda #$f0
hide:
 sta $0201,x
 dex
 dex
 dex
 dex
 bpl hide
 ldx #$003f
clearvars:
 stz $00,x
 dex
 bpl clearvars
 stz $210d
 stz $210d
 stz $210e
 stz $210e
home:
 lda #$80
 sta $00
 lda #$95
 sta $01
 stz $02
 stz $04
 jsr splash
loop:
 lda $4219
 sta $05
 and #$10
 bne home
 lda $05
 and #$02
 beq .right
 lda #$03
 sta $02
 lda $00
 cmp #$11
 bcc .right
 dec $00
.right:
 lda $05
 and #$01
 beq .vertical
 lda #$01
 sta $02
 lda $00
 cmp #$ef
 bcs .vertical
 inc $00
.vertical:
 lda $03
 and #$01
 bne .swim
 lda $05
 and #$08
 beq .down
 lda #$02
 sta $02
 lda $01
 cmp #$57
 bcc .down
 dec $01
.down:
 lda $05
 and #$04
 beq .swim
 stz $02
 lda $01
 cmp #$c8
 bcs .swim
 inc $01
.swim:
 lda $4218
 ora $05
 and #$80
 cmp $04
 beq .same
 sta $04
 jsr splash
.same:
 inc $03
 lda $03
 and #$07
 bne .no
 inc $0c
.no:
 lda $06
 cmp #$3f
 bcs .done
 inc $06
.done:
 lda $06
 cmp #$3f
 bne .draw
 lda $05
 and #$0f
 beq .draw
 jsr splash
.draw:
 jsr draw
 jsr blank
 lda $03
 lsr
 and #$3f
 ldy #$7100
 ldx #$0500
 jsr map
 lda $06
 ora #$40
 ldy #$7800
 ldx #$0480
 jsr map
 lda $06
 ora #$80
 ldy #$4010
 ldx #$0800
 jsr map
 stz $2102
 stz $2103
 ldx #$0400
 stx $4310
 ldx #$0200
 stx $4312
 stz $4314
 ldx #$0220
 stx $4315
 lda #$02
 sta $420b
 rep #$20
 lda #$0080
 sec
 sbc $08
 sep #$20
 sta $210f
 xba
 sta $210f
 lda #$48
 sec
 sbc $0a
 sta $2110
 stz $2110
 lda #$0f
 sta $2100
.poll:
 lda $4212
 and #$01
 bne .poll
 jmp loop
map:
 sty $2116
 stx $4305
 sta $10
 lsr
 lsr
 lsr
 lsr
 clc
 adc #$03
 sta $4304
 lda $10
 and #$0f
 asl
 asl
 asl
 ora #$80
 cpx #$0500
 bne .ready
 ora #$02
.ready:
 sta $4303
 stz $4302
 lda #$01
 sta $420b
 rts
splash:
 stz $06
 lda $00
 sta $08
 lda $01
 sta $0a
 rts
blank:
 lda $4212
 bmi blank
.v:
 lda $4212
 bpl .v
 rts
draw:
 lda $00
 sec
 sbc #$10
 sta $12
 lda $0c
 and #$01
 adc $01
 sec
 sbc #$19
 sta $13
 lda $04
 beq .surface
 lda $13
 clc
 adc #$09
 sta $13
.surface:
 lda $03
 lsr
 and #$04
 ora $02
 asl
 asl
 asl
 asl
 sta $14
 lda $04
 beq .out
 lda $14
 and #$3f
 ora #$80
 sta $14
.out:
 ldx #$0000
 lda #$04
 sta $15
.row:
 ldy #$0004
 lda $12
 sta $16
.tile:
 lda $16
 sta $0200,x
 clc
 adc #$08
 sta $16
 lda $13
 sta $0201,x
 lda $14
 inc $14
 sta $0202,x
 lda #$30
 sta $0203,x
 inx
 inx
 inx
 inx
 dey
 bne .tile
 lda $13
 clc
 adc #$08
 sta $13
 dec $15
 bne .row
 ; Broken reflection follows the swimmer. Other droplets stay at impact.
 lda $04
 bne .noReflection
 lda $00
 sec
 sbc #$08
 sta $0200,x
 clc
 adc #$08
 sta $0204,x
 lda $01
 clc
 adc #$06
 sta $0201,x
 sta $0205,x
 lda $03
 lsr
 and #$0e
 clc
 adc #$c8
 sta $0202,x
 inc
 sta $0206,x
 lda #$30
 sta $0203,x
 sta $0207,x
 bra .glints
.noReflection:
 lda #$f0
 sta $0201,x
 sta $0205,x
.glints:
 ldx #$0048
 rep #$20
 lda $06
 and #$003f
 asl
 tay
 lda glintOffset,y
 tay
 sep #$20
.next:
 iny
 iny
 lda glintPoints,y
 sta $17
 dey
 dey
 lda $17
 beq .clear
 sta $0202,x
 lda glintPoints,y
 bmi .left
 clc
 adc $08
 bcs .skip
 bra .show
.left:
 clc
 adc $08
 bcc .skip
.show:
 sta $0200,x
 iny
 lda glintPoints,y
 dey
 clc
 adc $0a
 cmp #$40
 bcc .skip
 cmp #$df
 bcs .skip
 sta $0201,x
 lda #$30
 sta $0203,x
 inx
 inx
 inx
 inx
.skip:
 iny
 iny
 iny
 bra .next
.clear:
 lda #$f0
.hide:
 sta $0201,x
 inx
 inx
 inx
 inx
 cpx #$00d0
 bcc .hide
 rts

UploadTune:
        ldy #$0000
.ready:
        dey
        beq .done
        lda $2140
        cmp #$AA
        bne .ready
        lda $2141
        cmp #$BB
        bne .ready
        ldx #$0200
        stx $2142
        lda #$01
        sta $2141
        lda #$CC
        sta $2140
        ldy #$0000
.kick:
        dey
        beq .done
        cmp $2140
        bne .kick
        ldx #$0000
.send:
        lda TUNE,x
        sta $2141
        txa
        sta $2140
        ldy #$0000
.echo:
        dey
        beq .done
        cmp $2140
        bne .echo
        inx
        cpx.w #(TUNE_END-TUNE)
        bne .send
        txa
        inc
        inc
        ldx #$0218
        stx $2142
        stz $2141
        sta $2140
.done:
        rts
