/* ================================================================
   PING! The cave engine (no graphics, no imports, runs in Node too).

   A cave is a grid of cells: 1 is rock, 0 is air. Each level's cave is
   carved from its seed, so the same level is the same cave every time:
   a main tunnel wanders away from home, side tunnels branch off it, and a
   lost pup waits at the end of each. Moths flutter in the open air.

   raycast() is how a squeak travels: in a straight line until it meets
   rock. The game sends hundreds of these rays out in a ring when Dot
   squeaks, and lights up the rock each one hits, at the moment the sound
   would get there.
   ================================================================ */

export const SOUND_SPEED = 30;     // cells per second for the ring you see (slowed way down so you can watch it)
export const PING_RANGE = 26;      // how far a squeak can reach, in cells
export const BAT_R = 0.6;          // Dot's size, in cells

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// theme: the colors of the glow. All true facts below were checked.
export const THEMES = {
  blue:   { name: 'Blue Cave',    wall: [90, 220, 255],  bg0: '#050a18', bg1: '#0b1630' },
  purple: { name: 'Crystal Cave', wall: [200, 140, 255], bg0: '#0b0618', bg1: '#1a0e30' },
  green:  { name: 'Mossy Cave',   wall: [120, 255, 160], bg0: '#04100a', bg1: '#0a2016' },
  amber:  { name: 'Warm Cave',    wall: [255, 190, 90],  bg0: '#140a04', bg1: '#24140a' },
  pink:   { name: 'Rose Cave',    wall: [255, 140, 200], bg0: '#14050e', bg1: '#260c1c' },
  sea:    { name: 'Blue Sea',     wall: [120, 230, 220], bg0: '#021422', bg1: '#06304a' },
  forest: { name: 'Night Forest', wall: [230, 190, 140], bg0: '#03070e', bg1: '#0a1830' }
};

