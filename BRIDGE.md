# Little Engineer: Bridges

An engineering game for the family arcade (made for Chance, age 7, and
anyone who likes to build things). A river canyon needs a bridge. Pick a
material, drag from a red bolt to lay a beam, and build a bridge. Then tap
TEST and a real vehicle drives across. Every beam glows green (easy),
yellow (working hard) or red (about to snap). If a beam is pushed or pulled
past its strength it snaps, and the bridge may fall in the river. Fix it
and try again. Build it for less money to earn more stars.

No stars in the sky, no planets: this one is all engineering.

Play it: `bridge.html` (in the arcade) or the single-file build
`dist/little-engineer.html`, which runs from a download with no internet.

## Files

| File | What it is |
|---|---|
| `bridge.html` | the page: title screen, level grid, HUD, teach bubble, stress legend, result card |
| `bridge.js` | the game: the 3D canyon, beams, vehicles, building by touch, the test run, sound |
| `bridge-engine.js` | the physics and the levels, with no graphics (runs in Node too). Must not import anything. |
| `tools/build-bridge.js` | makes the playable single-file build |
| `dist/little-engineer.html` | the latest build (one file, three.js and the engine inside) |
| `dist/little-engineer-build-NN.html` | every build, kept |
| `tests/bridge/engine.mjs` | proves every level: the idea bridge wins within budget, no bridge falls, a flat road with no triangles fails; broken pieces hang, fall and splash; four kinds of My Canyon can be crossed; trains need stiffness; plain concrete cracks when pulled; the boat lanes stay clear; the load test stops in the middle and every idea passes it; drawbridges open in time for the boat and close before the car |
| `tests/bridge/play.js` | plays it in a real browser: dragging beams, every level's idea bridge, X-ray, follow camera, a breaking bridge with slow motion, Rivet's hints, eraser, Move, Mirror, pinch zoom, My Canyon, My Bridges, saves, a tall screen, and the build from disk |

## Build and test

```
python3 -m http.server 8770          # from the repo root, leave running
node tests/bridge/engine.mjs         # must say: all checks passed
node tools/build-bridge.js           # bump BUILD.n in bridge.js first for a new build
node tests/bridge/play.js [shotDir]  # must say: all checks passed (screenshots go to shotDir)
```

When files change, bump `CACHE` in `sw.js`, and add any new file to its `ASSETS`.

## How it works (short)

- **Physics** (`bridge-engine.js`): joints are particles (Verlet), and every
  beam is a distance constraint solved with XPBD (STEP 1/240 s, 24
  iterations). The force in a beam comes from its constraint multiplier;
  stress is that force over the material's tension or compression limit.
  Above 1 the beam snaps. Cables have no compression strength, so they go
  slack instead of pushing.
- **The vehicle** is 2 wheels joined by a stiff axle. Wheels roll on road
  beams only (and the land), and push the two joints of the beam they sit
  on in proportion to where they are on it. A motor drives them toward the
  vehicle's speed.
- **Materials**: road (the deck, the only thing wheels touch), wood (cheap,
  weak, up to 3.5 m), steel (strong, stiff, up to 4 m), cable (pull only,
  up to 11 m), track (the deck for trains, up to 3 m), concrete (cheap and
  very strong in a squeeze, weak in a pull), reinforced concrete (strong both
  ways), piston (a hydraulic piston that changes length to lift a
  drawbridge). The cost is coins per meter.
- **Trains**: `lv.train` lists the cars (`loco`, `wagon`); couplers keep them
  `COUPLER` apart. `lv.maxSag` is the stiffness limit; the engine keeps the
  deepest sag of any track joint while the train is over the river
  (`sim.sag`), and a sag past the limit ends the test as `bent`.
- **Design format**: a list of beams `[x1, y1, x2, y2, material]` on a 0.5 m
  grid. Joints at the same point are shared. The level's bolts (anchors,
  piers and tower tops) never move.
- **Force X-ray**: during a test, 🩻 shows tension (blue, arrows out) and
  compression (orange, arrows in) on every beam.
- **Rivet and the report**: `hint()` runs `runTest` on the design and marks
  the first beam to snap (or the hardest-working one). `reportHTML()` builds the
  report card from each beam's `pullMax` and `pushMax`. Safety factor = 1 over
  the highest share of strength any beam reached.
- **Breaking**: `split()` in the engine turns a snapped beam into two stiff
  halves (`sim.stubs`) with new joints at the break. The river (`WATER`) slows
  anything that falls in and `RIVERBED` stops it. `sim.events` lists every
  snap and splash with its time. The game keeps a snapshot of every drawn
  frame (`game.rec`) so the replay can play it back.
- **Touch**: one finger builds; two fingers pinch and pan (`VIEW` zoom and
  pan on top of the camera that frames the level). A pinch cancels any beam
  being dragged, so it never builds by accident.
