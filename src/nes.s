.segment "FIXED"
px=0
py=1
tick=2
pad=3
direction=4
dive=5
age=6
rx=7
ry=8
ptr=9
count=11
base=12
xpos=13
ypos=14
wave=15
flight=16
flipped=17
row=18
temp=19
old=20
tone=21
screen=25
stroke=26
wakeX=27
wakeY=28
trail=29
trailX=30
trailY=31
echo=32
echoX=33
echoY=34
sink=38
bodyBank=39
bodyPage=40
palette:
.byte $11,$21,$31,$30, $11,$21,$3c,$30, $11,$0b,$21,$2a, $11,$21,$16,$30
.byte $11,$0f,$16,$30, $11,$01,$12,$21, $11,$11,$31,$30, $11,$01,$11,$31
reset:
 sei
 cld
 ldx #255
 txs
 inx
 stx $2000
 stx $2001
 stx $4010
 lda #$40
 sta $4017
 jsr wait
 jsr wait
 lda #3
 sta $5100
 sta $5101
 lda #$be
 sta $5116
 lda #$bf
 sta $5117
 lda #1
 sta $5104
 lda #0
 sta $5105
 lda #2
 sta $5102
 lda #1
 sta $5103
 lda #0
 sta $5113
 sta $2000
 lda #$3f
 sta $2006
 stx $2006
: lda palette,x
 sta $2007
 inx
 cpx #32
 bne :-
 lda #$20
 sta $2006
 lda #0
 sta $2006
 ldx #4
: sta $2007
 clc
 adc #1
 bne :-
 dex
 bne :-
 lda #$55
 sta $5105
 lda #$20
 sta $2006
 lda #0
 sta $2006
 ldx #4
: sta $2007
 clc
 adc #1
 bne :-
 dex
 bne :-
 lda #$0d
 sta $4015
 lda #0
 tax
: sta 0,x
 inx
 bne :-
 ldx #49
: lda rowsLo,x
 sta $700,x
 lda rowsHi,x
 sta $740,x
 dex
 bpl :-
 jsr home
 jsr prepare
 jsr wait
 lda #$1e
 sta $2001
loop:
 lda pad
 sta old
 lda #1
 sta $4016
 lsr
 sta $4016
 ldx #8
: lda $4016
 lsr
 rol pad
 dex
 bne :-
 lda pad
 and #16
 beq :+
 jsr home
: lda pad
 and #3
 beq vertical
 ldx #2
 stx direction
 and #2
 beq right
 lda px
 cmp #17
 bcc vertical
 dec px
 jmp vertical
right:
 lda px
 cmp #239
 bcs vertical
 inc px
vertical:
 lda tick
 and #1
 bne moved
 lda pad
 and #8
 beq down
 lda py
 cmp #92
 bcc moved
 dec py
 lda #4
 sta direction
 jmp moved
down:
 lda pad
 and #4
 beq moved
 lda py
 cmp #211
 bcs moved
 inc py
 lda #0
 sta direction
moved:
 lda pad
 and #3
 beq :+
 lda #2
 sta direction
 lda pad
 and #1
 eor #1
 sta flipped
: lda sink
 beq :+
 dec sink
: lda flight
 beq grounded
 inc flight
 lda flight
 cmp #38
 bcc keep
 lda #0
 sta flight
 lda #24
 sta sink
 bne splash
grounded:
 lda pad
 and #$40
 beq rise
 lda #0
 sta sink
 lda dive
 cmp #12
 bcs status
 inc dive
 jmp status
rise:
 lda dive
 beq leap
 dec dive
 jmp status
leap:
 lda old
 eor pad
 and pad
 bpl status
 lda #0
 sta sink
 inc flight
 bne splash
status:
 lda pad
 eor old
 and #$40
 bne splash
keep:
 lda age
 cmp #63
 bcs coast
 inc age
 bne render
coast:
 jmp render
splash:
 jsr ripple
render:
 lda echo
 cmp #58
 bcs :+
 inc echo
