# Little Comet: Wake the Worlds

A space slingshot game for the family arcade (made for Chance, age 7, and
anyone who likes space). Pull back on a little comet and let go. It flies
through real gravity: every world pulls on it by its mass over the
distance squared. Fly close to a sleeping world and it wakes up: its
colors come back, it glows, and it adds its note to the song of that
solar system. Wake every world to finish a level and learn a true fact.

There are 23 levels, from Mercury out to other stars and galaxies and
back home to the whole solar system, plus: Today's Sky (a new sky every
day that lights stars in real constellations), Surprise Sky, Make a Sky
(build your own solar system), Sky Song (play the worlds you woke like a
piano), the Space Album (a card and a true fact for every real world),
the Comet Shop (tails and sparkles for stardust), Pip (a pretend star
friend who shows you a way) and the Grand Finale show.

Play it: `comet.html` (in the arcade) or the single-file build
`dist/little-comet.html`, which runs from a download with no internet.

## Files

| File | What it is |
|---|---|
| `comet.html` | the page: title screen and tiles, level grid, HUD, win card, Pip, and the screens for the shop, Sky Song, Make a Sky, Night Sky, Space Album and the finale |
| `comet.js` | the game: levels, gravity, the comet, worlds, music, input, camera, and every mode above (each has its own commented section) |
| `tools/build-comet.js` | makes the playable single-file build |
| `dist/little-comet.html` | the latest build (one file, three.js inside) |
| `dist/little-comet-build-NN.html` | every build, kept |
| `tests/comet/play.js` | plays it like a child would, tall and wide screens, plus the build from disk |
| `tests/comet/solve.js` | proves every level, and Today's Sky for 8 sample days, can be finished (searches launches through the real gravity) |

## Build and test

```
python3 -m http.server 8770          # from the repo root, leave running
node tools/build-comet.js            # bump BUILD.n in comet.js first for a new build
node tests/comet/play.js             # must say: all checks passed
node tests/comet/solve.js            # must say: all levels solvable
```

## How it works (short)

- Physics: fixed 1/240 s steps; the worlds' clock moves with the steps,
  and the worlds hold still while a finger is aiming, so the dotted path is
  exactly where the comet will go.
- Levels come in chapters on the title screen: Our Solar System (1 to 10), Stars and a Black Hole (11, 12) and Real Planets of Other Stars (13 to 18: Proxima Centauri, TRAPPIST-1, Kepler-16, 51 Pegasi, HR 8799, Kepler-90) Far, Far Away (19 to 22: the Orion Nebula, a pulsar, the middle of the Milky Way, Andromeda and friends) and The Grand Finale (23: our whole solar system, all 8 planets around the Sun). Every planet in chapter 3 is real; orbit sizes and speeds are squeezed to fit the screen but keep their order. A star in the middle of a level lights its planets from where it is.
- New things in Far, Far Away: colored nebula clouds slow the comet a little (`L.clouds`), a pulsar's two beams sweep around and give a zoom when you fly through one (`L.beams`), baby stars and the stars around Sagittarius A* wake from dim to bright (`baby`), and galaxies are flat spirals (or cloudy blobs for the Magellanic Clouds) you can wake (`galaxy`). All of these are in `extras()`, used by both the dotted path and the flight, so the path is still exact.
- A world is woken when the comet passes inside its faint ring
  (`wakeR`). Touching a world (or an asteroid, or the black hole) sends the
  comet back to its nest. Flying off the map or for 22 s does too.
- Stars: 3 for finishing in `par` launches or fewer, 2 for one more, 1 after that.
- Tall screens turn the view sideways so the long side of the map runs up
  the screen and you launch from the bottom.
