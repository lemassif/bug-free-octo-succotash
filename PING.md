# PING! The Bat Who Sees With Sound

A brand new kind of game for the family arcade (made for Chance, age 7).
Dot is a little bat in a pitch-dark cave. She sees with sound, the way real
bats do. Tap PING and she squeaks: a ring of sound spreads out, and the
rock lights up at the moment the sound reaches it. Then the echoes come
back to her ears, sooner from close rock and later from far rock, and from
the left or the right (try headphones!). The glow fades, but Dot remembers
a little of the cave.

Not all rock sounds the same. Hard rock glows bright and echoes strong.
Soft green moss glows dim and fuzzy, and its echo is quiet, because soft
things soak up sound. Crystals glow in pastel colors, poke out of the wall,
and sing a little note back when the sound reaches them. Calm pools of water
shine like a mirror and ripple when the squeak touches them, and Dot can skim
a pool to sip, the way real bats drink while they fly.

Tap LISTEN and Dot holds still and listens: every lost pup calls in turn,
and little sound waves around Dot point to each one (bigger when it is
close). Once every pup is found, Mama answers instead. The Echo Picture in the
corner shows each echo as a bar when it comes back: close rock answers fast
(near the left), far rock answers slow (near the right).

Every cave also hides a bat friend: a real kind of bat, fast asleep upside
down in a quiet corner. Squeak to see it, touch it to say hello, and its card
goes in the **Bat Album** (on the title screen) with a true fact. Two more
cards are earned: eat every moth in a cave (Pallid Bat) and finish all 8
caves (Flying Fox).

In caves 4, 7 and 8 a **Song Door** of glowing crystal blocks the way to a
pup. Fly close and it sings a little tune (3 or 4 notes) while its crystals
light up. Copy the tune on the four crystal pads and the door opens. A wrong
note is fine: the door just sings again (🔁 also sings it again).

After cave 3, the **Night Forest** opens: 3 levels of open night air between
the ground and the leafy roof, with tree trunks (hard wood, a strong echo)
and round leafy crowns (soft, a quiet echo). The moths here have ears, the way
many real moths do: a moth that hears Dot's squeak zips away. Sneak up close
first, then squeak, or just catch them quietly.

After cave 5, **Under the Sea** opens: 3 levels where you play Nim, a young
dolphin. The PING button becomes CLICK (dolphins find their way with clicks),
lost calves whistle instead of eep, fish are the snacks, light shines down
from above and bubbles rise. Sound moves about 4 times faster in water, so
the ring of sound is faster and reaches farther. Three sea animals that use
sound hide asleep in the reefs (Harbor Porpoise, Beluga, Sperm Whale), so
the album is now the **Echo Album**.

**✏️ Make a Cave** (on the title) is a cave maker: drag to dig tunnels (or fill
rock back in), tap to hide pups and moths, paint singing crystal and soft
moss on the walls, pick a color, and press Play so Papa can find the pups.
Before it plays, the Maker checks that Dot can reach every pup and moth; any
she cannot reach are shown in red. Three caves are kept, saved at every change.

Gentle things to listen for: water **drips** form on the ceiling and fall
(you hear each splash from its own side, the splash makes a tiny ring of
sound, and a drop on Dot just goes "plop!"), tree **roots** dangle into some
caves and swish as Dot brushes past, and in some caves the **air moves** (a
current in the sea) and gives Dot a gentle push, with specks of dust drifting
along. And the **music grows**: each pup you find adds a part to the song,
until the whole song plays when everyone is home.

Stuck? Tap **💡** (or just wait a while without finding anyone) and a friend
comes to help: **Glimmer**, a little glowworm on a silk thread (real
glowworms live in caves and glow to catch bugs), or under the sea **Flick**,
a lanternfish (real lanternfish make their own light). The helper gives a
listening tip and lights a short glowing trail toward the nearest lost pup,
or home to Mama, or to a shut Song Door if that is what is in the way.

Finish Big Bat Home and the **🌅 Bat Flight** opens: at sunset, hundreds of
bats pour out of a cave mouth, swirl up in a spiral and stream across the
sky, the way millions of real bats leave Bracken Cave in Texas on summer
evenings. Hold a finger on the sky and Dot (with Mama and the pups) leads the
stream there; tap PING to squeak. True captions tell the story.

Lost pups call "eep!" from the dark. Follow the sound (a pink ripple and an
arrow help), touch a pup and it follows Dot. Bring every pup home to Mama
to finish the cave. Moths are snacks.