export const LEVELS = [
  { name: 'Hello, Dark', icon: '🦇', theme: 'blue', seed: 11, friend: 'littlebrown', moss: 0, crystals: 1, pools: 1, W: 56, H: 34, len: 34, branches: 0, pups: 1, moths: 5, rad: [2.6, 3.4], twist: 0.5,
    teach: 'It is dark! Tap PING. Your squeak bounces off the rock, and the walls light up.',
    fact: 'Bats are the only mammals that can really fly.' },
  { name: 'Listen!', icon: '👂', drips: 2,  theme: 'blue', seed: 27, friend: 'fruit', moss: 2, crystals: 1, pools: 1, W: 64, H: 40, len: 40, branches: 1, pups: 2, moths: 7, rad: [2.4, 3.2], twist: 0.7,
    teach: 'Hear that? A pup is calling eep! Fly toward the sound.',
    fact: 'Most bat squeaks are too high for people to hear. Bats can hear them just fine.' },
  { name: 'Twisty Tunnel', icon: '🌀', drips: 3, roots: 4,  theme: 'green', seed: 5, friend: 'white', moss: 9, crystals: 1, pools: 1, W: 72, H: 46, len: 60, branches: 1, pups: 2, moths: 9, rad: [2.1, 2.9], twist: 1.2,
    teach: 'A twisty tunnel! Squeak often so you do not bonk.',
    fact: 'Bats are not blind. Many bats can see, but in the dark they use sound.' },
  { name: 'Crystal Cave', icon: '💎', drips: 4,  theme: 'purple', seed: 42, door: 3, friend: 'bumblebee', moss: 1, crystals: 9, pools: 2, W: 80, H: 50, len: 56, branches: 2, pups: 3, moths: 10, rad: [2.2, 3.2], twist: 0.9,
    teach: 'Three pups are lost in the crystals. Find them all, then take them home.',
    fact: 'A bat wing is like a hand. Long finger bones hold up thin, stretchy skin.' },
  { name: 'Far Echo', icon: '📣', drips: 3, wind: 2,  theme: 'amber', seed: 77, friend: 'spotted', moss: 2, crystals: 3, pools: 2, W: 90, H: 56, len: 72, branches: 2, pups: 3, moths: 12, rad: [2.0, 3.0], twist: 0.8,
    teach: 'Listen to the echo. A fast echo means the rock is close. A slow echo means it is far.',
    fact: 'Sound moves through air at about 343 meters every second. Bats time their echoes to know how far away things are.' },
  { name: 'Moth Party', icon: '🦋', drips: 3, roots: 5,  theme: 'green', seed: 9, friend: 'freetail', moss: 10, crystals: 2, pools: 2, W: 90, H: 60, len: 64, branches: 3, pups: 3, moths: 24, rad: [2.3, 3.3], twist: 1.0,
    teach: 'So many moths! Bats find their dinner by squeaking, too.',
    fact: 'Some bats can catch more than a thousand tiny bugs in one night.' },
  { name: 'Deep Down', icon: '⬇️', drips: 5, wind: 2,  theme: 'pink', seed: 123, door: 4, friend: 'bulldog', moss: 3, crystals: 5, pools: 3, W: 100, H: 66, len: 86, branches: 3, pups: 4, moths: 16, rad: [1.9, 2.8], twist: 1.1,
    teach: 'A deep, big cave. Four pups are calling. Who is the farthest?',
    fact: 'A mother bat can find her own pup in a crowded cave by its voice and its smell.' },
  { name: 'Big Bat Home', icon: '🏠', drips: 5, roots: 4, wind: 3,  theme: 'amber', seed: 2024, door: 4, friend: 'longnose', moss: 6, crystals: 6, pools: 4, W: 112, H: 72, len: 100, branches: 4, pups: 5, moths: 20, rad: [1.9, 3.0], twist: 1.0,
    teach: 'The biggest cave of all. Bring all five pups home to Mama!',
    fact: 'Bracken Cave in Texas is home to millions of bats in the summer. At sunset they fly out in a long, swirly cloud.' },
  // the Night Forest: open air, tree trunks and leafy crowns. Moths here can hear Dot squeak, and they zip away.
  { world: 'forest', name: 'Night Forest', icon: '🌲', theme: 'forest', seed: 301, friend: 'redbat', unlockAfter: 2, dodge: true, moss: 0, crystals: 0, pools: 1, W: 90, H: 40, trees: [9, 14], pups: 2, moths: 10,
    teach: 'A forest at night! Moths can hear you squeak. Sneak up close, then catch them.',
    fact: 'Some moths have ears that can hear bat squeaks. When they hear one, they zigzag or dive to get away.' },
  { world: 'forest', name: 'Tall Trees', icon: '🌳', theme: 'forest', seed: 302, friend: 'hoary', dodge: true, moss: 0, crystals: 0, pools: 1, W: 110, H: 46, trees: [8, 13], pups: 3, moths: 12,
    teach: 'Many bats sleep in trees. The pups are hiding by the tree trunks.',
    fact: 'Many bats sleep in hollow trees or under loose bark. Some even hang in the leaves.' },
  { world: 'forest', name: 'Moth Meadow', icon: '🌼', theme: 'forest', seed: 303, friend: 'longeared', dodge: true, moss: 0, crystals: 0, pools: 2, W: 130, H: 48, trees: [9, 15], pups: 4, moths: 18,
    teach: 'So many moths! Fly close and quiet. If they hear you, they zip away.',
    fact: 'Some tiger moths make clicks of their own. The clicks tell a bat: I taste bad!' }
];
// Under the Sea: Nim, a young dolphin, finds lost calves by clicking. Sound goes
// about 4 times faster in water than in air, so the ring of sound is faster here
// (still slowed way down so you can watch it), and clicks reach farther.
LEVELS.push(
  { world: 'sea', name: 'Blue Lagoon', icon: '🐬', theme: 'sea', seed: 401, friend: 'porpoise', unlockAfter: 4, speed: 60, range: 34, moss: 2, crystals: 0, pools: 0, W: 64, H: 40, len: 40, branches: 1, pups: 2, moths: 8, rad: [2.6, 3.4], twist: 0.6,
    teach: 'Now you are Nim, a young dolphin! Tap CLICK. Dolphins see with sound, too.',
    fact: 'Dolphins find fish by making clicks and listening for the echoes, just like bats do with squeaks.' },
  { world: 'sea', name: 'Kelp Forest', icon: '🌿', theme: 'sea', seed: 402, friend: 'beluga', speed: 60, range: 34, moss: 14, crystals: 0, pools: 0, W: 80, H: 50, len: 58, branches: 2, pups: 3, moths: 12, rad: [2.4, 3.3], twist: 0.9,
    teach: 'Soft kelp sends back a quiet echo. Listen for the calves whistling.',
    fact: 'Each bottlenose dolphin has its own whistle, like a name. A mother and her calf call each other with them.' },
  { world: 'sea', name: 'Deep Reef', icon: '🐠', wind: 3,  theme: 'sea', seed: 403, friend: 'sperm', speed: 60, range: 34, moss: 6, crystals: 3, pools: 0, W: 100, H: 62, len: 84, branches: 3, pups: 4, moths: 16, rad: [2.2, 3.2], twist: 1.0,
    teach: 'A big, deep reef. Sound goes fast under water, so your clicks reach far!',
    fact: 'Sound moves about four times faster in water than in air.' }
);
export const WORLDS = { cave: { name: 'Caves', icon: '🦇' }, forest: { name: 'Night Forest', icon: '🌲' }, sea: { name: 'Under the Sea', icon: '🌊' } };

