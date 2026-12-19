/* ================================================================
   LITTLE ENGINEER: BRIDGES. The engine (no graphics, runs anywhere).

   A bridge is a set of straight beams pinned together at joints, some
   joints bolted to the ground (anchors). When you test it, gravity pulls
   on every beam, a vehicle drives across the road beams, and each beam
   feels a push (compression) or a pull (tension). Too much and it snaps.
   Beams can't bend, only stretch or squash a tiny bit, just like the
   members of a real truss, so a bridge must be made of triangles to be
   stiff (a square of pinned beams folds flat; a triangle can't).

   Physics: Verlet particles with XPBD distance constraints (each beam's
   force comes straight out of the solver), wheels that roll on road
   beams and push down on their joints, all in fixed steps of 1/240 s.

   Units: meters, seconds. Forces are in "bridge units" (a car weighs 30).
   ================================================================ */

export const GRID = 0.5;                      // joints snap to a half-meter grid
export const G = 9.8, STEP = 1 / 240, ITER = 24;
export const WATER = -3.6, RIVERBED = -7;     // the river's surface and its bottom

/* Materials. cost: coins per meter. maxLen: longest beam you can place.
   compliance: how much it stretches per unit of force (smaller is stiffer).
   tension / compression: the force at which it snaps. A cable can only pull. */
export const MATERIALS = {
  road:  { name: 'Road',  icon: '🛣️', cost: 100, density: 1.0,  maxLen: 3.0, compliance: 2e-5, tension: 420, compression: 380, road: true },
  wood:  { name: 'Wood',  icon: '🪵', cost: 50,  density: 0.5,  maxLen: 3.5, compliance: 3e-5, tension: 300, compression: 260 },
  steel: { name: 'Steel', icon: '🔩', cost: 120, density: 0.8,  maxLen: 4.0, compliance: 6e-6, tension: 900, compression: 800 },
  cable: { name: 'Cable', icon: '🪢', cost: 40,  density: 0.15, maxLen: 11.0, compliance: 1e-5, tension: 800, compression: 0, cable: true },
  // concrete: very strong when squeezed, weak when pulled (it cracks). Reinforced concrete has steel bars inside, so it can take a pull too.
  concrete: { name: 'Concrete', icon: '🧱', cost: 35, density: 1.6, maxLen: 4.0, compliance: 8e-6, tension: 90, compression: 1100 },
  rcc:      { name: 'Reinforced', icon: '🔗', cost: 85, density: 1.7, maxLen: 4.0, compliance: 7e-6, tension: 700, compression: 1100 },
  // a hydraulic piston: oil pushed into it makes it longer, oil let out makes it shorter. It lifts a drawbridge.
  piston:   { name: 'Piston', icon: '🔧', cost: 150, density: 1.2, maxLen: 4.0, compliance: 3e-6, tension: 1600, compression: 1600, piston: true },
  // railroad track: rails on wooden ties. Trains can only run on track.
  track: { name: 'Track', icon: '🛤️', cost: 110, density: 1.1, maxLen: 3.0, compliance: 1.6e-5, tension: 520, compression: 480, road: true, rail: true }
};

export const VEHICLES = {
  car:    { name: 'Little car',    mass: 3,  len: 1.8, r: 0.38, speed: 3.2, color: 0xe8402a },
  truck:  { name: 'Truck',         mass: 6,  len: 2.4, r: 0.44, speed: 3.0, color: 0x2a7ae8 },
  bus:    { name: 'School bus',    mass: 9,  len: 3.2, r: 0.46, speed: 2.8, color: 0xffc21a },
  mixer:  { name: 'Cement mixer',  mass: 13, len: 3.0, r: 0.5,  speed: 2.6, color: 0xf08a1a },
  // a train is a locomotive with wagons hooked on behind (couplers keep them a set distance apart)
  loco:   { name: 'Train',         mass: 12, len: 3.0, r: 0.4,  speed: 2.2, color: 0x2a9a5a, rail: true, part: true },
  wagon:  { name: 'Wagon',         mass: 9,  len: 3.0, r: 0.4,  speed: 2.2, color: 0xc8502a, rail: true, part: true }
};
export const LOAD_WAIT = 3;             // seconds the vehicle waits in the middle in a load test
export const COUPLER = 0.9;              // meters between one train car and the next

/* Levels. ground: flat land spans [x0, x1] at height 0 (cliff tops); the river is below.
   anchors: bolts you can build from. piers: rock pillars [x, topY] rising from the river.
   towers: [x, topY] posts on the cliffs (anchors on top). mats: materials allowed.
   budget: coins for 2 stars (3 stars for 80% or less). idea: a design that works (the 💡 button). */
