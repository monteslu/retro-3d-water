; Lower switchable 2 KiB banks are mapped at $1000. Code shared across
; switches and the display kernel live in the upper 2 KiB at $1800.
angle=$80
score=$85
tick=$87
oldy=$8a
face=$8b
sound=$8c
note=$8d
spin=$8e
fire=$8f
tx=$90
ty=$91
cy=$93
foxX=$94
waveX=$95
wakePtr=$96
bank=$98
keys=$9f
shape=$a0
ink=$cc
WSYNC=$42
PF0=$4d
PF1=$4e
PF2=$4f
    rorg $1000
Logic
    inc tick
    lda $282
    and #1
    bne Move
    jmp ResetState
Move
    lda $280
    eor #255
    sta keys
    and #$f0
    beq Bob
    lsr
    lsr
    lsr
    lsr
    tax
    lda Dir,x
    sta face
    lda keys
    and #$40
    beq East
    lda tx
    cmp #17
    bcc East
    dec tx
East
    lda keys
    bpl Bob
    lda tx
    cmp #142
    bcs Bob
    inc tx
Bob
    lda tick
    and #3
    bne Action
    inc angle
    lda angle
    cmp #88
    bcc MoveY
    lda #0
    sta angle
MoveY
    lda keys
    and #$20
    beq North
    lda ty
    cmp #37
    bcs North
    inc ty
North
    lda keys
    and #$10
    beq Action
    lda ty
    cmp #17
    bcc Action
    dec ty
Action
    lda $4c
    and #128
    cmp fire
    beq Still
    sta fire
    lda #0
    sta spin
Still
    lda spin
    bne Expand
    lda tx
    sec
    sbc #7
    sta waveX
    lda ty
    sta oldy
Expand
    inc spin
    lda spin
    cmp #48
    bcc Music
    lda #0
    sta spin
Music
    lda tick
    and #31
    bne Exit
    lda tick
    lsr
    lsr
    lsr
    lsr
    lsr
    tax
    lda Song,x
    sta note
    lda #13
    sta sound
Exit
    rts
Dir
    .byte 0,4,0,0,6,5,7,6,2,3,1,1,0,4,0,0
    rend
    org $16800
    rorg $1000
Prepare
    lda #0
    ldx #43
Clear
    sta shape,x
    dex
    bpl Clear
    lda #5
    sta $44
    lda #7
    sta $45
    lda tx
    clc
    adc #3
    sta foxX
    lda #42
    sec
    sbc ty
    tay
    lda face
    beq Paint
    cmp #4
    beq Paint
    lda #8
    bne indexPose
Paint
    asl
    asl
indexPose
    tax
    lda fire
    bne Floating
    txa
    clc
    adc #24
    tax
Floating
    lda #6
    sta keys
PaintRow
    lda Colors,x
    sta ink,y
    lda Draw,x
    sta shape,y
    iny
    inx
    dec keys
    bne PaintRow
    lda spin
    lsr
    lsr
    tax
    lda #<Ring
    clc
    adc oldy
    adc RingOffset,x
    sta wakePtr
    lda #>Ring
    adc RingPage,x
    sta wakePtr+1
    rts
RingOffset
    .byte 0,48,96,144,192,0,48,96,144,192,0,48,96
RingPage
    .byte 0,0,0,0,0,1,1,1,1,1,2,2,2
Draw
    .byte $a5,$3c,$7e,$db,$ff,$c3,0,0
    .byte $42,$3c,$78,$3f,$7b,$66,0,0
    .byte $a5,$7e,$7e,$ff,$ff,$c3,0,0
    .byte $18,$3c,$7e,$db,$ff,$c3,0,0
    .byte $18,$3c,$78,$3f,$7b,$66,0,0
    .byte $18,$3c,$7e,$ff,$ff,$c3,0,0
Colors
    .byte $0e,$36,$0e,$32,$38,$32,0,0
    .byte $0e,$36,$0e,$32,$38,$32,0,0
    .byte $0e,$36,$32,$34,$38,$32,0,0
    .byte $80,$82,$9a,$82,$84,$82,0,0
    .byte $80,$82,$9a,$82,$84,$82,0,0
    .byte $80,$82,$9a,$82,$84,$82,0,0
    rend
    org $17000
    rorg $1800
Start
    sei
    cld
    ldx #$ff
    txs
    lda #0
Boot
    sta $00,x
    dex
    bne Boot
    jsr ResetState
Frame
    lda #2
    sta $41
    sta $40
    sta WSYNC
    sta WSYNC
    sta WSYNC
    lda #0
    sta $40
    lda #43
    sta $296
    lda #45
    sta $3f
    jsr Prepare
    lda angle
    lsr
    sta $3f
    lda face
    cmp #5
    lda #0
    bcc Right
    lda #8
Right
    sta $4b
    lda tick
    and #16
    beq Spark
    lda #$0e
    bne Shine
Spark
    lda #$1e
Shine
    sta $47
    sta WSYNC
    sta $6b
    lda foxX
    sta WSYNC
    sec
Fine0
    sbc #15
    bcs Fine0
    eor #7
    asl
    asl
    asl
    asl
    sta $50
    sta $60
    lda waveX
    sta WSYNC
    sec
