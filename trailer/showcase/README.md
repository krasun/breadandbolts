# Bread and Bolts · The road home

A film of 45.4 seconds, approved on 31 December 2026. It opens over the farm in Tuscany with Home lit on a faint map, goes back to the caravan and follows the road through the village, the strait and the arena to the gate of the farm, where a bolt strikes the post. It is the game's trailer: the finished film is [trailer-landscape.mp4](../trailer-landscape.mp4), and the site shows a 1080p copy under 25 MB, `src/share/trailer-landscape.mp4`, at the address `/trailer.mp4`. After a new final film, replace both. The first trailer is now the [preview](../README.md).

```sh
node trailer/showcase/direct.ts          # a small copy for review, 640 × 360 at 30 fps
node trailer/showcase/direct.ts --final  # the film, 2560 × 1440 at 60 fps, about 100 MB
node trailer/showcase/direct.ts --portrait          # the same film upright, 360 × 640 at 30 fps
node trailer/showcase/direct.ts --portrait --final  # upright, 1440 × 2560 at 60 fps
```

They write `showcase-v6.mp4` and `Bread-and-Bolts-The-Road-Home.mp4` to `trailer/out/`. The final film draws the game at 3840 × 2160 with four samples per pixel, an 8192-pixel shadow map and full-resolution reflections, then scales it down. Its frames take about 7 GB in `trailer/out/showcase-final/` and can be deleted afterwards. Both need Chrome, ffmpeg and the music, `trailer/out/The Lyre's Last Note.m4a`, which is not in git.

Name places (`home`, `caravan`, `mountain-gates`, `ship`, `arena`), `map` or `mix` to redo only those parts. `intro` redoes only the map over the first shot, which needs no place but `home`. After filming a place again, redo `map` and `mix`.

## Portrait

`--portrait` makes the film for YouTube Shorts and writes files that end in `-portrait`. The finished one is [trailer-portrait.mp4](../trailer-portrait.mp4). It is not on the site. The battles, cuts, music and sound are the same. Only the framing differs: `tall` in `cut.ts` holds the upright cameras, the arbalest is drawn smaller so that the whole bow is seen, the interface keeps clear of the title and buttons of Shorts, and the maps show only the part with the road.

## How it is staged

* Every camera stands on a tripod, except for one slow pull back over the farm, a small drift to the left at the entrance and one pass on an eagle's back over the arena. Only the chariot is followed, by the player's own aim. The arbalest is already aimed when its shot begins, never drops and is never reloaded on screen.
* Each place is one continuous battle seen by several cameras. The film cuts from the arbalest to the hit at the instant it lands.
* The interface shows whenever the player looks down the arbalest. The tripod shots are clean.
* The arena has two different shots: a raider who charges the player, then the commander on his moving chariot. He draws his bow at the player, who shoots first, and the film goes straight to the map.
* The game's dot and muted ring stay on the target. The circle that predicts the landing point is hidden. In the film only, the bolt is steered to whatever is under the dot.
* In the desert two raiders fall in one steady take from the tower. At sea one archer is shot on his boat and one fire ship, far from it, blows up. That is the only explosion.
* A faint map with Home lit lies over the first shot. The next map moves in a little on the caravan, where the journey starts. As in the game's menu, every place already won is gold.
* The boats keep a straight course and one speed. The game's pause and slow motion on a hit are off at sea, where they make the boats jerk.
* The opening is quiet. The film ends on one still frame that holds the house, the gatepost and the bolt that strikes it.
* The music starts after a second of cicadas. The singing is slowed by a seventh and the drums enter at 14.97 seconds and fall on a 0.2-second grid. Four bars repeat twice, so the last drum lands as the road reaches Home. The first raider in the desert falls just before the drums and the second on them. The fire ship, the arena shots and most cuts sit on it.
* Two recordings from the first trailer, in `trailer/sound`, are heard once each: “Raiders are coming” in the desert, just before the first shot, and “Hold the line!” from the air over the arena. The music and the battle step back a little under them. Swords are about 9 dB quieter than in the game, because many clash at once.
* `node trailer/showcase/direct.ts --final sound` records only the sound again and puts it under the finished picture in `trailer/out/`, in a few minutes. Add `mix` to skip the recording and only mix again.

## Files

`cut.ts` holds the shot list on the grid of the drums, `stages.ts` the battles and `direct.ts` films, draws the maps and mixes. `map.ts` animates the menu's map and `shots.ts` records the game's own sounds. `scout.ts` photographs a place from any position to find a frame. `render.ts`, `master.ts`, `walk.ts`, `score.ts` and `timeline.ts` made earlier cuts that were dropped.