const deck = (x0, x1, n, m) => { const out = []; const d = (x1 - x0) / n; for (let i = 0; i < n; i++) out.push([x0 + i * d, 0, x0 + (i + 1) * d, 0, m || 'road']); return out; };
// a Warren truss on top of a deck from x0 to x1 in n panels, height h
const warren = (x0, x1, n, h, m) => { const out = [], d = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * d, b = a + d, c = a + d / 2; out.push([a, 0, c, h, m], [c, h, b, 0, m]); if (i < n - 1) out.push([c, h, c + d, h, m]); } return out; };
export const LEVELS = [
  { name: 'First Bridge', icon: '🌉', vehicle: 'car', ground: [[-30, 0], [3, 33]], anchors: [[0, 0], [3, 0]], mats: ['road'], budget: 400,
    teach: 'Drag from one bolt to the other to lay a road. Then tap Test!',
    fact: 'The flat part of a bridge that cars drive on is called the deck.',
    idea: [[0, 0, 3, 0, 'road']] },
  { name: 'Triangles', icon: '🔺', vehicle: 'car', ground: [[-30, 0], [6, 36]], anchors: [[0, 0], [6, 0]], mats: ['road', 'wood'], budget: 1700,
    teach: 'A road this long sags in the middle. Hold it up with wood triangles!',
    fact: 'Triangles are the strongest shape for building. You cannot squash a triangle out of shape without breaking a side.',
    idea: [...deck(0, 6, 3), ...warren(0, 6, 3, 1.5, 'wood')] },
  { name: 'The Pier', icon: '🪨', vehicle: 'car', ground: [[-30, 0], [10, 40]], anchors: [[0, 0], [10, 0], [5, -2]], piers: [[5, -2]], mats: ['road', 'wood'], budget: 2700,
    teach: 'A rock pillar stands in the river. Build down to its bolt to hold your bridge up.',
    fact: 'A pier is a post that holds a bridge up from below. Many long bridges stand on lots of piers.',
    idea: [...deck(0, 10, 4), [0, 0, 2.5, -1.5, 'wood'], [2.5, -1.5, 5, -2, 'wood'], [5, -2, 7.5, -1.5, 'wood'], [7.5, -1.5, 10, 0, 'wood'], [2.5, 0, 2.5, -1.5, 'wood'], [7.5, 0, 7.5, -1.5, 'wood'], [5, 0, 5, -2, 'wood'], [2.5, -1.5, 5, 0, 'wood'], [5, 0, 7.5, -1.5, 'wood']] },
  { name: 'Steel', icon: '🔩', vehicle: 'truck', ground: [[-30, 0], [12, 42]], anchors: [[0, 0], [12, 0], [0, -1.5], [12, -1.5]], mats: ['road', 'wood', 'steel'], budget: 5900,
    teach: 'A heavy truck! Steel is stronger than wood, and its beams can be longer.',
    fact: 'Steel is much stronger than wood, so steel bridges can reach farther between supports.',
    idea: [...deck(0, 12, 4), ...warren(0, 12, 4, 2, 'steel')] },
  { name: 'Hang It', icon: '🪢', vehicle: 'truck', ground: [[-30, 0], [12, 42]], anchors: [[0, 0], [12, 0]], towers: [[-0.5, 5], [12.5, 5]], mats: ['road', 'cable'], budget: 3600,
    teach: 'Tall towers! Hang your road from them with cables.',
    fact: 'Cables can pull but they cannot push. Bridges that hang their road from cables can stretch very far.',
    idea: [...deck(0, 12, 6), [-0.5, 5, 2, 0, 'cable'], [-0.5, 5, 4, 0, 'cable'], [-0.5, 5, 6, 0, 'cable'], [12.5, 5, 6, 0, 'cable'], [12.5, 5, 8, 0, 'cable'], [12.5, 5, 10, 0, 'cable']] },
  { name: 'The Arch', icon: '🌈', vehicle: 'truck', ground: [[-30, 0], [12, 42]], anchors: [[0, 0], [12, 0], [0, -3], [12, -3]], mats: ['road', 'wood', 'steel'], budget: 4600,
    teach: 'Bolts low on the cliffs. Build an arch underneath and stand the road on it.',
    fact: 'An arch pushes down and outward into the ground at its ends. Some stone arch bridges built by the Romans are still standing after about 2,000 years.',
    idea: [...deck(0, 12, 4), [0, -3, 3, -1.5, 'steel'], [3, -1.5, 6, -1, 'steel'], [6, -1, 9, -1.5, 'steel'], [9, -1.5, 12, -3, 'steel'], [3, 0, 3, -1.5, 'wood'], [6, 0, 6, -1, 'wood'], [9, 0, 9, -1.5, 'wood'], [0, 0, 3, -1.5, 'wood'], [3, -1.5, 6, 0, 'wood'], [6, 0, 9, -1.5, 'wood'], [9, -1.5, 12, 0, 'wood']] },
  { name: 'The School Bus', icon: '🚌', vehicle: 'bus', ground: [[-30, 0], [14, 44]], anchors: [[0, 0], [14, 0], [7, -2.5]], piers: [[7, -2.5]], mats: ['road', 'wood', 'steel'], budget: 9500,
    teach: 'The school bus is heavy. Use the pier, and lots of triangles.',
    fact: 'Before a new bridge opens, engineers often drive heavy trucks onto it to test that it is strong enough.',
    idea: [...deck(0, 14, 7), ...warren(0, 14, 7, 1.8, 'steel'), [7, 0, 7, -2.5, 'steel'], [4, 0, 7, -2.5, 'steel'], [10, 0, 7, -2.5, 'steel']] },
  { name: 'Island Hop', icon: '🏝️', vehicle: 'truck', ground: [[-30, 0], [8, 11], [19, 49]], anchors: [[0, 0], [8, 0], [11, 0], [19, 0]], mats: ['road', 'wood', 'steel'], budget: 4700,
    teach: 'Two rivers and an island. Build two bridges!',
    fact: 'The Golden Gate Bridge in San Francisco is painted a color called International Orange, so ships can see it in the fog.',
    idea: [...deck(0, 8, 4), ...warren(0, 8, 4, 1.6, 'wood'), ...deck(11, 19, 4), ...warren(11, 19, 4, 1.6, 'wood')] },
  { name: 'Long and High', icon: '🏗️', vehicle: 'truck', ground: [[-30, 0], [18, 48]], anchors: [[0, 0], [18, 0]], towers: [[-0.5, 6], [18.5, 6]], mats: ['road', 'steel', 'cable'], budget: 12700,
    teach: 'A very long gap. Use cables from the towers and steel to stiffen the road.',
    fact: 'The longest suspension bridge in the world is in Turkey. Its towers are more than 2,000 meters apart.',
    idea: [...deck(0, 18, 9), [-0.5, 6, 2, 0, 'cable'], [-0.5, 6, 4, 0, 'cable'], [-0.5, 6, 6, 0, 'cable'], [-0.5, 6, 8, 0, 'cable'], [18.5, 6, 10, 0, 'cable'], [18.5, 6, 12, 0, 'cable'], [18.5, 6, 14, 0, 'cable'], [18.5, 6, 16, 0, 'cable'], ...warren(0, 18, 9, -1.4, 'steel')] },
  { name: 'Cement Mixer', icon: '🚛', vehicle: 'mixer', ground: [[-30, 0], [16, 46]], anchors: [[0, 0], [16, 0], [8, -3], [0, -2], [16, -2]], piers: [[8, -3]], mats: ['road', 'wood', 'steel', 'cable'], budget: 11900,
    teach: 'The heaviest one of all. Use everything you have learned!',
    fact: 'The Brooklyn Bridge in New York opened in 1883, and people still walk and drive across it every day.',
    idea: [...deck(0, 16, 8), ...warren(0, 16, 8, 2, 'steel'), [8, 0, 8, -3, 'steel'], [6, 0, 8, -3, 'steel'], [10, 0, 8, -3, 'steel'], [0, -2, 2, 0, 'steel'], [16, -2, 14, 0, 'steel']] },
  /* Rail Valley: trains are heavy, and a railroad bridge must also be stiff. The
     track may only sag 1/600 of the gap (1.7 cm on a 10 m gap) or the train
     stops to be safe. Real railroad bridges have limits like this too. */
  { world: 'rail', unlock: 3, name: 'All Aboard', icon: '🚂', vehicle: 'loco', train: ['loco', 'wagon'], ground: [[-30, 0], [10, 40]], anchors: [[0, 0], [10, 0], [0, -2], [10, -2]], mats: ['track', 'wood', 'steel'], maxSag: 10 / 600, budget: 5400,
    teach: 'Trains are heavy, and the track must stay almost flat. Build a tall, stiff truss!',
    fact: 'Railroad bridges must bend much less than road bridges, so the track stays smooth and level for the train wheels.',
    idea: [...deck(0, 10, 4, 'track'), ...warren(0, 10, 4, 2, 'steel')] },
  { world: 'rail', name: 'Trestle', icon: '🪵', vehicle: 'loco', train: ['loco', 'wagon', 'wagon'], ground: [[-30, 0], [12, 42]], anchors: [[0, 0], [12, 0], [4, -2.5], [8, -2.5]], piers: [[4, -2.5], [8, -2.5]], mats: ['track', 'wood', 'steel'], maxSag: 12 / 600, budget: 3600,
    teach: 'Two rock piers. Stand the track on wooden legs from pier to pier, like a trestle.',
    fact: 'A trestle is a bridge held up by lots of short legs. Long ago, wooden trestles carried trains over valleys all across America.',
    idea: [...deck(0, 12, 6, 'track'), [4, 0, 4, -2.5, 'wood'], [8, 0, 8, -2.5, 'wood'], [2, 0, 4, -2.5, 'wood'], [6, 0, 4, -2.5, 'wood'], [6, 0, 8, -2.5, 'wood'], [10, 0, 8, -2.5, 'wood'], [0, 0, 2, -1.5, 'wood'], [2, -1.5, 4, -2.5, 'wood'], [2, 0, 2, -1.5, 'wood'], [12, 0, 10, -1.5, 'wood'], [10, -1.5, 8, -2.5, 'wood'], [10, 0, 10, -1.5, 'wood']] },
  { world: 'rail', name: 'Freight Train', icon: '🚃', vehicle: 'loco', train: ['loco', 'wagon', 'wagon', 'wagon'], ground: [[-30, 0], [16, 46]], anchors: [[0, 0], [16, 0], [8, -3], [0, -2], [16, -2]], piers: [[8, -3]], towers: [[-0.5, 6], [16.5, 6]], mats: ['track', 'wood', 'steel', 'cable'], maxSag: 16 / 600, budget: 6100,
    teach: 'A long freight train! Use the pier, cables from the towers, and steel.',
    fact: 'Some freight trains are more than 3 kilometers long, with more than 100 cars.',
    idea: [...deck(0, 16, 8, 'track'), [-0.5, 6, 2, 0, 'cable'], [-0.5, 6, 4, 0, 'cable'], [-0.5, 6, 6, 0, 'cable'], [16.5, 6, 10, 0, 'cable'], [16.5, 6, 12, 0, 'cable'], [16.5, 6, 14, 0, 'cable'], [8, 0, 8, -3, 'steel'], [6, 0, 8, -3, 'steel'], [10, 0, 8, -3, 'steel']] },
  /* Concrete Hills: concrete is cheap and very strong when it is squeezed, but it
     cracks if it is pulled. Arches squeeze; reinforced concrete (with steel bars
     inside) can be pulled too. */
  { world: 'stone', unlock: 5, name: 'Concrete Arch', icon: '🧱', vehicle: 'truck', ground: [[-30, 0], [12, 42]], anchors: [[0, 0], [12, 0], [0, -3], [12, -3]], mats: ['road', 'wood', 'concrete'], budget: 3100,
    teach: 'Concrete is super strong when you squeeze it, but it cracks when you pull it. Build an arch: an arch only squeezes!',
    fact: 'The Romans made a kind of concrete about 2,000 years ago. The dome of the Pantheon in Rome is made of it, and it is still standing.',
    idea: [...deck(0, 12, 4), [0, -3, 3, -1.5, 'concrete'], [3, -1.5, 6, -1, 'concrete'], [6, -1, 9, -1.5, 'concrete'], [9, -1.5, 12, -3, 'concrete'], [3, 0, 3, -1.5, 'concrete'], [6, 0, 6, -1, 'concrete'], [9, 0, 9, -1.5, 'concrete'], [0, 0, 3, -1.5, 'wood'], [3, -1.5, 6, 0, 'wood'], [6, 0, 9, -1.5, 'wood'], [9, -1.5, 12, 0, 'wood']] },
  { world: 'stone', name: 'Steel Inside', icon: '🔗', vehicle: 'bus', ground: [[-30, 0], [12, 42]], anchors: [[0, 0], [12, 0]], mats: ['road', 'wood', 'concrete', 'rcc'], budget: 4000,
    teach: 'No low bolts this time. Beams that get pulled need reinforced concrete, with steel bars inside. Use the X-ray to see which ones!',
    fact: 'Reinforced concrete has steel bars inside it. The concrete takes the squeeze and the steel takes the pull. Most big buildings and bridges today use it.',
    idea: [...deck(0, 12, 4), [0, 0, 1.5, 2, 'rcc'], [1.5, 2, 3, 0, 'rcc'], [1.5, 2, 4.5, 2, 'concrete'], [3, 0, 4.5, 2, 'rcc'], [4.5, 2, 6, 0, 'rcc'], [4.5, 2, 7.5, 2, 'concrete'], [6, 0, 7.5, 2, 'rcc'], [7.5, 2, 9, 0, 'rcc'], [7.5, 2, 10.5, 2, 'concrete'], [9, 0, 10.5, 2, 'rcc'], [10.5, 2, 12, 0, 'rcc']] },
  { world: 'stone', name: 'Viaduct', icon: '🏛️', vehicle: 'mixer', ground: [[-30, 0], [18, 48]], anchors: [[0, 0], [18, 0], [0, -3], [18, -3], [6, -3], [12, -3]], piers: [[6, -3], [12, -3]], mats: ['road', 'concrete', 'rcc', 'steel'], budget: 6800,
    teach: 'A long valley with two piers. Make a row of arches, one from each pier to the next.',
    fact: 'A viaduct is a long bridge made of many arches or spans in a row. Some carry trains, and some once carried water.',
    idea: [...deck(0, 18, 12), ...[0, 6, 12].flatMap(x => [[x, -3, x + 1.5, -1.5, 'concrete'], [x + 1.5, -1.5, x + 3, -1, 'concrete'], [x + 3, -1, x + 4.5, -1.5, 'concrete'], [x + 4.5, -1.5, x + 6, -3, 'concrete'], [x + 1.5, 0, x + 1.5, -1.5, 'concrete'], [x + 3, 0, x + 3, -1, 'concrete'], [x + 4.5, 0, x + 4.5, -1.5, 'concrete'], [x, 0, x + 1.5, -1.5, 'rcc'], [x + 1.5, -1.5, x + 3, 0, 'rcc'], [x + 3, 0, x + 4.5, -1.5, 'rcc'], [x + 4.5, -1.5, x + 6, 0, 'rcc']]), [6, 0, 6, -3, 'concrete'], [12, 0, 12, -3, 'concrete']] },
  /* Boat Harbor: boats sail under these bridges. Nothing may be built in the boat
     lane (the blue box), so the bridge has to go over it. The space under a
     bridge is called the clearance. lane: [x0, x1, top]. sky: the weather. */
  { world: 'harbor', unlock: 4, sky: 'sunset', name: 'Sailboat', icon: '⛵', vehicle: 'truck', lane: [2, 10, -0.4], ground: [[-30, 0], [12, 42]], anchors: [[0, 0], [12, 0], [0, -2], [12, -2]], mats: ['road', 'wood', 'steel', 'cable'], budget: 5900,
    teach: 'A sailboat needs to get under your bridge. Keep the blue boat lane clear, and build up high instead!',
    fact: 'The space under a bridge is called the clearance. Bridges over busy rivers are built high, so tall ships can sail under.',
    idea: [...deck(0, 12, 4), ...warren(0, 12, 4, 2, 'steel')] },
  { world: 'harbor', sky: 'rain', name: 'Tall Ship', icon: '🚢', vehicle: 'car', lane: [4.5, 9.5, 1.6], ground: [[-30, 0], [14, 44]], anchors: [[0, 0], [14, 0], [0, -2], [14, -2]], mats: ['road', 'wood', 'steel'], budget: 7200,
    teach: 'A tall ship is coming, in the rain! The road has to climb up over the boat lane and come back down.',
    fact: 'Some bridges over harbors are so high that big ships can pass under them. Others open up, like a drawbridge.',
    idea: (() => { const P = [[0, 0], [2.5, 1], [4.5, 2], [7, 2.5], [9.5, 2], [11.5, 1], [14, 0]], o = P.slice(1).map((p, i) => [P[i][0], P[i][1], p[0], p[1], 'road']), h = 1.5;
      P.slice(1, -1).forEach(p => o.push([p[0], p[1], p[0], p[1] + h, 'steel']));
      P.slice(1, -2).forEach((p, i) => o.push([p[0], p[1] + h, P[i + 2][0], P[i + 2][1] + h, 'steel'], [p[0], p[1], P[i + 2][0], P[i + 2][1] + h, 'steel']));
      o.push([0, 0, 2.5, 1 + h, 'steel'], [14, 0, 11.5, 1 + h, 'steel']); return o; })() },
  { world: 'harbor', sky: 'dusk', name: 'Harbor Lights', icon: '🌉', vehicle: 'mixer', lane: [4, 14, -0.4], ground: [[-30, 0], [18, 48]], anchors: [[0, 0], [18, 0]], towers: [[-0.5, 6.5], [18.5, 6.5]], mats: ['road', 'steel', 'cable', 'concrete', 'rcc'], budget: 5800,
    teach: 'Evening at the harbor. A wide boat lane and a heavy mixer. Hang the road from the towers with cables!',
    fact: 'A cable-stayed bridge holds its road up with straight cables that run from tall towers. Many new bridges are built this way.',
    idea: [...deck(0, 18, 9), ...[2, 4, 6, 8].map(x => [-0.5, 6.5, x, 0, 'cable']), ...[10, 12, 14, 16].map(x => [18.5, 6.5, x, 0, 'cable'])] },
  /* Moving Bridges: a drawbridge lifts up so a tall boat can pass, then comes
     back down for the car. A hydraulic piston pushes the bridge up. The part
     that lifts must not touch the far side (a half-meter gap is left there). */
  { world: 'moving', unlock: 16, sky: 'day', name: 'Drawbridge', icon: '🔧', vehicle: 'car', ground: [[-30, 0], [7.5, 37.5]], anchors: [[0, 0], [0, -3], [7.5, 0]], mats: ['road', 'wood', 'steel', 'piston'], budget: 2300,
    draw: { up: [0.6, 4.1], down: [6.4, 10.4], boat: 5.2, go: 10.8, ext: 1.9, lane: [2.5, 6, 1.5] },
    teach: 'A tall boat is coming! Build a bridge that lifts. A piston from the low bolt pushes it up. Leave a gap at the far side.',
    fact: 'A drawbridge lifts up so tall boats can pass. Some drawbridges are pushed up by hydraulic pistons, like the arm of a digger.',
    idea: [[6, 0, 7, 0, 'road'], [0, 0, 2, 0, 'road'], [2, 0, 4, 0, 'road'], [4, 0, 6, 0, 'road'], [0, 0, 2, -1.5, 'wood'], [2, -1.5, 2, 0, 'wood'], [2, -1.5, 4, -1, 'wood'], [2, -1.5, 4, 0, 'wood'], [4, -1, 4, 0, 'wood'], [4, -1, 6, -0.5, 'wood'], [4, -1, 6, 0, 'wood'], [6, -0.5, 6, 0, 'wood'], [6, -0.5, 7, 0, 'wood'], [0, -3, 2, -1.5, 'piston']] },
  { world: 'moving', sky: 'sunset', name: 'Double Drawbridge', icon: '🏰', vehicle: 'car', ground: [[-30, 0], [12.5, 42.5]], anchors: [[0, 0], [0, -3], [12.5, 0], [12.5, -3]], mats: ['road', 'wood', 'steel', 'piston'], budget: 6000,
    draw: { up: [0.6, 4.1], down: [6.4, 10.4], boat: 5.2, go: 10.8, ext: 1.9, lane: [3, 9.5, 1.5] },
    teach: 'Two halves that both lift up, one from each side. Leave a small gap where they meet in the middle.',
    fact: 'Tower Bridge in London opened in 1894. Its road splits in the middle and both halves lift up to let ships through.',
    idea: [false, true].flatMap(M => [[0, 0, 2, 0, 'road'], [2, 0, 4, 0, 'road'], [4, 0, 6, 0, 'road'], [0, 0, 2, -1.5, 'steel'], [2, -1.5, 2, 0, 'steel'], [2, -1.5, 4, -1, 'steel'], [2, -1.5, 4, 0, 'steel'], [4, -1, 4, 0, 'steel'], [4, -1, 6, 0, 'steel'], [0, -3, 2, -1.5, 'piston']].map(b => M ? [12.5 - b[0], b[1], 12.5 - b[2], b[3], b[4]] : b)) }
];
export const WORLDS = { river: { name: 'River Canyon', icon: '🌊' }, rail: { name: 'Rail Valley', icon: '🚂' }, stone: { name: 'Concrete Hills', icon: '🏛️' }, harbor: { name: 'Boat Harbor', icon: '⛵' }, moving: { name: 'Moving Bridges', icon: '🔧' } };