- **Mirror**: beams are reflected about the middle of the river
  (`mirrorX()`), which is a half-meter grid line on every level.
- **My Canyon**: `makeCanyon(cfg)` in the engine turns `{ gap, pier, towers,
  low, vehicle }` into a level (LI is -1 in the game). The tests prove four
  canyons can be crossed.
- **My Bridges**: each kept bridge is `{ name, lv, cfg, design, cost, when,
  thumb }`; the picture is a 192x120 JPEG taken from the 3D view. Up to 40.
- **Boats and weather**: `lv.lane` is `[x0, x1, top]`, a box from the water
  up to `top`; `hitsLane()` refuses any beam that crosses it (touching the
  edge is fine). `lv.sky` is `day`, `sunset`, `rain` or `dusk`.
- **Load test**: `makeSim(lv, design, { stopMid: true })` makes the vehicle
  stop with its middle over the middle of the river for `LOAD_WAIT` seconds.
  The tests prove every idea bridge passes it.
- **Drawbridges**: `lv.draw = { up, down, boat, go, ext, lane }`. Every piston
  beam's rest length follows `drawOpen()` (0 shut, 1 open) up to `ext` times
  its built length. At time `boat` the engine checks `laneBlocked()`; if any
  beam is in the lane the test ends as `blocked`. The vehicle waits until `go`.
- **Stars**: any crossing is 1 star; at or under budget is 2; at 80% of
  budget or less is 3.

## Levels

| # | Name | Vehicle | Teaches |
|---|---|---|---|
| 1 | First Bridge | Little car | a road from bolt to bolt |
| 2 | Triangles | Little car | a truss under the road |
| 3 | The Pier | Little car | a rock pillar in the river |
| 4 | Steel | Truck | steel is stronger and reaches farther |
| 5 | Hang It | Truck | cables from towers |
| 6 | The Arch | Truck | an arch below the road |
| 7 | The School Bus | School bus | a pier and lots of triangles |
| 8 | Island Hop | Truck | two gaps, two bridges |
| 9 | Long and High | Truck | long span with cables and steel |
| 10 | Cement Mixer | Cement mixer | everything together |
| 11 | All Aboard 🚂 | Train (2 cars) | a railroad bridge must be stiff: tall truss, steel |
| 12 | Trestle | Train (3 cars) | short wooden legs from pier to pier |
| 13 | Freight Train | Train (4 cars) | cables, a pier and steel for a long, heavy train |

| 14 | Concrete Arch | Truck | concrete takes a squeeze: an arch, with wood where it pulls |
| 15 | Steel Inside | School bus | reinforced concrete for beams that are pulled |
| 16 | Viaduct | Cement mixer | a row of arches from pier to pier |
| 17 | Sailboat ⛵ | Truck | keep the boat lane clear: build the truss above the road (sunset) |
| 18 | Tall Ship | Little car | the road climbs up over a tall ship (rain) |
| 19 | Harbor Lights | Cement mixer | a cable-stayed bridge over a wide boat lane (evening) |
| 20 | Drawbridge 🔧 | Little car | a piston lifts one leaf for a tall boat |
| 21 | Double Drawbridge | Little car | two leaves lift and meet in the middle (sunset) |

Levels 1 to 10 are the 🌊 River Canyon; 11 to 13 are 🚂 Rail Valley (open
after level 4); 14 to 16 are 🏛️ Concrete Hills (open after level 6); 17 to
19 are ⛵ Boat Harbor (open after level 5); 20 and 21 are 🔧 Moving Bridges
(open after level 17).

## Rules for changes

- Kid-safe and true. Every fact is real. Nothing scary: a bridge that
  fails makes a splash, never a crash with people in it.
- Original work only. No copying another game's levels, art or names.
- No stars or planets: keep the focus on engineering.
- Saves are never lost: the key is `arcade.bridge.v1`
  (`{ stars, designs, sound, last, xray, follow, mirror, sandbox, album, badges, best }`). Add fields; never rename or reset.
- Every level must stay solvable: `tests/bridge/engine.mjs` must pass.
- It must run smoothly on an iPad.
- No em dashes in anything a child reads or hears.

## Build log