:
 ; The two smaller rings are staggered by 14 refreshes. Their origins stay
 ; in world space when the player turns, stops or leaves the water.
 lda trail
 cmp #28
 bcs :+
 inc trail
: lda stroke
 cmp #28
 bcs :+
 inc stroke
: lda stroke
 cmp #14
 bcc @draw
 lda age
 cmp #12
 bcc @draw
 lda flight
 ora dive
 ora sink
 bne @draw
 lda pad
 and #15
 beq @draw
 lda stroke
 sta trail
 lda wakeX
 sta trailX
 lda wakeY
 sta trailY
 lda #0
 sta stroke
 lda px
 sta wakeX
 lda py
 sta wakeY
@draw:
 lda #$ff
 .repeat 64,j
 sta $200+j*4
 .endrepeat
 ldx #0
 jsr draw
 jsr detail
 lda stroke
 cmp #28
 bcc :+
 lda age
 cmp #21
 bcc :+
 jsr ring
: jsr sound
 lda tick
 and #1
 bne :+
 jsr compose
: jsr wait
 lda #0
 sta $2001
 lda #0
 sta $2003
 lda bodyPage
 sta $5130
 lda bodyBank
 sta $5120
 lda #0
 sta $5130
 lda #34
 sta $5122
 lda #35
 sta $5123
 lda #2
 sta $4014
 lda tick
 and #31
 lsr
 tax
 inx
 stx $5121
 ; Stream half of the hidden nametable per refresh during extended blanking.
 ; Switch back to the displayed table until the second half is complete.
 lda screen
 sta $5105
 lda tick
 and #1
 bne second
 lda #$21
 sta $2006
 lda #0
 sta $2006
 jsr firstHalf
 lda screen
 eor #$55
 sta $5105
 jmp resume
second:
 lda #$22
 sta $2006
 lda #$60
 sta $2006
 jsr secondHalf
 lda screen
 eor #$55
 sta screen
 ldx wave
 lda pages,x
 sta $5130
resume:
 ; Align the PPU restart between visible scanlines.
 .repeat 10
 nop
 .endrepeat
 lda #0
 sta $2000
 sta $2005
 sta $2005
 sta $2006
 sta $2006
 lda #$1e
 sta $2001
 lda tick
 and #1
 beq :+
 jsr animate
:
 inc tick
 lda tick
 and #1
 bne :+
 inc wave
 lda wave
 cmp #48
 bcc prepared
 lda #0
 sta wave
prepared:
 jsr prepare
: jmp loop
wait:
 bit $2002
 bpl wait
 rts
home:
 lda #58
 sta age
 sta echo
 lda #128
 sta px
 lda #158
 sta py
 lda #0
 sta dive
 sta flight
 sta sink
 sta direction
ripple:
 ; Let a mature wave finish behind the next impact.
 lda age
 cmp #34
 bcc :+
 sta echo
 lda rx
 sta echoX
 lda ry
 sta echoY
: lda #28
 sta stroke
 sta trail
 lda #0
 sta age
 lda px
 sta rx
 lda py
 sta ry
 lda #$03
 sta $400c
 lda #$09
 sta $400e
 lda #$18
 sta $400f
 rts
draw:
 lda py
 lsr
 lsr
 lsr
 lsr
 tay
 lda sizes,y
 sta bodyPage
 ldy sink
 lda riseBanks,y
 sta bodyBank
 lda px
 sec
 sbc #12
 sta xpos
 lda tick
 lsr
 lsr
 lsr
 and #1
 clc
 adc py
 sec
 sbc #25
 clc
 adc dive
 ldy flight
 sec
 sbc leaps,y
 sta ypos
 lda tick
 lsr
 lsr
 lsr
 and #1
 ora direction
 tax
 lda frames,x
 sta base
 ldy flight
 beq :+
 lda jumpBanks,y
 sta bodyBank
 ldx direction
 lda airborne,x
 sta base
:
 lda #0
 sta row
 tax
@line:
 ldy #0