/* My Canyon: a free-build level made from a few choices. The gap is 4 to 20 m,
   and you can add a rock pier in the middle, tall towers, and low bolts on the
   cliffs. There is no budget and no stars: it is for trying ideas. */
export const CANYON = { gap: 10, pier: false, towers: false, low: false, vehicle: 'truck', boat: false, sky: 'day' };
export const SKIES = ['day', 'sunset', 'rain', 'dusk'];
const CANYON_FACTS = [
  'Steel grows a tiny bit longer when it gets hot. Long bridges have gaps called expansion joints so they can grow and shrink.',
  'A truss is a frame made of triangles. Lots of railroad bridges are trusses.',
  'Engineers often test a small model of a big bridge in a wind tunnel before they build the real one.',
  'Concrete is very strong when you squeeze it, but weak when you pull it. That is why engineers put steel bars inside it.',
  'Beavers are builders too. They build dams from sticks and mud to make a pond.'
];
export function makeCanyon(cfg) {
  const c = Object.assign({}, CANYON, cfg || {}), g = Math.max(4, Math.min(20, Math.round(c.gap)));
  c.gap = g; if (!VEHICLES[c.vehicle] || (VEHICLES[c.vehicle].part && c.vehicle !== 'loco')) c.vehicle = 'truck';
  const anchors = [[0, 0], [g, 0]];
  if (c.low) anchors.push([0, -2], [g, -2]);
  if (c.pier) anchors.push([g / 2, -2.5]);
  const lv = { name: 'My Canyon', icon: '🏜️', sandbox: true, cfg: c, vehicle: c.vehicle, ground: [[-30, 0], [g, g + 30]], anchors, piers: c.pier ? [[g / 2, -2.5]] : [],
    mats: ['road', 'wood', 'steel', 'cable', 'concrete', 'rcc'], budget: 0, idea: [],
    teach: 'Your own canyon! Tap Canyon to change the gap, add a pier or towers, and pick a vehicle.',
    fact: CANYON_FACTS[(g + (c.pier ? 1 : 0) + (c.towers ? 2 : 0)) % CANYON_FACTS.length] };
  if (c.towers) lv.towers = [[-0.5, 6], [g + 0.5, 6]];
  if (SKIES.indexOf(c.sky) < 0) c.sky = 'day'; lv.sky = c.sky;
  if (c.boat && !c.pier && g >= 6) lv.lane = [Math.round(g * 0.25 * 2) / 2, g - Math.round(g * 0.25 * 2) / 2, -0.4];
  if (c.vehicle === 'loco') { lv.train = ['loco', 'wagon', 'wagon']; lv.mats = ['track', 'wood', 'steel', 'cable', 'concrete', 'rcc']; lv.maxSag = g / 600; }
  return lv;
}

