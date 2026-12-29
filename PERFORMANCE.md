# Performance notes

Measured on 29 December 2026 on an M1 Max with Chrome 159, against commit 0d51e6b. Old and new builds took turns, and the numbers are medians. The picture and the battle are the same: `tests/golden.ts` finds no visible difference.

| | Before | After |
|---|---|---|
| Ready to play, fast connection | 2.2 s | **1.1 s** |
| Very first visit, no shaders cached | 7.0 s | **5.0 s** |
| Ready to play, 1.6 Mbps | 8.3 s | **5.9 s** |
| Ready to play, 10 Mbps, page thread slowed 4x | 9.2 s | **2.8 s** |
| Longest step at the start of a round | 60 ms | **7 ms** |
| Battle frame including the graphics card | 18.4 ms | **17.0 ms** |
| Triangles in a busy frame | 7.4 million | **6.7 million** |
| Scripts and pictures before play, computer | about 1,140 KB | **about 910 KB** |

Chrome's slowdown does not reach Web Workers, so a real slow computer gains less than the fourth row says.

## Why not 100 times

The graphics card takes most of a frame. The whole simulation takes about 1 ms, so even a free one would save about 5%. WebAssembly made the particle step up to six times faster, but that step takes a few hundredths of a millisecond, and copying the data in and out cost more than it saved. Drawing from a worker did not start faster either (2.5 s against 2.4 s). WebGPU would mean rewriting every custom shader.

## Tried and left out

- **WebAssembly and SIMD** for particles and crowds: no gain after copying.
- **The whole game in a worker** on an OffscreenCanvas: no faster, and Safari before 16.4 cannot do it.
- **AVIF pictures**: smaller than WebP, but they need a second set of files and a way to choose.
- **Coarser models far away**: the largest saving on the graphics card, but it changes the picture.
- **Drawing the weapon first** to hide what is behind it: a few percent, at the price of overriding a WebGL function.
- **Preloaded fonts, Early Hints, compression rules**: nothing measurable, or a later first picture.
- **Range coding for the body mesh**: 5 to 9 KB smaller, but slower to unpack than it saves.

## Good to know

- `tests/replay.ts` can part at about 201 seconds even when a build is compared with itself.
- Never use a three.js object as a prototype (`Object.create(mesh)`). It doubled the time to prepare a frame.
- Shadows must not be redrawn during the mirror pass of the pools. It hides the ground, stones and grass, so their shadows went missing, and blinked whenever late frames reused the mirror every other time.

## Checked in

Chrome 159, Chrome 99 (March 2022), WebKit 27.2 and Firefox 162, also with workers blocked in WebKit. Firefox before 104 and Safari before 15.4 were only imitated, by removing the functions they lack.