Fine1
    sbc #15
    bcs Fine1
    eor #7
    asl
    asl
    asl
    asl
    sta $51
    sta $61
    sta WSYNC
    sta $6a
Burn
    lda $284
    bne Burn
    sta WSYNC
    sta $41
    lda #1
    sta $4a
    lda #$90
    sta $49
    ldx score
    lda Bar,x
    sta PF1
    lda #$1e
    sta $48
    sta WSYNC
    sta WSYNC
    lda #$2a
    sta $48
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    lda #$24
    sta $48
    sta WSYNC
    sta WSYNC
    lda #0
    sta PF1
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    lda #0
    sta $4a
    lda #$98
    sta $49
    lda #$1e
    sta $48
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    sta WSYNC
    ldy #42
    ldx cy
    lda angle
    lsr
    lda shape-1,y
    bcs Odd
    jmp Layer
Odd
    jmp OddLayer
; Two views per 3F bank. Separate absolute loads let both kernels
; finish the first PF1 write by cycle 24, ahead of the left edge.
Layer
    sta WSYNC
    sta $5b
    lda ink-1,y
    sta $46
    lda $1000,x
    sta PF0
    lda $102a,x
    sta PF1
    lda $1054,x
    sta PF2
    lda $107e,x
    sta PF0
    lda $10a8,x
    sta PF1
    lda $10d2,x
    sta PF2
    lda (wakePtr),y
    sta WSYNC
    sta $5c
    lda River,y
    sta $49
    lda $1100,x
    sta PF0
    lda $112a,x
    sta PF1
    lda $1154,x
    sta PF2
    lda $117e,x
    sta PF0
    lda $11a8,x
    sta PF1
    lda $11d2,x
    sta PF2
    sta WSYNC
    lda Meadow,y
    sta $48
    bit $80
    lda $1200,x
    sta PF0
    lda $122a,x
    sta PF1
    lda $1254,x
    sta PF2
    lda $127e,x
    sta PF0
    lda $12a8,x
    sta PF1
    lda $12d2,x
    sta PF2
    sta WSYNC
    bit $80
    bit $80
    nop
    nop
    lda $1300,x
    sta PF0
    lda $132a,x
    sta PF1
    lda $1354,x
    sta PF2
    lda $137e,x
    sta PF0
    lda $13a8,x
    sta PF1
    lda $13d2,x
    sta PF2
    inx
    dey
    beq SkipOdd
    lda shape-1,y
    jmp Layer
SkipOdd
    jmp Tail
OddLayer
    sta WSYNC
    sta $5b
    lda ink-1,y
    sta $46
    lda $1400,x
    sta PF0
    lda $142a,x
    sta PF1
    lda $1454,x
    sta PF2
    lda $147e,x
    sta PF0
    lda $14a8,x
    sta PF1
    lda $14d2,x
    sta PF2
    lda (wakePtr),y
    sta WSYNC
    sta $5c
    lda River,y
    sta $49
    lda $1500,x
    sta PF0
    lda $152a,x
    sta PF1
    lda $1554,x
    sta PF2
    lda $157e,x
    sta PF0
    lda $15a8,x
    sta PF1
    lda $15d2,x
    sta PF2
    sta WSYNC
    lda Meadow,y
    sta $48
    bit $80
    lda $1600,x
    sta PF0
    lda $162a,x
    sta PF1
    lda $1654,x
    sta PF2
    lda $167e,x
    sta PF0
    lda $16a8,x
    sta PF1
    lda $16d2,x
    sta PF2
    sta WSYNC
    bit $80
    bit $80
    nop
    nop
    lda $1700,x
    sta PF0
    lda $172a,x
    sta PF1
    lda $1754,x
    sta PF2
    lda $177e,x
    sta PF0
    lda $17a8,x
    sta PF1
    lda $17d2,x
    sta PF2
    inx
    dey
    beq Tail
    lda shape-1,y
    jmp OddLayer
Tail
    sta WSYNC
    lda #0
    sta $49
    sta PF0
    sta PF1
    sta PF2
    sta $5b
    sta $5c
    sta WSYNC
    lda #2
    sta $41
    lda #35
    sta $296
    lda #44
    sta $3f
    jsr Logic

    lda #12
    sta $55
    ldx sound
    beq Mute
    dec sound
    lda score
    cmp #7
    beq Fanfare
    nop
    lda note
    jmp Tone
Fanfare
    txa
    lsr
    lsr
    lsr
    tax
    lda Song,x
Tone
    sta $57
    lda #6
    bne Volume
Mute
    lda #0
Volume
    sta $59
Overscan
    lda $284
    bne Overscan
    sta WSYNC
    jmp Frame
Song
    .byte 23,17,14,11,14,17,19,25
Bar
    .byte 0
ResetState
    lda #0
    ldx #31
ResetLoop
    sta $80,x
    dex
    bpl ResetLoop
    lda #80
    sta tx
    lda #29
    sta ty
    rts
    align 256
River
    ds 8,$a8
    ds 8,$98
    ds 7,$94
    ds 7,$92
    ds 2,$82
    ds 5,$9c
    ds 6,$98
Meadow
    ds 7,$0e
    ds 9,$ae
    ds 7,$9c
    ds 7,$98
    ds 3,$d6
    ds 3,$96
    ds 7,$0e
    align 256
Ring
RINGDATA
    rend
    org $177fc
    .word Start,Start