// The Bat Album: real bats from around the world, with true facts (checked).
// Each cave hides one, asleep in a quiet corner. Two more are earned.
export const BATS = [
  { id: 'littlebrown', name: 'Little Brown Bat', where: 'North America', color: '#8a6a4a', ear: 1, fact: 'A little brown bat can live more than 30 years. That is a long life for a tiny animal!' },
  { id: 'fruit', name: 'Egyptian Fruit Bat', where: 'Africa and the Middle East', color: '#7a6858', ear: 0.8, fact: 'It eats fruit. To find its way in a dark cave, it makes clicks with its tongue and listens for the echo.' },
  { id: 'white', name: 'Honduran White Bat', where: 'Central America', color: '#f2f0ea', ear: 1, nose: '#ffd23a', fact: 'This fluffy white bat nibbles a big leaf so it folds down like a tent. Then it sleeps under it.' },
  { id: 'bumblebee', name: 'Bumblebee Bat', where: 'Thailand and Myanmar', color: '#a08070', ear: 1.1, small: true, fact: 'One of the smallest mammals in the world. It weighs about as much as a penny!' },
  { id: 'spotted', name: 'Spotted Bat', where: 'North America', color: '#2a2230', ear: 1.9, spots: true, fact: 'It has giant pink ears and white spots. Its squeak is low enough for people to hear!' },
  { id: 'freetail', name: 'Mexican Free-tailed Bat', where: 'North and South America', color: '#6a5a50', ear: 1, fact: 'It flies very, very fast. Millions of them live together in Bracken Cave in Texas.' },
  { id: 'bulldog', name: 'Fishing Bat', where: 'Central and South America', color: '#c88a50', ear: 1, fact: 'The greater bulldog bat listens for ripples on the water. Then it grabs a fish with its big feet!' },
  { id: 'longnose', name: 'Long-nosed Bat', where: 'Mexico and the southwest United States', color: '#a08870', ear: 0.8, nose: '#d0a080', fact: 'It drinks sweet nectar from cactus flowers and carries pollen from flower to flower.' },
  { id: 'redbat', name: 'Eastern Red Bat', where: 'North America', color: '#c8602e', ear: 0.8, fact: 'It sleeps hanging in the leaves of a tree. With its red fur, it looks just like a dead leaf!' },
  { id: 'hoary', name: 'Hoary Bat', where: 'North and South America', color: '#a89888', ear: 0.8, frost: true, fact: 'It sleeps in trees and wraps its furry tail around itself like a warm blanket.' },
  { id: 'longeared', name: 'Brown Long-eared Bat', where: 'Europe and Asia', color: '#9a7a5a', ear: 2.1, fact: 'Its ears are almost as long as its body! It can hear a bug walking on a leaf.' },
  { id: 'porpoise', sea: true, name: 'Harbor Porpoise', where: 'Cold seas in the north', color: '#7a8a98', fact: 'It is smaller than a dolphin. It finds fish with clicks so high that people cannot hear them.' },
  { id: 'beluga', sea: true, name: 'Beluga Whale', where: 'The Arctic Ocean', color: '#eef4f8', big: true, fact: 'This white whale can change the shape of its round forehead to aim its clicks.' },
  { id: 'sperm', sea: true, name: 'Sperm Whale', where: 'Oceans all over the world', color: '#5a6470', big: true, fact: 'Its clicks are the loudest sound made by any animal.' },
  { id: 'pallid', name: 'Pallid Bat', where: 'North America', color: '#e2c898', ear: 1.6, bonus: 'Eat every moth in a cave.', fact: 'It can hear a bug walking on the ground. Then it lands and catches it!' },
  { id: 'flyingfox', name: 'Flying Fox', where: 'Asia and Australia', color: '#5a3a2a', ear: 0.7, big: true, bonus: 'Bring every pup home in all 8 caves.', fact: 'One of the biggest bats. It eats fruit and flowers and finds them with its big eyes and good nose.' }
];