@tile:
 lda ypos
 sta $200,x
 lda base
 inc base
 sta $201,x
 lda #0
 sta temp
 lda dive
 cmp #5
 bcc :+
 inc temp
: lda flipped
 beq :+
 lda direction
 cmp #2
 bne :+
 lda #64
 ora temp
 sta temp
: lda temp
 sta $202,x
 and #64
 beq :+
 lda reverse,y
 jmp @set
: lda forward,y
@set:
 clc
 adc xpos
 sta $203,x
 inx
 inx
 inx
 inx
 iny
 cpy #3
 bne @tile
 lda ypos
 clc
 adc #8
 sta ypos
 inc row
 lda flight
 beq :+
 lda row
 cmp #5
 beq @done
 jmp @line
: lda row
 cmp #3
 bne @line
@swimming:
 lda dive
 beq @done
 lda tick
 and #31
 sta temp
 lda py
 sec
 sbc temp
 sta $200,x
 lda tick
 lsr
 lsr
 and #7
 clc
 adc #55
 sta $201,x
 lda #2
 sta $202,x
 lda px
 adc #9
 sta $203,x
 inx
 inx
 inx
 inx
@done: rts
sizes: .byte 3,3,3,3,3,3,3,2,1,0,0,0,0,0,0,0
airborne: .byte 1,1,16,16,31
frames: .byte 1,10,19,28,37,46
forward: .byte 0,8,16
reverse: .byte 16,8,0
detail:
 lda sink
 ora dive
 beq :+
 jmp @spray
:
 lda flight
 bne @reflection
 lda direction
 bne @reflection
 lda tick
 lsr
 lsr
 lsr
 and #1
 clc
 adc py
 sec
 sbc #7
 sta $200,x
 sta $204,x
 lda #128
 sta $201,x
 sta $205,x
 lda #0
 sta $202,x
 sta $206,x
 lda px
 sec
 sbc #15
 sta $203,x
 clc
 adc #22
 sta $207,x
 txa
 clc
 adc #8
 tax
@reflection:
 lda py
 clc
 adc #2
 sta $200,x
 sta $204,x
 lda tick
 lsr
 and #14
 clc
 adc #136
 sta $201,x
 adc #1
 sta $205,x
 lda #3
 sta $202,x
 sta $206,x
 lda px
 sec
 sbc #8
 sta $203,x
 lda px
 sta $207,x
 txa
 clc
 adc #8
 tax
 lda py
 clc
 adc #9
 sta $200,x
 lda tick
 lsr
 lsr
 and #7
 clc
 adc #180
 sta $201,x
 lda #3
 sta $202,x
 lda px
 sec
 sbc #4
 sta $203,x
 txa
 clc
 adc #4
 tax
@spray:
 lda age
 cmp #16
 bcc :+
 rts
:
 and #14
 asl
 asl
 clc
 adc #192
 sta base
 ldy #0
@jet:
 lda rx
 cmp #20
 bcs :+
 lda #20
: cmp #235
 bcc :+
 lda #235
: sec
 sbc #20
 clc
 adc jetX,y
 sta $203,x
 lda ry
 sec
 sbc #14
 clc
 adc jetY,y
 sta $200,x
 lda base
 sta $201,x
 inc base
 lda #2
 sta $202,x
 txa
 clc
 adc #4
 tax
 iny
 cpy #8
 bne @jet
 lda age
 cmp #14
 bcs :+
 lsr
 clc
 adc #129
 sta $201,x
 lda ry
 sec
 sbc #7
 sta $200,x
 lda rx
 sec
 sbc #4
 sta $203,x
 lda #2
 sta $202,x
 txa
 clc
 adc #4
 tax
: lda age
 cmp #16
 bcs @done
 tay
 lda ry
 sec
 sbc arc,y
 sta $200,x
 adc #2
 sta $204,x
 tya
 lsr
 clc
 adc #152
 sta $201,x
 sta $205,x
 lda #2
 sta $202,x
 sta $206,x
 lda rx
 sec
 sbc age
 sbc #7
 sta $203,x
 lda rx
 clc
 adc age
 adc #5
 sta $207,x
 txa
 clc
 adc #8
 tax