| Build | Date | What changed |
|---|---|---|
| 1 | 2026-12-19 | The first build: 10 bridge levels from a single plank to a cement mixer. Real truss physics, stress colors, snapping beams, 4 vehicles, an idea bridge for every level, stars for building under budget, saves, sound. |
| 2 | 2026-12-19 | The Force X-ray (🩻 during a test): the world goes dim and every beam glows blue when it is pulled (tension) or orange when it is pushed (compression). Pulled beams get thinner with arrows pointing out; pushed beams get fatter with arrows pointing in (made much bigger than real so you can see it). The choice is saved (`xray`). The engine now keeps the hardest pull and push of every beam (`pullMax`, `pushMax`). |
| 3 | 2026-12-19 | Rivet the beaver, an engineer helper (an original character in a yellow hard hat), now speaks every tip. The 🦫 Hint button runs a quiet test and points a glowing marker at the beam that snaps first (or works hardest), with true advice. Every test ends with an engineer's report: the hardest pulled beam, the hardest pushed beam, the bridge's weight compared to the vehicle, the cost, and the safety factor explained simply. 👀 Show me goes back to building with that beam marked. |
| 4 | 2026-12-19 | Broken beams really fall: a beam that snaps splits into two halves that stay pinned to their joints, so they swing and dangle, and they fall when their joint falls. Anything that drops in the river splashes, with rings on the water and a plop. The world keeps moving for 5 seconds after the end. 🎬 Slow motion replays the moment the first beam snapped, at 3/10 speed, with the camera close to the break. 🎥 Follow rides the camera along with the vehicle (saved as `follow`). |
| 5 | 2026-12-19 | iPad touch polish and two new tools. Pinch with two fingers to zoom, slide two fingers to look around (the mouse wheel zooms on a computer), and 🔍 shows the whole bridge again. 🦋 Mirror builds and erases on both sides at once and teaches symmetry (saved as `mirror`). ✋ Move drags a joint, and all its beams follow (with the Mirror on, its twin moves too); red bolts stay put. |
| 6 | 2026-12-19 | 🏜️ My Canyon, a free-build sandbox: ⚙️ Canyon changes the gap (4 to 20 m), adds a rock pier, tall towers or low bolts, and picks the vehicle. No budget, a 🏆 for crossing, and a true engineering fact. 📸 My Bridges: Keep any bridge (from a level or your canyon) with a name and a little picture; open it later from the album, or take it out with two taps. Saved as `sandbox` and `album`. |
| 7 | 2026-12-19 | 🚂 Rail Valley, a new world with 3 train bridges (it opens after level 4). A train is a locomotive with wagons hooked together. Trains run only on 🛤️ Track. A railroad bridge must be stiff as well as strong: if the track sags more than 1/600 of the gap, the train stops to be safe, and the report shows the sag in cm. Levels are grouped into worlds on the title screen. My Canyon can have a train too. |
| 8 | 2026-12-19 | 🏛️ Concrete Hills, a new world with 3 levels (it opens after level 6, The Arch). Two new materials: 🧱 Concrete (cheap, very strong when squeezed, cracks when pulled) and 🔗 Reinforced concrete (steel bars inside, so it can take a pull too). An arch of concrete with wood diagonals, a truss that uses concrete where it is squeezed and reinforced concrete where it is pulled, and a viaduct of three arches. Rivet now says "use reinforced concrete here" when plain concrete cracks from a pull. My Canyon has every material. |
| 9 | 2026-12-19 | ⛵ Boat Harbor, a new world with 3 levels (it opens after level 5, Hang It). A boat sails down the river and under the bridge through a blue boat lane, where nothing may be built, so the bridge must go over it (the clearance). Sailboat (build above the road), Tall Ship (the road climbs up over a tall ship) and Harbor Lights (a cable-stayed bridge for a heavy mixer). Weather and time of day: a sunset, rain with falling streaks, and an evening with harbor lamps. My Canyon can have boats and any weather. |
| 10 | 2026-12-19 | 🏅 Badges and 🎯 challenges. 19 badges for trying things (first crossing, first snap, X-ray Eyes, Slow Motion, Ask Rivet, Symmetry, Triangle Fan, Money Saver, Fewer Beams, Load Tester, All Aboard, Steel Inside, Clearance, My Own Canyon, Collector, and a Master badge for each world), with a pop-up when you win one and a Badges screen. Every level has 3 challenges on its card: 3 stars, fewer beams than the 💡 idea, and a 🛑 load test, where the vehicle stops in the middle of the river and waits 3 seconds, like a real bridge load test. The level buttons show 🔢 and 🛑 when done. Saved as `badges` and `best`. |
| 11 | 2026-12-19 | 🔧 Moving Bridges, the grand finale world (it opens after level 17, Sailboat). A new material, the 🔧 hydraulic Piston, grows longer to lift a drawbridge and shorter to let it down. In each test the bridge lifts out of the boat lane, a tall boat sails under, the bridge comes back down, and then the car gets a green light. If the lifting part is bolted to the far side it cannot open and the boat waits. Drawbridge (one leaf) and Double Drawbridge (two leaves that meet in the middle). Finishing the last level shows a Little Engineer Certificate with fireworks of confetti. Three new badges: Up and Down, Moving Master and Real Engineer. |