/* ----------------------------- carving a cave ----------------------------- */
export function makeCave(lv) {
  if (lv.made) return madeCave(lv);
  if (lv.world === 'forest') return makeForest(lv);
  const { W, H } = lv, r = rng(lv.seed * 7919 + 1), grid = new Uint8Array(W * H).fill(1);
  const carve = (cx, cy, rad) => { for (let y = Math.max(1, Math.floor(cy - rad)); y <= Math.min(H - 2, Math.ceil(cy + rad)); y++) for (let x = Math.max(1, Math.floor(cx - rad)); x <= Math.min(W - 2, Math.ceil(cx + rad)); x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rad * rad) grid[y * W + x] = 0; };
  const M = 5, inside = (x, y) => x > M && x < W - M && y > M && y < H - M;
  // one wandering tunnel: drifts its heading a little each step, and turns away from the cave's edges
  function walk(x, y, ang, steps, radLo, radHi, bias) {
    const pts = []; let phase = r() * 6;
    for (let s = 0; s < steps; s++) {
      ang += (r() - 0.5) * lv.twist;
      if (bias != null) ang += Math.atan2(Math.sin(bias - ang), Math.cos(bias - ang)) * 0.08;
      let nx = x + Math.cos(ang), ny = y + Math.sin(ang);
      if (!inside(nx, ny)) { ang += Math.PI * (0.5 + r() * 0.5); nx = x + Math.cos(ang); ny = y + Math.sin(ang); if (!inside(nx, ny)) { nx = Math.max(M + 1, Math.min(W - M - 1, nx)); ny = Math.max(M + 1, Math.min(H - M - 1, ny)); } }
      x = nx; y = ny; phase += 0.15 + r() * 0.1;
      const rad = radLo + (radHi - radLo) * (0.5 + 0.5 * Math.sin(phase));
      carve(x, y, rad); pts.push({ x, y });
    }
    return pts;
  }
  const home = { x: 7.5, y: H / 2 };
  carve(home.x, home.y, 4.2);                                   // the roost where Mama waits
  const main = walk(home.x, home.y, (r() - 0.5) * 0.6, lv.len, lv.rad[0], lv.rad[1], 0);
  const ends = [];
  const last = main[main.length - 1]; carve(last.x, last.y, lv.rad[1] + 0.6); ends.push(last);
  for (let b = 0; b < lv.branches; b++) {
    const from = main[Math.floor(main.length * (0.3 + 0.55 * (b + r() * 0.6) / Math.max(1, lv.branches)))] || main[main.length >> 1];
    const side = (b % 2 ? 1 : -1) * (Math.PI / 2 + (r() - 0.5) * 0.8);
    const pts = walk(from.x, from.y, side, Math.floor(lv.len * (0.35 + r() * 0.25)), lv.rad[0] * 0.85, lv.rad[1] * 0.85, side);
    const e = pts[pts.length - 1]; carve(e.x, e.y, lv.rad[1]); ends.push(e);
  }
  // a few dead-end pockets just for exploring
  const pockets = [];
  for (let k = 0; k < Math.floor(lv.len / 25); k++) { const f = main[Math.floor(r() * main.length)]; const pk = walk(f.x, f.y, r() * Math.PI * 2, 8 + Math.floor(r() * 10), lv.rad[0] * 0.8, lv.rad[1] * 0.8); if (pk.length) pockets.push(pk[pk.length - 1]); }
  // round off the corners: rock with lots of air around it crumbles away
  for (let pass = 0; pass < 2; pass++) {
    const g2 = grid.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { if (!grid[y * W + x]) continue; let air = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!grid[(y + j) * W + x + i]) air++; if (air >= 5) g2[y * W + x] = 0; }
    grid.set(g2);
  }
  const cave = { W, H, grid, home, pups: [], moths: [], pockets };
  // the pups wait at the far ends: farthest from home first
  ends.sort((a, b) => Math.hypot(b.x - home.x, b.y - home.y) - Math.hypot(a.x - home.x, a.y - home.y));
  for (let i = 0; i < lv.pups; i++) { const e = ends[i % ends.length]; const off = i >= ends.length ? 1.2 : 0; cave.pups.push(openNear(cave, e.x + off, e.y)); }
  // moths: in roomy air, not too close to home or to each other
  let tries = 0;
  while (cave.moths.length < lv.moths && tries++ < 5000) {
    const x = 2 + r() * (W - 4), y = 2 + r() * (H - 4);
    if (!roomy(cave, x, y, 1.3) || Math.hypot(x - home.x, y - home.y) < 7) continue;
    if (cave.moths.some(m => Math.hypot(m.x - x, m.y - y) < 4)) continue;
    cave.moths.push({ x, y });
  }
  dress(cave, lv);
  if (lv.door) placeDoor(cave, lv, main);
  extras(cave, lv, main);
  return cave;
}

/* ----------------------------- drips, roots and moving air ----------------------------- */
// Gentle things to listen and watch for. Nothing here can hurt Dot or block the way:
//  - drips: water drops form on the ceiling and fall (a drop on Dot just goes plop)
//  - roots: tree roots that grew down through the rock and dangle into the cave (soft, they swish)
//  - wind: caves breathe; air flows along the tunnel and gives Dot a gentle push
// Uses its own random numbers, so the cave and everything in it stay the same.
export const WIND_PUSH = 2.6;      // cells per second per second, much less than Dot can fly
function extras(cave, lv, main) {
  const { W, H, grid, home } = cave, r = rng(lv.seed * 7717 + 3);
  cave.drips = []; cave.roots = []; cave.wind = [];
  const ceil = (x, y) => !grid[y * W + x] && grid[(y - 1) * W + x];
  const fall = (x, y) => { let d = 0; while (y + d + 1 < H && !grid[(y + d + 1) * W + x]) d++; return d; };
  for (let k = 0, t = 0; k < (lv.drips || 0) && t < 4000; t++) {
    const x = 2 + Math.floor(r() * (W - 4)), y = 2 + Math.floor(r() * (H - 4));
    if (!ceil(x, y) || fall(x, y) < 4 || Math.hypot(x - home.x, y - home.y) < 7 || cave.drips.some(d => Math.hypot(d.x - x, d.y - y) < 8)) continue;
    cave.drips.push({ x: x + 0.5, y: y + 0.1, fall: fall(x, y) + 0.8, every: 2.2 + r() * 2 }); k++;
  }
  for (let k = 0, t = 0; k < (lv.roots || 0) && t < 4000; t++) {
    const x = 2 + Math.floor(r() * (W - 4)), y = 2 + Math.floor(r() * (H - 4));
    if (!ceil(x, y) || fall(x, y) < 5 || Math.hypot(x - home.x, y - home.y) < 8 || cave.roots.some(d => Math.abs(d.x - x) < 4 && Math.abs(d.y - y) < 4)) continue;
    const n = 2 + Math.floor(r() * 3), strands = [];
    for (let s = 0; s < n; s++) strands.push({ dx: (s - (n - 1) / 2) * 0.35 + (r() - 0.5) * 0.15, len: Math.min(fall(x, y) - 1.5, 1.6 + r() * 2) });
    cave.roots.push({ x: x + 0.5, y, strands }); k++;
  }
  for (let k = 0; k < (lv.wind || 0) && main; k++) {
    const i = Math.floor(main.length * (0.25 + 0.6 * (k + 0.5) / lv.wind)), a = main[Math.max(0, i - 3)], b = main[Math.min(main.length - 1, i + 3)], p = main[i];
    let dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1, sgn = r() < 0.5 ? 1 : -1; dx = dx / l * sgn; dy = dy / l * sgn;
    cave.wind.push({ x: p.x, y: p.y, r: 3.8, dx, dy });
  }
}
// the gentle push of moving air at a spot (0 outside the wind)
export function windAt(c, x, y) {
  let ax = 0, ay = 0; for (const w of (c.wind || [])) { const d = Math.hypot(x - w.x, y - w.y); if (d < w.r) { const f = WIND_PUSH * (1 - d / w.r * 0.5); ax += w.dx * f; ay += w.dy * f; } }
  return { ax, ay };
}

