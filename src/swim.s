; Unified input bits: N,E,S,W,Submerge. Coordinates in 160x200 surface units.
swX=$a0
swY=$a1
buttons=$a2
frame=$a3
swTime=$a4
face=$a5
deep=$a6
swell=$a7
ringX=$a8
ringY=$a9
swAge=$aa
swDir=$ab
init:
 lda #80
 sta swX
 lda #139
 sta swY
 lda #0
 sta swTime
 sta swAge
 sta face
 sta deep
 sta swell
 jmp impact
tick:
 inc swTime
 inc swAge
 lda swAge
 cmp #32
 bcc :+
 jsr impact
: lda buttons
 and #16
 cmp deep
 beq :+
 sta deep
 jsr impact
: lda buttons
 and #15
 tax
 beq idle
 lda headings,x
 sta face
 txa
 and #1
 beq east
 lda swY
 cmp #87
 bcc east
 dec swY
east:
 txa
 and #2
 beq south
 lda swX
 cmp #144
 bcs south
 inc swX
south:
 txa
 and #4
 beq west
 lda swY
 cmp #175
 bcs west
 inc swY
west:
 txa
 and #8
 beq idle
 lda swX
 cmp #17
 bcc idle
 dec swX
idle:
 lda swTime
 and #8
 ora face
 ora deep
 sta frame
 lda swAge
 lsr
 and #15
 sta swell
 rts
impact:
 lda swX
 sta ringX
 lda swY
 sta ringY
 lda #0
 sta swAge
 rts
headings: .byte 0,4,2,3,0,0,1,0,6,5,0,0,7,0,0,0