// does a beam cross the boat lane? The lane is [x0, x1, top]: a box from the water up to top that boats sail through.
// Touching its edge is fine.
export function hitsLane(lane, b) {
  const [x0, x1, top] = lane, y0 = WATER, e = 1e-6;
  let t0 = 0, t1 = 1; const dx = b[2] - b[0], dy = b[3] - b[1];
  const clip = (p, q) => { if (Math.abs(p) < 1e-12) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
  return clip(-dx, b[0] - (x0 + e)) && clip(dx, (x1 - e) - b[0]) && clip(-dy, b[1] - (y0 + e)) && clip(dy, (top - e) - b[1]) && t0 < t1;
}
export const snap = (v) => Math.round(v / GRID) * GRID;
export const beamLen = (b) => Math.hypot(b[2] - b[0], b[3] - b[1]);
export function anchorList(lv) { return lv.anchors.concat(lv.towers || []); }
export function cost(design) { return Math.round(design.reduce((s, b) => s + beamLen(b) * MATERIALS[b[4]].cost, 0)); }
// can this beam be placed? (allowed material, not too long, not zero, not a copy)
export function canPlace(lv, design, b) {
  const m = MATERIALS[b[4]], L = beamLen(b);
  if (!m || lv.mats.indexOf(b[4]) < 0) return 'That material is not in this level.';
  if (L < GRID * 0.9) return 'Too short.';
  if (L > m.maxLen + 1e-6) return m.name + ' beams can be up to ' + m.maxLen + ' m long.';
  if (lv.lane && hitsLane(lv.lane, b)) return 'Keep the boat lane clear!';
  const same = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
  if (design.some(d => (same([d[0], d[1]], [b[0], b[1]]) && same([d[2], d[3]], [b[2], b[3]])) || (same([d[0], d[1]], [b[2], b[3]]) && same([d[2], d[3]], [b[0], b[1]])))) return 'There is a beam there already.';
  return null;
}

/* ----------------------------- the test run ----------------------------- */
/* opts.stopMid: the load test. The vehicle stops with its middle over the
   middle of the river, waits 3 seconds, then drives on. Engineers really do
   this: they park heavy trucks on a new bridge and measure how it bends. */
export function makeSim(lv, design, opts) {
  const nodes = [], key = (x, y) => x.toFixed(3) + ',' + y.toFixed(3), byKey = new Map();
  const node = (x, y, fixed) => { const k = key(x, y); if (byKey.has(k)) { const n = byKey.get(k); if (fixed) n.fixed = true; return n; } const n = { x, y, px: x, py: y, x0: x, y0: y, mass: 0, w: 0, fixed: !!fixed, i: nodes.length }; nodes.push(n); byKey.set(k, n); return n; };
  anchorList(lv).forEach(([x, y]) => node(x, y, true));
  const beams = design.map((b, i) => { const m = MATERIALS[b[4]]; const a = node(b[0], b[1]), c = node(b[2], b[3]); const L = beamLen(b); a.mass += m.density * L / 2; c.mass += m.density * L / 2; return { a, b: c, m: b[4], mat: m, L, lambda: 0, force: 0, stress: 0, pullMax: 0, pushMax: 0, broken: false, i }; });
  nodes.forEach(n => { n.w = n.fixed || n.mass <= 0 ? 0 : 1 / n.mass; });
  // the ground: flat tops of the cliffs and the island, as segments a wheel can roll on
  const ground = lv.ground.map(([x0, x1]) => ({ x0, y0: 0, x1, y1: 0 }));
  // the vehicles: each is a rear and a front wheel joined by a stiff chassis. A train is several, hooked together.
  const parts = lv.train || [lv.vehicle], startX = lv.ground[0][1] - 5, cars = [];
  let x = startX;
  parts.forEach((k) => { const V = VEHICLES[k]; const wheel = (wx) => ({ x: wx, y: V.r, px: wx, py: V.r, r: V.r, w: 2 / V.mass, contact: 0, spin: 0 }); cars.push({ V, k, rear: wheel(x - V.len), front: wheel(x) }); x -= V.len + COUPLER; });
  const finishX = lv.ground[lv.ground.length - 1][0] + 4;
  // a railroad must stay almost flat: the joints under the track may only sag this far (meters)
  const roadNodes = lv.maxSag ? [...new Set(beams.filter(b => b.mat.road).flatMap(b => [b.a, b.b]))].filter(n => !n.fixed) : [];
  const mid = (lv.ground[0][1] + lv.ground[lv.ground.length - 1][0]) / 2;
  beams.forEach(b => { if (b.mat.piston) b.L0 = b.L; });
  const sim = { lv, opts: opts || {}, mid, hold: 0, held: false, nodes, beams, stubs: [], events: [], ground, cars, car: cars[0], wheels: cars.flatMap(c => [c.rear, c.front]), roadNodes, sag: 0, finishX, t: 0, endT: 0, state: 'running', broke: 0, maxStress: 0 };
  sim.step = () => stepSim(sim);
  return sim;
}
function contact(w, r, x0, y0, x1, y1, onPush) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9;
  let t = ((w.x - x0) * dx + (w.y - y0) * dy) / L2; t = Math.max(0, Math.min(1, t));
  const cx = x0 + dx * t, cy = y0 + dy * t, ex = w.x - cx, ey = w.y - cy, d = Math.hypot(ex, ey);
  if (d >= r || d < 1e-9) return null;
  // only push out from above the road (a wheel below a road beam just falls)
  const nx = ex / d, ny = ey / d; if (ny < 0.2) return null;
  return { t, nx, ny, pen: r - d, tx: dx / Math.sqrt(L2), ty: dy / Math.sqrt(L2), onPush };
}
/* A beam that snaps breaks into two halves. Each half stays pinned to its own
   joint, so it swings down and dangles, and it falls if its joint falls. */
