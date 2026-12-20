# Water

**One fox, nineteen systems, twenty playable builds.** Swim out from the lighthouse, dive under the waves and surface in the sun. Keep swimming and watch the ripple spread from the spot you left behind.

[**Download all 20 builds**](https://github.com/monteslu/retro-3d-water/releases/latest/download/Water-builds.zip) · [All videos](https://github.com/monteslu/retro-3d-water/releases/latest/download/Water-videos.zip) · [GitHub Releases](https://github.com/monteslu/retro-3d-water/releases)

Built and recorded with **[romdev](https://romdev.org/)** · [romdev source](https://github.com/monteslu/romdev) · [Discord](https://discord.gg/y7fBeNWBrX) · [Ridge](https://github.com/monteslu/retro-3d-ridge)

[![NES fox swimming and making waves](previews/nes.gif)](downloads/Water-nes.mp4?raw=1)

[Play the NES ROM](downloads/Water-nes.nes?raw=1) · [Watch the NES video with sound](downloads/Water-nes.mp4?raw=1) · [GBA refraction](#game-boy-advance) · [All systems](#all-systems) · [Build with romdev](#build-with-romdev)

[Benj Edwards’ Oblo water demo](https://x.com/benjedwards/status/2133757173880496145) and [his explanation of the ripple effect](https://x.com/benjedwards/status/2134049225726185564) inspired this experiment. We brought the fox from Ridge and wrote our own scenery, wave generators and platform code. See also [Benj’s BX3D project](https://www.bxfoundry.com/bx3d/).

## One splash on the NES

Hold **B** to dive, release it to surface, or tap **A** to leap. Use the D-pad to swim and Start to return to the center. These are emulator frames counted from the release of B.

| 6 frames | 20 frames | 35 frames | 47 frames |
| --- | --- | --- | --- |
| ![Rising](screenshots/nes/crest06.png) | ![Foam starts to spread](screenshots/nes/crest20.png) | ![Double crest](screenshots/nes/splash.png) | ![Wave reaches the edge](screenshots/nes/crest47.png) |

The [ocean generator](src/nes-ocean.js) draws 48 phases of the water and reflected sunlight at build time. Another 24 phases animate the coast, including the gulls and lighthouse beacon. The [cartridge builder](src/nes.js) calculates 29 stages of a ripple. It shades the bright crest, blue trough and trailing lip across the whole curve before cutting it into 8×8 tiles. It groups the 2,442 patches from the splash and smaller wakes into 1,024 shared shapes before dithering them. Each shape has three lighting variants.

The NES chooses a variant for each patch by looking up the average brightness of the ocean tile at that position in the current animation phase. The selected pattern replaces the underlying tile, so the shading follows the reflected sunlight with 8×8 precision. This is our implementation of the idea Benj describes in [his water walkthrough](https://x.com/benjedwards/status/2134049225726185564) around 1:42–2:12. His exact tile format and runtime calculations remain unverified.

The [6502 code](src/nes.s) remembers where you splashed. It writes half of the next water tilemap per refresh during extended blanking, then switches between two background maps. MMC5 extended attributes select the graphics bank and palette for each tile. The ocean and ripple update about 30 times per second. The fox moves at about 60 updates per second.

Swim across the bay and change direction. A fresh wake starts at the fox every 14 moving frames and lasts 28 frames. Each ring stays where the fox made it. Jump sideways and then jump again just after landing to see the next takeoff ring spread inside the previous splash.

![Two overlapping NES rings during a jump](screenshots/nes/overlap.png)

| Landing | Breaking the surface | Afloat |
| --- | --- | --- |
| ![Splash crown](screenshots/nes/impact.png) | ![Ears rising](screenshots/nes/rising.png) | ![Swimming again](screenshots/nes/afloat.png) |

The camera stays fixed. The fox changes between four sizes as it moves toward the horizon. On landing, the water covers the fox briefly before its ears and face appear again.

## Game Boy Advance

[![The fox rising through the water on Game Boy Advance](previews/gba.gif)](downloads/Water-gba.mp4?raw=1)

[Download the GBA ROM](downloads/Water-gba.gba?raw=1) · [Watch with sound](downloads/Water-gba.mp4?raw=1) · [View the splash sequence](screenshots/gba/)

Swim into the reflection beneath the sun. Hold A or B to dive, then release and swim to one side. Watch the streak of sunlight bend as the crest passes through it. Try the same move near the lighthouse and in the shallows. The far side of each ring compresses toward the horizon.

The [wave generator](src/gba-swell.js) projects a traveling wave onto the water at three distances. It saves 32 stages per distance, recording where to sample the ocean and how much to brighten or darken each pixel. At runtime an [ARM routine](src/gba-lens.s) in the GBA’s fast internal RAM applies those offsets to the current ocean frame. This lets the same wave bend both the surface reflections and the moving pools of light on the seabed.

The 8 MiB cartridge uses Mode 4 and alternates two 240×160 framebuffers. The target is one new image every two display refreshes, about 30 frames per second.

## All systems

Use the D-pad or joystick to swim. Hold an action button or fire to dive and release to surface. On Macintosh use the arrow keys and Space or Z. These are interactive water demos with no score or finish line.

The NES, Master System, SNES, Genesis and GBA videos start with a continuous swim and two turns. Watch the new ripples form along the path while older ones fade behind the fox.

The gallery runs roughly from the simplest displays to the most detailed. Select an animation for the full recording with sound or a still for the screenshot set. The GIFs are short, reduced-frame-rate previews. The videos preserve the emulators’ playback speed.

| System and downloads | In motion | Splash |
| --- | --- | --- |
| **Atari 2600**<br>[ROM](downloads/Water-atari2600.bin?raw=1) · [Video](downloads/Water-atari2600.mp4?raw=1)<br>[atari2600 source](src/atari2600.js) | [<img src="previews/atari2600.gif" width="256" alt="Atari 2600 swimming">](downloads/Water-atari2600.mp4?raw=1) | [<img src="screenshots/atari2600/splash.png" width="256" height="186" alt="Atari 2600 splash">](screenshots/atari2600/) |
| **MSX1**<br>[ROM](downloads/Water-msx.rom?raw=1) · [Video](downloads/Water-msx.mp4?raw=1)<br>[msx source](src/msx.js) | [<img src="previews/msx.gif" width="256" alt="MSX1 swimming">](downloads/Water-msx.mp4?raw=1) | [<img src="screenshots/msx/splash.png" width="256"  alt="MSX1 splash">](screenshots/msx/) |
| **Atari 5200**<br>[ROM](downloads/Water-atari5200.a52?raw=1) · [Video](downloads/Water-atari5200.mp4?raw=1)<br>[atari5200 source](src/atari5200.js) | [<img src="previews/atari5200.gif" width="256" alt="Atari 5200 swimming">](downloads/Water-atari5200.mp4?raw=1) | [<img src="screenshots/atari5200/splash.png" width="256"  alt="Atari 5200 splash">](screenshots/atari5200/) |
| **Commodore 64**<br>[ROM](downloads/Water-c64.crt?raw=1) · [Video](downloads/Water-c64.mp4?raw=1)<br>[c64 source](src/c64.js) | [<img src="previews/c64.gif" width="256" alt="Commodore 64 swimming">](downloads/Water-c64.mp4?raw=1) | [<img src="screenshots/c64/splash.png" width="256"  alt="Commodore 64 splash">](screenshots/c64/) |
| **Game Boy**<br>[ROM](downloads/Water-gb.gb?raw=1) · [Video](downloads/Water-gb.mp4?raw=1)<br>[gb source](src/gb.js) | [<img src="previews/gb.gif" width="256" alt="Game Boy swimming">](downloads/Water-gb.mp4?raw=1) | [<img src="screenshots/gb/splash.png" width="256"  alt="Game Boy splash">](screenshots/gb/) |
| **Atari 7800**<br>[ROM](downloads/Water-atari7800.a78?raw=1) · [Video](downloads/Water-atari7800.mp4?raw=1)<br>[atari7800 source](src/atari7800.js) | [<img src="previews/atari7800.gif" width="256" alt="Atari 7800 swimming">](downloads/Water-atari7800.mp4?raw=1) | [<img src="screenshots/atari7800/splash.png" width="256"  alt="Atari 7800 splash">](screenshots/atari7800/) |
| **NES**<br>[ROM](downloads/Water-nes.nes?raw=1) · [Video](downloads/Water-nes.mp4?raw=1)<br>[nes source](src/nes.js) | [<img src="previews/nes.gif" width="256" alt="NES swimming">](downloads/Water-nes.mp4?raw=1) | [<img src="screenshots/nes/splash.png" width="256"  alt="NES splash">](screenshots/nes/) |
| **GameTank**<br>[ROM](downloads/Water-gametank.gtr?raw=1) · [Video](downloads/Water-gametank.mp4?raw=1)<br>[gametank source](src/gametank.js) | [<img src="previews/gametank.gif" width="256" alt="GameTank swimming">](downloads/Water-gametank.mp4?raw=1) | [<img src="screenshots/gametank/splash.png" width="256"  alt="GameTank splash">](screenshots/gametank/) |
| **Master System**<br>[ROM](downloads/Water-sms.sms?raw=1) · [Video](downloads/Water-sms.mp4?raw=1)<br>[sms source](src/sms.js) | [<img src="previews/sms.gif" width="256" alt="Master System swimming">](downloads/Water-sms.mp4?raw=1) | [<img src="screenshots/sms/splash.png" width="256"  alt="Master System splash">](screenshots/sms/) |
| **Game Gear**<br>[ROM](downloads/Water-gg.gg?raw=1) · [Video](downloads/Water-gg.mp4?raw=1)<br>[gg source](src/gg.js) | [<img src="previews/gg.gif" width="256" alt="Game Gear swimming">](downloads/Water-gg.mp4?raw=1) | [<img src="screenshots/gg/splash.png" width="256"  alt="Game Gear splash">](screenshots/gg/) |
| **MSX2**<br>[ROM](downloads/Water-msx2.rom?raw=1) · [Video](downloads/Water-msx2.mp4?raw=1)<br>[msx2 source](src/msx2.js) | [<img src="previews/msx2.gif" width="256" alt="MSX2 swimming">](downloads/Water-msx2.mp4?raw=1) | [<img src="screenshots/msx2/splash.png" width="256"  alt="MSX2 splash">](screenshots/msx2/) |
| **Game Boy Color**<br>[ROM](downloads/Water-gbc.gbc?raw=1) · [Video](downloads/Water-gbc.mp4?raw=1)<br>[gbc source](src/gbc.js) | [<img src="previews/gbc.gif" width="256" alt="Game Boy Color swimming">](downloads/Water-gbc.mp4?raw=1) | [<img src="screenshots/gbc/splash.png" width="256"  alt="Game Boy Color splash">](screenshots/gbc/) |
| **Atari Lynx**<br>[ROM](downloads/Water-lynx.lnx?raw=1) · [Video](downloads/Water-lynx.mp4?raw=1)<br>[lynx source](src/lynx.js) | [<img src="previews/lynx.gif" width="256" alt="Atari Lynx swimming">](downloads/Water-lynx.mp4?raw=1) | [<img src="screenshots/lynx/splash.png" width="256"  alt="Atari Lynx splash">](screenshots/lynx/) |
| **PC Engine**<br>[ROM](downloads/Water-pce.pce?raw=1) · [Video](downloads/Water-pce.mp4?raw=1)<br>[pce source](src/pce.js) | [<img src="previews/pce.gif" width="256" alt="PC Engine swimming">](downloads/Water-pce.mp4?raw=1) | [<img src="screenshots/pce/splash.png" width="256"  alt="PC Engine splash">](screenshots/pce/) |
| **Genesis**<br>[ROM](downloads/Water-genesis.bin?raw=1) · [Video](downloads/Water-genesis.mp4?raw=1)<br>[genesis source](src/genesis.js) | [<img src="previews/genesis.gif" width="256" alt="Genesis swimming">](downloads/Water-genesis.mp4?raw=1) | [<img src="screenshots/genesis/splash.png" width="256"  alt="Genesis splash">](screenshots/genesis/) |
| **Super NES**<br>[ROM](downloads/Water-snes.sfc?raw=1) · [Video](downloads/Water-snes.mp4?raw=1)<br>[snes source](src/snes.js) | [<img src="previews/snes.gif" width="256" alt="Super NES swimming">](downloads/Water-snes.mp4?raw=1) | [<img src="screenshots/snes/splash.png" width="256"  alt="Super NES splash">](screenshots/snes/) |
| **Amiga 500**<br>[Disk](downloads/Water-amiga.adf?raw=1) · [Video](downloads/Water-amiga.mp4?raw=1)<br>[amiga source](src/amiga.js) | [<img src="previews/amiga.gif" width="256" alt="Amiga 500 swimming">](downloads/Water-amiga.mp4?raw=1) | [<img src="screenshots/amiga/splash.png" width="256" height="128" alt="Amiga 500 splash">](screenshots/amiga/) |
| **Macintosh II · Mono**<br>[App](downloads/Water-mac.bin?raw=1) · [Video](downloads/Water-mac.mp4?raw=1)<br>[mac source](src/mac.js) | [<img src="previews/mac.gif" width="256" alt="Macintosh II · Mono swimming">](downloads/Water-mac.mp4?raw=1) | [<img src="screenshots/mac/splash.png" width="256"  alt="Macintosh II · Mono splash">](screenshots/mac/) |
| **Macintosh II · Color**<br>[App](downloads/Water-maccolor.bin?raw=1) · [Video](downloads/Water-maccolor.mp4?raw=1)<br>[maccolor source](src/maccolor.js) | [<img src="previews/maccolor.gif" width="256" alt="Macintosh II · Color swimming">](downloads/Water-maccolor.mp4?raw=1) | [<img src="screenshots/maccolor/splash.png" width="256"  alt="Macintosh II · Color splash">](screenshots/maccolor/) |
| **Game Boy Advance**<br>[ROM](downloads/Water-gba.gba?raw=1) · [Video](downloads/Water-gba.mp4?raw=1)<br>[gba source](src/gba.js) | [<img src="previews/gba.gif" width="256" alt="Game Boy Advance swimming">](downloads/Water-gba.mp4?raw=1) | [<img src="screenshots/gba/splash.png" width="256"  alt="Game Boy Advance splash">](screenshots/gba/) |

All builds were tested in romdev emulators. Physical hardware and flash cartridges remain untested. The two Macintosh builds use romdev’s Macintosh preview plugin and require its loader. The Amiga download is a floppy image. The MP4s for Amiga and Atari 2600 account for their display proportions.

### How the ports differ

- The [Atari 2600](src/atari2600.asm) uses the TIA playfield and player graphics. Its splash is a small wake around the fox. Replace older copies with the 128 KiB image. RetroDECK Stella detects 3F automatically. Use romdevtools 0.174.1 or later for playback. The [5200](src/atari5200.s) and [7800](src/atari7800.s) can show much wider rings.
- [Game Boy](src/gb.js), [Game Gear](src/gg.js) and [MSX](src/msx.js) share a [tile generator](src/water-tiles.js). Each version has its own limits on color, tile storage and how much it can update between frames.
- The [Master System](src/sms-ocean.js) flips 122 ripple patterns horizontally and vertically to draw curves around the fox. Two palettes shade the near and far sides differently. The large splash lasts 32 updates, just over a second.
- The [SNES](src/snes.asm) streams one quadrant of the ripple and mirrors it to draw the other three. Hardware color blending lets the ocean show through 63 expanding wave shapes at about 60 updates per second.
- The [Genesis](src/genesis.c) keeps 660 tile patterns resident and streams 150 more across two refreshes. The ocean cycles through 48 phases at about 30 updates per second. The ripple changes size with distance from the camera.
- The [color Macintosh](src/maccolor.js) shares its ocean lighting with the GBA. Compare the same scene on the [monochrome Mac](src/mac.js).

## Build with romdev

Use Node.js 24 or newer. To explore romdev independently, run `npx romdevtools`. To reproduce these builds, clone this repository and run the following commands from its root.

```sh
npm install
npm run build -- nes
npm run gallery -- nes
npm test
```

- The build command writes the generated project to `build/nes/` and the playable image to `downloads/Water-nes.nes`. Edit the files in [src](src/) to make persistent changes.
- The gallery command runs a swim and dive sequence in romdev, saves the screenshots and records the video. Install FFmpeg for GIF conversion and display sizing. Pass several IDs to capture a selection, or omit the IDs to regenerate everything.
- Use any ID from [systems.json](systems.json). Running `npm run build` builds every target. Running `npm test` rebuilds all 20 targets and compares each file byte for byte against its download. Some platforms require romdev plugins on first use.

The scripts use romdev in process by default. To reuse a running server on the same filesystem, set `ROMDEV_URL=http://127.0.0.1:7331`. To work from a romdev checkout, set `ROMDEVTOOLS_DIR` to the absolute path of its `packages/romdevtools` directory.

[MIT license](LICENSE)
