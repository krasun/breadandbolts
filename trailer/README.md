# The preview

This folder makes the first trailer, which the site now calls the preview. The current trailer, [trailer-landscape.mp4](trailer-landscape.mp4), is described in [showcase](showcase/README.md).

This is the approved scenario: 30 seconds, and since 29 December 2026 the last seconds of a round before the title, 33.5 in all. Keep its shots, order, timing, eagle and music when making the trailer again. Change only what is asked for.

```sh
node trailer/make.ts --draft     # small pictures of every shot, about a minute
node trailer/make.ts             # full trailer with the current game, a few minutes
```

Results go to `trailer/out/`: `trailer.mp4` (full quality) and `trailer-web.mp4` (under the site's 25 MB limit). Nothing is replaced or published by itself. To publish, copy `trailer-web.mp4` to `src/share/preview.mp4`, then push to `main`. The run needs Chrome, ffmpeg, a Mac video encoder, and Python 3 with numpy.

The approved video and the game build it was filmed with were deleted on 31 December 2026. `--approved`, mentioned below, filmed with that build and works only if it is put back as `trailer/approved/game.html`. The published preview is `src/share/preview.mp4`.

## The link preview

```sh
node trailer/clip.ts             # og.mp4, og.jpg and og.gif in trailer/out/, about a minute
```

`og.mp4` is four seconds of shooting from the ledge with the whole interface: three bolts, three oil jars. `og.jpg` is its exact first frame, so a page can show the picture and play the video on hover without a jump. The end leads back into the start, so it can loop. `og.gif` is the same loop, smaller and silent. The shot is `clip` in `page/shots.ts` and is not part of the film. To publish, copy all three files to `src/share/` together, then push to `main`.

## The changelog video

```sh
node trailer/posts.ts            # posts.mp4, posts-web.mp4 and posts.jpg in trailer/out/, about two minutes
```

Eleven seconds in one take: three bolts from the ledge, a click on Mine entrance in tower view, and three bolts from the mine. Three find oil jars and three find raiders, and an onager stone brings a tower down. The game decides every hit: a jar hangs on its thrower's back, so he turns aside before the bolt meant for it. The shot is `posts` in `page/shots.ts` and is not part of the film. The lighter `posts-web.mp4` and its picture are kept in [changelog](../changelog/README.md).

## The opening

The film opens with 23 seconds, 85 steps of the music, on the first view of the game. The menu's map as it was when the film was approved (`trailer/way-home.svg`, a copy from before the sea turned blue) lies over it without the menu. An old legionary says slowly:

> After all these years of war… we are finally going home. There's a caravan ahead. Food… at last. But raiders are coming. A few more battles… and we'll see our families again.

A line marches in from the eastern border and becomes the red point where he stands. The dashed road home is drawn, and after "There's a caravan ahead" the map slowly fades away while he keeps talking over the game. Captions sit a little above the bottom, and each letter turns gold as it is spoken. Then the scenario below runs unchanged. `--approved` leaves the opening out.

`page/shots.ts` films the view (`map`), `page/map.ts` moves the map and the captions, and `map.ts` puts them together. `sound/story.json` holds the start and end of every spoken word, which drive the pictures and captions. `sound/story.f32` is the voice: Codex's Sound tool, voice `voice_vc_e73ffe29789c_fc31b6b44b834637a25a355e3dfd4259`, the same as the shouts, asked to sound like a gentle old soldier telling his grandchildren a story, then slowed to 94% and warmed a little. Rougher, growling versions were rejected as too brutal. This recording is approved: keep `story.f32` and `story.json` as they are.

## Scenario

One step is 0.26772 seconds, the pulse of the music. Cuts sit on steps.

| Steps | Shot | What happens |
|---|---|---|
| 0–6 | `pot` | Opens on the bright view from the ledge, never on black. First person, a hanging pot is shot. Practice icon. |
| 6–12 | `board` | First person at the training board. Bullseye icon and pennant. |
| 12–29 | `ride` | Flight seen only from the eagle's back, over the arriving army. The music goes quiet. |
| 29–33 | `army` | The army and its ram come through the arches. |
| 33–42 | `towers` | Tower view: two towers are built, then "Shoot from here". |
| 42–48 | `towerpov` | The drums drop at step 42. First shot from the tower, banner "II. Both sides". |
| 48–54 | `fphead` | Headshot. |
| 54–58 | `pov` | Aim and shoot from the ledge. |
| 58–72 | `slow` | The game's slow-motion bolt camera. The bolt lands on step 64. |
| 72–77 | `smash` | A stone hits a tower, which explodes and collapses. |
| 77–83 | `fpjar` | An oil jar is shot, banner "III. Oil and flame". Oil icon. |
| 83–86 | `jars` | Two more explosions among the raiders. |
| 86–95 | `fpshield` | A shield breaks, a full reload, and the next bolt kills. |
| 95–97.5 | `brawl` | One short sword fight at the wagons. |
| 97.5–101.5 | `fpvask` | The enemy chief falls, banner "V. Tacfarinas". Streak of 7. |
| 101.5–117 | `last` | The last seconds, from the ledge with the whole interface. The clock runs from 0:04 to 0:00, raiders swarm the wagons and the caravan's ring is red. The last bolt kills one, more keep coming, and there is no time for another. At 0:00 the view opens up and the game's own banner says "The caravan is safe". |
| 117–125 | `end` | The battlefield and the game's name, on the last hits of the music. |

### The last seconds

They show the rush of being overwhelmed and just scraping through, only with the picture and the music: no voice and no quote. The shot replaced `breach`, where the caravan exploded, since it cannot blow up and then be safe. `--approved` still films `breach` and its 30 seconds.

- The clock, the end of the round and the banner are the game's own. `make.ts` checks the banner and the 0:00. A second here lasts 3.5 steps, 6% less than a real one, so the clock changes on the pulse at steps 103, 106.5, 110 and 113.5. The clock is drawn larger in this shot and jumps at each change.
- The shot is 13 steps longer than `breach`. `mix.py` plays steps 88.5–101.5 of the music again, where the drums fall the same way, so the pulse never breaks. A heartbeat of drums from `effects.ts` quickens to the end. The music holds its breath for half a step, then lands on 0:00.

## Rules that made it work

- Show the whole interface in every shooting shot, with its icons, streak, health bars and banners. The game is filmed at 1280x720 and 1.5 pixel density, so the interface reads well on a phone, and hit icons are enlarged. Movement-key hints are hidden.
- Keep the camera away from people. The slow-motion fall is the closest view.
- Lots of first-person shooting, little sword fighting, and the eagle only from its back.
- Music leads, effects and shouts sit under it, and there is almost no wind.
- Nothing may pass through anything: a bolt stays in the body it hits, a stone breaks on the tower's edge, feet stay on the deck, and a health bar drops only when the bolt lands. Check these frame by frame after every new recording.
- The crews hold their fire in shooting shots, so each hit belongs to the player. `make.ts` checks every icon and stops if a change in the game breaks one.

## Files

`page/shots.ts` has the shots. The eagle is the game's own, from `src/eagle.ts` in its finest detail; `page/eagle.ts` here holds the old one, used only with `--approved`. The scripts in `page/` run in the browser, and `script.ts` takes their types out first. `page/synth.ts` is this trailer's own copy of the sound generator. The other files: `mix.py` the music cut and shouts, `effects.ts` the game sounds, `title.ts` the closing title, `game.ts` the private game build and `render.ts` the frame-by-frame capture. The random numbers are seeded, so the same game gives the same film. `sound/` keeps this trailer's own voices. The music is the game's track, `src/epic-middle-eastern-percussion.m4a`, which `npm run music` downloads. If the game ever gets other music, keep this file for the trailer, because its cuts follow this track.