function split(s, b) {
  const a = b.a, c = b.b, mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2, vx = ((a.x - a.px) + (c.x - c.px)) / 2, vy = ((a.y - a.py) + (c.y - c.py)) / 2;
  const half = (dx) => { const m = b.mat.density * b.L / 4 || 0.05; const n = { x: mx + dx, y: my, px: mx + dx - vx, py: my - vy, x0: NaN, y0: NaN, mass: m, w: 1 / m, fixed: false, i: s.nodes.length, piece: true }; s.nodes.push(n); return n; };
  const ux = (c.x - a.x) / (b.L || 1) * 0.04;
  const n1 = half(-ux), n2 = half(ux);
  s.stubs.push({ a, b: n1, L: b.L / 2, m: b.m, mat: b.mat, of: b.i, t: s.t }, { a: n2, b: c, L: b.L / 2, m: b.m, mat: b.mat, of: b.i, t: s.t });
}
/* A drawbridge level has a plan: lv.draw = { up: [t0, t1], down: [t2, t3], boat, go, ext }.
   Pistons grow to ext times their length while opening, stay long, then shrink
   back. The boat passes at time boat; the vehicle waits until time go. */
export function drawOpen(d, t) {
  const sm = (a, b) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  return d ? sm(d.up[0], d.up[1]) * (1 - sm(d.down[0], d.down[1])) : 0;
}
// is anything (beam or broken piece) in the boat lane right now?
export function laneBlocked(s, lane) {
  const segs = s.beams.filter(b => !b.broken).concat(s.stubs);
  return segs.some(b => hitsLane(lane, [b.a.x, b.a.y, b.b.x, b.b.y]));
}
function stepSim(s) {
  // after the end, the world keeps moving for a few seconds so broken pieces can fall and splash
  if (s.state !== 'running' && s.t > s.endT + 5) return;
  const dt = STEP, dt2 = dt * dt;
  // move: gravity and a touch of air damping
  for (const n of s.nodes) { if (n.w === 0) continue; const vx = (n.x - n.px) * 0.9995, vy = (n.y - n.py) * 0.9995; n.px = n.x; n.py = n.y; n.x += vx; n.y += vy - G * dt2; }
  const wheels = s.wheels;
  for (const w of wheels) { const vx = (w.x - w.px), vy = (w.y - w.py); w.px = w.x; w.py = w.y; w.x += vx; w.y += vy - G * dt2; w.contact = 0; }
  // the river: things that fall in splash, then slow down in the water and rest on the bottom
  for (const n of s.nodes.concat(wheels)) {
    if (n.w === 0) continue;
    if (n.y < WATER) {
      if (!n.wet) { n.wet = true; s.events.push({ t: s.t, x: n.x, k: wheels.includes(n) ? 'car' : 'piece' }); }
      n.px = n.x - (n.x - n.px) * 0.96; n.py = n.y - (n.y - n.py) * 0.96;
      if (n.y < RIVERBED) { n.y = RIVERBED; n.py = n.y; }
    }
  }
  for (const b of s.beams) b.lambda = 0;
  if (s.lv.draw) { const k = drawOpen(s.lv.draw, s.t); s.open = k; for (const b of s.beams) if (b.mat.piston) b.L = b.L0 * (1 + (s.lv.draw.ext - 1) * k); }
  let chassisL = 0;
  for (let it = 0; it < ITER; it++) {
    // beams (XPBD): the force each beam carries comes out of lambda
    for (const b of s.beams) {
      if (b.broken) continue;
      const a = b.a, c = b.b, dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1e-9, C = d - b.L;
      if (b.mat.cable && C < 0) continue;                          // a slack cable does nothing
      const wsum = a.w + c.w; if (wsum === 0) continue;
      const alpha = b.mat.compliance / dt2, dl = (-C - alpha * b.lambda) / (wsum + alpha);
      b.lambda += dl;
      const nx = dx / d, ny = dy / d;
      a.x -= a.w * dl * nx; a.y -= a.w * dl * ny; c.x += c.w * dl * nx; c.y += c.w * dl * ny;
    }
    // broken halves stay stiff and pinned to their joints
    for (const b of s.stubs) {
      const a = b.a, c = b.b, dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1e-9, wsum = a.w + c.w; if (wsum === 0) continue;
      const dl = -(d - b.L) / wsum, nx = dx / d, ny = dy / d;
      a.x -= a.w * dl * nx; a.y -= a.w * dl * ny; c.x += c.w * dl * nx; c.y += c.w * dl * ny;
    }
    // the chassis keeps the wheels apart
    const link = (a, c, len) => { const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1e-9, dl = -(d - len) / (a.w + c.w); a.x -= a.w * dl * dx / d; a.y -= a.w * dl * dy / d; c.x += c.w * dl * dx / d; c.y += c.w * dl * dy / d; };
    s.cars.forEach((car, k) => { link(car.rear, car.front, car.V.len); if (k > 0) link(s.cars[k].front, s.cars[k - 1].rear, COUPLER); });
    // wheels on the ground and on road beams (a wheel pushes its road beam's two joints down)
    for (const w of wheels) {
      for (const g of s.ground) { const k = contact(w, w.r, g.x0, g.y0, g.x1, g.y1); if (k) { w.x += k.nx * k.pen; w.y += k.ny * k.pen; w.contact = 1; w.tx = 1; w.ty = 0; } }
      for (const b of s.beams) {
        if (b.broken || !b.mat.road) continue;
        const k = contact(w, w.r, b.a.x, b.a.y, b.b.x, b.b.y); if (!k) continue;
        const wa = b.a.w * (1 - k.t) ** 2, wb = b.b.w * k.t ** 2, wsum = w.w + wa + wb, dl = k.pen / wsum;
        w.x += w.w * dl * k.nx; w.y += w.w * dl * k.ny;
        b.a.x -= b.a.w * (1 - k.t) * dl * k.nx; b.a.y -= b.a.w * (1 - k.t) * dl * k.ny;
        b.b.x -= b.b.w * k.t * dl * k.nx; b.b.y -= b.b.w * k.t * dl * k.ny;
        w.contact = 1; const sg = k.tx >= 0 ? 1 : -1; w.tx = k.tx * sg; w.ty = k.ty * sg;
      }
    }
  }
  // the engine: wheels touching something roll forward toward the far side
  for (const w of wheels) {
    if (!w.contact) continue;
    const vx = (w.x - w.px) / dt, vy = (w.y - w.py) / dt, vt = vx * w.tx + vy * w.ty;
    const want = (s.lv.draw && s.t < s.lv.draw.go) || s.state === 'bent' || (s.hold > 0 && s.hold < LOAD_WAIT) ? 0 : s.cars[0].V.speed;   // a train on a bendy track stops to be safe
    const dv = Math.max(-12 * dt, Math.min(12 * dt, want - vt));
    w.px -= w.tx * dv * dt; w.py -= w.ty * dv * dt;
    // rolling friction across the road: no sliding sideways along the normal
  }
  for (const w of wheels) w.spin += ((w.x - w.px)) / w.r;
  // the load test: stop when the middle of the vehicle (or train) is over the middle of the river
  if (s.opts.stopMid && !s.held) { const a = s.cars[0].front.x, b = s.cars[s.cars.length - 1].rear.x; if ((a + b) / 2 >= s.mid - 0.4 || s.hold > 0) { s.hold += dt; if (s.hold >= LOAD_WAIT + 0.6) s.held = true; } }
  // how far the track has sagged under the train (the deepest any track joint has gone down)
  // (it counts only while the train is out over the river, so the bridge can settle first)
  if (s.roadNodes.length && wheels.some(w => w.x > s.lv.ground[0][1] && w.x < s.lv.ground[s.lv.ground.length - 1][0])) for (const n of s.roadNodes) { const d = n.y0 - n.y; if (d > s.sag) s.sag = d; }
  // forces, and beams that snap
  let maxS = 0;
  for (const b of s.beams) {
    if (b.broken) continue;
    const f = -b.lambda / dt2;                                   // + pulling (tension), - pushing (compression)
    b.force = b.force * 0.7 + f * 0.3;
    const lim = b.force >= 0 ? b.mat.tension : b.mat.compression;
    b.stress = b.mat.cable && b.force < 0 ? 0 : Math.abs(b.force) / (lim || 1);
    maxS = Math.max(maxS, b.stress);
    // the hardest each beam was pulled and pushed in this test (as a share of its strength)
    if (b.force >= 0) b.pullMax = Math.max(b.pullMax || 0, b.stress); else b.pushMax = Math.max(b.pushMax || 0, b.stress);
    if (b.stress > 1) { b.broken = true; b.brokeAt = s.t; s.broke++; split(s, b); s.events.push({ t: s.t, k: 'snap', i: b.i }); }
  }
  s.maxStress = Math.max(s.maxStress * 0.995, maxS);
  s.t += dt;
  if (s.state !== 'running') return;
  // how did it go?
  const last = s.cars[s.cars.length - 1];
  if (s.cars[0].front.x > s.finishX && last.rear.x > s.finishX - last.V.len - 0.5 - (s.cars.length - 1) * 0) s.state = 'won';
  else if (wheels.some(w => w.y < -3)) s.state = 'fell';
  else if (s.lv.maxSag && s.sag > s.lv.maxSag && !s.broke) s.state = 'bent';
  else if (s.lv.draw && !s.boatDone && s.t >= s.lv.draw.boat) { s.boatDone = true; if (laneBlocked(s, s.lv.draw.lane)) s.state = 'blocked'; }
  else if (s.t > 30 + (s.lv.draw ? s.lv.draw.go : 0) + s.cars.length * 4 + (s.opts.stopMid ? LOAD_WAIT + 2 : 0)) s.state = 'stuck';
  if (s.state !== 'running') s.endT = s.t;
}
// run a whole test without graphics (for the tests and the 💡 check)
export function runTest(lv, design, maxT, opts) {
  const s = makeSim(lv, design, opts); const n = Math.round((maxT || 50) / STEP);
  for (let i = 0; i < n && s.state === 'running'; i++) s.step();
  return { state: s.state, t: s.t, broke: s.broke, maxStress: s.maxStress, sim: s };
}