/* ----------------------------- a cave you made ----------------------------- */
// The Cave Maker saves a drawing as text: g is one character per cell (1 rock,
// 0 air), m is what the rock is made of (0 rock, 1 moss, 2 crystal), plus home,
// pups and moths. madeCave() turns it back into a cave the game can play.
export const MADE_W = 48, MADE_H = 30;
export function blankMade() {
  const W = MADE_W, H = MADE_H, g = new Array(W * H).fill('1'), home = { x: 5.5, y: 15 };
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (Math.hypot(x + 0.5 - home.x, y + 0.5 - home.y) < 3.6 || (y >= 14 && y <= 16 && x >= 5 && x <= 15)) g[y * W + x] = '0';
  return { W, H, g: g.join(''), m: '0'.repeat(W * H), hx: home.x, hy: home.y, pups: [], moths: [], theme: 'blue' };
}
export function madeCave(lv) {
  const d = lv.made, W = d.W, H = d.H, grid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { const x = i % W, y = (i - x) / W; grid[i] = (x === 0 || y === 0 || x === W - 1 || y === H - 1 || d.g.charCodeAt(i) !== 48) ? 1 : 0; }
  const cave = { W, H, grid, home: { x: d.hx, y: d.hy }, pups: d.pups.map(([x, y]) => ({ x, y })), moths: d.moths.map(([x, y]) => ({ x, y })), pockets: [], pools: [], crystals: [] };
  const mat = new Uint8Array(W * H), cid = new Int16Array(W * H).fill(-1);
  for (let i = 0; i < W * H; i++) if (grid[i]) mat[i] = Math.min(2, (d.m.charCodeAt(i) - 48) || 0);
  // crystal cells that touch make one cluster, and each cluster sings its own note
  for (let i = 0; i < W * H; i++) if (mat[i] === MAT.CRYSTAL && cid[i] < 0) {
    const id = cave.crystals.length, q = [i]; cid[i] = id; let sx = 0, sy = 0;
    for (let h = 0; h < q.length; h++) { const u = q[h]; sx += u % W; sy += Math.floor(u / W); for (const v of [u + 1, u - 1, u + W, u - W]) if (mat[v] === MAT.CRYSTAL && cid[v] < 0) { cid[v] = id; q.push(v); } }
    cave.crystals.push({ x: sx / q.length + 0.5, y: sy / q.length + 0.5, note: id % 6 });
  }
  Object.assign(cave, { mat, cid, friend: null });
  return cave;
}
// can Dot reach everything in a made cave? (the Cave Maker asks before you play)
export function checkMade(d) {
  const c = madeCave({ made: d }), reach = reachMap(c), at = (p) => reach[Math.floor(p[1]) * c.W + Math.floor(p[0])] === 1;
  const badPups = [], badMoths = [];
  d.pups.forEach((p, k) => { if (!at(p)) badPups.push(k); }); d.moths.forEach((p, k) => { if (!at(p)) badMoths.push(k); });
  return { ok: d.pups.length > 0 && !badPups.length && !badMoths.length, badPups, badMoths, noPups: !d.pups.length };
}

