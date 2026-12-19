# Little Comet: Wake the Worlds

A space slingshot game for the family arcade (made for Chance, age 7, and
anyone who likes space). Pull back on a little comet and let go. It flies
through real gravity: every world pulls on it by its mass over the
distance squared. Fly close to a sleeping world and it wakes up: its
colors come back, it glows, and it adds its note to the song of that
solar system. Wake every world to finish a level and learn a true fact.

Play it: `comet.html` (in the arcade) or the single-file build
`dist/little-comet.html`, which runs from a download with no internet.

## Files

| File | What it is |
|---|---|
| `comet.html` | the page: title screen, level grid, HUD, win card |
| `comet.js` | the game: levels, gravity, the comet, worlds, music, input, camera |
| `tools/build-comet.js` | makes the playable single-file build |
| `dist/little-comet.html` | the latest build (one file, three.js inside) |
| `dist/little-comet-build-NN.html` | every build, kept |
| `tests/comet/play.js` | plays it like a child would, tall and wide screens, plus the build from disk |
| `tests/comet/solve.js` | proves every level can be finished (searches launches through the real gravity) |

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
- Sky Song (title screen, `KEYS` in `comet.js`): every world you wake in the levels becomes a key you can tap. The eight planets go from Neptune (lowest note) to Mercury (highest), like a piano, plus the Moon, Pluto, the two stars and the black hole. Gas giants, ice giants, rocky planets, moons, stars and the black hole each have their own sound. Record a song (up to 30 s), play it back, or let Pip play one. Little Comet zooms to each world as it sings.
- The Comet Shop (title screen) trades stardust for tails (colors) and sparkles (little shapes left behind). Prices are in `TAILS` and `SPARKS` in `comet.js`.
- Saved in `localStorage` key `arcade.comet.v1` (stars, stardust, sound, last level, helper on or off, whether you met Pip, your recorded Sky Song, the tail and sparkles worn, and what was bought). Never delete or reset it.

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
