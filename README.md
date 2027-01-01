# Bread and Bolts

After years of battle on the borders of the Roman world, you are on the road home from the East, back to your family.

Deep in the desert, your group finds a salt caravan stuck below a broken aqueduct.

It is your only hope of food and rest. But raiders are coming.

You have your fellow legionaries, one arbalest and 100 bolts. Hold out until the raiders give up.

From a ledge above the wagons, you can see scouts coming through the arches. Behind them come shield bearers, siege crews and finally Tacfarinas, the bronze-armored chief. Keep the wagons intact until dawn so the caravan can take the salt road again.

[![Shooting an arbalest from the ledge as an oil jar bursts among the raiders](src/share/og.gif)](https://breadandbolts.dmytrokrasun.com/)

**[Play it in your browser](https://breadandbolts.dmytrokrasun.com/)** · [Watch the trailer](https://breadandbolts.dmytrokrasun.com/trailer.mp4) · [Short preview](https://breadandbolts.dmytrokrasun.com/preview.mp4) · [What's new](changelog/README.md) · [Ideas](ideas.md)

## Contents

- [Play](#play)
- [How to play](#how-to-play)
- [Your team](#your-team)
- [The attack](#the-attack)
- [Combat rules](#combat-rules)
- [Look and sound](#look-and-sound)
- [Development](#development)
- [Arena](#arena)
- [Home, a prototype](#home-a-prototype)
- [Built with AI](#built-with-ai)
- [License](#license)

## Play

Play online at [breadandbolts.dmytrokrasun.com](https://breadandbolts.dmytrokrasun.com/), or offline: `npm run build` makes `bread-and-bolts.html`, a single file that opens in a desktop or mobile browser with WebGL 2. It also runs, with lighter graphics, where the graphics card is turned off.

To hold out with your team in the unfinished amphitheatre at Pula, [play Arena](https://breadandbolts.dmytrokrasun.com/arena) or [read its rules](#arena).

## How to play

In the desert you command the towers and shoot the arbalest yourself. Both jobs run on the same clock. A round lasts five minutes. **The caravan must survive.** Losing it is the only way to lose the round. If you fall, you return to the fight after a short wait. Killing Tacfarinas earns you a kill, but the fight continues until dawn.

### Controls

| Input | Action |
| --- | --- |
| Mouse | Aim or select in tower view |
| Click, E or Enter | Shoot in archer view |
| F or right-click | Turn Focus on or off in archer view |
| F in tower view | Zoom the map |
| Click a marker after falling | Return to the ledge, the mine entrance or that tower |
| Click a marker with an arrow | Go to a post out of view, in the direction of the arrow |
| Click Ledge in tower view | Return to your opening position on the ledge |
| Click Mine entrance in tower view | Shoot from the mound by the salt mine |
| Tab | Switch between archer and tower views |
| WASD or arrow keys | Move in archer view, pan in tower view |
| Shift, Space | Sprint, jump |
| C, Z | Crouch, sit behind cover (both steady your aim) |
| M | Mute or unmute all sound |
| Esc | Open the menu to adjust sensitivity, volume, music or graphics, resume |

After resuming, the browser may keep the mouse pointer until you click. That first click only takes the pointer back and costs no bolt. The game holds the pointer only for aiming: if the browser hands it over late, when you are already in the tower view or the menu, the game lets go of it at once. If the window loses focus while the game loads, the round waits in the menu. Browser shortcuts with Ctrl, Alt or Cmd never move you.

### The opening

Arena opens directly on the sand. Its opening key hints clear after nine seconds. Home opens on the road to your farm. In the other locations, a new player starts close to the wagons, the houses or the people on the ship. The loading screen is already part of it. It shows the first frame of the opening between black bars, with your mission in words and the progress in the lower bar, and the picture sharpens until the game takes over in the same spot. The camera then draws back to your place in about three seconds, the words go, and the arbalest comes up from below. The time you had to read while loading counts, so the camera waits between 1.3 and 3.4 seconds. The clock already runs. Any key or click skips the opening.

After two rounds reach the first wave at a place, its opening and practice stay away. The loading picture is then the view from your place, and the round starts there with the first wave's banner. With reduced motion the camera never moves: newcomers start at their place too, and only the words appear. See [mission.ts](src/game/mission.ts). The pictures are in `src/shots`, one close and one from the ledge for each place. Take them again with `node tests/shoot.ts PLACE DIR ledge:play:start open:play:opening` whenever the look of a place changes.

### Practice

Start by practicing on the targets and watching the arches for scouts. Targets you have not hit stay up for the whole round, and only your own bolts can hit them.

Caravan, Village and Ship each give you 45 seconds of practice until you reach wave I twice there. After that, the first wave opens the round. In the Caravan the scouts stay away and the first raiders are already at the aqueduct. You still have the full five minutes, with the waves spread out to fill them. The targets and the training board are still there. The browser keeps a separate count for each place in localStorage. A gold place from an older save counts as one round there. Clearing the site's data brings practice back.

A training board also hangs at the back of your camp, about 28 metres behind your starting position, so turn around to use it. It has three painted aims, large, medium and small. A hit swings the board on its ropes, the struck aim rebounds, and the bolt quivers in the wood. A bullseye also rings, throws gold sparks and raises a small pennant above that aim. You get every bolt that hits the board back, still with the usual reload, and those hits do not change your accuracy or streak. A bolt that misses the board is spent and counts as a miss. The board stays up all round, but the raiders do not wait while you practice.

### Shooting and reloading

Aim above distant enemies to allow for bolt drop. You have 100 bolts for the whole round and each reload takes 1.8 seconds: you hook a goat's-foot lever on the string, haul it back until the limbs bend and the nut catches, hang the lever on your belt and drop a fresh bolt from your quiver into the groove.

A shield stops one bolt and shatters, leaving its bearer unhurt but exposed, so the next bolt hits the person. Bolts from tower crews break shields the same way. A bolt that misses its raider can still hit a friendly guard or the caravan behind him. Your own bolts damage the wagons, so hold fire when a raider stands in front of them.

### Stance and Focus

Your stance sets your accuracy. The landing circle predicts a shot through the centre of the sight. Individual bolts can stray left, right, up or down within the spread, with the same accuracy in every direction you face. Standing still is fairly precise, crouching halves the spread, and sitting is the most precise at a fifth of it. The bonus builds as you settle into the stance. Move right up to the low ledge wall to shoot over it while seated; from farther back, the wall blocks low shots. Moving in any stance, even slowly or in Focus, makes shots go wide, sprinting is worse, and shots fired mid-jump go widest.

Focus cuts the resting spread to a quarter, so sitting still helps while zoomed in. Focus stays on until you turn it off, including through reloads, tower view and bolt cameras. Neither F nor a right-click changes it during a bolt camera. Focus has no stamina limit.

### Bolt camera

A bolt camera replays body-shot kills. Headshots never get it. It starts only after the bolt has hit, so it never shows a miss. Black bars close in and the HUD hides. The world freezes while the bolt flies its real path again in slow motion and slows further over the last stretch. Its trail follows right behind it and reaches the body only when the bolt does. On impact, debris bursts and the bolt stays lodged where it hit. The camera circles the body as time slowly speeds back up, so you see it crumple and land with the bolt still in it. It can replay a body shot past 32 metres every 15 seconds. Shoot again to skip it.

Headshots and your other kills briefly slow time from the archer view instead, longer for headshots. Turning on reduced motion disables the camera and keeps the slowdown. Headshots throw sparks and crest hair, and falling bodies go down the way they were hit without spinning, kick up dust and grit, skid and drop their weapons.

### Aiming marks

The dot marks where you aim, with a faint circle around it. The brighter circle marks the predicted impact and shows its distance. On longer shots, a small tick between the dot and the circle shows where the bolt will be halfway through its flight. As you aim higher over flat ground, the tick rises above the terrain while the circle marks the farther landing spot. If the bolt hits nothing within seven seconds or lands outside your view, both the tick and the landing circle disappear. Both circles show the current spread: they tighten as you crouch or sit and widen as you move or jump. The circles glide between sizes instead of snapping, and fade as they widen, so a jump or a sprint does not fill the view with a bright ring. The shot itself uses the real spread at once, so after a landing the circles take a moment to catch up. They are drawn at about twice the real spread so that changes of stance are easy to see, and the landing circle hides while you reload.

### Towers and orders

The round opens with two old watchtowers on the front foundations, each manned by two arbalesters. In tower view, select a free foundation to compare health, crew, the time between each soldier's shots and the body hits it takes to kill a regular raider. Each heart is 50 health, so an arbalest tower has two and an archer tower three. Below them are the wait between builds and the wait to rebuild a fallen tower. While you have to wait, the choices turn grey and a countdown takes the place of those two lines. Hover over either tower to see its range on the ground and click once to build. On a touch screen, the first tap on a tower shows its range and the next one builds it. The arbalest is chosen to begin with, so one tap builds it. You can build one tower during the opening practice. After that a free foundation shows a countdown until building opens fully with the first wave, and from then on each new tower must wait seven seconds after the last one. Every tower comes with its own crew: two arbalesters or three archers. They run over from the hooded wagon and climb the ladder, which takes about 7 to 12 seconds. If the tower falls first, they go back. Select a tower and choose Shoot from here to take a shooting position, or click an enemy or patch of ground to direct its fire. To leave a tower, press Tab, then click the Ledge marker at the bottom of the tower view to return to your opening position above the wagons, click Mine entrance, or pick another tower. Pressing Tab again puts you back exactly where you were, on the same tower with the same aim and stance, even if you built something in between. You never leave your post while in tower view, so you can still be hit there, and you go down with your tower if it falls. A crewman shoots from your spot until you return. From there you can reach distant siege crews. Building is free. There are no coins or purchases.

The two towers do different jobs. The arbalest tower is tall: you and its arbalesters see far from it, but onagers aim at it first and it falls sooner. The archer tower is low, walled in with logs and has no roof. It takes half as much damage again, and its three archers each shoot half as often again as an arbalester, but their arrows do less and reach only 40 metres. You shoot your own arbalest from either.

Left to themselves, crews shoot at the nearest raider in range. An onager's operators come first, unless a raider is within 25 metres of the tower. A target or a piece of ground you pick always comes before both.

On the minimap each raider is a red dot. A siege engine with people at work on it has its own icon in place of its crew's dots, and an onager's shows its throwing arm.

I'm considering [letting you place a tower, arrange the guards and choose your post before the battle](ideas.md#before-the-first-shot).

### The mine entrance

In tower view, a post's marker stands on the post while it is in view. When it is not, the marker waits at the edge of the screen on that side, with an arrow on its rim that points to the post. Markers keep clear of each other, of tower markers and of the buttons.

A low mound of sand near the entrance of the salt mine, on the west side of the field, is a second post that nothing can destroy. A few salt blocks, stacked in a hurry and none of them straight, shield its brow, more of them lie round its foot, and plank steps lead up the back. Click its Mine entrance marker in tower view, or after falling, to fight from there. It is much closer than the ledge: about 28 metres from the wagons and 95 from the ballista. In return you stand low, so towers, ruins and a palm hide part of the field, and raiders hit you more often. Sit behind the blocks to stop more than half of the shots coming straight at you. You can move about on top but not step off the mound. When it is out of view, its marker waits at the edge of the screen.

### Falling and returning

When you fall, the colours drain, black closes in from the edges of the screen, and the camera pulls back to show your body while a large number counts down from five. Then the map opens with a marker on the ledge, at the mine entrance and on each finished tower. Click or tap one to fight from there with full health. You can take as long as you like, but the battle never waits: the clock runs, raiders keep coming, and the wagons can still be lost. You keep your kills and remaining bolts, but your streak ends. You cannot build or give orders until you return. If dawn comes while you are down, the caravan is still safe and you win.

### On a phone

Drag the scene to aim and tap Shoot to fire. Keep your thumb on Shoot and drag to aim with it as well. In Focus, the aim moves slower while it is over a raider. A slow drag aims finely and a quick one turns farther. Move with your left thumb and push farther to sprint: the stick centres itself wherever the thumb lands in the lower left corner. Jump and Cover are round buttons on an arc around Shoot, one short thumb move apart, with your remaining bolts below Shoot. Focus toggles zoom. In portrait it joins that arc, so one thumb reaches everything. In landscape it sits beside the stick for your left thumb, so the right one can keep aiming and shooting. In the tower view it takes the place of Shoot. Cover cycles through crouching, sitting and standing and shows your current stance. Jump also stands you up from cover. Tap Towers, halfway down the left edge or beside Menu on the lowest screens, to switch views, use the stick to pan, and tap foundations or targets to issue orders. Short notices, such as a standard-bearer by the aqueduct, a burning tower or your own bolt in the wagons, appear one at a time above the aim. On every device they stay for five seconds. A pen works like a finger. Menu, at the top left, pauses the game, and the speaker button below it mutes the sound. Towers, the speaker, Cover, Jump, Focus and Shoot respond the moment your finger lands, even while your other thumb holds the stick. Pinching or double tapping never zooms the page, on the menu or in play. The scene fills the screen to its edges, while the controls stay clear of the notch and home indicator. Landscape gives a wider view. The arbalest is drawn smaller than on a computer, at just over half size in portrait and about three quarters in landscape, so it covers less of the field. The landing circle is dashed and fainter until it is on a target. The screen stays on during a round, where the browser allows it. On Android your first tap also fills the screen and turns it sideways, and shots, hits and wounds can be felt as short vibrations. The menu has a switch for each, and swiping out of full screen keeps it off for that visit. The semi-transparent minimap, with its worn, faded edges, hides on short screens to leave room for your thumbs. It marks towers, free foundations, raiders and the caravan, without drawing tower ranges. On a phone its paper is denser and less worn, the markers for people are larger, and raiders beyond the map wait at its edge.

### Opening hints

On a computer, the round opens with the movement keys, WASD and the arrows, drawn as keycaps on either side of the aim at the centre of the screen. They disappear with your first step, or when the first wave begins. There are also three labels in the middle of the bottom edge: F for Focus, Z to sit and Space to jump. Press one of those keys, or click a label while the mouse pointer is free, to make that move and dim its label. Right-clicking for Focus dims that label too. Once all three have been used they disappear together, or on their own when the first wave begins. Clicking a label leaves the pointer free for the others until the last one is used. Once you have played through to the first wave, the browser remembers it, and later rounds and visits open without the keycaps and labels. The keys still work. Clearing the site's data brings the hints back.

The first incoming shot on course to hit you briefly shows **C** to crouch and **Z** to sit behind cover. On a phone the Cover button lights up. Once you crouch or sit, the browser remembers and retires this hint across all places.

Twelve seconds into the round, or at once in a round without practice, a prompt above them suggests a tower: Tab on a computer, the Towers button on a phone. In tower view it asks you to pick a free foundation. It leaves when you build, or when the second wave begins, and never returns once you have built a tower in that browser. Phones show their own buttons instead.

### Menu and settings

The menu tells the opening story, which the end screen replaces with the result. Beside the story, a faded map of the Roman world shows the way from the Caravan in the eastern desert through the Village in the mountains, the Ship in the strait and the Arena on the Adriatic to Home in Tuscany.

Your current place has a bright red dot or, at Home, a bright red roof. Hover over another place to highlight it. Click it or press Enter or Space while it has keyboard focus. To go home, select the farmhouse at the end of the road and answer **Yes** to **Go home?** This starts [The Last Duel](#home-a-prototype). Every change of place starts a new round. No, Esc or a click elsewhere keeps your round. After Yes, Esc does nothing more, so the round stays paused until the other place opens.

A dashed road with four arrows passes through the middle of four equal circles and ends at the unlabeled farmhouse among cypresses and rolling fields. The dashes stop eight map units short of each rim and the farmhouse roof. The map stretches central Italy slightly to leave space between the farm and Rome, marked by a faint temple and italic lettering farther down and to the left. Rome is only a landmark. The sea is a muted blue, so it cannot be taken for ground, and it fades softly into the land. The empire's borders are soft and drawn wider in the East than they really were. The outer parts of the map fade gradually into the dark side of the menu and the scene. The map appears in windows at least 1280 pixels wide and 560 high, so phones and the end screen go without it.

A place you have won turns gold on the map, dot and name. In the Caravan, Village, Ship and Arena that takes a full five-minute round, and at Home it takes winning the duel. The place you are playing keeps its red dot, so only its name turns gold. Home has no name, so its farmhouse, trees and fields turn gold around the red roof. A later defeat changes nothing. The browser remembers finished places in localStorage, so clearing the site's data clears them too. Wins from before this was added are not counted.

A win takes you on along the road: from the Caravan to the Village, the Ship, the Arena and Home. The result stays for ten seconds, counted down on the button that names the next place, and then the game goes there by itself. Press the button to go at once. **Play again**, any setting or Esc stops the count, and the button stays. The count also waits while the tab is hidden. When the Caravan or the Village is lost, black bars close in and the camera cuts to the wagons or the village. "Caravan lost" or "Nobody is left" appears under them, with the last blow and a counter on a line below, while the camera draws back and up and the battle plays on at a third of its speed. After under three seconds the menu opens. With reduced motion the camera holds still. A defeat names the last blow, suggests a counter and offers **Try again**. Home is the end of the road.

The battle results show kills and damage for you and each group of allies. A regular raider has 100 health on this scale. Each hit earns only the health it took, and the last hit earns the kill. The duel at Home keeps its own results.

The menu also shows sensitivity, volume, music and graphics, with the Music checkbox beside the volume. The speaker button beside the volume slider mutes all sound, and a second click brings back the previous volume, also after you drag the slider all the way down. M and the speaker button under Menu on the game screen do the same during play. The Music checkbox turns off only the soundtrack and leaves the effects. The browser remembers volume, mute and music for later visits, and on a phone also sensitivity, full screen and vibration. Everything the game remembers stays in the browser's localStorage. It uses no cookies and sends none of these settings anywhere. The menu does not list the keys on a computer; on a phone it keeps a short description of the touch controls.

## Your team

### Roster

The roster runs along the top left and starts with ten defenders. You are Lucius Aemilius, the arbalester on the ledge. The other nine are named Roman friends of yours: Gaius Valerius, Marcus Junius, Fabia Prisca, Annia Marcella and Publius Decius guard the wagons, and Aulus Caecilius, Vibia Paulla, Gnaeus Domitius and Laelia Severa crew the first two towers.

Each defender is a single face circle with a slightly different backdrop colour. The borders of all the circles are slightly blurred. Hover a circle to see the name and post. A muted green ring around each soldier's circle shows his health and empties clockwise as he is hurt. Your circle has a yellow backdrop, full colour and a cream ring that shows your own health. It turns grey while you are down. The caravan has its own circle at the left end of the row, and everyone else sits to its right, all at the same even spacing. It is one and a half times as large, with a photorealistic AI-generated picture of a hooded salt wagon and its ox. Its turquoise ring shows the caravan's health and turns red below 35%.

When you, a soldier or the caravan is hit, that circle flushes red from the rim inward and fades, like the red effect on your screen when you are hit. Harder hits flush stronger, and a steady drain holds the circle red. The Tab (Towers) and Esc (Menu) buttons are small and muted, stacked in one column well below the roster, lined up with the caravan's circle. They brighten when you hover over them. The opening Focus hint appears at the bottom centre. On phones they sit on faint dark plates large enough for a thumb: Menu and the speaker stay below the roster, and Towers moves halfway down the left edge. The AI soldiers' circles are slightly muted. A soldier who dies flashes red once more, then leaves the roster for good.

When you build a tower, its two arbalesters or three archers join the roster with their own names, faces and circles. Beyond ten soldiers the circles continue on a second row, and the buttons below move down. If a tower falls, its crew dies with it and their circles go too. Replacement wagon guards fight without a name or a circle.

### Human teammates

Yellow is yours alone: a human teammate's icon has a blue backdrop and ring with only a faint glow. Their soldier carries a faint blue light in the field, shows a health bar in the same blue when you aim at or hover over them, turns the landing circle that blue when your shot would hit them, and appears as a blue dot on the minimap. A human teammate's name also sits in small letters under their circle: the last part of the soldier's name, or the whole name if the player chose one. Their full name appears above their health bar when you aim at or hover over them. In both places a long name wraps onto a second line, and one too long for two lines ends in three dots. AI soldiers and raiders show no name there. Other people cannot join yet, so none of these blue markings or names appear for now and the AI controls every other soldier.

On phones the circles shrink to fit. In portrait they take the full first line, with the timer and your kill count below them. On every phone the two numbers have the same size and stand level, with the timer's label under it.

### Faces

Runners keep their gaze mostly forward with small glances independent of their footsteps. The twelve AI-generated portraits stay fixed to each character’s face as the mesh animates. Raiders use four of them. The defenders use all twelve: four white men, four Black men, two white women and two Black women. The women fight on equal terms: Fabia Prisca and Annia Marcella guard the wagons, and Vibia Paulla and Laelia Severa crew the first towers. They are slightly smaller, most wear a braid over the shoulder, and their cries are higher. Marcus Junius, Annia Marcella, Publius Decius, Gnaeus Domitius and Laelia Severa are Black. More women and men of both looks arrive with new tower crews. Each soldier's 3D face matches the portrait on his roster card, and his arms, neck and feet match his face. Soldiers narrow their eyes or shift their brows on staggered loops, and some briefly smile. These expressions are cosmetic.

## The attack

Nobody appears out of thin air. Raiders gather out of sight behind the rocks, 270 to 340 metres north of the ledge, and run in around them. Shield walls march in formation. Siege engines roll in with their crews pushing, along the old road or through an arch of the aqueduct. They set off early enough to reach the aqueduct at the times below, so watch the distance before a wave begins. You can shoot them on the way. An engine whose crew falls out there stays where it stopped, and later engines go around it. Wheels roll with the ground they cover, and engines follow curves through their turns. Replacement wagon guards run out of the salt mine. Only the first raiders of a round without [practice](#practice) and the four scouts of a round with it are in sight from the start. When the round opens, the scouts are already running in across the open plain beyond the aqueduct, a little over 200 metres from the ledge, and they reach its arches about seven seconds later.

Times are measured from the start of a round with practice. A round without it opens with the first wave's banner, with its raiders already on their way in. The later waves then start at 0:35, 1:34, 2:47 and 4:18. The opening goal, "Protect the caravan", has no number. Until the first wave, the label above the timer reads "Raiders arrive in" and the timer counts down to it. During the attack the label above the timer reads "Survive and protect the caravan". Each wave's banner puts a Roman numeral, I through V, on the same line as its name, as in "I. Dust on the road". The numeral matches the height of the name's capitals and shares their baseline. It is the same weight, in a cooler, dimmer white. "Oil and flame" also carries a one-sentence subheadline, "One blow will destroy the wagons. Shoot the men pushing the ram.", and stays up for nine seconds instead of five. A banner that comes while you are in tower view waits for you and shows when you are back. Every wave but the last sends follow-up groups until shortly before the next one. Earlier attackers can still be alive when it arrives.

| Start | Phase | What to watch for |
| --- | --- | --- |
| 0s | Approach | Four scouts run in from beyond the aqueduct while you warm up on the practice targets and build your first tower. The caravan is already vulnerable. |
| 45s | Dust on the road | Raiders enter from both sides and move between ruins. |
| 1:15 | Both sides | Three shield bearers screen two archers. Break their shields, then shoot the bearers before the line splits. Two Balearic slingers follow, then more raiders and shields. |
| 2:05 | Oil and flame | The ram comes through the arch at the opening. Shoot the pushers. At normal speed, expect fire archers about 12–18 seconds in, sappers around 20–26 seconds and smoke around 30–36 seconds. A large garrison also draws an onager around then. Routes, crowds and Focus affect arrival times. |
| 3:07 | The masked host | An onager and a ballista deploy alongside arbalesters, slingers and another shield formation. More arbalesters, runners and a second shield formation follow without new engines. |
| 4:24 | Tacfarinas | The chief arrives with another onager, shield bearers, slingers and support troops, and arbalesters and runners press both flanks. Hold for the last 36 seconds, until the soundtrack ends. |

## Combat rules

### The field and your bolts

- **Solid ground.** People, engines, towers, foundations, wagons, oxen, ruins, piers, boulders and camp props all take up room. Raiders steer around obstacles. One who gets no closer for about half a second looks for a way around, and one whose goal cannot be reached gives it up for another. People make way for each other and for engines, and falling bodies come to rest against solid things. Loose rock is kept off the routes that engines and shield walls use. This affects movement only: boulders do not stop bolts.
- **Health.** You and the caravan start at 100. You can fall any number of times, and each return restores your full 100. Your health never recovers while you are standing, so every hit counts until you fall. At the start of waves two through five, the caravan recovers up to 28 health and surviving towers recover up to 15 each.
- **Bolts stay in bodies.** A bolt stops in the first person it hits and never flies on to a second. It stays in the head, trunk, arm or leg it struck and moves with that part as he walks, falls or lies on the ground. The fallen stop bolts too: a bolt that hits one sticks there and counts as a miss. Two hits leave no bolt: a shield shatters and an oil jar explodes. Clay practice targets break and let your bolt fly on.
- **Your bolts and the caravan.** Each of your bolts that hits a wagon costs the caravan 8 health and breaks your streak. Thirteen hits without recovery destroy it and end the round. The landing marker turns turquoise when your shot would hit a wagon or an AI soldier, and blue when it would hit a human teammate. Bolts from your tower crews and guards never hurt the caravan. A raider's arrow or stone that hits the wagons costs 0.5 health, a fire arrow 3, a ballista bolt 4 and an onager stone 6.
- **Hits and streaks.** The game does not count points. A muted icon appears for a moment below the aim point when you break a shield, land a headshot, kill a raider, hit from 75 metres or more, hit something else with a bolt that already broke a practice target, set off an oil jar, take the standard, hit a practice target or strike a bullseye on the training board. Each icon moves briefly as it appears: the shield splits and throws shards, a bolt drives down through the head from the front for a headshot, the long-shot arrow stretches out and springs back, a practice pot breaks apart, an oil jar's flame throws sparks, crossed blades swing in for a kill, and the captured standard unfurls. The icons stay still if your system asks for reduced motion. An ordinary hit that only wounds shows no icon. Chain hits within six seconds. From the second hit in a streak, the count shows near the bottom of the screen, a thin ring around the aim dot drains as the six seconds run out, and a soft note sounds under each hit, one step higher every time up to the fifth. The top right shows how many raiders you have killed, next to a crossed-out ring. Both stay hidden until your first kill, then slowly fade in. The cross snaps into place with each new kill, unless your device asks for reduced motion. During a bolt camera the number waits until the replay ends. Only your own kills count, including those from oil jars you set off, not kills by your towers and guards. The bottom right shows your remaining bolts, on a computer in the same large size. The on-screen Shoot button appears only on phones. The end screen reports best streak, kills, accuracy, headshots, longest hit and towers built. Its kill total is also yours alone.

### Towers

- **Towers.** You may build one tower during practice. The panel then counts down to the first wave. You can still preview either range while waiting. From there, new towers need at least seven seconds between them. An arbalest tower takes 1.3 seconds to build, has 100 health and comes with two arbalesters. The two starting watchtowers have the same crew but 60 health. You cannot add or replace crew, or upgrade a watchtower. If a tower is destroyed, you can build a new one on its foundation. An archer tower takes just as long to build, comes with three archers, has 150 health and a deck at 2.5 metres instead of 5.6. Both kinds share the same limits on building, and both count towards a massed garrison. Arbalesters cover 60 metres and archers 40. A destroyed foundation takes 32 seconds to reopen, so a lost tower leaves a real gap. An arbalester reloads in 5.4–6.4 seconds and takes three body hits to kill a regular raider. An archer reloads in 3.45–4.35 seconds and takes five hits. The menu shows the average, about 6 and 3.9 seconds. An arrow to the body does half the damage of an arbalester's bolt, and one to the head kills just the same. Arrows also slow a wounded raider far less than bolts do.
- **Tower life.** A health ring surrounds the crew count. It flashes on impact and turns red below 35%. A flame marks a burning tower. Select the tower to see its health and the automatic repair of 15 health between waves. In archer view, arrows point to attacks off screen and a warning tells you when to move off a failing tower. The ruined foundation counts down until you can rebuild for free. Each hit jolts the tower, and as its life runs down, roof reeds, rails, braces and ladder rungs break off and drop to the ground, the wood darkens and the frame starts to lean. A linen awning tears away at 30%. Below 35% the tower smoulders. Repairs put the pieces back over a few seconds, up to 100 health, or 150 for an archer tower. When its life runs out, the tower buckles and collapses in dust and fire, and its crew dies with it. Bolts stuck in it go with it, and anyone lying dead on its deck falls to the ground. If you are shooting from it, you die with them: your body falls with the timber, the camera follows it down, and the usual countdown and choice of post follow. Everything that hits the timber costs life: a slinger's stone 4, a bolt or arrow 7, a fire arrow 14 plus 3 per second while the tower burns, a ballista bolt 20, a sapper's strike 24 and an onager stone 40. A stone that hits a crewman hurts him, not the tower.

### Waves

- **Raider numbers.** Each wave sends raiders faster than the one before. Up to 30 regular raiders can be on the field in the first wave, not counting those still on their way in, rising by two per wave to 38 against Tacfarinas. Siege crews, shield walls, sappers, smoke carriers and Tacfarinas can exceed that limit. Practice scouts reinforce every 8 to 10 seconds.
- **Massed garrison.** The panel warns before you build a fifth fully crewed tower in Caravan or a fourth in Village. Crews on their way count. At or above that threshold when waves III to V set out, 55 seconds before each banner, a notice announces seven extra runners, four sappers, four fire archers and two arbalesters. In Caravan wave III the specialists set out 16 seconds later than usual and an extra onager deploys about 32 seconds into the wave. Ship has no such rule.
- **Adaptive pressure.** From wave two, follow-up groups scheduled at least 10 seconds into a wave shift with your recent accuracy and the caravan's health. Hit often and they set out up to 4 seconds early. Miss often, or let the caravan take damage, and they set out up to 6 seconds late. Recent bolts count most, and practice shots do not count. A caravan below half health never draws anyone early. The change is decided as each group sets out, so you feel it when they reach you. The first wave, wave openings, engines, shield walls, Tacfarinas and the first fire archers, sappers and smoke in Caravan wave III keep to the schedule, and the number of raiders, their health and their aim never change because of it. Nothing on screen announces it.
- **Standard-bearer.** In each of waves two to four there is a little over an even chance that a gilded standard-bearer comes, at a moment nobody announces in advance. He runs in like everyone else, stops on open ground just south of the aqueduct, about 125 to 140 metres from the ledge, and waves his standard for 10 seconds. A short notice says so, he glints, and the minimap marks him in gold. Then he flees the way he came, or sooner if your bolt lands near him. He never attacks. Drop him with your own bolt, on the way in, while he stands or as he runs, and the tower crews rally: they reload 60% faster for 20 seconds. Setting off an oil jar beside him counts too. Tower crews leave him to you, and if anyone else kills him by accident there is no rally. Letting him go costs nothing.
- **More people, harder attack.** The rules are ready for multiplayer, which is not built yet. From the next wave, each human beyond the first adds a flanking squad of two to six raiders, with slingers from wave two and arbalesters from wave three. Each also raises the field limit by four, up to 66, and makes raiders aim 6% steadier at people, up to 40%. Until then you are the only human, so every round runs at solo strength.

### Siege engines

- **Onagers.** A crew of three takes eight seconds to prepare its first shot and twelve seconds to reload. A stone deals 40 damage to a tower within 140 metres and breaks on the first part of it that it meets. If that tower falls first, the stone flies on to the ground. Crews aim at tall towers while any is in range and only then at archer towers. Among those they prioritize damaged ones, and they can bombard the caravan when no tower is in range. Losing crew, dead or wounded by you, slows the engine. Losing the last operator stops it, but a stone already in flight still lands. An onager that had reached its place gets one new crew: four to six seconds later at the earliest, as soon as at least two raiders with free hands are within 40 metres, two or three of them run over. They need eight seconds to prepare the next shot. Kill them too and it is silent for good. Onagers stop about 130 to 140 metres from the ledge and 90 to 105 from the mine entrance. The nearest forward foundation is 48 to 55 metres away, so an arbalest tower there reaches the crew and an archer tower does not. A banner announces each onager when it stops, after the wave's own banner. It stays up for eight seconds and says "This catapult breaks towers. Shoot the men working it." The end screen counts towers lost to onagers separately from the cause of defeat.
- **Ballista.** It stands on a four-wheeled carriage with a push bar at the rear. Heavy bolts target exposed tower defenders within 125 metres and can kill a guard in one hit. Shoot the operators from the ledge.
- **Battering ram.** Four pushers move the covered ram down the central lane. Only when it has rolled all the way to the wagons does it strike: its first blow blows up the caravan and ends the round, whatever health the caravan has left. Hitting its crew never brings the blow forward. Aim for the pushers beside the roof. When all of them are dead or have left to shoot at you, raiders within 40 metres decide at random: 60% of the time two to four of the nearest run over and push it on (fewer if fewer are nearby), otherwise they abandon it for good. If the replacements die too, the remaining raiders decide again. Shield bearers, sappers, smoke carriers, Tacfarinas and anyone you have wounded or just scared never take over, and fewer pushers move the ram more slowly. Caravan guards cut down pushers who come close, so an understaffed ram often stalls just short of the wagons, and even a full crew sometimes does.

### Raiders

- **Sappers and raiders.** Sappers rush tower foundations and deal 24 damage per strike. Raiders who reach the wagons can duel caravan guards and drain caravan health. At most three drain it at once, up to 2.6% per second in the last wave, so a crowd is no faster than three. New raiders set out from hiding at least a metre apart whenever there is room.
- **Fire and smoke.** Fire archers can ignite a tower for five seconds or attack the wagons. Their oil jars explode when hit. Smoke screens block automatic tower targeting across an eight-metre radius for nine seconds. A smoke carrier you wound forgets his smoke and never sets it off.
- **Balearic slingers.** Slingers throw a stone every second or so from ruins within 115 metres of the ledge. Each stone deals 9 damage, and they aim at you whenever you are in range. They are accurate against a standing target, much less accurate against a crouching one, and rarely throw at you while you sit behind cover. Stones that strike a tower take 4 off its life, and stones that reach the wagons chip the caravan. Duck between shots, or pick them off from cover.

### How raiders fight you

- **Incoming shots.** An arrow, bolt or stone on course to hit you has a wide white trail. Step out of its way or behind cover and the trail turns plain again. When it hits, the trail hangs in the air for three seconds, pointing back the way it came, and fades out at the end. All other shots keep their plain trails, including those aimed at you that will miss. The wide trails turn plain during the bolt camera. They change nothing about aim or damage.
- **Wounded raiders shoot back.** If your bolt hits a raider and he lives, he knows where you are. He drops what he was doing and shoots at you until he dies, wherever you move, changing places as he fights. A broken shield counts as a hit: the bearer pulls out a bow. A bearer hit in the leg throws his shield aside first. Sappers forget the tower, raiders at the wagons ignore the guards, and a wounded engine operator leaves his engine, which slows it or stops it if he was the last. If he is more than 190 metres from you, he carries on with the attack until he gets that close. While you are down he also returns to the attack, then turns on you again when you are back. Standard-bearers carry no weapon and never shoot. Hits from your tower crews and guards provoke nobody.
- **Archers on the move.** Raiders who shoot at you, with bow, arbalest, sling or fire arrows, do not stay put. After each shot they choose at random whether to reload on their feet, about 60% of the time, or crouched. After 5 to 10 seconds in one place, or right after the next shot if your bolt nearly hit them, they run up to 16 metres to another place. They prefer the edge of a ruin, otherwise they sidestep in the open, and they pick only places with a clear shot at you, away from other raiders and towers. If there is none, they stay and look again after a later shot. They do not shoot while running, wounded men run more slowly, and their aim and damage are unchanged. Raiders who are not provoked still go on to the wagons as before.
- **Near misses.** Every bolt of yours that strikes or flies past within five metres of a raider makes him react. Archers, slingers, arbalesters, fire archers and Tacfarinas stop what they were doing, even at the wagons. They run behind a ruin if one is within 15 metres, or else drop where they are, then shoot only at you. After the next shot they look for a new place. After 20 seconds without another near miss they go back to the attack. Each new one makes them duck again and restarts the 20 seconds, except in the instant before they shoot. Those more than 190 metres from you swerve and keep coming. Raiders without a bow swerve and run on: sappers, smoke carriers and shield bearers. A shield wall halts for a moment behind its shields, while the archers behind it break off to shoot at you. A standard-bearer waving his standard flees at once. Engine crews flinch but keep working, so only a hit takes a man off an engine. Sappers with no tower left to attack and smoke carriers who have used their smoke fight like archers. Bolts from your tower crews scare nobody.

## Look and sound

### The look

Late sun lights a canyon of layered sandstone. A paved, kerbed Roman road crosses a cracked salt pan and wind-rippled sand to the broken aqueduct. Cloud shadows drift over the far basin but never over the battlefield, and dust gathers at the feet of distant cliffs. Gaps in the clouds break the sun into slanting shafts that drift through that dust, and cliffs, arches and towers cut their own shadows out of them. Distance pales the stone and turns it blue.

Where the aqueduct still stands it has two storeys, with the broken water channel on top. East of the road a ruined triple arch opens a street of columns, which leads to tombs carved into the red cliff. To the west lie the head, a hand and the broken legs of a fallen colossus. Older galleries of the salt mine open higher in the cliff, with ladders and hoists. Nobody goes to any of these, but the arch, the columns and the colossus stop bolts.

Towers are heavy Roman timber work on stone footings, hung with legion shields and raw hides. The old watchtowers have thick thatch, arbalest towers shingles, and archer towers are open log forts with a red standard. Snow lies on them at the Mountain Gates, and by the sea the wood is bleached and stones weigh the roofs down. Red, gold and blue standards with an eagle, a wreath, a boar or a sun wave beside what you protect, always out of the line of fire. Rams and onagers fly a bronze wolf's head with a dark cloth tail.

Shallow brine stands in two hollows of the salt pan, one east of the road between the ledge and the aqueduct, the other at the foot of its eastern arches. The pools mirror the arches, palms, cliffs, clouds and anyone nearby, with a salt crust and wet ground along their banks. They are only ankle to shin deep, so they slow nobody and change no route, and a bolt that lands in one throws up water instead of sand.

Golden eagles circle over the basin, one of them close above the ledge, and their shadows cross the sand. Their wings and tails are made from photographs of real golden eagle feathers. Your camp behind the ledge has a striped awning on guyed poles that gives real shade, a bed on a woven mat, wine jars, crates and a brazier.

In all five places, full graphics carry the shadows of the world across your hands and arbalest. Watch the light move along the stock as you step under an awning. Light graphics keep the grain of the wood, the inlay and the glint along the metal edges.

In Focus the arbalest and anything within a few steps go softly out of focus while every raider stays sharp. The bolt camera and the view after a fall blur what lies behind the bolt or the body. Bolts kick up sand, stone chips, splinters or sparks depending on what they hit.

Raiders can be told apart by outline: arbalesters wear tall felt caps and long black cloaks, slingers a headband and stone bag, shield bearers fleece, and fire carriers and sappers hide aprons. Tacfarinas has a red plume, muscled bronze armor and a crimson cloak.

### Sound

Browsers hold sound back until your first input, so the speaker on the game screen stays crossed out until then. That first input only starts the sound, even if it is M or a tap on the speaker, unless you had muted the game.

Music leads the mix, over a faint wind. The track is *Epic Middle Eastern Percussion* by Sonican, under the [Pixabay Content License](https://pixabay.com/service/license-summary/). It lasts 75 seconds and plays four times per round, fading in and out each time, so its last ending falls at dawn.

The license does not allow sharing the track on its own, so the music files are not in this repository. Without them the game builds and plays the same, only without music. The deploy takes them from a private Cloudflare R2 bucket, `breadandbolts`, under `assets/music/`, and `npm run music` does the same for anyone with access to it. To add the music to your own build, download the track from [Pixabay](https://pixabay.com/music/build-up-scenes-epic-middle-eastern-percussion-375165/) and save a 75-second AAC copy as `src/epic-middle-eastern-percussion.m4a` and `src/percussion-phone.m4a`.

The effects are ranked, so a crowded fight stays readable. Your own hits, wounds and incoming shots, siege engines and heavy hits on the caravan come first and are never left out. For a quarter of a second each of them, except the whistle of a passing shot, turns down the battle around you: shots by tower crews and raiders, sword fights, sappers at work and bodies you did not bring down. Those play more quietly, at most nine at once, and the same one never repeats within a tenth of a second.

Guards call out "Raiders on the road!" at the first wave and "Hold the line!" at later ones. Tower crews sometimes shout "Loose!", and cries of pain follow only hits you can see: always when the bolt lands in the bolt camera, about a third of the time for your other hits on a raider's body or limbs, and when you are hit yourself. Headshots are silent, and so are men brought down by anyone else. Every time your bolt hits a Roman soldier, a comrade nearby shouts "Friendly fire!" in the same voice as the orders. The other shouts are spaced out. All of them vary in pitch and follow the volume slider.

Every 30 to 50 seconds you hear one of the eagles circling over the canyon, a few wingbeats and a scream, coming from the side where it flies.

## Development

### Build

You need Node.js 24 or later. The game, the checks, the build and the Worker are all strict TypeScript. Node runs the scripts as they are, without a compile step.

```sh
npm ci
npm run music      # optional, needs access to the private bucket
npm run build      # the game, as one file and as a site
npm run check      # types, then the unit tests
npm run verify     # the models of the rules, see below
```

The build writes the self-contained `bread-and-bolts.html` and a separate static site in `dist/`. Neither is kept in git. For a smaller file to share, run `zip -9 bread-and-bolts.zip bread-and-bolts.html` after building. Edit the source files and rebuild to preserve changes.

### The Mountain Gates

The game has a second location. It opens at `/village`, or by adding `#village` to the address of the single file. The older `/mountain-gates` still works. You can also click the Village on the menu's map. The five places have their own addresses at `/caravan`, `/village`, `/ship`, `/arena` and `/home`. Search engines are asked to skip the pages of the other places. The game still opens in the desert.

The story starts as in the desert: you are on the long road home from the far east. A small village in the mountains takes your group in and gives you food, but it has no soldiers and raiders are coming. Protect its people, then keep going home. The menu and its map are the same as in the desert, but here the Village is the red dot and the Caravan is muted.

A golden sun comes through a snowy gorge, with shafts of light, mist along the river and snow on the ridges. A ruined Roman gate fortress, its arch broken and fires burning inside, closes the pass behind the raiders. A tall waterfall drops beside it, and a white horn rises in the gap. Spruces and golden larches grow in groups on the pale limestone walls, and flowers and long grass in the meadow. The gate, the waterfall and the high rock are only for the eye.

Every house has a shape of its own, with walls of fieldstone or logs under slate, shingle or thatch, old snow on the roof and lamps in the windows. The square has a roofed well, an oven, a market stall and a cart of grain. An old carved stone with a sun and a stag stands below the ledge, among lamps and offerings.

Instead of a caravan you protect fifteen people, and from the ledge you see the doors of their houses, the square and the road. The weapons, the time and most of the rules are the same, with these differences:

- **The villagers.** They bake, sweep, chop wood, carry water and sacks, gather herbs and herd goats, and they do not hide. Each has a name, a trade and as much health as a guard. Aim at or hover over one to see both. Raiders shoot at them from a distance, and those who reach the houses go for the nearest one with a blade. Your own bolts hurt and kill them too, and break your streak. When someone is hit, the others close by duck for a moment.
- **The life of the village.** The ring around the village's circle is the health of all villagers together, and the number on it says how many are alive. When the last one is dead, the round is lost. If anyone is alive after five minutes, you win, and the end screen counts them. Those still alive recover at the start of each wave. Hits on houses cost nothing. Fire that lands beside someone hurts them.
- **Hunters.** Two of the villagers carry bows, keep watch at the edge of the houses and shoot at raiders within 52 metres.
- **Hillmen.** Every wave brings raiders with javelins. They run straight for the village, wound more heavily than an arrow and throw from about 17 metres. Those from the east always take the goat path.
- **Knife runners.** Packs of four to seven raiders with knives come in every wave and make straight for the villagers. They run much faster than the others, but have half the health, so any bolt kills them, and their cuts do half the damage.
- **No engines.** No ram, onager or ballista comes up here. Archers, hillmen and knife runners take their place and that of many ordinary runners, and every wave brings more of them.
- **Smarter raiders.** Archers do not walk into the houses. They look for a place 26 to 66 metres from the people with a clear shot at one, aim ahead of whoever walks, and pick the hunters and the wounded first. Knife runners and hillmen spread over the villagers and prefer those no guard protects. In Focus, whoever runs in the open and has your arbalest on him starts to weave. While you stand on a crag, most groups come from the side you do not watch.
- **Crags.** The West crag, the East crag and the River rock take the place of the mine entrance. Choose one in tower view, or after falling. They stand high and much closer to the raiders than the ledge, and farther from the village. A breastwork of fieldstones gives cover when you sit, and nothing can destroy them.
- **The river.** It crosses the valley where the aqueduct stands in the desert. Its Roman bridge is broken, so everyone wades, and raiders on foot lose two fifths of their pace in the water.
- **The goat path.** At least half of the raiders who come from the east run along a ledge high on the east wall and climb down beside the village.
- **Logs.** Three piles lie on the slopes. Hit one with your own bolt and it rolls down and kills the raiders in its way. Each pile is stacked again when the next wave starts.
- **Towers.** There are five foundations instead of seven, and four fully manned towers already count as a massed garrison. Crews and new guards come out of one of the houses.

The rock, turf, river pebbles, grass and fir boughs are cut from [Poly Haven](https://polyhaven.com) photographs, which are free to use, and only this place downloads them (see [scans.ts](src/scans.ts)).

[place.ts](src/place.ts) holds the switch, the places and the words, [village.ts](src/village.ts) builds the scene, [gates.ts](src/gates.ts) the fortress, the waterfall, the bridge and the woods, [houses.ts](src/houses.ts) the houses here and at the Crossing, and [villagers.ts](src/game/villagers.ts) and [logs.ts](src/game/logs.ts) run what moves in it.

### Deploy

The public game runs on Cloudflare at breadandbolts.dmytrokrasun.com. [GitHub Actions](.github/workflows/deploy.yml) checks every push and pull request, and publishes the game when a push to `main` passes. That needs two repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The token must also be able to read R2, for the [music](#sound). `npm run deploy` does the same from your own machine.

### Analytics

The public site counts visits with [Pirsch](https://pirsch.io), without cookies. [analytics.ts](src/worker/analytics.ts) in the Worker serves the Pirsch script and passes page views and events to its API, so browsers only talk to the game's own domain. The API needs an access key from the Pirsch integration settings, stored once with `npx wrangler secret put PIRSCH_ACCESS_KEY`. Without the key nothing is counted. It also counts rounds with three events, sent by [report.ts](src/game/report.ts):

| Event | Sent when | Duration | Details |
| --- | --- | --- | --- |
| Game started | A new round begins, including the first one, which starts by itself | | `replay`: yes or no |
| Game finished | The player wins or loses a round | Round clock in seconds | `result`, `wave`, `kills`, `accuracy`, `towers` |
| Game left | The page closes during a round | Round clock in seconds | `wave` |

The wave is `practice`, a wave number or `duel` at Home. Kills and accuracy are sent as ranges of ten. The first Game started and every Game left are marked non-interactive, so they do not hide visitors who leave at once. The browser may not deliver Game left, above all on phones. Every event counts towards the monthly page views of the Pirsch plan. The game never waits for analytics, and the standalone file and local servers send nothing.

### Loading and hosting

For web play, serve the whole `dist/` directory over HTTP with gzip or Brotli for HTML and JavaScript. Keep the generated index alongside its assets. The page loads the game and the opening view's textures in parallel, builds the scene while they download, and one screenshot, [close up or from your place](#the-opening), sharpens as the scene becomes ready. Up to six [Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API) share the building. Three shape the world and start before the game itself has arrived, three more make the people, the arbalest and the siege engines. Meanwhile the page hands its shaders to the graphics driver and decodes textures in the background. Where workers cannot run or do not answer within 15 seconds, the page builds the same scene alone. The rock detail on the cliffs, the soldiers' faces and the eagles' feathers load last and never hold up the start. On a slow connection the round opens with plain cliffs and empty roster circles, which fill in a few seconds later. If one of these downloads fails, the game keeps retrying it while you play.

The world and the models come out the same every time, so the site makes them only once per version. The workers store what they made in the browser's IndexedDB, up to about 125 MB for each place ([shelf.ts](src/shelf.ts)), and later visits read it back instead of starting workers. A new version of the shaping code or other graphics replace the stored copy. If nothing can be stored, or a stored copy does not work out, the game shapes everything as on a first visit. The single file stores nothing.

The menu's map prepares the other place ahead. Its pictures download when you point at it, and its world and models are made while the question is open. After Yes its opening picture shows at once, and the page loads again as soon as that work is done.

The shouts download with your first input. Content hashes let returning players reuse cached files. The web soundtrack starts downloading on input, plays once the whole file has arrived, and follows the round clock, including its loops. It does not need the host to support range requests, which Cloudflare's static assets ignore. If the download fails, the next input tries again. Slow or unavailable audio never holds up the battle.

The scripts are packed with Brotli at its highest setting, and the Worker hands them out under `/br/`. On a host without that Worker the page falls back to the plain files. Phones also get a smaller copy of the music. About ten seconds into the first visit a phone also installs a [service worker](src/offline.js), which keeps the game for later visits, also without a connection. The page itself still comes from the network first, so a deploy shows up at once. From the browser's menu the game can be added to the home screen, where it opens without the browser's bars. Computers get neither the service worker nor the smaller music.

Browsers keep hashed assets for a year, check the page itself on every visit, and keep the [trailer](https://breadandbolts.dmytrokrasun.com/trailer.mp4) and the [preview](https://breadandbolts.dmytrokrasun.com/preview.mp4) for a day. A small [Worker](src/worker/index.ts) answers partial requests for the trailer, the preview, the link clip and the music, which Safari needs to play them. The [icon](src/share/icon.svg) is a scored Roman loaf with a bolt through it. The standalone file includes the music for offline play.

### Trailer and previews

The [trailer](trailer/trailer-landscape.mp4), “The Road Home”, runs 45.4 seconds in 1440p at 60 frames per second. The site has a [lighter copy](src/share/trailer-landscape.mp4) in 1080p, because it takes no file over 25 MB. It opens over the farm with Home lit on a faint map, then follows the road from the caravan through the village, the strait and the arena back to the farm, where a bolt strikes the gatepost. The menu's map lies over every change of place, with the places already won in gold. The player shoots two raiders in the desert, one in the village, an archer and a fire ship at sea, and a raider and Tacfarinas on his chariot in the arena. “The Lyre’s Last Note” plays over the game's own sounds, and the shots land on its drums. The old legionary from the first trailer warns “Raiders are coming” in the desert and calls “Hold the line!” over the arena. For the film only, the bolt goes exactly where the dot points. [trailer/showcase](trailer/showcase/README.md) describes it, and `node trailer/showcase/direct.ts --final` makes it. The [portrait trailer](trailer/trailer-portrait.mp4) is the same film upright, 9:16, for YouTube Shorts, with the cameras framed again. Add `--portrait` to make it.

The [preview](src/share/preview.mp4) is the first trailer. It opens on the first view of the game under an earlier drawing of the menu's map of the road home, told by an old legionary with captions, followed by a 33-second film with a fixed, approved scenario. It ends on the last seconds of a round: raiders swarm the wagons, the clock runs out, and the caravan is safe. [trailer/README.md](trailer/README.md) describes it, and `node trailer/make.ts` films it again with the current game.

Link previews use [og.jpg](src/share/og.jpg), a shot from the ledge as an oil jar bursts among the raiders, and [og.mp4](src/share/og.mp4), a four-second loop that starts on exactly that picture. [og.gif](src/share/og.gif) is the same loop, smaller and silent, for places that take no video, such as the top of this page. All three have plain addresses for other sites: [og.jpg](https://breadandbolts.dmytrokrasun.com/og.jpg), [og.mp4](https://breadandbolts.dmytrokrasun.com/og.mp4) and [og.gif](https://breadandbolts.dmytrokrasun.com/og.gif). `node trailer/clip.ts` films them again with the current game.

### Light graphics

Browsers with graphics acceleration turned off draw with the processor alone, and the full graphics would give them one frame every few seconds. They get a separate, much lighter renderer instead, with the same rules, map and controls. The full ground material and the shadows of everything fixed are painted once into two textures while the game loads. Everything else is lit at its vertices and drawn with a small fraction of the triangles, and whatever is out of view is skipped. The pools reflect only the sky, and the eagles are simpler. There are no moving shadows, wind-blown sand, sun shafts, depth of field or other post effects, and towers and people stand on soft contact shadows. **Graphics** in the menu offers Adaptive, Full and Light; changing it reloads the page and restarts the round. While a round is paused, the menu asks first, and Cancel or resuming keeps the graphics as they were.

Adaptive picks Light when there is no graphics card behind the browser. It also picks Light on the next visit if a card stayed under 25 frames a second with everything else already reduced, and a message says so. If WebGL 2 is missing altogether, the loading screen explains how to turn graphics acceleration on. Add `#light` or `#full` to the address to force one for a visit.

On a phone, Adaptive starts at up to twice the screen's CSS resolution, about 1.4 million pixels, and gives sharpness back only if frames run late. Full on a phone draws as a computer does: as many pixels as the screen has, up to 2.56 million, the computer's shadow map, terrain, rocks, grass and texture filtering, reflections in the pools, and finer sun shafts and blur. It never lowers any of that during a round, so it suits fast phones; on a slow one Adaptive or Light plays more smoothly.

### Performance

Touch devices with a coarse primary pointer use a smaller shadow map, lower texture filtering, a lower rendering resolution cap and a coarser mesh for the ground and the cliffs. In archer view, one fixed shadow area covers the ground from the ledge to the aqueduct, so shadows stay put as you aim, turn or use Focus. In that view shadows redraw about 30 times a second, and every frame in the tower view, the bolt camera and after a fall. Displays faster than 95 Hz skip frames to stay at 60 to 80 per second, and the end screen runs at about 30. Pausing stops both drawing and sound, so a paused game uses almost no CPU. Resuming brings the sound back even at the very moment it stops.

Both desktop and mobile adjust resolution as frame times change. Phones in Low Power Mode hold every page at 30 frames a second. Before lowering anything at about that rate, the game on a phone leaves a few frames undrawn to see whether the browser is the limit, and if so it keeps the picture as it is. A resolution that proves too slow within about nine seconds gets another chance only after 30 easy seconds, and the wait doubles each time, so the picture does not keep switching. A slowdown later than that does not count against it. With a graphics card, full graphics never go below three quarters of the full resolution, on phones too, which on a phone in Adaptive is about 800,000 pixels. Full graphics chosen on a phone keep their resolution and effects. Terrain, masonry, rocks, plants and the caravan are cut into pieces, and only those in view are drawn.

On a weak graphics card the sun shafts and the mirror in the pools are the first to go, before the picture loses any sharpness. When lower resolution is not enough either, the full graphics also drop multisampling, ambient occlusion, motion blur, depth of field, and the shadows of grass and pebbles, and use a smaller shadow map. Edges are then smoothed in the last pass instead. If the slowness came from another program, everything that was dropped comes back after some easy seconds at full resolution, until that has failed twice in a visit. Below 20 frames a second the game plays several short steps per frame, so the fight keeps its real speed.

The pools are drawn a second time only while one is in view, at half resolution and only the part of the picture they cover. When frames run late, that happens on every other frame. Phones show the sky in them instead, unless Full graphics are chosen. Ambient occlusion and depth of field run at half resolution, the sun shafts at a third. Ambient occlusion samples depth at pixel centres, which keeps nearby ground free of horizontal bands in the bolt camera.

People far from the camera are drawn with a simpler body, which also casts their shadow. Boulders, pebbles and grass that lie outside the shadow area are left out of the shadow pass in archer view. The siege engines and the footprints are built and drawn once behind the loading screen, so nothing stalls when the first engine rolls in. If the browser stops the game for more than a second, for example while the computer wakes up, the round continues from where it was.

Ships and boats hold a detailed and a plain version of themselves, and only the scope and a close camera bring the detailed one out.

What was measured and tried is in [PERFORMANCE.md](PERFORMANCE.md).

### Models

`npm run verify` checks small models of the game's rules with [TLA-ts](https://tla-ts.com), which tries every order of events and prints the steps to any state that breaks a rule. It downloads the checker on first use and needs no browser. The models are in [tests/models](tests/models), and each names the code it follows. Keep a model in step with that code, because only `quiver` runs the game's own functions.

- **Life.** You are never down after the round, never alive without health and never in a tower that fell, and the bolt camera runs only while you fight.
- **Quiver.** Hits never outnumber shots, the quiver never holds fewer than none or more than all, and every bolt is loaded before it flies, also one that the training board gives back.
- **Pointer.** The mouse pointer is held only to aim, never in the tower view or the menu.
- **Boarding.** A boarding rope always belongs to a boat with people in it, none hangs in the air once the round is over, and no boat throws more than three.
- **Banner.** No banner speaks of the round before.
- **Sound.** Whoever plays hears the game, and the menu is silent.
- **Travel.** No round goes on behind the loading picture of the next place.
- **Awake.** A phone's screen may sleep while the menu is open.

### Browser checks

The browser checks require local Chrome with WebGL 2. Run them after building.

```sh
node tests/arena.ts                 # Desktop and touch, both posts, traps, defeat, replay and the five-minute win.
node tests/home.ts                  # The gate shot, pursuit, a decoy, the duel, the walk home and replay.
node tests/place.ts                 # The three defence locations with fixed dice, the same battle twice, nobody stuck or inside something, crews reach every foundation, and the rules of the village and the ship. Name one place to check only that. Give every bug found a check here.
node tests/map.ts                   # The map in the menu: highlights a place, asks first, and switches both ways on the site and in the single file. Also the stored worlds: used again, prepared ahead, damaged or refused.
node tests/finished.ts              # Finished places: wins and losses, gold on the menu's map, what the browser remembers, and the way on to the next place.
node tests/play.ts
node tests/labels.ts
node tests/touch.ts
node tests/phone.ts
node tests/soundtrack.ts
node tests/siege.ts
node tests/siege.ts --fortified
node tests/ram.ts
node tests/wreckers.ts
node tests/onager.ts
node tests/overlap.ts
node tests/killcam.ts
node tests/stick.ts
node tests/shield.ts
node tests/towers.ts
node tests/posts.ts
node tests/caravan.ts
node tests/respawn.ts
node tests/friends.ts
node tests/startup.ts
node tests/workers.ts
node tests/arrivals.ts
node tests/pressure.ts
node tests/standard.ts
node tests/range.ts
node tests/light.ts
node tests/report.ts
node tests/incoming.ts
node tests/provoke.ts
node tests/scare.ts
node tests/fixes.ts
node tests/races.ts
```

Three more scripts help with changes. They print figures instead of passing or failing, except for the replay.

```sh
PLACE=mountain-gates node tests/bot.ts 3   # The bot, overlap, arrivals and perf checks also run at the Mountain Gates, and the bot and perf with PLACE=ship at the Crossing. --seed 7 makes the bot play the same rounds again.
node tests/bot.ts 8                 # Plays 8 rounds at each of three skill levels and reports wins, losses and oddities. --low sets the share of archer towers and --post where it shoots from. At the Crossing `--post rock` stays on the Rock and `--post swap` changes sides with the boats.
node tests/perf.ts                  # Times one repeatable battle. Add --profile to see where the time goes. Run it alone.
node tests/golden.ts before.html --short   # Compares the world, the battle and the finished pictures with an older build.
node tests/replay.ts before.html    # Plays the same battles in an older build and this one, and fails at the first difference. Rounding can make even one build differ from itself, so compare a failure with the old build against itself.
```

What each check covers:

- **Labels.** The check covers separate practice histories, the opening key hints and the prompt to build, and confirms that returning players do not see them. It also checks that after two rounds past practice the next one opens with the first wave.
- **Light.** The check runs with the graphics card turned off, on a simulated weak card and without WebGL. It also confirms that the picture recovers in full after passing slowdowns.
- **Report.** The check plays the web build with the real Pirsch script, which it downloads, and a local server in place of the API. It confirms the three round events, also when the script is late or blocked.
- **Touch.** The check uses Chrome phone emulation and serves the built assets through a local test route. It checks the Cover hint, stance cycle and tower preview on the first tap and the build on the second. It also checks that buttons work while the stick is held, that controls stay clear of simulated notches and the home indicator, and the build countdown during practice.
- **Phone.** The check covers firing and aiming with one thumb, the stick under the thumb, slower aim over a raider, a frame rate held at 30, the packed download, an offline visit, full screen, vibration and the screen lock. It also confirms that a computer gets none of them.
- **Soundtrack.** The check covers muting by button and by key, the Music checkbox, remembered settings and the waiting speaker. It disables player damage and props up the caravan to reach the final cue. It also checks all three loop points and the fades.
- **Siege.** The checks simulate one tower and a seven-tower defense with player damage disabled. Both runs prop up the caravan so every wave arrives. They test the mechanics and wave progression, and stop the ram before it arrives.
- **Ram.** The check covers the caravan explosion, how often an untouched ram gets past the guards, replacement pushers and an abandoned ram.
- **Onager.** The check covers how far onagers stop from the ledge and the foundations, tower crews that pick its operators, the one new crew, the banner and the end screen.
- **Overlap.** The check watches a full round and confirms that living people, engines, towers and scenery never pass through each other, that raiders do not get stuck, and that engine wheels roll forward without slipping.
- **Killcam.** The check fires real shots and covers the bolt camera replay and its trail, slow motion, falling bodies and a dodged shot that must not start the camera.
- **Stick.** The check confirms that bolts stay in the part of the body they hit, never reach the man behind, fall with the body and sit where the replay ends.
- **Shield.** The check fires real shots and confirms that the first bolt only breaks the shield and the second kills the bearer.
- **Tower.** The check covers health rings, fire, collapse warnings, the rebuild countdown, the garrison warning, breaking timber, repairs and the crews' roster circles.
- **Posts.** The check covers comparing both ranges before building an archer tower, the reach and pace of its archers, which towers onagers pick, and the mound by the salt mine: its marker, its edges, its cover, shots over the blocks, falling there and phone screens.
- **Caravan.** The check covers friendly fire, safe practice shots, the killing blow and how a shared kill appears in the results.
- **Markers.** `node tests/markers.ts` pans the tower view in the three places with towers, on a computer and on phones. Every marker must stand on its post, or have an arrow that points to it, and none may cover another one or a button.
- **Respawn.** The check covers the fall, the five-second wait, returning to the ledge or a tower, the Ledge marker in tower view, keeping your post through Tab, and losing the caravan while down.
- **Startup.** The check times the opening of the web build on fast and slow connections, and confirms that a slow one opens before the faces arrive and fills them in afterwards; add `-v` to see each step.
- **Arrivals.** The check watches a full round and confirms that every person and engine first appears out of sight of the ledge and all towers.
- **Pressure.** The check plays the attack with sharp and poor form and confirms that follow-up groups set out earlier or later while everything else keeps to the schedule.
- **Standard.** The check follows the standard-bearer in, through his 10 seconds and back out of sight, and confirms that only your own bolt rallies the towers. It also checks the streak ring.
- **Range.** The check fires real shots at the training board and confirms that it moves, scores each ring correctly and gives the bolts back.
- **Incoming.** The check fires shots at the player and confirms that only those on course to hit get the wide white trail, that moving away clears it, and that it stays for three seconds after the hit.
- **Provoke.** The check confirms that raiders you wound shoot at you until they die.
- **Scare.** The check fires near misses and confirms that bowmen hide or drop and shoot back for 20 seconds, that others swerve, and that engine crews stay put.
- **Races.** The check plays the counterexamples that the [models](#models) found, step by step, in the real game.
- **Fixes.** The check covers bugs found by the bot, such as a ram that struck from afar when time slowed down, two stones felling the same tower, crews stuck on their way back and runners circling beside a boulder or chasing a goal they could never reach.

The bot aims, reloads, ducks and builds under the same rules as a player. In 14 rounds at each level it won 6 as a novice, 10 as an average player and 14 as a sharp one, and its caravan ended anywhere from lost to untouched. It is only a stand-in, so human playtesting is still needed to judge difficulty.

### Where the rules live

Start with [rules](src/game/rules.ts). It holds the numbers behind this page in one commented list: the round, your bolts, tower damage, crews, raiders' shots and aim, the ram, onagers and ballistas, fear and wounds. [Waves](src/waves.ts) holds the attack schedule, how it adapts to your shooting and the caravan's health, when the standard-bearer comes, and how it grows with more people. Change difficulty in these two files, then run the bot.

[main.ts](src/main.ts) only builds the scene and starts the round. The game itself is in [src/game/](src/game/), one job to a file. Each file owns its state: others may read it, but only the owner changes it, through functions it exports.

| Files | Job |
| --- | --- |
| [round](src/game/round.ts), [loop](src/game/loop.ts) | Practice, waves, victory and defeat, and one step of the world |
| [mission](src/game/mission.ts) | The opening of a round: what you protect, and the way back to your place |
| [raiders](src/game/raiders.ts), [brains](src/game/brains.ts) | How raiders arrive, decide, take fright and fall, and what each does moment by moment, one function for each activity |
| [caravan](src/game/caravan.ts), [guards](src/game/guards.ts), [garrison](src/game/garrison.ts) | The wagons and engines, hand to hand fighting, and the towers with their crews |
| [bolts](src/game/bolts.ts), [strikes](src/game/strikes.ts), [targets](src/game/targets.ts), [debris](src/game/debris.ts), [footprints](src/game/footprints.ts) | Shots in flight, what a hit does, practice targets, and what is left behind |
| [player](src/game/player.ts), [death](src/game/death.ts), [gun](src/game/gun.ts), [cameras](src/game/cameras.ts) | You, falling and returning, the arbalest, and every point of view |
| [input](src/game/input.ts), [pointer](src/game/pointer.ts), [command](src/game/command.ts), [hud](src/game/hud.ts), [notices](src/game/notices.ts), [roster](src/game/roster.ts) | Controls, tower view, and everything written on the screen |
| [journey](src/game/journey.ts) | Going to another place, and on to the next one after a win |
| [finished](src/game/finished.ts) | The places you have won, remembered and gold on the menu's map |
| [phone](src/game/phone.ts) | The screen that stays on, full screen and vibration on phones |
| [report](src/game/report.ts) | Round events for the site's analytics |
| [sound](src/game/sound.ts), [soundtrack](src/game/soundtrack.ts) | Effects and shouts, music and volume |
| [state](src/game/state.ts), [stage](src/game/stage.ts), [people](src/game/people.ts), [graphics](src/game/graphics.ts), [loading](src/game/loading.ts), [testing](src/game/testing.ts) | Shared state, the scene, everyone on the field, drawing, textures, and the handle for the checks |

The files directly in `src/` are the building blocks these use.

[Shaper](src/shaper.ts) runs in the workers that shape the world, and [crew](src/crew.ts) puts their parts together on the page. [Helpers](src/helpers.ts) and [helper](src/helper.ts) do the same for people, weapon and engines, and [early](src/game/early.ts) sends the shaders ahead. Both kinds must give exactly what the page would build alone, so run `tests/golden.ts` after changing any model. The body mesh is stored packed: after editing `src/tex/BODY.bin`, run `node pack.ts`.

[way-home.svg](src/way-home.svg) is the map in the menu. [Aura](src/aura.ts) draws the faint blue light of human teammates. [Light](src/light.ts) chooses between the full and light graphics and holds the light renderer. [Trails](src/trails.ts) draws the paths of shots, including the wide white ones about to hit you. [Range](src/range.ts) builds and animates the training board. [Eagle](src/eagle.ts) lays out the golden eagle feather by feather in three levels of detail, and [flock](src/flock.ts) flies it; the trailer uses the finest one. [Water](src/water.ts) fills the pools and draws their reflections. [Camp](src/camp.ts) furnishes the camp behind the ledge.

[Tactics](src/tactics.ts) handles cover and target selection. [Routes](src/routes.ts) holds the ways in for newcomers and engines, and [bodies](src/bodies.ts) keeps people out of solid things and each other. [Siege](src/siege.ts) controls crews and attacks, and [engines](src/engines.ts) builds the 3D models, along with the plainer shapes that stop bolts.

[Wagons](src/wagons.ts) builds the caravan and the timber, rope and cloth parts that the towers and engines share. [Body](src/body.ts) dresses the people, with [cloth](src/cloth.ts) supplying weave, mail and leather.

[Mood](src/mood.ts) holds the sun, sky, clouds and colours of the village and the ship, [banners](src/banners.ts) the standards and pennants, and [desert](src/desert.ts) the ruins and tombs of the desert.

[Team](src/team.ts) assigns roster seats, and its `TEST_MATE` can mark one AI soldier as a human teammate to try out the markings. It is off (0) by default, and a marked soldier does not make the attack harder.

Titles and banners are set in Rakkas, everything else in Sofia Sans Condensed. Both [fonts](src/fonts) are embedded by the build and hold only basic Latin letters and the middle dot, so other characters need a fuller copy. [Towers](src/towers.ts), [physics](src/physics.ts) and [scoring](src/feel.ts) define the other combat rules.


### The Crossing

The third location opens at `/ship`, with `#ship` in the single file, or by clicking the Ship on the menu's map.

Beyond the mountains you reach the sea. A merchant ship was to take your group across the strait, but raiders found her first. Her mast is broken and the current carries her towards the village. Six passengers and two sailors are still aboard. Raiders try to board the ship at sea and cut her off from the beach. Keep her afloat until she passes between the harbour beacons.

It is a bright, windy day in a strait shaped after the Dardanelles: low hills with scrub, olive rows and terraces, pale cliffs, and dark blue-green water covered in small ripples, turquoise along the beach, with thin lace of foam on the crests and round the rocks. Towering clouds stand over it, and a storm far off. No mountains rise behind the far shore, because there are none at the Dardanelles. Umbrella pines, holm oaks, olives, plane trees and cypresses grow there, each with its own leaves. Great rock stacks and natural arches stand far outside the boats' way.

The merchant ship is a round Roman trader with painted bands and a carved, gilded goose at her stern. Her mast is snapped, and its yard and sail hang over the side. A small torn sail still stands at the bow. Arrows stick in her planks and boards cover her holes. Tacfarinas's galley is black and red, with a bronze ram, painted eyes and a crescent and sun on its sail.

The lighthouse has three storeys, square, eight-sided and round, under a fire with a trail of smoke. The harbour has a stone quay with a gated wooden pier, a warehouse, cranes and boats that rise and fall at their moorings. A bronze colossus with a burning torch guards the far side of its mouth.

You start on the ledge above a fishing village that reaches around to the harbour. Three small buildings by the harbour follow real ones or their time: a market porch like the hall of columns at Assos, a fountain house, and the tomb of Publius Varus from Assos. Across the water a town with a theatre and a wall climbs to the temple of Athena at Assos, with its 6 by 13 columns, here a fifth larger, half ruined and on a terrace of great blocks. The burial mound of Protesilaos lies beside it. The round tomb on the cliff is like that of Caecilia Metella in Rome. The lighthouse, the colossus and the town are invented. The real Assos lies a little south of the strait. The weapons, the time and most of the rules are the same as in the desert, with these differences:

- **The people.** Six passengers and two sailors are aboard, and the number on the ship's circle counts them. They share one fate: the ship arrives with all eight, or she is lost with all of them. The passengers stand on deck while it is quiet, hide in the cabin when a boat comes within about 48 metres, and come out again once she is safe. A bolt of yours that hits one of the eight costs the ship 10 health.
- **The ship.** She drifts from the west, passes closest to you about halfway through the round and reaches the two beacons at the harbour's mouth when it ends. If she has any health left at the beacons, you win. The fight ends there. At the quay you see the six passengers cross the gangplank, followed by the two sailors. A count shows how many have passed the gate. Two guards close it behind the last sailor. Once the mast is mended the ship can take you west. Her ring is her health. If it runs out, she sinks and the round is lost. The map shows her way as a dashed line. She recovers up to 28 health at the start of each wave. Each of your own bolts that hits her costs her 4 and breaks your streak.
- **Posts.** The Lighthouse, the Wreck, the Pier and the Harbour take the place of the mine entrance, and nothing can destroy them. Each marker shows a picture of its post. Each of the four is the closest one for a part of her way, so move along with her.
- **Island towers.** Seven foundations stand along the beach and two on small islands. Build on the western island (VIII) early to catch boats coming round the ship towards the village. The eastern island (IX) covers her far side on the approach to the harbour. Both take either kind of tower. The crew on each island climbs the ladder as soon as the tower is up. Choose **Shoot from here** and you start facing the ship.
- **The Rock.** A fifth post stands across the water, 100 to 145 metres from her. The posts by the village see little of a boat tied up on her far side, and the Rock sees all of it, but not the side of the village. The raiders notice when you stand there: the archers in the boats shoot at you more, new boats set out farther from you, three out of four boarding boats go round to the village side, and archers' boats row round to keep the ship between you and them. The first time in a round that a boat ties up where you cannot see it, a banner points you to the Rock. A banner that still waits for its turn when a round ends is dropped with it.
- **Boats.** Every raider comes by water, out from behind the rocks near the far shore. A skiff has a steersman at the stern, two rowers and up to three fighters. Aim at the steersman to see that he is one. Without him the boat runs wild for six seconds, until another man takes the oar. Fewer rowers make it slower, and an empty boat drifts off with the current.
- **Hooks.** A boat that comes alongside throws a hook over the ship's rail and ties up, and its men climb over one after the other. Shoot the hook and the boat lets go, and whoever is on the rope falls into the sea. The hook also drops when nobody is left in the boat, or when the round ends before it lands. It tries again nine seconds later, at most twice. Every other boat with boarders rows round her bow or stern and ties up on the side of the village.
- **Boarders.** Five guards on deck fight them hand to hand, and cut the ropes when nobody is on board. Raiders without an opponent break in the cabin door, behind which the passengers hide: up to three of them take about 0.3 to 0.5 health a second each. Fallen guards are replaced from the hold at the next wave.
- **Fire ships.** From the third wave unmanned boats full of oil jars make for the ship. A bolt at the jars blows them up, together with any boat within about seven metres. One that reaches the ship takes 10 health and sets her deck alight. Two sailors put out the fires, each in about four seconds, and until then every fire costs a little health.
- **Archers and javelins.** Some boats stay about 30 metres off and shoot. Others circle close by and throw javelins. A standard-bearer comes in one of the archers' boats.
- **Landing parties.** Raiders come ashore to knock out your defences. Archers and slingers shoot at you, fire archers can burn towers or hit the ship, and sappers can only reach towers on the mainland. During the blockade a boat heads for the eastern beach. If its two archers get ashore, they take up positions below the Harbour post and shoot at the ship as she comes in. A banner warns you when they land. Cover that beach with a tower or shoot the archers from the Harbour. A landing by itself costs the ship no health.
- **Tacfarinas.** In the last wave he comes out from behind the eastern rock on a galley with a ballista. You hear its drum first.
- **Practice.** Eight barrels float off the beach in place of the hanging pots, and two boats of scouts row in.

| Start | Phase | What to watch for |
| --- | --- | --- |
| 0s | Approach | Scouts land while you shoot at the barrels and build your first tower. |
| 45s | Oars in the water | Two boats of boarders and a landing party. |
| 1:15 | Grappling irons | Boarders from both sides, archers, javelins and a landing party. |
| 2:05 | Burning tide | Three fire ships, with fire archers and sappers ashore. |
| 3:07 | The blockade | Pairs of boats, javelins, three fire ships and an ambush on the eastern beach. |
| 4:24 | Tacfarinas | The galley, two boats and a last fire ship on the way to the gate. |

[strait.ts](src/strait.ts) holds the plan as plain numbers: the coast, the depth of the sea, the waves and the ship's way. [coast.ts](src/coast.ts) builds the scene, with cliffs from [crags.ts](src/crags.ts), plants from [foliage.ts](src/foliage.ts) and buildings from [monuments.ts](src/monuments.ts). [ship.ts](src/ship.ts) builds the merchant ship and [vessels.ts](src/vessels.ts) the other boats, on the measures in [hull.ts](src/hull.ts), [boats.ts](src/game/boats.ts) runs everything afloat and [foam.ts](src/game/foam.ts) draws the wakes and splashes. [rescue.ts](src/game/rescue.ts) builds the pier and stages the landing after a win. [water.ts](src/water.ts) draws the sea with the same shader as the river and the pools. Three long waves are added to its ripples. The shader and the boats work them out from the same list, so hulls ride the water you see without any fluid simulation. The rock, turf and pebbles are the photographs of the Mountain Gates.

## Arena

[Play Arena](https://breadandbolts.dmytrokrasun.com/arena), choose **Arena** on the menu map or open the single file with `#arena`.

The masons have left Pula's amphitheatre half built. A gate slams behind you and your nine comrades. The masons outside need five minutes to raise it, and Tacfarinas has men waiting in the passages. **Hold out together until it opens.** You have 100 bolts, and nobody gets a second life. You win if you are alive when the gate rises, and falling yourself ends the round. The results show how long you lasted and how many of the ten are still standing.

[![The unfinished arena from the sand](src/shots/arena.webp)](https://breadandbolts.dmytrokrasun.com/arena)

The low sun throws long shadows from the fluted columns. Boot prints lead out of the passages and hoofprints run between the two wheel ruts. Red linen hangs from lashed spars. Beyond the low western wall you can see sails on the Adriatic, and on the other side timber frames still hold up the unfinished arches.

The fight starts on the sand at once. Use the columns to break a bowman's line of sight. Press **Tab** or tap **Gallery** to move to the wooden platform over the south passage. Press **Tab** again or tap **Sand** to return. Each move starts an eight-second wait before you can switch again. Nothing on the screen points to raiders outside your view, so listen, watch the minimap and trust your team to cover your back.

Your team is the same as on the caravan road, with the same faces along the top left. Five with swords and shields stand in a ring around the place where you start and meet anyone who comes close to their posts. Four arbalesters inside the ring shoot at the nearest raider they can see. Nobody leaves the middle of the sand, so the chariot's track and the awnings are clear of friends. Raiders with blades go for whoever is close, but they prefer an arbalester to a swordsman, and you while your back is turned. Bowmen aim at your team more often than at you, and at you a little more every wave. While you are on the gallery, blades cannot reach you but still threaten the team. If nobody is left on the sand, the runners draw bows instead. Your own bolts hurt your comrades, so shoot past them.

The raiders keep moving. Archers on the sand reload on the run and stop only to aim, usually for a second or two. After a shot they look for a new place with a clear line to you, outside your view and away from each other. If you or their target steps behind a column, they go around it instead of shooting the stone. Aim at a runner with Focus and he may swerve, and a bolt that only just misses an archer can drive him to another spot.

More archers come over the top. They climb the back of the walls or step down through the seats on the eastern side, then shoot from the edge and move along it between shots. Marksmen do the same above the arches. They cannot be reached with a sword, so they are for you and the arbalesters.

There is no training period or tower building, and nobody replaces the fallen. Each new wave restores 35 of your health, up to 100, and half of a comrade's. Some groups come a few seconds early or late according to your health and recent accuracy. Raiders still standing carry over between waves.

| Elapsed | Wave | What to watch for |
| --- | --- | --- |
| 0:00 | Arena | Archers and knife runners come through the arches. The first two archers climb onto the walls after 20 seconds. |
| 0:48 | Crossfire | Marksmen climb up above the arches and archers onto the walls between them. Shoot a gold ring to bring a red awning down on the men underneath. |
| 1:48 | The bull pen | The gold ring on the west gate releases a bull. Its charge can hit you too. |
| 2:51 | No quarter | Shield bearers close in while slingers, marksmen and archers on the walls shoot from several sides. |
| 4:06 | Tacfarinas | The chief rides through the north arch and circles the sand in a chariot. Dodge the horses and wheels. You can win with the chief still alive. |

The four awnings and the pen each work once, from the start of the fight. [The plan](src/arena.ts) sets the height of each unfinished wall, where archers climb it, the entrances, cover and both animals' paths. [Pula](src/pula.ts) builds the limestone courses, seating, cranes and scaffolds. [The sand](src/sand.ts) stores the marks left by boots and hooves in one texture made at load time. [The coast](src/pula-coast.ts) draws the water, cliffs and trading ships. [The moving models](src/arena-props.ts) reuse the caravan's ox, wheel and timber work. [Rigging](src/game/rigging.ts) handles the falling cloth, stampede and chariot. [The fight](src/game/arena.ts) controls your two positions, the team and the raiders.

## Home, a prototype

Select the farmhouse at the end of the road on the menu map, open `/home` or add `#home` to the address of the single file.

You part with the last of your comrades in the morning. By late afternoon you can see the red roof of your farmhouse among the cypresses in the hills of Tuscany. A bolt strikes the gate. Tacfarinas has followed you home alone.

**The Last Duel** has no clock, waves, comrades, minimap or music. The first bolt is a warning. After that, one hit kills either of you. Both arbalests take 1.8 seconds to reload. You have the usual 100 bolts. If the last one misses and Tacfarinas is still alive, you lose.

Watch for a glint before he fires. He moves after each shot. Listen for the click of his lever and watch for bending wheat and birds taking flight. He can hear you running or shooting. Break a clay pot with a bolt to draw him away. He searches the last place he saw or heard you and loses the trail after 13 seconds without another clue.

Crouch in the wheat to hide until he gets close. Slip between the vines or through the olive grove, shoot through the gaps in the barn walls or take the outside stairs to the upstairs windows. The hill gives you a view across the fields but leaves you exposed. Once he falls, walk to the front door of the house with green shutters. The door swings slowly inward. Sunlight falls on fresh bread, a jug of wine, grapes and olives. The game stops on that view. Press Esc, click or tap to bring up the result and play again.

[Tuscany](src/tuscany.ts) brings together the [terraced hills and gravel track](src/home-land.ts), the [farmhouse and barn](src/home-buildings.ts) and the [vines, olives and wheat](src/home-flora.ts). The [late sunlight](src/farm-light.ts) reaches through the openings in both buildings. The [kitchen window](src/home-table.ts) casts fine shadows across the table. [Smoke](src/home-air.ts) rises from the chimney and, on Full graphics, chaff catches the sun. [The farm plan](src/farm.ts) sets the ground, buildings and cover for both of you. [The hunt](src/game/hunt.ts) controls what Tacfarinas sees and hears, where he searches and when he shoots.

## Built with AI

The game was built with AI coding agents: Claude Code with Claude Opus 5.5 and 5.6, and Codex with GPT-6.2 Sol and GPT-6.3 Astra. The portraits and the shouts are AI-generated too. The music is not: it is a [credited track](#sound).

So far it has taken, approximately:

- **Time:** 3 days, with 56 agent hours.
- **Prompts:** about 500.
- **Tokens:** 1.4 billion, mostly earlier context being re-read from the cache.
- **Cost:** it would have cost about $870 at API prices.

## License

The code is released under the [MIT License](LICENSE). Third-party textures, music, sounds and fonts keep their own licenses, listed in the [asset credits](src/tex/CREDITS.txt) and [font credits](src/fonts/CREDITS.txt).