/* ----------------------------- the Night Forest ----------------------------- */
// Open air between the ground and the leafy roof. Trees stand on the ground, each
// a trunk (hard wood, a strong echo) with a round crown of leaves (soft, a quiet
// echo), and a branch or two. Crowns stop well below the roof, so Dot can always
// fly over them. The pups wait beside the trunks, the farthest ones first.
function makeForest(lv) {
  const { W, H } = lv, r = rng(lv.seed * 7919 + 1), grid = new Uint8Array(W * H), leaf = new Uint8Array(W * H);
  const set = (x, y, v, isLeaf) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; grid[y * W + x] = v; if (isLeaf) leaf[y * W + x] = 1; };
  const p1 = r() * 6, p2 = r() * 6;
  const ground = (x) => H - 3 - Math.round(1.4 + 1.4 * Math.sin(x * 0.11 + p1) + 0.6 * Math.sin(x * 0.37 + p2));
  const roof = (x) => 1 + Math.round(1.2 + Math.sin(x * 0.19 + p2) * 1.2);
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) if (x === 0 || x === W - 1 || y >= ground(x) || y <= roof(x)) set(x, y, 1, y <= roof(x) && y > 0 && x > 0 && x < W - 1); }
  const home = { x: 7.5, y: Math.round(H / 2) + 0.5 };
  const trees = [];
  for (let tx = 16 + Math.floor(r() * 4); tx < W - 7; tx += lv.trees[0] + Math.floor(r() * (lv.trees[1] - lv.trees[0]))) {
    const g = Math.min(ground(tx), ground(tx + 1)), cr = 2.2 + r() * 1.4, top = 8 + Math.ceil(cr) + Math.floor(r() * (H * 0.25));
    for (let y = top; y < g; y++) { set(tx, y, 1); set(tx + 1, y, 1); }
    for (let y = Math.floor(top - cr); y <= Math.ceil(top + cr); y++) for (let x = Math.floor(tx + 0.5 - cr * 1.25); x <= Math.ceil(tx + 0.5 + cr * 1.25); x++) if (((x - tx - 0.5) / 1.25) ** 2 + (y - top) ** 2 <= cr * cr && y > roof(x) + 4) set(x, y, 1, true);
    if (r() < 0.7) { const by = Math.floor(top + cr + 2 + r() * Math.max(1, g - top - cr - 6)), side = r() < 0.5 ? -1 : 1, len = 2 + Math.floor(r() * 3); if (by < g - 4) for (let k = 1; k <= len; k++) set(side < 0 ? tx - k : tx + 1 + k, by - (k > 2 ? 1 : 0), 1); }
    trees.push({ tx, top, cr, g });
  }
  const cave = { W, H, grid, home, pups: [], moths: [], pockets: [], leaf };
  // where Dot can fly from home (crowns can close off little nooks; nothing goes there)
  const reach = reachMap(cave), can = (x, y) => reach[Math.floor(y) * W + Math.floor(x)] === 1;
  // pups: beside a trunk, below its crown; the farthest trees first, and not two by one tree
  const spots = [];
  trees.forEach(t => { for (const sx of [t.tx - 1.3, t.tx + 3.3]) { const y = t.top + t.cr + 2 + r() * Math.max(1, t.g - t.top - t.cr - 4); if (roomy(cave, sx, y, 1.0) && can(sx, y)) spots.push({ x: sx, y, t }); } });
  spots.sort((a, b) => b.x - a.x);
  for (const s of spots) { if (cave.pups.length >= lv.pups) break; if (s.x < 20 || cave.pups.some(p => Math.abs(p.x - s.x) < 10)) continue; cave.pups.push({ x: s.x, y: s.y }); }
  let tries = 0;
  while (cave.moths.length < lv.moths && tries++ < 5000) {
    const x = 2 + r() * (W - 4), y = 2 + r() * (H - 4);
    if (!roomy(cave, x, y, 1.3) || !can(x, y) || Math.hypot(x - home.x, y - home.y) < 7) continue;
    if (cave.moths.some(m => Math.hypot(m.x - x, m.y - y) < 4)) continue;
    cave.moths.push({ x, y });
  }
  dress(cave, lv);
  return cave;
}