Play it: `ping.html` (in the arcade) or the single-file build
`dist/ping.html`, which runs from a download with no internet.

## Files

| File | What it is |
|---|---|
| `ping.html` | the page: title screen, cave grid, HUD, PING button, result card |
| `ping.js` | the game: drawing (2D canvas), flying, the sound ring, echoes and all the sound, pups, moths, screens |
| `ping-engine.js` | the caves and the levels, with no graphics (runs in Node too): carving, raycast, collision, paths. Must not import anything. |
| `tools/build-ping.js` | makes the playable single-file build |
| `dist/ping.html` | the latest build (one file, the engine inside) |
| `dist/ping-build-NN.html` | every build, kept |
| `tests/ping/engine.mjs` | proves every level (caves, forest, sea): the same every time, solid edges, Dot can reach every pup, moth, pool and bat friend, each Song Door really blocks a pup but its front is reachable, a pretend Dot flies to every pup with the wind on, she cannot fly through rock, and the Cave Maker's reach check |
| `tests/ping/play.js` | plays it in a real browser: a squeak lights rock as the ring spreads, Dot is steered along a path to the pup and home, crystals, pools, LISTEN, the Echo Picture, bat friends and the album, Song Doors, forest moths, the sea, the Cave Maker, drips, roots, wind, music, Glimmer, the Bat Flight, every level finished, saves, tall and phone screens, the build from disk |

## Build and test

```
python3 -m http.server 8770          # from the repo root, leave running
node tests/ping/engine.mjs           # must say: all checks passed
node tools/build-ping.js             # bump BUILD.n in ping.js first for a new build
node tests/ping/play.js [shotDir]    # must say: all checks passed (screenshots go to shotDir)
```

When files change, bump `CACHE` in `sw.js`, and add any new file to its `ASSETS`.

## How it works (short)

- **Caves** (`ping-engine.js`): a grid, 1 is rock and 0 is air. From each
  level's seed, a main tunnel wanders away from home, side tunnels branch
  off, and a few dead-end pockets are added; then corners are rounded.
  Pups wait at the far ends, farthest first. Moths go in roomy air.
- **A squeak**: 480 rays go out in a circle (`raycast`, cell by cell). Each
  ray lights the rock it hits at time distance / `SOUND_SPEED` (slowed way
  down so you can watch it), plus the wall cells beside it. The rock's
  glow fades over `FADE` seconds to `MEM` (what Dot remembers).
- **What walls are made of** (`dress` in `ping-engine.js`): after carving,
  a second set of random numbers (so the cave shape never changes) paints
  patches of moss and clusters of crystal on the wall cells and lays calm
  pools on flat bits of floor (`cave.mat`: 0 rock, 1 moss, 2 crystal, 3 the
  floor under water). Each level sets how many (`moss`, `crystals`, `pools`).
  The first time Dot hears each kind, she says what it is (`S.seen`).
- **Echoes**: the circle is split into 16 parts. The closest rock in each
  part sends back an echo at time 2 × distance / `SOUND_SPEED`, panned left
  or right by its direction, quieter when far. That is real echolocation:
  the time an echo takes tells you how far away the rock is. The echo
  sounds like what it hit: quiet and dull from moss, bright from crystal,
  clean from water.
- **LISTEN** (`listen()`): Dot stops for a moment and each lost pup's next
  call is moved up, one after another, so she hears them all in stereo; a
  wave points to each (`game.hears`). With no pups left, Mama calls.
- **The Echo Picture** (`echoPicture()`): each of the 16 echoes from the last
  squeak becomes a bar at time 2 × distance / `SOUND_SPEED` on a line from
  "near" to "far", taller when louder, colored by what it hit.
- **Song Doors** (`placeDoor` in the engine): tries spots along the main
  tunnel and keeps the first one where a 2-cell-thick wall across the tunnel
  really blocks a pup, while home can still reach the door's front. The
  door is kept apart (`cave.door.cells`), so the cave itself stays open; the
  game fills those cells when the level starts and clears them, from the
  middle out, when the song is copied. `closedGrid()` gives the shut grid
  for the tests. The song comes from the level's seed.