- The comet's tail points away from the Sun, like a real comet's.
- Each world has a note in a five-note scale; awake worlds play together.
- Little Comet has a face: it blinks, smiles when a world wakes, and says "oh!" when you pull back hard.
- Pip, a pretend star friend, talks in a bubble at the bottom (opposite the nest). Tap Pip and it searches launches with the game's own gravity, holds the worlds still, and shows a gold path and a gold ring to pull back to. The dotted line turns gold when your pull matches.
- Pip helps (title switch, on by default): wake-up rings 30% bigger, a longer dotted path, and Pip offers help after one miss instead of two. `solve.js` proves the levels with helper off.
- Today's Sky (title screen): a pretend sky made from today's date on the device (no internet), the same all day. `genSky` builds it from a seed; `checkSky` proves it can be finished with a greedy search through the real gravity and sets its par (it tries new seeds until one works). The first win of the day lights the next star in My Night Sky. Surprise Sky makes a new one any time (no star).
- My Night Sky: 31 stars in 5 real constellations, lit one per day in order: the Big Dipper, Cassiopeia, Orion, Cygnus the Swan and the Little Dipper (`CONS`). Lines join lit stars; a finished constellation shows a true fact. `solve.js` also checks skies made for 8 different days.
- Space Album (title screen): a card for every real world in the levels (66), each with a picture and a true fact (`FACTS`, or `LEVEL_FACTS` for a whole system). Waking a world in a level gives its card ("📖 New card!"); saves from before the album get cards for every level they already finished. Tap a card to see the world big and spinning; ◀ ▶ flip through. Pretend worlds (Dancing Stars, the Black Hole) are labeled pretend.
- The Grand Finale (title tile, opens after level 23 is won, and from level 23's win card): the camera rises and circles the awake solar system with orbit lines while the planets sing the Great Song (`GREAT_SONG`, on the Sky Song keys) with fireworks, then a Little Comet Captain card shows levels, stars, album cards and Night Sky stars. Skip ⏭ jumps to the card.
- Make a Sky (title screen): pick a kind of world (rocky, ocean, red, giant, ringed, ice, moon) and tap space; it goes into a circular orbit around your star at that distance, and farther worlds go around more slowly (Kepler's third law, `orbitT`). Moons go around the planet you tap next to. Tap the star to switch between a Sun-like star, a red dwarf and a blue star (each with a true fact). Pop takes a world away. Up to 10 worlds, with pretend names. Then ☄️ Fly! plays it like a level (Pip helps there too). Made skies are labeled pretend and never change level stars.
- Sky Song (title screen, `KEYS` in `comet.js`): every world you wake in the levels becomes a key you can tap. The eight planets go from Neptune (lowest note) to Mercury (highest), like a piano, plus the Moon, Pluto, the two stars and the black hole. Gas giants, ice giants, rocky planets, moons, stars and the black hole each have their own sound. Record a song (up to 30 s), play it back, or let Pip play one. Little Comet zooms to each world as it sings.
- The Comet Shop (title screen) trades stardust for tails (colors) and sparkles (little shapes left behind). Prices are in `TAILS` and `SPARKS` in `comet.js`.
- Saved in `localStorage` key `arcade.comet.v1` (stars, stardust, sound, last level, your made sky, the days you woke Today's Sky, how many Night Sky stars are lit, your album cards, helper on or off, whether you met Pip, your recorded Sky Song, the tail and sparkles worn, and what was bought). Never delete or reset it.

## Rules for changes

- Kid-safe, gentle, nothing scary. No sign-in, no data collection, nothing that talks to the internet.
- Facts stay true. Pretend things are labeled as pretend.
- No em dashes in anything a child reads or hears.
- Never lose a player's saved progress; add new save fields with defaults.
- Every level must stay solvable (`tests/comet/solve.js`).
- Each new build gets the next `BUILD.n`, a line in the build log below, and a kept copy in `dist/`.

## Build log

| Build | Date | What changed |
|---|---|---|
| 1 | 2026-12-18 | The first build: 12 levels (Mercury, Mercury and Venus, Earth and the Moon, Mars, the Asteroid Belt, Jupiter, Saturn, Uranus, Neptune, Pluto and Charon, Dancing Stars, the Black Hole), real gravity, waking worlds, a song per solar system, stardust, stars, true facts, a single-file build. |
| 2 | 2026-12-18 | The Comet Shop: spend stardust on 7 tail colors (up to Rainbow) and 6 kinds of sparkles (stars, hearts, snowflakes, music notes, bubbles), with Little Comet flying loops to show them off. Little Comet gets a face that blinks, smiles when a world wakes up, and says "oh!" when pulled back hard. Old saves keep working. |
| 3 | 2026-12-18 | Pip, a pretend star friend, joins the game. Pip says something at the start of each level, cheers when you wake a world, and after a miss offers help: tap Pip and it finds a good launch, holds the worlds still, and shows a gold path and a gold ring to pull back to (your dotted line turns gold when you match it). A "Pip helps" switch (on to start) makes the wake-up rings bigger and the dotted path longer for small hands. |
| 4 | 2026-12-18 | Sky Song: the worlds you wake become an instrument. Tap Neptune for the lowest note and Mercury for the highest, plus the Moon, Pluto, the two stars and the black hole, each with its own sound. Record your own song and play it back, or let Pip play one, while Little Comet zooms to each world as it sings. Winning a level for the first time says which worlds joined your Sky Song. |
| 5 | 2026-12-18 | Real planets of other stars: a new chapter of 6 levels with true facts, Proxima Centauri (the closest star), TRAPPIST-1 (7 Earth-sized planets), Kepler-16 (a planet with two suns), 51 Pegasi (the first planet found around a Sun-like star), HR 8799 (four giant planets photographed by astronomers) and Kepler-90 (8 planets, like ours). Stars light their planets from the middle. The title groups levels into chapters, Little Comet flies loops behind it, and a tall title can scroll all the way to the top. |
| 6 | 2026-12-18 | Make a Sky: build your own pretend solar system. Pick rocky, ocean, red, giant, ringed or ice worlds and tap space to put them in orbit, give planets moons, tap the star to make it a Sun-like star, a red dwarf or a blue star, and watch the far worlds go around more slowly, just like real ones. Then fly the comet through it and wake everything up. Your sky is saved. |
| 7 | 2026-12-18 | Today's Sky, Surprise Sky and My Night Sky. A new pretend sky is made every day (Pip checks it can be finished first), and waking it lights one star in a real constellation: the Big Dipper, Cassiopeia, Orion, Cygnus the Swan and the Little Dipper, 31 stars in all, each finished picture with a true fact. Surprise Sky makes a new sky any time. The title now has six big tiles for all the ways to play. |
| 8 | 2026-12-18 | Far, Far Away: a new chapter of 4 levels. The Orion Nebula, where colored gas clouds slow you down and you wake baby stars around the Trapezium; a pulsar whose lighthouse beams give the comet a zoom, with the first planets ever found around another star; the giant black hole Sagittarius A* in the middle of our galaxy, with fast stars like S2; and whole galaxies to wake: the Milky Way, its two Magellanic Clouds, Andromeda and Triangulum. |
| 9 | 2026-12-18 | The Space Album: a card for each of the 66 real worlds in the levels, with a picture and a true fact (Ganymede is bigger than Mercury, Titan's rain is not water, S2 helped win a Nobel Prize). Waking a world gives its card, old saves get cards for levels already finished, and tapping a card shows the world big and spinning. |
| 10 | 2026-12-18 | The Grand Finale. Level 23 brings Little Comet home to our whole solar system, all 8 planets around the Sun at once. Winning it (or tapping the new 🎆 tile) starts a show: the camera rises and circles the awake planets and their orbits while they sing the Great Song together, with fireworks in every color, and then a Little Comet Captain card shows everything you did. Today's Sky is also quicker to make. |