/* ----------------------------- what the walls are made of ----------------------------- */
// Not all rock sounds the same. Hard rock gives a strong echo, soft moss soaks
// up sound (a quiet echo), smooth crystal gives a bright, clear one, and calm
// water is like a mirror for sound. Uses its own random numbers, so adding this
// never changed the shape of a cave.
export const MAT = { ROCK: 0, MOSS: 1, CRYSTAL: 2, WATER: 3, DOOR: 4 };
export function dress(cave, lv) {
  const { W, H, grid, home } = cave, r = rng(lv.seed * 104729 + 7);
  const mat = new Uint8Array(W * H), cid = new Int16Array(W * H).fill(-1), edge = new Uint8Array(W * H), edges = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (grid[i] && (!grid[i - 1] || !grid[i + 1] || !grid[i - W] || !grid[i + W])) { edge[i] = 1; edges.push(i); } }
  const far = (i, d) => Math.hypot((i % W) + 0.5 - home.x, Math.floor(i / W) + 0.5 - home.y) > d;
  const patch = (kind, rad, id) => {
    let c = -1; for (let t = 0; t < 40 && c < 0; t++) { const k = edges[Math.floor(r() * edges.length)]; if (far(k, 6) && !mat[k]) c = k; }
    if (c < 0) return null; const cx = c % W, cy = Math.floor(c / W);
    for (let y = Math.max(1, cy - rad); y <= Math.min(H - 2, cy + rad); y++) for (let x = Math.max(1, cx - rad); x <= Math.min(W - 2, cx + rad); x++) { const i = y * W + x; if (edge[i] && !mat[i] && Math.hypot(x - cx, y - cy) <= rad + 0.3) { mat[i] = kind; if (id != null) cid[i] = id; } }
    return { x: cx + 0.5, y: cy + 0.5 };
  };
  if (cave.leaf) edges.forEach(i => { if (cave.leaf[i]) mat[i] = MAT.MOSS; });   // leaves are soft, like moss
  for (let k = 0; k < (lv.moss || 0); k++) patch(MAT.MOSS, 3 + Math.floor(r() * 3));
  const crystals = [];
  for (let k = 0; k < (lv.crystals || 0); k++) { const c = patch(MAT.CRYSTAL, 1 + Math.floor(r() * 2), crystals.length); if (c) crystals.push(Object.assign(c, { note: crystals.length % 6 })); }
  // pools: a calm puddle lying on a flat bit of cave floor
  const pools = [];
  for (let k = 0, tries = 0; k < (lv.pools || 0) && tries < 4000; tries++) {
    const x = 2 + Math.floor(r() * (W - 4)), y = 3 + Math.floor(r() * (H - 5)), i = y * W + x;
    const floorAt = (xx) => !grid[y * W + xx] && grid[(y + 1) * W + xx] && !grid[(y - 1) * W + xx] && !grid[(y - 2) * W + xx];
    if (!floorAt(x) || !far(i, 7) || pools.some(p => Math.abs(p.y - y) < 4 && x >= p.x0 - 4 && x <= p.x1 + 4)) continue;
    let x0 = x, x1 = x; while (x0 > 1 && x1 - x0 < 8 && floorAt(x0 - 1)) x0--; while (x1 < W - 2 && x1 - x0 < 8 && floorAt(x1 + 1)) x1++;
    if (x1 - x0 < 2) continue;
    for (let xx = x0; xx <= x1; xx++) mat[(y + 1) * W + xx] = MAT.WATER;
    pools.push({ x0, x1, y }); k++;
  }
  Object.assign(cave, { mat, cid, crystals, pools });
  // a bat friend sleeps in a quiet corner: a dead-end pocket if there is one, away from home and the pups
  if (lv.friend) {
    const okSpot = (p) => p && !solid(cave, p.x, p.y) && Math.hypot(p.x - home.x, p.y - home.y) > 10 && cave.pups.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 5) && !!path(cave, home, p);
    let f = null;
    for (const pk of (cave.pockets || [])) { const p = openNear(cave, pk.x, pk.y); if (okSpot(p)) { f = p; break; } }
    for (let t = 0; !f && t < 3000; t++) { const p = { x: 2 + r() * (W - 4), y: 2 + r() * (H - 4) }; if (roomy(cave, p.x, p.y, 1.1) && okSpot(p)) f = p; }
    cave.friend = f ? { x: f.x, y: f.y, id: lv.friend } : null;
  }
  return cave;
}
/* ----------------------------- a Song Door ----------------------------- */
// A wall of crystal across the main tunnel. It sings a little tune; copy it and
// it opens. The door is kept apart from the grid (cave.door.cells), so the cave
// itself is still open: the game closes it when the level starts.
// It goes where it really blocks the farthest pup, and Dot can always reach its front.
export function closedGrid(cave) { const g = cave.grid.slice(); if (cave.door) for (const c of cave.door.cells) g[c] = 1; return g; }
function placeDoor(cave, lv, main) {
  const { W, home } = cave, r = rng(lv.seed * 31 + 5);
  const notes = []; for (let k = 0; k < lv.door; k++) { let n; do { n = Math.floor(r() * 4); } while (k && n === notes[k - 1] && r() < 0.8); notes.push(n); }
  for (let f = 0.7; f >= 0.3; f -= 0.04) {
    const k = Math.floor(main.length * f), p = main[k], q = main[Math.min(main.length - 1, k + 2)], o = main[Math.max(0, k - 2)];
    let dx = q.x - o.x, dy = q.y - o.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const set = new Set();
    for (const s of [-0.7, -0.35, 0, 0.35, 0.7]) for (const side of [1, -1]) for (let t = 0; t < 12; t += 0.4) {
      const x = p.x + dx * s - dy * t * side, y = p.y + dy * s + dx * t * side; if (solid(cave, x, y)) break; set.add(Math.floor(y) * W + Math.floor(x));
    }
    const cells = [...set]; if (!cells.length) continue;
    const near = (o2, d) => cells.some(c => Math.hypot((c % W) + 0.5 - o2.x, Math.floor(c / W) + 0.5 - o2.y) < d);
    if (cave.pups.some(pp => near(pp, 2.5)) || cave.moths.some(m => near(m, 1.6)) || (cave.friend && near(cave.friend, 2)) || near(home, 6)) continue;
    const front = main[Math.max(0, k - 5)];
    const test = { W: cave.W, H: cave.H, grid: cave.grid.slice() }; for (const c of cells) test.grid[c] = 1;
    if (near(front, 1.5) || solid(test, front.x, front.y) || !path(test, home, front)) continue;
    if (cave.pups.every(pp => path(test, home, pp))) continue;
    let cx = 0, cy = 0; cells.forEach(c => { cx += (c % W) + 0.5; cy += Math.floor(c / W) + 0.5; });
    cave.door = { cells, x: cx / cells.length, y: cy / cells.length, dx, dy, front: { x: front.x, y: front.y }, notes };
    return;
  }
  cave.door = null;
}
export function solid(c, x, y) { const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= c.W || j >= c.H) return true; return c.grid[j * c.W + i] === 1; }
export function roomy(c, x, y, rr) { for (let a = 0; a < 8; a++) if (solid(c, x + Math.cos(a * Math.PI / 4) * rr, y + Math.sin(a * Math.PI / 4) * rr)) return false; return !solid(c, x, y); }
function openNear(c, x, y) { for (let rr = 0; rr < 8; rr += 0.5) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a * Math.PI / 8) * rr, py = y + Math.sin(a * Math.PI / 8) * rr; if (roomy(c, px, py, 1.0)) return { x: px, y: py }; } return { x, y }; }