- **The Night Forest** (`makeForest`): a ground line and a leafy roof from
  two gentle waves, then trees every 8 to 15 cells: a 2-cell trunk, a round
  crown that always stays 4 rows below the roof (so Dot can fly over), and
  sometimes a branch. `reachMap()` floods from home, and pups (beside trunks,
  farthest first) and moths only go where Dot can fly. Leaves are soft (moss
  in `cave.mat`). Levels with `dodge` have moths that hear: a moth within 9
  cells that the ring reaches zips up to 4 cells away from Dot, only to a
  roomy spot she can still reach (`flee()`). `unlockAfter` lets the forest
  open after cave 3.
- **Under the Sea**: sea levels are carved like caves, with `world: 'sea'`,
  `speed` (cells per second for the ring, 60 instead of 30) and `range` (34
  instead of 26); the game reads them into `SPEED` and `RANGE`. `WT` holds the
  words and icons for each world (pup or calf, moths or fish, PING or CLICK).
  `critter()` draws Dot, the pups and Mama as bats, or as dolphins in the sea.
- **Drips, roots and wind** (`extras()` in the engine, its own random
  numbers): drips hang from a ceiling over at least 4 cells of open air;
  roots hang from a ceiling and are never solid; breezes sit on the main
  tunnel and push at most `WIND_PUSH` (2.6 cells/s², Dot flies at 7 cells/s).
  `tests/ping/engine.mjs` flies a pretend Dot (the game's own steering and
  bumping) from home to every pup in each windy level with the wind on, to
  prove the wind never stops her. Music (`musicStep`): 4 parts (bass,
  arpeggio, bells, high notes); the share of pups found picks how many play.
- **The Bat Flight** (`startShow`, `showStep`, `drawShow`): 320 to 520 bats,
  each drawn from one of 4 tiny pictures made once (fast on an iPad). A bat
  leaves the cave mouth, spirals up a column, then joins the stream that
  follows Dot's trail. The sky is an after-sunset glow with no sun drawn.
  When the iPad sleeps or switches apps, the sound is paused.
- **The helper** (`hint()`, `helperStep()`, `drawHelper()`): comes when 💡
  is tapped, or after 45 seconds with no pup found. The trail is the first
  21 steps of the engine's `path()` to the nearest lost pup (or home, or the
  door's front when a shut door blocks the way), glowing one after another.
- **The Cave Maker**: a made cave is a 48 x 30 drawing saved as text in
  `S.made[slot]` (`g`: 1 rock / 0 air per cell, `m`: 0 rock / 1 moss /
  2 crystal, home, pups, moths, theme). `madeCave()` in the engine turns it
  into a playable cave (touching crystal cells sing as one cluster), and
  `checkMade()` uses `reachMap()` to list any pup or moth Dot cannot reach.
  A made cave plays with `game.li = -1`, so it never touches cave progress
  (`S.madeWins` counts wins).
- **Bat friends** (`BATS` in `ping-engine.js`): ten real species with facts
  checked against good sources. Each level names its `friend`; the engine
  puts it in a dead-end pocket away from home and the pups, only where Dot
  can fly (`cave.friend`). Cards are kept in `S.album`; the two earned cards
  are also given to old saves that already qualify (`bonuses()`).
- **Pups** call every 3 to 5 seconds from where they are (panned, quieter
  when far), with a pink ripple and an arrow at the screen edge. A found
  pup follows Dot's own path, so it never goes through rock.
- **Dot** flies toward a held finger (or arrow keys), glides when let go,
  and bonks gently off rock (`collide`). She can feel rock right next to
  her, and Mama's roost always glows a little.

## Caves

| # | Name | Pups | Moths | Teaches |
|---|---|---|---|---|
| 1 | Hello, Dark | 1 | 5 | a squeak lights up the walls |
| 2 | Listen! | 2 | 7 | follow a pup's call |
| 3 | Twisty Tunnel | 2 | 9 | squeak often in tight places |
| 4 | Crystal Cave | 3 | 10 | find them all, then go home |
| 5 | Far Echo | 3 | 12 | fast echo is close, slow echo is far |
| 6 | Moth Party | 3 | 24 | bats find food by sound too |
| 7 | Deep Down | 4 | 16 | which pup is farthest? |
| 8 | Big Bat Home | 5 | 20 | the biggest cave |
| 9 | 🌲 Night Forest | 2 | 10 | moths can hear bats and dodge |
| 10 | 🌳 Tall Trees | 3 | 12 | many bats sleep in trees |
| 11 | 🌼 Moth Meadow | 4 | 18 | tiger moths click back |
| 12 | 🐬 Blue Lagoon | 2 | 8 fish | dolphins see with clicks |
| 13 | 🌿 Kelp Forest | 3 | 12 fish | each dolphin has its own whistle |
| 14 | 🐠 Deep Reef | 4 | 16 fish | sound is 4 times faster in water |

