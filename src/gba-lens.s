@ Read two displacement/light samples from ROM and combine into one VRAM
@ halfword. Executing here leaves the cartridge bus free for water samples.
.pushsection .iwram,"ax",%progbits
.arm
.align 2
.global refract
.type refract,%function
refract:
 stmfd sp!,{r4-r9,lr}
1:
 ldmia r2!,{r4,r5}
 mov r6,r4,lsl #16
 mov r7,r5,lsl #16
 ldrb r8,[r1,r6,asr #16]
 add r1,r1,#1
 ldrb r9,[r1,r7,asr #16]
 add r1,r1,#1
 add r8,r8,r4,asr #16
 add r9,r9,r5,asr #16
 cmp r8,#48
 movlt r8,#48
 cmp r9,#48
 movlt r9,#48
 cmp r8,#255
 movgt r8,#255
 cmp r9,#255
 movgt r9,#255
 orr r8,r8,r9,lsl #8
 strh r8,[r0],#2
 subs r3,r3,#2
 bgt 1b
 ldmfd sp!,{r4-r9,lr}
 bx lr
.size refract,.-refract
.popsection