/* ----------------------------- a squeak in a straight line ----------------------------- */
// walks the grid cell by cell from (x, y) in direction (dx, dy) until it meets rock: returns how far, and which rock cell
export function raycast(c, x, y, dx, dy, maxD) {
  let i = Math.floor(x), j = Math.floor(y);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, tdx = Math.abs(1 / (dx || 1e-9)), tdy = Math.abs(1 / (dy || 1e-9));
  let tx = (dx > 0 ? i + 1 - x : x - i) * tdx, ty = (dy > 0 ? j + 1 - y : y - j) * tdy, d = 0;
  while (d <= maxD) {
    if (tx < ty) { d = tx; tx += tdx; i += sx; } else { d = ty; ty += tdy; j += sy; }
    if (i < 0 || j < 0 || i >= c.W || j >= c.H) return { d, cell: -1 };
    if (c.grid[j * c.W + i]) return { d, cell: j * c.W + i };
  }
  return { d: maxD, cell: -1 };
}

/* ----------------------------- moving Dot without going through rock ----------------------------- */
// pushes a circle out of any rock it overlaps; returns how hard it bumped (0 = no bump)
export function collide(c, p, r) {
  let bump = 0;
  for (let k = 0; k < 3; k++) {
    let moved = false;
    for (let j = Math.floor(p.y - r) - 1; j <= Math.floor(p.y + r) + 1; j++) for (let i = Math.floor(p.x - r) - 1; i <= Math.floor(p.x + r) + 1; i++) {
      if (!solid(c, i + 0.5, j + 0.5)) continue;
      const qx = Math.max(i, Math.min(i + 1, p.x)), qy = Math.max(j, Math.min(j + 1, p.y)), dx = p.x - qx, dy = p.y - qy, d = Math.hypot(dx, dy);
      if (d < r) {
        // exactly on the rock's edge: push away from the middle of the rock cell
        let nx, ny; if (d > 1e-6) { nx = dx / d; ny = dy / d; } else { const ox = p.x - i - 0.5, oy = p.y - j - 0.5, ol = Math.hypot(ox, oy) || 1; nx = ox / ol; ny = oy / ol; }
        const pen = r - d;
        p.x += nx * pen; p.y += ny * pen;
        const vn = p.vx * nx + p.vy * ny; if (vn < 0) { bump = Math.max(bump, -vn); p.vx -= 1.6 * vn * nx; p.vy -= 1.6 * vn * ny; }
        moved = true;
      }
    }
    if (!moved) break;
  }
  return bump;
}

/* ----------------------------- can Dot fly there? (for tests and hints) ----------------------------- */
// every cell Dot can reach from home (1), the same rule as path()
export function reachMap(c) {
  const W = c.W, out = new Uint8Array(W * c.H), ok = (i) => !c.grid[i] && roomy(c, (i % W) + 0.5, Math.floor(i / W) + 0.5, BAT_R + 0.1);
  const s = Math.floor(c.home.y) * W + Math.floor(c.home.x), q = [s]; out[s] = 1;
  for (let h = 0; h < q.length; h++) { const u = q[h]; for (const v of [u + 1, u - 1, u + W, u - W]) if (v >= 0 && v < out.length && !out[v] && ok(v)) { out[v] = 1; q.push(v); } }
  return out;
}
// a path through cells roomy enough for Dot, from a to b (null if there is none)
export function path(c, a, b) {
  const W = c.W, ok = (i) => !c.grid[i] && roomy(c, (i % W) + 0.5, Math.floor(i / W) + 0.5, BAT_R + 0.1);
  const s = Math.floor(a.y) * W + Math.floor(a.x), t = Math.floor(b.y) * W + Math.floor(b.x);
  const prev = new Int32Array(W * c.H).fill(-1); prev[s] = s; const q = [s];
  for (let h = 0; h < q.length; h++) {
    const u = q[h]; if (u === t) break;
    const ux = u % W, uy = (u - ux) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = (uy + dy) * W + ux + dx; if (prev[v] < 0 && (ok(v) || v === t)) { prev[v] = u; q.push(v); } }
  }
  if (prev[t] < 0) return null;
  const out = []; for (let u = t; u !== s; u = prev[u]) out.push({ x: (u % W) + 0.5, y: Math.floor(u / W) + 0.5 }); out.push({ x: a.x, y: a.y });
  return out.reverse();
}