## Rules for changes

- Kid-safe and true. Every fact is real and checked. Nothing scary: the
  dark is cozy, Dot is cute, a bump is a gentle "bonk", nobody gets hurt.
- Original work only. No copying another game's levels, art, names or music.
- Saves are never lost: the key is `arcade.ping.v1`
  (`{ done, moths, sound, last, seen, album, made, madeWins }`). Add fields; never rename or reset.
- Every cave must stay finishable: `tests/ping/engine.mjs` must pass.
- It must run smoothly on an iPad.
- No em dashes in anything a child reads or hears.

## Build log

| Build | Date | What changed |
|---|---|---|
| 1 | 2026-12-19 | The first build: 8 dark caves, a squeak you can see, echoes you can hear in stereo, lost pups that call and follow, moths, a true bat fact in each cave, saves, sound. |
| 11 | 2026-12-19 | The Sunset Bat Flight: after Big Bat Home, fly with hundreds of bats pouring out of a cave at sunset, spiraling up and streaming across the sky where your finger leads (true captions about Bracken Cave); a button for it on the title and on the Big Bat Home result; the sound pauses when the iPad sleeps or switches apps. |
| 10 | 2026-12-19 | A helper when you are stuck: tap 💡 (or wait 45 seconds) and Glimmer the glowworm (Flick the lanternfish under the sea) comes with a listening tip and a glowing trail toward the nearest lost pup, home, or a shut Song Door; both helpers are original and teach a true fact about animals that make light. |
| 9 | 2026-12-19 | Gentle challenges and music: water drips that fall and splash (each splash is heard from its side and lights a little rock; a drop on Dot goes plop), tree roots that dangle and swish, moving air (a current in the sea) that gently pushes Dot, proven in the tests by a flight with the wind on; music that grows one part at a time as pups are found. |
| 8 | 2026-12-19 | The Cave Maker: draw your own cave (Dig, Rock, Pup, Moth, Crystal, Moss, 5 colors, 3 save slots, saved at every change), then press Play so Papa can find the pups; before it plays, any pup or moth Dot cannot reach is shown in red; after a win, "Change it" goes back to the Maker. |
| 7 | 2026-12-19 | Under the Sea: 3 new levels (opens after cave 5) where you play Nim, a young dolphin who CLICKS; calves whistle (each dolphin has its own whistle), fish are snacks, light shafts and bubbles; the sound ring is twice as fast and reaches farther because sound is faster in water; Harbor Porpoise, Beluga and Sperm Whale join the album, now the Echo Album. |
| 6 | 2026-12-19 | The Night Forest: 3 new levels among the trees (opens after cave 3), with trunks that echo strong and leafy crowns that echo soft; moths that hear Dot's squeak zip away (true: many moths have ears), so you sneak up close; 3 new album bats (Eastern Red, Hoary, Brown Long-eared); the title groups levels by world. |
| 5 | 2026-12-19 | Song Doors: in caves 4, 7 and 8 a crystal door blocks the way to a pup; it sings a tune and opens when you copy it on four crystal pads (a listening memory game, wrong notes just replay the song); the tests prove each shut door really blocks a pup and its front is reachable; a fix for a rare bump that could push Dot into rock when she sat exactly on a rock's edge. |
| 4 | 2026-12-19 | The Bat Album: a real bat sleeps hidden in each cave (Little Brown, Egyptian Fruit, Honduran White, Bumblebee, Spotted, Mexican Free-tailed, Fishing and Long-nosed bats); squeak to see it, touch it to keep its card and true fact; Pallid Bat and Flying Fox cards are earned; bats drawn with their own colors, ears, spots and noses. |
| 3 | 2026-12-19 | New ways to listen: a LISTEN button (Dot holds still, every lost pup calls in turn and sound waves point to each; Mama answers when all are found), the Echo Picture (each echo pops up as a bar when it comes back, close rock fast and far rock slow), L key, a headphones tip on the title. |
| 2 | 2026-12-19 | The sound show: walls are hard rock, soft moss (dim glow, quiet echo), crystal (pastel glow, little crystals, each cluster sings a note back) or calm water (mirror echo, ripples when the squeak touches it); Dot sips from pools as she skims them; a softer, prettier sound ring; Dot says what each new kind of wall is the first time she hears it. |