@done: rts
jetX: .byte 0,8,24,32,0,8,24,32
jetY: .byte 0,0,0,0,8,8,8,8
arc: .byte 6,10,14,17,20,22,23,24,24,23,22,20,17,14,10,6
ring:
 ; Foam follows the paws, independent of the expanding wake.
 lda flight
 ora dive
 ora sink
 bne @end
 lda tick
 and #31
 lsr
 tay
 lda ringLo,y
 sta ptr
 lda ringHi,y
 sta ptr+1
 ldy #0
 lda (ptr),y
 sta count
 beq @end
 iny
@more:
 lda (ptr),y
 iny
 sec
 sbc #80
 bcs @positive
 clc
 adc px
 bcc @skip
 bcs @ok
@positive:
 clc
 adc px
 bcs @skip
@ok:
 sta $203,x
 lda (ptr),y
 clc
 adc py
 sec
 sbc #41
 cmp #75
 bcc @skip
 cmp #230
 bcs @skip
 sta $200,x
 iny
 lda (ptr),y
 sta $201,x
 lda #2
 sta $202,x
 inx
 inx
 inx
 inx
 jmp @next
@skip: iny
@next:
 iny
 dec count
 bne @more
@end: rts
sound:
 lda tick
 and #15
 bne @done
 inc tone
 lda tone
 and #31
 tax
 lda notes,x
 beq @done
 sta $400a
 lda #$a5
 sta $4008
 lda #$19
 sta $400b
@done: rts
notes: .byte 169,0,126,0,84,0,95,106,126,0,0,142,169,0,0,0
.byte 190,0,142,0,106,0,126,142,169,0,0,190,213,0,0,0
firstHalf:
 .repeat 352,j
 lda $6100+j
 sta $2007
 .endrepeat
 rts
secondHalf:
 .repeat 352,j
 lda $6260+j
 sta $2007
 .endrepeat
 rts
prepare:
 ldx wave
 lda prepareBank,x
 sta $5115
 jmp $a000
compose:
 ; Select the current sea brightness map. Per-patch code then combines
 ; the illuminated bank and palette with the 10-bit ripple shape index.
 lda wave
 lsr
 lsr
 lsr
 tax
 lda lightBanks,x
 sta $5114
 lda wave
 and #7
 asl
 asl
 clc
 adc #$7d
 sta 37
 lda echo
 cmp #58
 bcs :+
 and #$fe
 clc
 adc #$84
 sta $5115
 lda echoX
 clc
 adc #2
 lsr
 lsr
 lsr
 sta 22
 lda echoY
 lsr
 lsr
 lsr
 tax
 jsr $a000
: lda age
 and #$fe
 cmp #58
 bcs wake
 clc
 adc #$84
 sta $5115
 lda rx
 clc
 adc #2
 lsr
 lsr
 lsr
 sta 22
 lda ry
 lsr
 lsr
 lsr
 tax
 jsr $a000
wake:
 lda trail
 cmp #28
 bcs newest
 and #$fe
 clc
 adc #$9d
 sta $5115
 lda trailX
 clc
 adc #2
 lsr
 lsr
 lsr
 sta 22
 lda trailY
 lsr
 lsr
 lsr
 tax
 jsr $a000
newest:
 lda stroke
 cmp #28
 bcs done
 and #$fe
 clc
 adc #$9d
 sta $5115
 lda wakeX
 clc
 adc #2
 lsr
 lsr
 lsr
 sta 22
 lda wakeY
 lsr
 lsr
 lsr
 tax
 jmp $a000
done:
 rts
animate:
 .repeat 4,p
 ldx #0
: .repeat 16,j
 lda $300+p*256+j,x
 sta $5c00+p*256+j,x
 .endrepeat
 txa
 clc
 adc #16
 tax
 .if p=3
 cpx #192
 .endif
 bne :-
 .endrepeat
 rts
.segment "VECTORS"
.word reset,reset,reset
