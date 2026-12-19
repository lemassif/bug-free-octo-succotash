/* ================================================================
   PING! The bat who sees with sound. The game (2D canvas, touch).

   The cave is dark. Tap PING and Dot squeaks: a ring of sound spreads
   out, and the rock lights up where the sound hits it, at the moment the
   sound gets there. Then the echo comes back to Dot's ears: sooner from
   close rock, later from far rock, and from the left or the right (play
   it with headphones!). The glow fades, but Dot remembers a little.

   Lost pups call "eep!" now and then. Follow the sound, touch a pup, and
   it follows you. Bring every pup home to Mama. Moths are snacks.

   Hold a finger on the screen and Dot flies toward it. Arrow keys and the
   space bar work too. The caves come from ping-engine.js.
   Progress is saved in this browser only (localStorage).
   ================================================================ */
import { LEVELS, THEMES, MAT, BATS, WORLDS, reachMap, roomy, blankMade, checkMade, windAt, makeCave, raycast, collide, path, solid, SOUND_SPEED, PING_RANGE, BAT_R } from './ping-engine.js';
// sound speed and reach for this level (faster and farther under water)
let SPEED = SOUND_SPEED, RANGE = PING_RANGE;

export const BUILD = { n: 11, date: '2026-12-19', note: 'The Sunset Bat Flight: fly with a giant swirl of bats pouring out of a cave at sunset. Plus smoother play on an iPad.' };

const $ = (id) => document.getElementById(id);
const cv = $('c'); let ctx = cv.getContext('2d');
if (!ctx) { $('msg').textContent = 'PING! needs a newer browser. Try Safari or Chrome.'; $('msg').classList.remove('hide'); throw new Error('no canvas'); }

/* ----------------------------- save ----------------------------- */
const KEY = 'arcade.ping.v1';
const S = Object.assign({ done: {}, moths: {}, sound: true, last: 0, seen: {}, album: {}, made: [], madeWins: 0 }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ----------------------------- the game state ----------------------------- */
const game = { wt: null, bubbles: [], state: 'title', li: 0, lv: null, cave: null, theme: THEMES.blue, t: 0, bat: null, steer: null, auto: null, keys: {}, reveal: null, pending: [], rings: [], calls: [], pups: [], moths: [], trail: [], got: 0, bumps: 0, pingCd: 0, winT: 0, words: [], cam: { x: 0, y: 0 }, cs: 32, homeSaid: false };
// words and pictures that change by world
const WT = {
  cave: { kid: 'pup', kids: 'pups', kidI: '🦇', snack: 'moths', snackI: '🦋', btn: 'PING', btnI: '🔊', me: 'Dot' },
  forest: { kid: 'pup', kids: 'pups', kidI: '🦇', snack: 'moths', snackI: '🦋', btn: 'PING', btnI: '🔊', me: 'Dot' },
  sea: { kid: 'calf', kids: 'calves', kidI: '🐬', snack: 'fish', snackI: '🐟', btn: 'CLICK', btnI: '🔊', me: 'Nim' }
};
const MEM = 0.17;                       // how much of the cave Dot remembers after the glow fades
const FADE = 3.6;                       // seconds for a glow to fade

function loadLevel(i) {
  const lv = typeof i === 'object' ? i : LEVELS[i], cave = makeCave(lv);
  game.li = typeof i === 'object' ? -1 : i; game.lv = lv; game.cave = cave; game.theme = THEMES[lv.theme];
  SPEED = lv.speed || SOUND_SPEED; RANGE = lv.range || PING_RANGE; game.wt = WT[lv.world || 'cave'];
  // a Song Door starts shut: its cells become crystal rock until the song is copied
  game.door = null;
  if (cave.door) { const d = cave.door; d.cells.forEach(c => { cave.grid[c] = 1; cave.mat[c] = MAT.DOOR; });
    game.door = { ...d, open: false, openT: 0, input: [], seq: null, lights: [0, 0, 0, 0], near: false, order: d.cells.map(c => Math.hypot((c % cave.W) + 0.5 - d.x, Math.floor(c / cave.W) + 0.5 - d.y)) }; }
  game.reveal = new Float32Array(cave.W * cave.H).fill(-1e9);
  // the rock cells that touch air: the cave's walls
  game.edge = new Uint8Array(cave.W * cave.H);
  for (let y = 1; y < cave.H - 1; y++) for (let x = 1; x < cave.W - 1; x++) { const i = y * cave.W + x; if (cave.grid[i] && (!cave.grid[i - 1] || !cave.grid[i + 1] || !cave.grid[i - cave.W] || !cave.grid[i + cave.W])) game.edge[i] = 1; }
  game.pending = []; game.bubbles = []; game.echoes = []; game.echoT0 = -9; game.listenT = -9; game.listenCd = 0; game.hears = []; game.ripples = []; game.sips = {}; game.pingN = 0; game.rings = []; game.calls = []; game.trail = []; game.words = [];
  game.bat = { x: cave.home.x + 1.5, y: cave.home.y, vx: 0, vy: 0, face: 1, flap: 0 };
  game.pups = cave.pups.map((p, k) => ({ x: p.x, y: p.y, hx: p.x, hy: p.y, state: 'lost', seen: -1e9, callT: 1.5 + k * 1.3, ph: Math.random() * 6 }));
  game.moths = cave.moths.map(m => ({ x: m.x, y: m.y, hx: m.x, hy: m.y, got: false, seen: -1e9, ph: Math.random() * 6 }));
  game.friend = cave.friend ? { x: cave.friend.x, y: cave.friend.y, id: cave.friend.id, bat: BATS.find(b => b.id === cave.friend.id), seen: -1e9, met: false, ph: Math.random() * 6, zT: 2 } : null;
  game.newFriend = null; game.bonus = [];
  game.reach = lv.dodge ? reachMap(cave) : null;
  game.drips = (cave.drips || []).map((d, k) => ({ ...d, t: -k * 0.9 - 0.5, seen: -1e9 }));
  game.roots = (cave.roots || []).map(rt => ({ ...rt, strands: rt.strands.map(s => ({ ...s, sway: 0, v: 0 })), seen: -1e9 }));
  game.motes = []; (cave.wind || []).forEach((w, k) => { for (let j = 0; j < 14; j++) game.motes.push({ w, a: Math.random() * 6.28, d: Math.random() * w.r, s: Math.random() }); });
  game.swishT = 0; game.music = { beat: 0, step: 0, layers: 0 };
  game.helper = { on: false, x: game.bat.x - 1.5, y: game.bat.y - 1.5, t0: -99, until: -99 }; game.trail2 = []; game.progressT = 0; game.hintT = -99;
  game.got = 0; game.bumps = 0; game.winT = 0; game.homeSaid = false; game.t = 0;
  game.cam.x = game.bat.x; game.cam.y = game.bat.y;
}

/* ----------------------------- squeaking ----------------------------- */
function ping(fromX, fromY, quiet) {
  const b = game.bat, x = fromX ?? b.x, y = fromY ?? b.y, cave = game.cave, now = game.t;
  if (!quiet) { if (game.pingCd > 0) return false; game.pingCd = 0.3; }
  game.rings.push({ x, y, t0: now }); const id = ++game.pingN;
  const N = 480, sectors = new Array(16).fill(Infinity), smat = new Array(16).fill(0);
  for (let k = 0; k < N; k++) {
    const a = k / N * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), h = raycast(cave, x, y, dx, dy, RANGE);
    if (h.cell >= 0) { game.pending.push({ t: now + h.d / SPEED, cell: h.cell, d: h.d, id, quiet }); const s = Math.floor(k / N * 16); if (h.d < sectors[s]) { sectors[s] = h.d; smat[s] = cave.mat[h.cell]; } }
  }
  // calm pools ripple when the sound reaches them
  cave.pools.forEach(pl => { const px = clamp(x, pl.x0 + 0.5, pl.x1 + 0.5), py = pl.y + 0.6, dx = px - x, dy = py - y, d = Math.hypot(dx, dy); if (d > RANGE || d < 0.01) return; const h = raycast(cave, x, y, dx / d, dy / d, d); if (h.d >= d - 0.3) game.ripples.push({ x: px, pool: pl, t0: now + d / SPEED }); });
  // moths and pups light up too, if the sound can reach them
  const see = (o) => { const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy); if (d > RANGE) return; const h = raycast(cave, x, y, dx / d, dy / d, d); if (h.d >= d - 0.4) o.seen = Math.max(o.seen, now + d / SPEED); };
  game.moths.forEach(m => { if (!m.got) see(m); }); game.pups.forEach(p => { if (p.state === 'lost') see(p); }); if (game.friend) see(game.friend);
  // some moths have ears: in the forest, a moth that hears the squeak zips away
  if (game.lv.dodge && !quiet) game.moths.forEach(m => { if (m.got) return; const dx = m.x - x, dy = m.y - y, d = Math.hypot(dx, dy); if (d > 9 || d < 0.01) return; const h = raycast(cave, x, y, dx / d, dy / d, d); if (h.d >= d - 0.4) m.hearT = now + d / SPEED; });
  if (!quiet) { if (game.lv.world === 'sea') { sfx.click(); bubbles(x, y, 4); } else sfx.squeak(); sectors.forEach((d, s) => { if (d < Infinity) sfx.echo(2 * d / SPEED, Math.cos((s + 0.5) / 16 * Math.PI * 2), d, smat[s]); });
    // the Echo Picture: every echo, placed by when it comes back
    game.echoT0 = now; game.echoes = sectors.map((d, s) => d < Infinity ? { t: now + 2 * d / SPEED, d, m: smat[s] } : null).filter(Boolean); }
  return true;
}
// LISTEN: Dot holds still, and every lost pup calls one after another (or Mama, once they are all found)
function listen() {
  if (game.state !== 'play' || game.listenCd > 0) return false;
  const now = game.t, lost = game.pups.filter(p => p.state === 'lost');
  game.listenT = now; game.listenCd = 2.6; game.hears = [];
  sfx.shh();
  if (lost.length) lost.forEach((p, k) => { p.callT = now + 0.35 + k * 0.55; p.heard = true; });
  else game.hears.push({ x: game.cave.home.x, y: game.cave.home.y, t0: now + 0.35, mama: true });
  if (!lost.length) setTimeout(() => { const b = game.bat, h = game.cave.home; sfx.mama(clamp((h.x - b.x) / 14, -1, 1), Math.hypot(h.x - b.x, h.y - b.y)); }, 350);
  if (game.lv.world === 'sea' && !S.seen.listenSea) { S.seen.listenSea = true; save(); tell('Shh! Listen. Dolphins hear sounds through their lower jaw!', 4500); }
  else if (!S.seen.listen) { S.seen.listen = true; save(); tell('Shh! Listen. Two ears tell Dot which way a sound comes from. It is louder in the ear that is closer.', 5000); }
  return true;
}
// Dot can feel the rock right next to her, and Mama's roost is always a little lit
function sense(x, y, r, n, age) {
  const now = game.t;
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + now; const h = raycast(game.cave, x, y, Math.cos(a), Math.sin(a), r); if (h.cell >= 0 && game.reveal[h.cell] < now - age) game.reveal[h.cell] = now - age; }
}

// light a bit of wall, and the wall cells right beside it, so walls show as lines and not dots
function lightWall(i, t) {
  const R = game.reveal, E = game.edge, Wc = game.cave.W;
  if (R[i] < t) R[i] = t;
  for (const o of [-1, 1, -Wc, Wc, -Wc - 1, -Wc + 1, Wc - 1, Wc + 1]) { const j = i + o; if (E[j] && R[j] < t - 0.06) R[j] = t - 0.06; }
}
// the sound just reached this bit of wall: crystals sing back, and Dot learns what she found
const NOTES = [1047, 1175, 1319, 1568, 1760, 2093];
const MAT_NAME = { [MAT.MOSS]: 'moss', [MAT.CRYSTAL]: 'crystal', [MAT.WATER]: 'water' };
const MAT_SAY = {
  moss: 'Soft moss! Soft things soak up sound, so the echo is quiet.',
  crystal: 'Crystals! Hard, smooth rock sends back a bright, clear echo.',
  water: 'Water! Smooth water bounces sound back like a mirror. Bats find water to drink this way.'
};
function touched(p) {
  const cave = game.cave, m = cave.mat[p.cell]; if (!m) return;
  if (m === MAT.CRYSTAL && !p.quiet) { const c = cave.crystals[cave.cid[p.cell]]; if (c && c.rung !== p.id) { c.rung = p.id; c.lit = game.t; sfx.chime(c.note, clamp((c.x - game.bat.x) / 14, -1, 1), p.d / SPEED); } }
  const name = MAT_NAME[m], cx = p.cell % cave.W, cy = Math.floor(p.cell / cave.W);
  if (game.state === 'play' && !p.quiet && !S.seen[name] && Math.hypot(cx - game.bat.x, cy - game.bat.y) < 13) { S.seen[name] = true; save(); tell(MAT_SAY[name], 4500); }
}
/* ----------------------------- each step of play ----------------------------- */
const STEP = 1 / 120, MAXV = 7;
function update(dt) {
  game.t += dt; game.pingCd -= dt; game.listenCd -= dt;
  game.hears = game.hears.filter(h => game.t - h.t0 < 2.2);
  const b = game.bat, cave = game.cave, now = game.t;
  // reveal rock as the sound reaches it
  if (game.pending.length) { const keep = []; for (const p of game.pending) { if (p.t <= now) { lightWall(p.cell, now); touched(p); } else keep.push(p); } game.pending = keep; }
  game.ripples = game.ripples.filter(r => now - r.t0 < 1.8);
  game.rings = game.rings.filter(r => (now - r.t0) * SPEED < (r.range || RANGE) + 2);
  game.calls = game.calls.filter(c => now - c.t0 < 1.6);
  game.words = game.words.filter(w => now - w.t0 < 1.2);
  game.bubbles = game.bubbles.filter(u => now - u.t0 < 1.8);
  if (game.lv && game.lv.world === 'sea' && Math.random() < dt * 1.2) bubbles(game.bat.x, game.bat.y, 1);
  if (game.state === 'title') { if (game.rings.length === 0 && Math.random() < dt * 0.9) ping(b.x, b.y, true); b.flap += dt * 9; sense(cave.home.x, cave.home.y, 5, 24, 1.2); return; }
  if (game.state !== 'play' && game.state !== 'won') return;
  // where Dot wants to go
  let tx = 0, ty = 0, want = false;
  const target = game.auto || (game.steer && screenToWorld(game.steer.sx, game.steer.sy));
  if (target) { const dx = target.x - b.x, dy = target.y - b.y, d = Math.hypot(dx, dy); if (d > 0.15) { const sp = Math.min(MAXV, d * 2.4); tx = dx / d * sp; ty = dy / d * sp; want = true; } }
  const k = game.keys, kx = (k.ArrowRight || k.d ? 1 : 0) - (k.ArrowLeft || k.a ? 1 : 0), ky = (k.ArrowDown || k.s ? 1 : 0) - (k.ArrowUp || k.w ? 1 : 0);
  if (kx || ky) { const l = Math.hypot(kx, ky); tx = kx / l * MAXV * 0.85; ty = ky / l * MAXV * 0.85; want = true; }
  if (game.state === 'won') want = false;
  const still = now - game.listenT < 1.8; if (still) want = false;
  let bump = 0;
  for (let s = 0; s < Math.ceil(dt / STEP); s++) {
    const h = Math.min(STEP, dt);
    if (cave.wind && cave.wind.length && !still) { const w = windAt(cave, b.x, b.y); b.vx += w.ax * h; b.vy += w.ay * h; if ((w.ax || w.ay) && !S.seen.wind) { S.seen.wind = true; save(); tell(game.lv.world === 'sea' ? 'Whoosh! A current! Water in the sea moves in big streams called currents.' : 'Whoosh! Air moves through caves. A cave breathes in and out when the air outside gets warmer or cooler.', 5500); } }
    if (want) { const f = Math.min(1, h * 4); b.vx += (tx - b.vx) * f; b.vy += (ty - b.vy) * f; } else { const damp = still ? 6 : 1.6; b.vx *= 1 - h * damp; b.vy *= 1 - h * damp; if (!still) b.vy += Math.sin(now * 3) * 0.6 * h; }
    b.x += b.vx * h; b.y += b.vy * h;
    bump = Math.max(bump, collide(cave, b, BAT_R));
  }
  if (bump > 2.2) { game.bumps++; sfx.bonk(); game.words.push({ x: b.x, y: b.y - 0.8, t0: now, text: 'bonk!' }); sense(b.x, b.y, 2.5, 24, 0.2); }
  if (Math.abs(b.vx) > 0.3) b.face = b.vx > 0 ? 1 : -1;
  b.flap += dt * (want ? 16 : 9);
  sense(b.x, b.y, 2.2, 20, 2.3); sense(cave.home.x, cave.home.y, 5, 16, 1.2);
  // Dot's path, so the pups can follow it
  const last = game.trail[game.trail.length - 1];
  if (!last || Math.hypot(last.x - b.x, last.y - b.y) > 0.2) { game.trail.push({ x: b.x, y: b.y }); if (game.trail.length > 600) game.trail.shift(); }
  dripsAndRoots(dt);
  helperStep(dt);
  // skimming a pool: bats drink while they fly
  game.cave.pools.forEach((pl, k) => {
    if (b.x > pl.x0 && b.x < pl.x1 + 1 && b.y > pl.y + 0.02 && Math.abs(b.vx) > 0.8 && !(now < (game.sips[k] || 0))) {
      game.sips[k] = now + 2.5; sfx.plip(0); game.ripples.push({ x: b.x, pool: pl, t0: now }); game.words.push({ x: b.x, y: b.y - 0.8, t0: now, text: 'sip!' });
      lightWall((pl.y + 1) * cave.W + Math.floor(b.x), now);
      if (!S.seen.sip) { S.seen.sip = true; save(); tell('Sip! Bats drink while they fly. They skim the water as they zoom by.', 4500); }
    }
  });
  // moths
  game.moths.forEach(m => {
    if (m.got) return; m.ph += dt * 2;
    if (m.hearT && now >= m.hearT) { m.hearT = 0; flee(m); }
    if (m.fx != null) { const f = Math.min(1, dt * 4); m.hx += (m.fx - m.hx) * f; m.hy += (m.fy - m.hy) * f; if (Math.hypot(m.fx - m.hx, m.fy - m.hy) < 0.05) m.fx = null; }
    const zz = m.fx != null ? 1.6 : 1;
    m.x = m.hx + Math.sin(m.ph * 0.7 * zz * zz) * 0.6 * zz; m.y = m.hy + Math.sin(m.ph * 1.1) * 0.4;
    if (Math.hypot(m.x - b.x, m.y - b.y) < 0.95) { m.got = true; game.got++; sfx.moth(); game.words.push({ x: m.x, y: m.y - 0.6, t0: now, text: 'yum!' }); hud(); }
    if (Math.hypot(m.x - b.x, m.y - b.y) < 2.8) m.seen = Math.max(m.seen, now - 2.3);
  });
  // the Song Door
  doorStep(dt);
  // the sleeping bat friend: touch it to say hello and keep its album card
  const fr = game.friend;
  if (fr && game.state === 'play') {
    fr.ph += dt; const d = Math.hypot(fr.x - b.x, fr.y - b.y);
    if (d < 2.8) fr.seen = Math.max(fr.seen, now - 2.3);
    if (!fr.met && now - fr.seen < 3 && (fr.zT -= dt) < 0) { fr.zT = 1.6; game.words.push({ x: fr.x + 0.5, y: fr.y - 0.9, t0: now, text: 'z' }); }
    if (!fr.met && d < 1.4) {
      fr.met = true; sfx.friend(); game.words.push({ x: fr.x, y: fr.y - 1, t0: now, text: 'hello!' });
      if (!S.album[fr.id]) { S.album[fr.id] = true; game.newFriend = fr.bat; save(); say('📖 New friend! ' + fr.bat.name + '. ' + fr.bat.fact, 7000); }
      else say('Hello again, ' + fr.bat.name + '!', 2500);
    }
  }
  // pups
  let following = 0;
  game.pups.forEach((p, i) => {
    p.ph += dt * 6;
    if (p.state === 'lost') {
      p.y = p.hy + Math.sin(p.ph * 0.5) * 0.15;
      if (now > p.callT) { p.callT = now + rnd(3.2, 5); const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy); game.calls.push({ x: p.x, y: p.y, t0: now }); (game.lv.world === 'sea' ? sfx.whistle : sfx.eep)(clamp(dx / 14, -1, 1), d); if (p.heard) { p.heard = false; game.hears.push({ x: p.x, y: p.y, t0: now }); } }
      if (Math.hypot(p.x - b.x, p.y - b.y) < 1.3) { p.state = 'follow'; game.progressT = now; sfx.join(); game.words.push({ x: p.x, y: p.y - 0.8, t0: now, text: 'found me!' }); hud(); const left = game.pups.filter(q => q.state === 'lost').length; say(left ? 'You found a ' + game.wt.kid + '! ' + left + ' more to find.' : 'You found them all! Now take them home to Mama.', 3000); }
      if (Math.hypot(p.x - b.x, p.y - b.y) < 2.8) p.seen = Math.max(p.seen, now - 2.3);
    } else if (p.state === 'follow') {
      following++;
      const tr = game.trail, idx = Math.max(0, tr.length - 1 - (following) * 6), q = tr[idx] || b;
      p.x += (q.x - p.x) * Math.min(1, dt * 7); p.y += (q.y - p.y) * Math.min(1, dt * 7);
    } else if (p.state === 'home') {
      const a = (i / game.pups.length) * Math.PI - Math.PI, hx = cave.home.x + Math.cos(a) * 1.8, hy = cave.home.y - 1.2 + Math.sin(a) * 0.5;
      p.x += (hx - p.x) * Math.min(1, dt * 3); p.y += (hy - p.y) * Math.min(1, dt * 3);
    }
  });
  // home again?
  const all = game.pups.every(p => p.state !== 'lost');
  if (all && !game.homeSaid) { game.homeSaid = true; }
  if (game.state === 'play' && all && Math.hypot(b.x - cave.home.x, b.y - cave.home.y) < 3.2) {
    game.state = 'won'; game.winT = now; game.pups.forEach(p => { p.state = 'home'; }); sfx.win(); recordWin();
    game.words.push({ x: cave.home.x, y: cave.home.y - 3, t0: now, text: 'Welcome home!' });
  }
  if (game.state === 'won' && now - game.winT > 2.2 && $('result').classList.contains('hide')) showResult();
}
// SONG DOORS: come close and the door sings; copy the tune on the crystal pads and it opens
const PAD_NOTES = [523, 659, 784, 1047], PAD_COL = ['#ff6b8a', '#ffd23a', '#5adcff', '#b48cff'];
function doorStep(dt) {
  const d = game.door, now = game.t; if (!d) return;
  d.lights = d.lights.map(v => Math.max(0, v - dt * 2.2));
  if (d.open) { const cave = game.cave; d.cells.forEach((c, k) => { if (cave.grid[c] && now - d.openT > d.order[k] * 0.12) { cave.grid[c] = 0; cave.mat[c] = 0; } }); return; }
  const b = game.bat, near = game.state === 'play' && Math.hypot(b.x - d.x, b.y - d.y) < 6.5;
  if (near !== d.near) { d.near = near; $('songPad').classList.toggle('hide', !near);
    if (near) { [0, 1, 2, 3].forEach(i => { $('pad' + i).classList.remove('hide'); }); d.input = []; if (!S.seen.door) { S.seen.door = true; save(); say('A Song Door! Listen to its song, then copy it on the crystals.', 4500); } singDoor(0.6); } }
  if (d.seq) { while (d.seq.i < d.notes.length && now >= d.seq.t0 + d.seq.i * 0.62) { const n = d.notes[d.seq.i]; d.lights[n] = 1; sfx.pad(n); padFlash(n); d.seq.i++; }
    if (d.seq.i >= d.notes.length && now > d.seq.t0 + d.notes.length * 0.62) { d.seq = null; $('songPad').classList.remove('busy'); } }
}
function singDoor(wait) { const d = game.door; if (!d || d.open) return; d.input = []; d.seq = { t0: game.t + (wait || 0.4), i: 0 }; $('songPad').classList.add('busy'); }
function padFlash(n) { const el = $('pad' + n); el.classList.add('lit'); setTimeout(() => el.classList.remove('lit'), 300); }
function padTap(n) {
  const d = game.door; if (!d || d.open || d.seq || game.state !== 'play') return;
  sfx.pad(n); d.lights[n] = 1; padFlash(n); d.input.push(n);
  if (d.notes[d.input.length - 1] !== n) { d.input = []; sfx.oops(); say('Oops! Listen again.', 2000); singDoor(1.1); return; }
  if (d.input.length === d.notes.length) openDoor();
}
function openDoor() {
  const d = game.door; if (!d || d.open) return; d.open = true; d.openT = game.t; d.seq = null; $('songPad').classList.add('hide');
  sfx.doorOpen(); game.words.push({ x: d.x, y: d.y - 1.5, t0: game.t, text: 'You did it!' });
  say('The door opens! Bats learn sounds by listening, too. Young bats learn their calls from the bats around them.', 6000);
}
// a moth heard the squeak: it zips away from Dot, to open air she can still reach
function flee(m) {
  const b = game.bat, cave = game.cave, away = Math.atan2(m.hy - b.y, m.hx - b.x);
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) for (const dist of [4, 3, 2]) {
    const a = away + turn + (Math.random() - 0.5) * 0.4, fx = m.hx + Math.cos(a) * dist, fy = m.hy + Math.sin(a) * dist;
    if (!roomy(cave, fx, fy, 1.1) || !game.reach[Math.floor(fy) * cave.W + Math.floor(fx)]) continue;
    const h = raycast(cave, m.hx, m.hy, Math.cos(a), Math.sin(a), dist); if (h.d < dist - 0.2) continue;
    m.fx = fx; m.fy = fy; m.seen = Math.max(m.seen, game.t); sfx.zip(); game.words.push({ x: m.hx, y: m.hy - 0.6, t0: game.t, text: 'zip!' });
    if (!S.seen.dodge) { S.seen.dodge = true; save(); tell('That moth heard your squeak and zipped away! Some moths have ears. Sneak up close, then squeak.', 5500); }
    return;
  }
}
// drips form, fall and splash (the splash is a tiny sound that lights the rock nearby);
// roots swish when Dot brushes past; moving air carries little specks of dust
function dripsAndRoots(dt) {
  const now = game.t, b = game.bat, cave = game.cave;
  game.drips.forEach(d => {
    d.t += dt; const grow = 1.2, ft = d.t - grow;
    if (Math.hypot(d.x - b.x, d.y - b.y) < 6) d.seen = now;
    if (ft > 0) { const y = d.y + 7 * ft * ft;
      if (Math.abs(d.x - b.x) < 0.65 && Math.abs(y - b.y) < 0.65) { d.t = -d.every * 0.5; b.vy += 2.2; sfx.plip(0); game.words.push({ x: b.x, y: b.y - 0.8, t0: now, text: 'plop!' });
        if (!S.seen.drip) { S.seen.drip = true; save(); tell('Plop! A drip of water. Over a very long time, drips like this make the stone icicles that hang in caves.', 5500); } return; }
      if (y >= d.y + d.fall) { d.t = -d.every; const dist = Math.hypot(d.x - b.x, d.y + d.fall - b.y); sfx.dripAt(clamp((d.x - b.x) / 14, -1, 1), dist); splash(d.x, d.y + d.fall - 0.3); } }
  });
  game.roots.forEach(rt => {
    rt.strands.forEach(s => { const sx = rt.x + s.dx + s.sway; s.v += (-s.sway * 18 - s.v * 3) * dt; s.sway += s.v * dt;
      if (Math.abs(b.y - rt.y - s.len / 2) < s.len / 2 + 0.3 && Math.abs(b.x - sx) < 0.55) { s.v += b.vx * dt * 6; b.vx *= 1 - dt * 2; b.vy *= 1 - dt * 2; rt.seen = now;
        if (now > game.swishT) { game.swishT = now + 0.8; sfx.swish(); game.words.push({ x: b.x, y: b.y - 0.8, t0: now, text: 'swish!' });
          if (!S.seen.roots) { S.seen.roots = true; save(); tell('Swish! Tree roots can grow down through cracks in the rock and dangle into a cave.', 5500); } } } });
  });
  game.motes.forEach(m => { const w = m.w; m.d += dt * 2.2; if (m.d > w.r) { m.d = 0; m.a = Math.random() * 6.28; m.s = Math.random(); } });
}
function splash(x, y) {
  game.rings.push({ x, y, t0: game.t, range: 5 });
  for (let k = 0; k < 96; k++) { const a = k / 96 * Math.PI * 2, h = raycast(game.cave, x, y, Math.cos(a), Math.sin(a), 5); if (h.cell >= 0) game.pending.push({ t: game.t + h.d / SPEED, cell: h.cell, d: h.d, id: 0, quiet: true }); }
}
// music that grows: each pup you find adds a part to the song
const MUSIC = { bass: [131, 131, 98, 110], arp: [262, 330, 392, 330, 294, 349, 440, 349], bell: [523, 659, 587, 784], top: [1047, 1175, 1319, 1568] };
function musicStep(dt) {
  const M = game.music, found = game.pups.filter(p => p.state !== 'lost').length, n = game.pups.length;
  M.layers = game.state === 'won' ? 4 : found ? Math.max(1, Math.round(found / n * 4)) : 0;
  if (!M.layers || !ac || !S.sound) return;
  M.beat -= dt; if (M.beat > 0) return; M.beat += 0.32; const s = M.step++, bar = Math.floor(s / 8) % 4;
  if (s % 8 === 0) tone(MUSIC.bass[bar], 0, 1.6, 0.05, 0, 0, 'triangle');
  if (M.layers >= 2 && s % 2 === 0) tone(MUSIC.arp[(s / 2) % 8], 0, 0.4, 0.028, 0, 0, 'triangle');
  if (M.layers >= 3 && s % 4 === 2) tone(MUSIC.bell[(s / 4 | 0) % 4], 0, 0.9, 0.03, 0, 0, 'sine');
  if (M.layers >= 4 && (s % 8 === 3 || s % 8 === 7)) tone(MUSIC.top[(s + bar) % 4], 0, 0.5, 0.02, 0, 0, 'sine');
}
/* ----------------------------- a helper when you are stuck -----------------------------
   Glimmer is a little glowworm (real glowworms live in caves and glow to catch
   bugs); under the sea it is Flick, a lanternfish (real lanternfish make their
   own light in the deep sea). Tap 💡, or wait a while without finding anyone,
   and the helper comes with a listening tip and a short glowing trail. */
const HELPERS = {
  glimmer: { name: 'Glimmer', hello: 'Hi! I am Glimmer, a glowworm. Real glowworms live in caves and glow to catch bugs. I can help!' },
  flick: { name: 'Flick', hello: 'Hi! I am Flick, a lanternfish. Real lanternfish make their own light in the deep sea. I can help!' }
};
function helperKind() { return game.lv.world === 'sea' ? 'flick' : 'glimmer'; }
function hint(auto) {
  if (game.state !== 'play') return false;
  const now = game.t, b = game.bat, cave = game.cave, H2 = game.helper, k = helperKind();
  H2.on = true; H2.t0 = now; H2.until = now + 9; game.hintT = now; game.progressT = now;
  const lost = game.pups.filter(p => p.state === 'lost'), d = game.door;
  let target = null, words;
  if (lost.length) { target = lost.reduce((a, p) => Math.hypot(p.x - b.x, p.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? p : a); words = 'Tap LISTEN, then fly toward the side where the ' + game.wt.kid + ' sounds louder. Follow my glow!'; }
  else { target = cave.home; words = 'Mama is this way. Follow my glow!'; }
  let pa = path(cave, b, target);
  if (!pa && d && !d.open) { pa = path(cave, b, d.front); words = 'The way is shut by a Song Door. Fly to it and copy its song!'; }
  game.trail2 = (pa || []).slice(1, 22).map((q, i) => ({ x: q.x, y: q.y, t0: now + 0.4 + i * 0.07 }));
  const first = !S.seen[k]; if (first) { S.seen[k] = true; save(); }
  say((first ? HELPERS[k].hello + ' ' : HELPERS[k].name + ': ') + words, first ? 8000 : 5000);
  sfx.helper(); return true;
}
function helperStep(dt) {
  const now = game.t, H2 = game.helper, b = game.bat; if (!H2) return;
  if (game.state === 'play' && now - game.progressT > 45 && now - game.hintT > 45 && game.pups.some(p => p.state === 'lost')) hint(true);
  if (H2.on && now > H2.until) H2.on = false;
  const tx = b.x - 1.3 * b.face, ty = b.y - 1.5 + Math.sin(now * 2) * 0.2, f = Math.min(1, dt * 3); H2.x += (tx - H2.x) * f; H2.y += (ty - H2.y) * f;
  game.trail2 = game.trail2.filter(q => now - q.t0 < 4.5);
}
function drawHelper() {
  const H2 = game.helper, now = game.t, cs = game.cs; if (!H2) return;
  // the glowing trail
  if (game.trail2.length) { ctx.globalCompositeOperation = 'lighter'; const D = dot(game.lv.world === 'sea' ? [120, 220, 255] : [150, 255, 200]);
    game.trail2.forEach(q => { const age = now - q.t0; if (age < 0) return; const a = age < 0.3 ? age / 0.3 : Math.max(0, 1 - (age - 0.3) / 4.2), p = worldToScreen(q.x, q.y), z = cs * (0.9 + 0.2 * Math.sin(now * 6 + q.x)); ctx.globalAlpha = a * 0.8; ctx.drawImage(D, p.x - z / 2, p.y - z / 2, z, z); });
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
  const vis = H2.on ? Math.min(1, (now - H2.t0) * 2, (H2.until - now) * 1.5) : 0; if (vis <= 0) return;
  const p = worldToScreen(H2.x, H2.y), s = cs * 0.55; ctx.globalAlpha = vis;
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 2.4); g.addColorStop(0, 'rgba(150,255,210,.45)'); g.addColorStop(1, 'rgba(150,255,210,0)'); ctx.fillStyle = g; ctx.fillRect(p.x - s * 2.4, p.y - s * 2.4, s * 4.8, s * 4.8);
  if (helperKind() === 'glimmer') {
    // a silk thread, and a wiggly little worm that glows at its tail
    ctx.strokeStyle = 'rgba(220,255,240,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 0.4); ctx.lineTo(p.x, p.y - s * 4); ctx.stroke();
    for (let k = 4; k >= 0; k--) { const x = p.x + Math.sin(now * 3 + k * 0.8) * s * 0.18, y = p.y + k * s * 0.28; ctx.fillStyle = k === 4 ? '#c8ffe8' : '#7fe0b0'; ctx.shadowColor = '#9fffd0'; ctx.shadowBlur = k === 4 ? 18 : 4; ctx.beginPath(); ctx.arc(x, y, s * (0.26 - k * 0.02), 0, Math.PI * 2); ctx.fill(); }
    ctx.shadowBlur = 0;
  } else {
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(-game.bat.face || 1, 1); ctx.fillStyle = '#2a4a7a'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.6, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * 0.5, 0); ctx.lineTo(-s * 0.9, -s * 0.25); ctx.lineTo(-s * 0.9, s * 0.25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#bff4ff'; ctx.shadowColor = '#9fefff'; ctx.shadowBlur = 10; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(-s * 0.3 + k * s * 0.18, s * 0.18, s * 0.05, 0, Math.PI * 2); ctx.fill(); } ctx.shadowBlur = 0; ctx.restore();
  }
  // a happy face
  const fx = helperKind() === 'glimmer' ? p.x + Math.sin(now * 3) * s * 0.18 : p.x - (game.bat.face || 1) * s * 0.3, fy = p.y;
  ctx.fillStyle = '#123'; [-1, 1].forEach(sd => { ctx.beginPath(); ctx.arc(fx + sd * s * 0.09, fy - s * 0.04, s * 0.045, 0, Math.PI * 2); ctx.fill(); });
  ctx.strokeStyle = '#123'; ctx.lineWidth = Math.max(1, s * 0.04); ctx.beginPath(); ctx.arc(fx, fy + s * 0.02, s * 0.08, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.globalAlpha = 1;
}
function recordWin() { const i = game.li; if (i < 0) { S.madeWins = (S.madeWins || 0) + 1; save(); game.bonus = []; return; } S.done[i] = true; S.moths[i] = Math.max(S.moths[i] || 0, game.got); if (i + 1 < LEVELS.length) S.last = i + 1; game.bonus = bonuses(); save(); }
// the two album bats you earn: every moth in a cave, and every cave done (works for old saves too)
function bonuses() {
  const got = [];
  if (!S.album.pallid && LEVELS.some((lv, i) => S.done[i] && (S.moths[i] || 0) >= lv.moths)) { S.album.pallid = true; got.push(BATS.find(b => b.id === 'pallid')); }
  if (!S.album.flyingfox && LEVELS.every((lv, i) => lv.world || S.done[i])) { S.album.flyingfox = true; got.push(BATS.find(b => b.id === 'flyingfox')); }
  return got;
}

/* ----------------------------- drawing ----------------------------- */
let W = 0, H = 0, DPR = 1;
function resize() { DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); game.cs = clamp(Math.min(W, H) / 18, 20, 46); }
addEventListener('resize', resize); resize();
const worldToScreen = (x, y) => ({ x: (x - game.cam.x) * game.cs + W / 2, y: (y - game.cam.y) * game.cs + H / 2 });
function screenToWorld(sx, sy) { return { x: (sx - W / 2) / game.cs + game.cam.x, y: (sy - H / 2) / game.cs + game.cam.y }; }
// a soft glowing dot, made once per color
const dots = {};
function dot(rgb) { const k = rgb.join(); if (dots[k]) return dots[k]; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, `rgba(${rgb},1)`); rg.addColorStop(0.35, `rgba(${rgb},.55)`); rg.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = rg; g.fillRect(0, 0, 64, 64); return (dots[k] = c); }
const glowAlpha = (age, mem) => age < 0 ? 0 : age < 0.12 ? 1 : Math.max(mem, 1 - (age - 0.12) / FADE);

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const th = game.theme, cave = game.cave, cs = game.cs, now = game.t, rgb = th.wall;
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, th.bg1); bg.addColorStop(1, th.bg0); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  if (game.lv && game.lv.world === 'forest') forestBack();
  if (game.lv && game.lv.world === 'sea') seaBack();
  if (!cave) return;
  // Mama's roost glows warm
  const hm = worldToScreen(cave.home.x, cave.home.y), hg = ctx.createRadialGradient(hm.x, hm.y, 0, hm.x, hm.y, cs * 6);
  hg.addColorStop(0, 'rgba(255,190,90,.28)'); hg.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = hg; ctx.fillRect(hm.x - cs * 6, hm.y - cs * 6, cs * 12, cs * 12);
  // the rock that sound has touched
  const x0 = Math.max(0, Math.floor(game.cam.x - W / 2 / cs) - 1), x1 = Math.min(cave.W - 1, Math.ceil(game.cam.x + W / 2 / cs) + 1);
  const y0 = Math.max(0, Math.floor(game.cam.y - H / 2 / cs) - 1), y1 = Math.min(cave.H - 1, Math.ceil(game.cam.y + H / 2 / cs) + 1);
  const D = dot(rgb), Dw = dot([255, 255, 255]), sz = cs * 1.9, mat = cave.mat;
  const Dm = dot([110, 190, 110]), Dc = [dot([235, 200, 255]), dot([170, 240, 255]), dot([255, 215, 245])], Dq = dot([120, 220, 255]);
  const gems = [];
  ctx.globalCompositeOperation = 'lighter';
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * cave.W + x, r = game.reveal[i]; if (r < -1e8) continue;
    const age = now - r, m = mat[i], a = glowAlpha(age, m === MAT.MOSS ? MEM * 0.6 : MEM); if (a <= 0.01) continue;
    const sx = (x + 0.5 - game.cam.x) * cs + W / 2, sy = (y + 0.5 - game.cam.y) * cs + H / 2;
    if (!m) { ctx.globalAlpha = a * 0.75; ctx.drawImage(age < 0.25 ? Dw : D, sx - sz / 2, sy - sz / 2, sz, sz); }
    else if (m === MAT.MOSS) { const z = sz * 1.35; ctx.globalAlpha = a * 0.38; ctx.drawImage(Dm, sx - z / 2, sy - z / 2, z, z); }
    else if (m === MAT.CRYSTAL) { const tw = 0.75 + 0.25 * Math.sin(now * 5 + x * 1.7 + y), z = sz * 1.1; ctx.globalAlpha = Math.min(1, a * tw); ctx.drawImage(age < 0.3 ? Dw : Dc[(x * 7 + y * 3) % 3], sx - z / 2, sy - z / 2, z, z); if (a > 0.15) gems.push([sx, sy, a, x, y]); }
    else { ctx.globalAlpha = a * 0.9; ctx.drawImage(age < 0.25 ? Dw : Dq, sx - sz / 2, sy - sz / 2, sz, sz); }
  }
  // little crystals poking out of the wall
  ctx.globalCompositeOperation = 'source-over';
  gems.forEach(([sx, sy, a, x, y]) => { const h = cs * (0.35 + ((x * 13 + y * 7) % 5) * 0.06), w = cs * 0.13, ang = ((x * 31 + y * 17) % 7) / 7 * Math.PI * 2;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.globalAlpha = a * 0.85; ctx.fillStyle = ['#efe0ff', '#c8f4ff', '#ffe0f4'][(x * 7 + y * 3) % 3];
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, -h * 0.25); ctx.lineTo(w * 0.8, h * 0.3); ctx.lineTo(-w * 0.8, h * 0.3); ctx.lineTo(-w, -h * 0.25); ctx.closePath(); ctx.fill(); ctx.restore(); });
  // the Song Door: always glows a little, and its crystals light up as it sings
  const dr = game.door;
  if (dr && !dr.open) {
    ctx.globalCompositeOperation = 'lighter'; const Dg = dot([255, 210, 120]);
    dr.cells.forEach(c => { const x = c % cave.W, y = Math.floor(c / cave.W), r = game.reveal[c], a = Math.max(0.3 + 0.1 * Math.sin(now * 2 + x), r > -1e8 ? glowAlpha(now - r, 0) : 0), s = worldToScreen(x + 0.5, y + 0.5), z = sz * 1.15; ctx.globalAlpha = a * 0.7; ctx.drawImage(Dg, s.x - z / 2, s.y - z / 2, z, z); });
    ctx.globalCompositeOperation = 'source-over';
    const n = 4, px = -dr.dy, py = dr.dx;
    for (let k = 0; k < n; k++) { const t = (k - (n - 1) / 2) * 1.3, s = worldToScreen(dr.x + px * t, dr.y + py * t), L = dr.lights[k];
      ctx.globalAlpha = 1; ctx.fillStyle = PAD_COL[k]; ctx.shadowColor = PAD_COL[k]; ctx.shadowBlur = 8 + L * 30;
      ctx.beginPath(); ctx.moveTo(s.x, s.y - cs * (0.45 + L * 0.2)); ctx.lineTo(s.x + cs * 0.3, s.y); ctx.lineTo(s.x, s.y + cs * (0.45 + L * 0.2)); ctx.lineTo(s.x - cs * 0.3, s.y); ctx.closePath(); ctx.globalAlpha = 0.55 + L * 0.45; ctx.fill(); }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  // pools of calm water, with ripples where the sound touched them
  cave.pools.forEach(pl => {
    let a = 0; for (let x = pl.x0; x <= pl.x1; x++) { const r = game.reveal[(pl.y + 1) * cave.W + x]; if (r > -1e8) a = Math.max(a, glowAlpha(now - r, MEM)); }
    if (a <= 0.02) return;
    const l = worldToScreen(pl.x0, pl.y), rr = worldToScreen(pl.x1 + 1, pl.y + 1), top = l.y + cs * 0.4;
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(60,150,230,.35)'; ctx.fillRect(l.x, top, rr.x - l.x, rr.y - top);
    ctx.strokeStyle = 'rgba(180,240,255,.9)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let sx = l.x; sx <= rr.x; sx += 4) { const wy = top + Math.sin(sx * 0.08 + now * 3) * 1.2; sx === l.x ? ctx.moveTo(sx, wy) : ctx.lineTo(sx, wy); } ctx.stroke();
  });
  game.ripples.forEach(rp => { const age = now - rp.t0; if (age < 0) return; const pl = rp.pool, p = worldToScreen(rp.x, pl.y), top = p.y + cs * 0.4;
    ctx.save(); ctx.beginPath(); const l = worldToScreen(pl.x0, pl.y).x, r2 = worldToScreen(pl.x1 + 1, pl.y).x; ctx.rect(l, top - cs, r2 - l, cs * 2); ctx.clip();
    for (let k = 0; k < 3; k++) { const rad = (age * 2.4 - k * 0.45) * cs; if (rad <= 0) continue; ctx.globalAlpha = Math.max(0, 0.9 - age * 0.55 - k * 0.2); ctx.strokeStyle = '#d8f6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, top + 2, rad, rad * 0.22, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore(); });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  // the sound rings
  ctx.globalAlpha = 1;
  game.rings.forEach(r => { const rad = (now - r.t0) * SPEED, p = worldToScreen(r.x, r.y), f = (1 - rad / (r.range || RANGE)) * (r.range ? 0.45 : 1); if (f <= 0) return;
    // a soft band of sound just behind the front of the ring
    const outer = rad * cs, inner = Math.max(0, outer - cs * 1.8);
    if (outer > 2) { const gr = ctx.createRadialGradient(p.x, p.y, inner, p.x, p.y, outer); gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.75, `rgba(${rgb},${(0.1 * f).toFixed(3)})`); gr.addColorStop(1, `rgba(255,255,255,${(0.22 * f).toFixed(3)})`);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, outer, 0, Math.PI * 2); ctx.arc(p.x, p.y, inner, 0, Math.PI * 2, true); ctx.fill(); }
    for (let k = 0; k < 3; k++) { const rr = (rad - k * 0.7) * cs; if (rr <= 0) continue; ctx.strokeStyle = `rgba(${rgb},${(f * (0.55 - k * 0.15)).toFixed(3)})`; ctx.lineWidth = 3 - k; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.stroke(); } });
  // a pup's call: little pink ripples where the sound starts
  game.calls.forEach(c => { const age = now - c.t0, p = worldToScreen(c.x, c.y); for (let k = 0; k < 3; k++) { const rr = (age * 3 - k * 0.5) * cs; if (rr <= 0) continue; ctx.strokeStyle = `rgba(255,140,200,${Math.max(0, 0.7 - age * 0.45 - k * 0.15).toFixed(3)})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.stroke(); } });
  ctx.globalCompositeOperation = 'source-over';
  drawDripsRoots();
  // moths
  game.moths.forEach(m => { if (m.got) return; const a = glowAlpha(now - m.seen, 0); if (a <= 0.02) return; const p = worldToScreen(m.x, m.y); ctx.globalAlpha = a; (game.lv.world === 'sea' ? drawFish : drawMoth)(p.x, p.y, cs * 0.5, m.ph, m.x < game.bat.x ? 1 : -1); });
  ctx.globalAlpha = 1;
  // Mama, hanging upside down at the roost
  critter(hm.x, hm.y - cs * 1.6, cs * 1.25, now * 2, 1, true, '#7a5a9a');
  // the sleeping bat friend, hanging upside down
  const fr = game.friend;
  if (fr) { const a = glowAlpha(now - fr.seen, 0); if (a > 0.02) { const s = worldToScreen(fr.x, fr.y), B = fr.bat, sz = cs * (B.small ? 0.6 : B.big ? 1.25 : 0.85);
    ctx.globalAlpha = a; const gl = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, cs * 1.6); gl.addColorStop(0, 'rgba(255,240,200,.35)'); gl.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = gl; ctx.fillRect(s.x - cs * 1.6, s.y - cs * 1.6, cs * 3.2, cs * 3.2);
    (B.sea ? drawDolphin : drawBat)(s.x, s.y + Math.sin(fr.ph) * cs * 0.05, B.sea && B.big ? sz * 1.3 : sz, 0, 1, true, B.color, null, { ear: B.ear, spots: B.spots, nose: B.nose, sleep: !fr.met, beluga: B.id === 'beluga', sperm: B.id === 'sperm' }); ctx.globalAlpha = 1; } }
  // pups
  game.pups.forEach(p => { const lost = p.state === 'lost', a = lost ? glowAlpha(now - p.seen, 0.0) : 1; if (a <= 0.02) return; const s = worldToScreen(p.x, p.y); ctx.globalAlpha = a; critter(s.x, s.y, cs * 0.75, p.ph * 2, p.x < game.bat.x ? 1 : -1, false, '#b08ad0'); });
  ctx.globalAlpha = 1;
  // Dot, with a little light of her own
  const b = game.bat, bp = worldToScreen(b.x, b.y), bg2 = ctx.createRadialGradient(bp.x, bp.y, 0, bp.x, bp.y, cs * 2.2);
  bg2.addColorStop(0, `rgba(${rgb},.22)`); bg2.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = bg2; ctx.fillRect(bp.x - cs * 2.2, bp.y - cs * 2.2, cs * 4.4, cs * 4.4);
  critter(bp.x, bp.y, cs * 1.1, b.flap, b.face, false, '#8a64b8', b);
  // bubbles
  if (game.bubbles.length) { ctx.strokeStyle = 'rgba(200,240,255,.7)'; ctx.lineWidth = 1.5; game.bubbles.forEach(u => { const age = now - u.t0; if (age < 0) return; const p = worldToScreen(u.x + Math.sin(age * 6 + u.r * 40) * 0.12, u.y - age * 1.6); ctx.globalAlpha = Math.max(0, 1 - age / 1.8); ctx.beginPath(); ctx.arc(p.x, p.y, u.r * cs, 0, Math.PI * 2); ctx.stroke(); }); ctx.globalAlpha = 1; }
  // words that float up
  ctx.textAlign = 'center'; ctx.font = `900 ${Math.round(cs * 0.55)}px ui-rounded, system-ui, sans-serif`;
  game.words.forEach(w => { const age = now - w.t0, p = worldToScreen(w.x, w.y - age * 1.2); ctx.globalAlpha = Math.max(0, 1 - age / 1.2); ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 4; ctx.strokeText(w.text, p.x, p.y); ctx.fillText(w.text, p.x, p.y); });
  ctx.globalAlpha = 1;
  // LISTEN: little sound waves around Dot point to each call she hears (bigger when it is close)
  game.hears.forEach(h => { const age = now - h.t0; if (age < 0) return; const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), loud = clamp(1 - d / 60, 0.25, 1);
    const col = h.mama ? '255,200,90' : '255,140,200';
    for (let k = 0; k < 3; k++) { const rr = cs * (1.5 + k * 0.45 + (age * 1.5) % 0.45); ctx.strokeStyle = `rgba(${col},${(Math.max(0, 1 - age / 2.2) * loud * (1 - k * 0.25)).toFixed(3)})`; ctx.lineWidth = 3 + loud * 3 - k; ctx.beginPath(); ctx.arc(bp.x, bp.y, rr, ang - 0.32, ang + 0.32); ctx.stroke(); }
    const tx = bp.x + Math.cos(ang) * cs * 3.2, ty = bp.y + Math.sin(ang) * cs * 3.2; ctx.globalAlpha = Math.max(0, 1 - age / 2.2); ctx.font = `${Math.round(cs * (0.55 + loud * 0.4))}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(h.mama ? '🏠' : game.wt.kidI, tx, ty); ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1; });
  drawHelper();
  if (game.state === 'play') edgeArrows();
  if (game.state === 'play' || game.state === 'won') echoPicture();
}
// the Echo Picture: the squeak starts at the left, and each echo pops up when it comes back.
// Close rock answers fast (near the left), far rock answers slow (near the right).
const MAT_RGB = { [MAT.MOSS]: [110, 190, 110], [MAT.CRYSTAL]: [235, 200, 255], [MAT.WATER]: [120, 220, 255] };
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function echoPicture() {
  const now = game.t, small = W < 560, w = Math.min(small ? 230 : 320, W - (small ? 150 : 190)), h = small ? 62 : 74, x = 14, y = H - 14 - h, T = 2 * RANGE / SPEED;
  if (w < 120) return;
  ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(10,20,44,.78)'; rrect(x, y, w, h, 14); ctx.fill(); ctx.strokeStyle = 'rgba(120,200,255,.25)'; ctx.lineWidth = 1; ctx.stroke();
  const ax = x + 30, aw = w - 44, base = y + h - 18, top = y + 20;
  ctx.font = `800 ${small ? 11 : 12}px ui-rounded, system-ui, sans-serif`; ctx.fillStyle = 'rgba(232,246,255,.75)'; ctx.textAlign = 'left'; ctx.fillText('ECHO', x + 10, y + 15);
  ctx.textAlign = 'right'; ctx.fillText('near', ax + 34, base + 14); ctx.fillText('far', ax + aw, base + 14); ctx.textAlign = 'left';
  ctx.strokeStyle = 'rgba(232,246,255,.35)'; ctx.beginPath(); ctx.moveTo(ax, base); ctx.lineTo(ax + aw, base); ctx.stroke();
  ctx.font = `${small ? 16 : 18}px system-ui`; ctx.fillText(game.wt.kidI, x + 6, base + 2);
  const since = now - game.echoT0, fade = since < T + 0.5 ? 1 : Math.max(0.35, 1 - (since - T - 0.5) / 3);
  game.echoes.forEach(e => { if (now < e.t) return; const px = ax + (e.t - game.echoT0) / T * aw, loud = Math.max(0.15, 1 - e.d / RANGE), bh = (base - top) * loud, fresh = now - e.t < 0.25;
    const c = MAT_RGB[e.m] || game.theme.wall; ctx.fillStyle = fresh ? '#fff' : `rgba(${c},${fade.toFixed(3)})`; ctx.fillRect(px - 2.5, base - bh, 5, bh); });
  if (since < T) { const cx = ax + since / T * aw; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, top - 4); ctx.lineTo(cx, base); ctx.stroke(); }
  if (!game.echoes.length && since > T) { ctx.fillStyle = 'rgba(232,246,255,.55)'; ctx.fillText('Tap PING!', ax + 8, base - 14); }
}
// far-away trees in the night forest, moving slower than the near ones
function forestBack() {
  [[0.25, 160, 'rgba(40,70,110,.07)', 0.62], [0.45, 110, 'rgba(30,60,90,.11)', 0.72]].forEach(([par, gap, col, base]) => {
    const off = -((game.cam.x * game.cs * par) % gap); ctx.fillStyle = col;
    for (let x = off - gap; x < W + gap; x += gap) { const k = Math.round((x - off) / gap + game.cam.x * game.cs * par / gap), h = H * (0.18 + ((k * 37) % 7) * 0.025), y = H * base;
      ctx.fillRect(x - 5, y - h * 0.4, 10, H); ctx.beginPath(); ctx.ellipse(x, y - h * 0.55, gap * 0.32, h * 0.38, 0, 0, Math.PI * 2); ctx.fill(); }
  });
}
function drawDripsRoots() {
  const now = game.t, cs = game.cs, cave = game.cave;
  game.roots.forEach(rt => { const r = game.reveal[(rt.y - 1) * cave.W + Math.floor(rt.x)]; const a = Math.max(r > -1e8 ? glowAlpha(now - r, MEM) : 0, now - rt.seen < 2 ? 1 - (now - rt.seen) / 2 : 0, Math.hypot(rt.x - game.bat.x, rt.y - game.bat.y) < 3 ? 0.7 : 0); if (a < 0.03) return;
    ctx.globalAlpha = a; ctx.strokeStyle = '#c8a070'; ctx.lineCap = 'round';
    rt.strands.forEach(s => { const top = worldToScreen(rt.x + s.dx, rt.y), bot = worldToScreen(rt.x + s.dx + s.sway + Math.sin(now * 1.3 + s.dx * 9) * 0.06, rt.y + s.len); ctx.lineWidth = Math.max(1.5, cs * 0.09); ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.quadraticCurveTo(top.x + (bot.x - top.x) * 0.2 + cs * 0.12, (top.y + bot.y) / 2, bot.x, bot.y); ctx.stroke(); }); });
  game.drips.forEach(d => { const lit = game.reveal[Math.floor(d.y - 1) * cave.W + Math.floor(d.x)], a = Math.max(now - d.seen < 0.1 ? 0.9 : 0, lit > -1e8 ? glowAlpha(now - lit, 0) : 0); if (a < 0.03) return;
    const ft = d.t - 1.2, y = ft > 0 ? d.y + 7 * ft * ft : d.y, sz = ft > 0 ? 0.16 : Math.max(0, d.t / 1.2) * 0.16, p = worldToScreen(d.x, y);
    ctx.globalAlpha = a; ctx.fillStyle = '#bfefff'; ctx.beginPath(); ctx.moveTo(p.x, p.y - sz * cs * 1.6); ctx.quadraticCurveTo(p.x + sz * cs, p.y, p.x, p.y + sz * cs); ctx.quadraticCurveTo(p.x - sz * cs, p.y, p.x, p.y - sz * cs * 1.6); ctx.fill(); });
  if (game.motes.length) { ctx.fillStyle = game.lv.world === 'sea' ? '#d8f6ff' : '#f0e0c0';
    game.motes.forEach(m => { const w = m.w, x = w.x + Math.cos(m.a) * w.r * 0.6 * m.s + w.dx * (m.d - w.r / 2), y = w.y + Math.sin(m.a) * w.r * 0.6 * m.s + w.dy * (m.d - w.r / 2), p = worldToScreen(x, y); ctx.globalAlpha = 0.35 * Math.sin(m.d / w.r * Math.PI); ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }); }
  ctx.globalAlpha = 1;
}
// arrows at the edge of the screen: toward a calling pup, or toward home once everyone is found
function edgeArrows() {
  const now = game.t, cs = game.cs;
  const arrow = (wx, wy, color, label) => {
    const p = worldToScreen(wx, wy), m = 46; if (p.x > m && p.x < W - m && p.y > m + 60 && p.y < H - m) return;
    const cx = W / 2, cy = H / 2, dx = p.x - cx, dy = p.y - cy, s = Math.min((W / 2 - m) / Math.abs(dx || 1e-6), (H / 2 - m - 30) / Math.abs(dy || 1e-6)), ax = cx + dx * s, ay = cy + dy * s, ang = Math.atan2(dy, dx);
    ctx.save(); ctx.translate(ax, ay); ctx.fillStyle = color; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(ang); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(16, -9); ctx.lineTo(16, 9); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.font = '900 20px ui-rounded, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, ax, ay + 1); ctx.textBaseline = 'alphabetic';
  };
  game.calls.forEach(c => { if (now - c.t0 < 1.4) arrow(c.x, c.y, 'rgba(255,120,190,1)', game.wt.kidI); });
  if (game.pups.every(p => p.state !== 'lost')) arrow(game.cave.home.x, game.cave.home.y, `rgba(255,${Math.round(170 + 40 * Math.sin(now * 5))},70,1)`, '🏠');
}
// a cute bat: round body, big ears, big eyes, scalloped wings
function drawBat(x, y, s, flap, face, upside, color, me, o) {
  o = o || {}; const ear = o.ear || 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(face, upside ? -1 : 1);
  const w = Math.sin(flap) * 0.55;
  ctx.fillStyle = shade(color, -0.18);
  [-1, 1].forEach(side => {
    ctx.save(); ctx.scale(side, 1); ctx.rotate(-w * 0.9 * (upside ? 0.2 : 1));
    ctx.beginPath(); ctx.moveTo(s * 0.18, -s * 0.12);
    ctx.quadraticCurveTo(s * 0.7, -s * 0.62, s * 1.15, -s * 0.28);
    ctx.quadraticCurveTo(s * 1.0, -s * 0.02, s * 0.9, s * 0.08); ctx.quadraticCurveTo(s * 0.78, -s * 0.06, s * 0.64, s * 0.12);
    ctx.quadraticCurveTo(s * 0.5, -s * 0.02, s * 0.38, s * 0.14); ctx.quadraticCurveTo(s * 0.28, 0, s * 0.18, s * 0.1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(color, -0.35); ctx.lineWidth = Math.max(1, s * 0.03); ctx.beginPath(); ctx.moveTo(s * 0.2, -s * 0.1); ctx.lineTo(s * 0.9, s * 0.08); ctx.moveTo(s * 0.4, -s * 0.25); ctx.lineTo(s * 0.64, s * 0.12); ctx.stroke();
    ctx.restore();
  });
  // ears
  [-1, 1].forEach(side => { const ex = (v) => side * s * (0.1 + (v - 0.1) * ear), ey = (v) => -s * (0.38 + (v - 0.38) * ear);
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(side * s * 0.1, -s * 0.38); ctx.lineTo(ex(0.34), ey(0.74)); ctx.lineTo(ex(0.36), -s * 0.28); ctx.fill();
    ctx.fillStyle = '#ff9ccc'; ctx.beginPath(); ctx.moveTo(ex(0.18), -s * 0.38); ctx.lineTo(ex(0.32), ey(0.62)); ctx.lineTo(ex(0.32), -s * 0.34); ctx.fill(); });
  // body and head
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, s * 0.02, s * 0.3, s * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(color, 0.15); ctx.beginPath(); ctx.ellipse(0, s * 0.12, s * 0.18, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, -s * 0.24, s * 0.26, 0, Math.PI * 2); ctx.fill();
  if (o.spots) { ctx.fillStyle = '#fff'; [[0, -0.02], [-0.14, 0.14], [0.14, 0.14]].forEach(([a, c]) => { ctx.beginPath(); ctx.arc(a * s, c * s, s * 0.06, 0, Math.PI * 2); ctx.fill(); }); }
  if (o.nose) { ctx.fillStyle = o.nose; ctx.beginPath(); ctx.ellipse(0, -s * 0.15, s * 0.07, s * 0.05, 0, 0, Math.PI * 2); ctx.fill(); }
  if (o.sleep) { ctx.strokeStyle = '#1a1030'; ctx.lineWidth = Math.max(1, s * 0.03); [-1, 1].forEach(side => { ctx.beginPath(); ctx.arc(side * s * 0.11, -s * 0.29, s * 0.06, 0.3, Math.PI - 0.3); ctx.stroke(); }); ctx.restore(); return; }
  // eyes look where Dot is going
  const lx = me ? clamp(me.vx * face / 14, -0.3, 0.6) : 0.2, ly = me ? clamp(me.vy / 14, -0.4, 0.4) : 0;
  [-1, 1].forEach(side => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(side * s * 0.11, -s * 0.27, s * 0.095, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1030'; ctx.beginPath(); ctx.arc(side * s * 0.11 + lx * s * 0.04, -s * 0.27 + ly * s * 0.04, s * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(side * s * 0.11 + s * 0.02, -s * 0.29, s * 0.018, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = 'rgba(255,130,180,.55)'; [-1, 1].forEach(side => { ctx.beginPath(); ctx.arc(side * s * 0.19, -s * 0.17, s * 0.045, 0, Math.PI * 2); ctx.fill(); });
  ctx.strokeStyle = '#2a1840'; ctx.lineWidth = Math.max(1, s * 0.025); ctx.beginPath(); ctx.arc(0, -s * 0.17, s * 0.05, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.restore();
}
// Dot is a bat; under the sea the same game is played by Nim the dolphin
function critter(x, y, s, flap, face, upside, color, me) {
  if (game.lv && game.lv.world === 'sea') { const col = me ? '#6a9ad0' : upside ? '#5a7fae' : '#9cc8ec'; drawDolphin(x, y, upside ? s * 1.3 : s, flap, face, false, col, me); }
  else drawBat(x, y, s, flap, face, upside, color, me);
}
function drawDolphin(x, y, s, ph, face, _u, color, me, o) {
  o = o || {}; ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
  const tilt = me ? clamp(me.vy / 14, -0.5, 0.5) : 0; ctx.rotate(tilt);
  const body = o.sperm ? 0.36 : 0.28;
  ctx.fillStyle = color;
  // tail flukes, swishing
  ctx.save(); ctx.translate(-s * 0.7, 0); ctx.rotate(Math.sin(ph) * 0.35); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-s * 0.2, -s * 0.28, -s * 0.34, -s * 0.26); ctx.quadraticCurveTo(-s * 0.18, 0, -s * 0.34, s * 0.26); ctx.quadraticCurveTo(-s * 0.2, s * 0.28, 0, 0); ctx.fill(); ctx.restore();
  // body
  ctx.beginPath(); ctx.moveTo(-s * 0.74, 0); ctx.quadraticCurveTo(-s * 0.3, -s * body * 1.1, s * 0.3, -s * body); ctx.quadraticCurveTo(s * 0.62, -s * body * 0.9, s * (o.sperm ? 0.72 : 0.6), -s * 0.02);
  if (!o.beluga && !o.sperm) { ctx.lineTo(s * 0.9, s * 0.02); ctx.quadraticCurveTo(s * 0.88, s * 0.08, s * 0.6, s * 0.08); }
  ctx.quadraticCurveTo(s * 0.4, s * body * 1.05, -s * 0.2, s * body * 0.85); ctx.quadraticCurveTo(-s * 0.55, s * 0.12, -s * 0.74, 0); ctx.fill();
  if (o.beluga) { ctx.beginPath(); ctx.arc(s * 0.5, -s * 0.12, s * 0.2, 0, Math.PI * 2); ctx.fill(); }
  // dorsal fin and flipper
  if (!o.beluga) { ctx.beginPath(); ctx.moveTo(-s * 0.05, -s * body * 0.95); ctx.quadraticCurveTo(-s * 0.05, -s * (body + 0.26), -s * 0.24, -s * (body + 0.24)); ctx.quadraticCurveTo(-s * 0.14, -s * body, -s * 0.3, -s * body * 0.8); ctx.fill(); }
  ctx.fillStyle = shade(color.startsWith('#') ? color : '#6a9ad0', -0.18); ctx.beginPath(); ctx.ellipse(s * 0.12, s * body * 0.75, s * 0.16, s * 0.06, 0.6, 0, Math.PI * 2); ctx.fill();
  // light belly
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(s * 0.15, s * body * 0.45, s * 0.36, s * body * 0.38, 0.05, 0, Math.PI * 2); ctx.fill();
  // eye and smile
  if (o.sleep) { ctx.strokeStyle = '#102030'; ctx.lineWidth = Math.max(1, s * 0.03); ctx.beginPath(); ctx.arc(s * 0.42, -s * 0.06, s * 0.05, 0.2, Math.PI - 0.2); ctx.stroke(); }
  else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.42, -s * 0.07, s * 0.07, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#102030'; ctx.beginPath(); ctx.arc(s * 0.44, -s * 0.07, s * 0.042, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.455, -s * 0.085, s * 0.014, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(16,32,48,.6)'; ctx.lineWidth = Math.max(1, s * 0.022); ctx.beginPath(); ctx.arc(s * 0.62, -s * 0.02, s * 0.12, 0.5, 1.6); ctx.stroke();
  ctx.fillStyle = 'rgba(255,130,180,.45)'; ctx.beginPath(); ctx.arc(s * 0.5, s * 0.04, s * 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawFish(x, y, s, ph, face) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face || 1, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.6); g.addColorStop(0, 'rgba(255,220,150,.4)'); g.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = g; ctx.fillRect(-s * 1.6, -s * 1.6, s * 3.2, s * 3.2);
  ctx.fillStyle = '#ffb04a'; ctx.beginPath(); ctx.moveTo(-s * 0.4, 0); ctx.lineTo(-s * 0.8, -s * 0.3 + Math.sin(ph * 5) * s * 0.06); ctx.lineTo(-s * 0.8, s * 0.3 + Math.sin(ph * 5) * s * 0.06); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.5, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(-s * 0.12, -s * 0.28, s * 0.1, s * 0.56);
  ctx.fillStyle = '#102030'; ctx.beginPath(); ctx.arc(s * 0.25, -s * 0.06, s * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
// bubbles rise under the sea
function bubbles(x, y, n) { for (let k = 0; k < n; k++) game.bubbles.push({ x: x + rnd(-0.4, 0.4), y: y + rnd(-0.2, 0.3), t0: game.t + k * 0.05, r: rnd(0.08, 0.2) }); }
function seaBack() {
  const now = game.t;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 6; k++) { const x = ((k * 230 - game.cam.x * game.cs * 0.2) % (W + 300) + W + 300) % (W + 300) - 150, sway = Math.sin(now * 0.4 + k) * 30;
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.8); g.addColorStop(0, 'rgba(120,220,255,.07)'); g.addColorStop(1, 'rgba(120,220,255,0)'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - 30, 0); ctx.lineTo(x + 40, 0); ctx.lineTo(x + 120 + sway, H * 0.8); ctx.lineTo(x + 20 + sway, H * 0.8); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
function drawMoth(x, y, s, ph) {
  const f = 0.55 + 0.45 * Math.abs(Math.sin(ph * 6));
  const g = ctx.createRadialGradient(x, y, 0, x, y, s * 1.6); g.addColorStop(0, 'rgba(255,240,170,.45)'); g.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = g; ctx.fillRect(x - s * 1.6, y - s * 1.6, s * 3.2, s * 3.2);
  ctx.fillStyle = '#fff3c4'; [-1, 1].forEach(side => { ctx.beginPath(); ctx.ellipse(x + side * s * 0.42 * f, y - s * 0.12, s * 0.42 * f, s * 0.32, side * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + side * s * 0.3 * f, y + s * 0.22, s * 0.26 * f, s * 0.2, -side * 0.3, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = '#c8a060'; ctx.beginPath(); ctx.ellipse(x, y, s * 0.1, s * 0.32, 0, 0, Math.PI * 2); ctx.fill();
}
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const t = f < 0 ? 0 : 255, p = Math.abs(f); r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b); return `rgb(${r},${g},${b})`; }

/* ----------------------------- sound ----------------------------- */
const AC = window.AudioContext || window.webkitAudioContext;
let ac = null, dripT = 2;
function audio() {
  if (!AC) return;
  if (!ac) { ac = new AC(); const m = ac.createGain(); m.gain.value = 0.9; m.connect(ac.destination); ac.master = m;
    // a soft hum of the cave
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; const g = ac.createGain(); g.gain.value = 0.035; lp.connect(g); g.connect(m); ac.hum = g;
    [55, 55.7, 82.4].forEach(f => { const o = ac.createOscillator(); o.frequency.value = f; o.connect(lp); o.start(); }); }
  if (ac.state === 'suspended') ac.resume();
  ac.hum.gain.value = S.sound ? 0.035 : 0;
}
function tone(f, f2, dur, vol, delay, pan, type) {
  if (!ac || !S.sound || vol < 0.004) return;
  const t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0003, t + dur);
  o.connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(ac.master); } else g.connect(ac.master);
  o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  // the squeak we hear is much lower than a real bat's: most real bat calls are too high for people to hear
  // a dolphin's clicks: a quick train of tiny taps
  click: () => { for (let k = 0; k < 5; k++) { tone(2600, 900, 0.018, 0.12, k * 0.045, 0, 'square'); } },
  whistle: (pan, d) => { const v = 0.2 * Math.max(0.08, 1 - d / 70); tone(900, 1900, 0.22, v, 0, pan); tone(1900, 1200, 0.2, v, 0.22, pan); },
  squeak: () => { tone(3400, 1500, 0.11, 0.16); tone(6800, 3000, 0.08, 0.03, 0, 0, 'triangle'); },
  // each kind of wall sends back its own echo: rock is strong, moss is quiet and dull, crystal is bright, water is clean like a mirror
  echo: (delay, pan, d, m) => { const v = 0.16 * Math.pow(Math.max(0, 1 - d / (RANGE + 2)), 1.3) + 0.01;
    if (m === MAT.MOSS) tone(1400, 1000, 0.05, v * 0.3, delay, pan);
    else if (m === MAT.CRYSTAL) { tone(2700, 2000, 0.06, v, delay, pan); tone(4200, 0, 0.18, v * 0.35, delay, pan, 'triangle'); }
    else if (m === MAT.WATER) tone(2600, 1800, 0.06, v * 1.2, delay, pan);
    else tone(2300, 1500, 0.07, v, delay, pan); },
  chime: (n, pan, delay) => { const f = NOTES[n % NOTES.length]; tone(f, 0, 0.9, 0.07, delay, pan); tone(f * 2, 0, 0.5, 0.025, delay + 0.01, pan); },
  shh: () => tone(500, 300, 0.25, 0.03, 0, 0, 'triangle'),
  mama: (pan, d) => { const v = 0.2 * Math.max(0.1, 1 - d / 70); tone(1300, 1700, 0.12, v, 0, pan); tone(1500, 1100, 0.14, v, 0.18, pan); },
  plip: (pan) => { tone(900, 1700, 0.06, 0.08, 0, pan); tone(700, 1300, 0.08, 0.04, 0.07, pan); },
  eep: (pan, d) => { const v = 0.22 * Math.max(0.08, 1 - d / 60); tone(1900, 2700, 0.09, v, 0, pan); tone(2100, 3000, 0.1, v, 0.14, pan); },
  moth: () => { tone(1320, 0, 0.25, 0.1, 0, 0, 'triangle'); tone(1760, 0, 0.3, 0.08, 0.06, 0, 'triangle'); },
  zip: () => { tone(2400, 3600, 0.06, 0.04); tone(3000, 4200, 0.05, 0.03, 0.07); },
  friend: () => [660, 880, 990, 1320].forEach((f, i) => tone(f, 0, 0.3, 0.08, i * 0.1, 0, 'sine')),
  pad: (n) => { const f = PAD_NOTES[n]; tone(f, 0, 0.5, 0.12, 0, 0, 'triangle'); tone(f * 2, 0, 0.3, 0.03, 0.01); },
  oops: () => tone(330, 260, 0.3, 0.07, 0, 0, 'triangle'),
  doorOpen: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0, 0.5, 0.09, i * 0.09, 0, 'triangle')); tone(200, 90, 0.8, 0.08, 0.3); },
  dig: (t) => t === 'dig' ? tone(180, 90, 0.08, 0.06, 0, 0, 'triangle') : tone(500, 700, 0.06, 0.04, 0, 0, 'triangle'),
  dripAt: (pan, d) => { const v = 0.09 * Math.max(0.05, 1 - d / 30); tone(1200, 450, 0.07, v, 0, pan); tone(1000, 420, 0.07, v * 0.35, 0.3, -pan); },
  swish: () => { tone(700, 300, 0.18, 0.04, 0, 0, 'triangle'); tone(500, 250, 0.2, 0.02, 0.05, 0, 'triangle'); },
  helper: () => [1568, 2093, 2637].forEach((f, i) => tone(f, 0, 0.35, 0.05, i * 0.08, 0, 'sine')),
  bonk: () => { tone(170, 70, 0.16, 0.25); tone(320, 120, 0.08, 0.08, 0, 0, 'square'); },
  join: () => [880, 1100, 1320, 1760].forEach((f, i) => tone(f, 0, 0.18, 0.1, i * 0.07, 0, 'triangle')),
  win: () => [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0, 0.35, 0.11, i * 0.12, 0, 'triangle')),
  drip: () => { const pan = rnd(-1, 1); tone(1100, 420, 0.07, 0.05, 0, pan); tone(1000, 400, 0.07, 0.018, 0.35, -pan); }
};

/* ----------------------------- input ----------------------------- */
cv.addEventListener('pointerdown', (e) => { audio(); if (game.state === 'show') { SHOW.aim = { x: e.clientX, y: e.clientY }; SHOW.held = e.pointerId; return; } if (game.state !== 'play') return; game.steer = { id: e.pointerId, sx: e.clientX, sy: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
cv.addEventListener('pointermove', (e) => { if (game.steer && e.pointerId === game.steer.id) { game.steer.sx = e.clientX; game.steer.sy = e.clientY; } });
cv.addEventListener('pointermove', (e) => { if (game.state === 'show' && SHOW.held === e.pointerId) SHOW.aim = { x: e.clientX, y: e.clientY }; });
const lift = (e) => { if (e.pointerId === SHOW.held) SHOW.held = null; if (game.steer && e.pointerId === game.steer.id) game.steer = null; };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
$('pingBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio(); if (game.state === 'show') { SHOW.rings.push({ x: SHOW.dot.x, y: SHOW.dot.y, t0: SHOW.t }); sfx.squeak(); return; } if (game.state === 'play') { ping(); $('pingBtn').classList.add('hit'); setTimeout(() => $('pingBtn').classList.remove('hit'), 120); } });
$('listenBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio(); if (listen()) { $('listenBtn').classList.add('hit'); setTimeout(() => $('listenBtn').classList.remove('hit'), 120); } });
[0, 1, 2, 3].forEach(i => $('pad' + i).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio(); padTap(i); }));
$('padAgain').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio(); singDoor(0.2); });
addEventListener('keydown', (e) => { if (e.key === 'l' || e.key === 'L') { audio(); listen(); } game.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); audio(); if (game.state === 'play') ping(); } });
addEventListener('keyup', (e) => { game.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
addEventListener('blur', () => { game.keys = {}; game.steer = null; });

/* ----------------------------- screens ----------------------------- */
function startLevel(i) {
  audio(); $('songPad').classList.add('hide'); $('maker').classList.add('hide'); loadLevel(i); game.state = 'play'; if (game.li >= 0) { S.last = i; save(); }
  ['title', 'result'].forEach(id => $(id).classList.add('hide')); ['hud', 'pingBtn', 'listenBtn', 'hint'].forEach(id => $(id).classList.remove('hide'));
  const wl = game.li < 0 ? [game.lv] : LEVELS.filter(l => (l.world || 'cave') === (game.lv.world || 'cave')), wn = wl.indexOf(game.lv) + 1;
  $('pingBtn').innerHTML = '<b>' + game.wt.btnI + '</b>' + game.wt.btn;
  $('hint').textContent = 'Touch and hold to ' + (game.lv.world === 'sea' ? 'swim' : 'fly') + '. Tap ' + game.wt.btn + ' to see. Tap LISTEN to hear the ' + game.wt.kids + '.';
  $('lvlName').innerHTML = game.lv.icon + ' ' + game.lv.name + '<small>' + (game.li < 0 ? 'Made in the Cave Maker' : ({ forest: 'Forest ', sea: 'Sea ' }[game.lv.world] || 'Cave ') + wn + ' of ' + wl.length) + '</small>';
  hud(); say(game.lv.teach, 6500);
  setTimeout(() => $('hint').classList.add('hide'), 9000);
}
function hud() {
  const found = game.pups.filter(p => p.state !== 'lost').length;
  $('pups').textContent = game.wt.kidI + ' ' + found + '/' + game.pups.length; $('pups').classList.toggle('got', found === game.pups.length);
  $('moths').textContent = game.wt.snackI + ' ' + game.got + '/' + game.moths.length; $('moths').classList.toggle('got', game.got === game.moths.length && game.moths.length > 0);
}
function showResult() {
  const i = game.li, last = i === LEVELS.length - 1 || i < 0;
  const wt = game.wt;
  $('resT').textContent = last ? 'You did it! Every ' + wt.kid + ' is home!' : 'Everyone is home!';
  $('resS').textContent = wt.kidI.repeat(game.pups.length) + '  ' + wt.snackI + ' ' + game.got + '/' + game.moths.length;
  const fr = game.friend, metNew = game.newFriend, more = (game.bonus || []);
  $('resF').innerHTML = '💡 ' + game.lv.fact + (game.got < game.moths.length ? '<br><br>' + wt.snackI + ' You ate ' + game.got + ' of ' + game.moths.length + ' ' + wt.snack + '. Can you find them all?' : '<br><br>' + wt.snackI + ' You found every one! Yum!')
    + (metNew ? '<br><br>📖 New in your Album: <b>' + metNew.name + '</b>!' : fr && !S.album[fr.id] ? '<br><br>📖 A friend is asleep somewhere here. ' + (game.lv.world === 'sea' ? 'Click' : 'Squeak') + ' in the quiet corners!' : '')
    + more.map(b => '<br><br>📖 You earned the <b>' + b.name + '</b> card!').join('');
  const B = $('resB'); B.innerHTML = '';
  const btn = (t, cls, fn) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.innerHTML = t; b.addEventListener('click', fn); B.appendChild(b); };
  if (i < 0) { const lv = game.lv; btn('↻ Again', 'alt', () => startLevel(lv)); btn('✏️ Change it', 'alt', () => openMaker(lv.slot)); btn('🏠 Menu', 'big go', () => home()); }
  else { btn('↻ Again', 'alt', () => startLevel(i));
  if (LEVELS[i].name === 'Big Bat Home') btn('🌅 Bat Flight', 'alt', () => startShow());
  btn(last ? '🏠 Menu' : 'Next ▶', 'big go', () => last ? home() : startLevel(i + 1)); }
  $('result').classList.remove('hide'); ['pingBtn', 'listenBtn', 'songPad'].forEach(id => $(id).classList.add('hide'));
}
function home() {
  $('maker').classList.add('hide'); $('showUI').classList.add('hide'); game.state = 'title'; game.steer = null; game.auto = null;
  ['hud', 'pingBtn', 'listenBtn', 'hint', 'say', 'result', 'songPad'].forEach(id => $(id).classList.add('hide')); $('title').classList.remove('hide');
  loadLevel(0); drawLevels();
}
/* ----------------------------- the Sunset Bat Flight -----------------------------
   A show you can fly in: at sunset, bats pour out of a cave mouth, swirl up in a
   spiral and stream away to hunt, the way millions of real bats leave Bracken
   Cave in Texas on summer evenings. Dot (with Mama and the pups) leads the
   stream wherever your finger goes. Tap PING to squeak. Every caption is true.
   The bats are drawn from 4 little pictures made once, so hundreds stay smooth on an iPad. */
const SHOW = { t: 0, bats: [], aim: null, held: null, sprites: null, cap: -1, dot: { x: 0, y: 0, vx: 0, vy: 0, flap: 0, face: 1 }, rings: [], trail: [] };
const SHOW_CAPS = [
  'Every summer evening, millions of bats fly out of Bracken Cave in Texas.',
  'They swirl up in a big spiral, then stream away across the sky to hunt.',
  'In one night they eat tons of bugs, like moths that eat farm crops.',
  'Even in a crowd of millions, each bat finds its way with its own squeaks.',
  'Hold your finger on the sky, and Dot leads the bats there!'
];
function batSprites() {
  if (SHOW.sprites) return SHOW.sprites;
  SHOW.sprites = [0, 1, 2, 3].map(k => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), w = Math.sin(k / 4 * Math.PI * 2) * 7; g.fillStyle = '#24142e';
    g.beginPath(); g.moveTo(16, 14); g.quadraticCurveTo(9, 10 - w, 2, 13 - w); g.quadraticCurveTo(7, 15, 9, 19); g.quadraticCurveTo(12, 16, 16, 19); g.quadraticCurveTo(20, 16, 23, 19); g.quadraticCurveTo(25, 15, 30, 13 - w); g.quadraticCurveTo(23, 10 - w, 16, 14); g.fill();
    g.beginPath(); g.ellipse(16, 16, 3, 4, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(14, 13); g.lineTo(13.5, 10); g.lineTo(15.5, 12.5); g.moveTo(18, 13); g.lineTo(18.5, 10); g.lineTo(16.5, 12.5); g.fill(); return c; });
  return SHOW.sprites;
}
function startShow() {
  audio(); batSprites();
  ['title', 'result', 'hud', 'pingBtn', 'listenBtn', 'hint', 'say', 'songPad', 'maker', 'album'].forEach(id => $(id).classList.add('hide'));
  $('showUI').classList.remove('hide'); $('pingBtn').classList.remove('hide'); $('pingBtn').innerHTML = '<b>🔊</b>PING';
  game.state = 'show'; SHOW.t = 0; SHOW.cap = -1; SHOW.aim = null; SHOW.rings = []; SHOW.trail = [];
  const N = W < 600 ? 320 : 520; SHOW.bats = [];
  for (let k = 0; k < N; k++) SHOW.bats.push({ born: k * 0.022, x: 0, y: 0, vx: 0, vy: 0, a: Math.random() * 6.28, ph: Math.random() * 4, s: 0.55 + Math.random() * 0.6, lane: Math.random() });
  Object.assign(SHOW.dot, { x: W * 0.3, y: H * 0.5, vx: 0, vy: 0 });
  if (!S.seen.flight) { S.seen.flight = true; save(); }
  sfx.win();
}
function showStep(dt) {
  const T = (SHOW.t += dt), mx = W * 0.28, my = H * 0.86, top = H * 0.32, d = SHOW.dot;
  // Dot flies toward your finger (or drifts in a slow loop over the cave when you let go)
  const aim = SHOW.aim && SHOW.held != null ? SHOW.aim : { x: W * 0.55 + Math.cos(T * 0.35) * W * 0.25, y: H * 0.3 + Math.sin(T * 0.7) * H * 0.12 };
  const ax = aim.x - d.x, ay = aim.y - d.y, dl = Math.hypot(ax, ay) || 1, sp = Math.min(420, dl * 3);
  d.vx += (ax / dl * sp - d.vx) * Math.min(1, dt * 3); d.vy += (ay / dl * sp - d.vy) * Math.min(1, dt * 3); d.x += d.vx * dt; d.y += d.vy * dt;
  d.x = clamp(d.x, 20, W - 20); d.y = clamp(d.y, 20, H * 0.8); if (Math.abs(d.vx) > 20) d.face = d.vx > 0 ? 1 : -1; d.flap += dt * 14;
  SHOW.trail.push({ x: d.x, y: d.y }); if (SHOW.trail.length > 60) SHOW.trail.shift();
  SHOW.bats.forEach(b => {
    const age = T - b.born; if (age < 0) return;
    if (!b.out) { b.out = true; b.x = mx + (Math.random() - 0.5) * 30; b.y = my; b.vx = 0; b.vy = -60; b.mode = 0; }
    b.ph += dt * (9 + b.s * 4);
    let tx, ty;
    if (b.mode === 0) { // the spiral: up and around a column over the cave
      const h = (my - b.y) / (my - top), rad = 30 + h * 110 * (0.6 + b.lane * 0.8); b.a += dt * (2.4 - h); tx = mx + Math.cos(b.a) * rad; ty = b.y - 140;
      if (b.y < top + b.lane * 40) b.mode = 1;
    } else { // the stream: follow Dot, each bat a little to the side of the river
      const tr = SHOW.trail[Math.floor(b.lane * (SHOW.trail.length - 1))] || d; tx = tr.x + Math.cos(b.a + T) * 40 * b.lane; ty = tr.y + Math.sin(b.a * 2 + T) * 30 * b.lane;
      if (Math.random() < dt * 0.05) { b.out = false; b.born = T + Math.random() * 3; }
    }
    const k = Math.min(1, dt * (b.mode ? 1.6 : 3)); b.vx += ((tx - b.x) * 1.6 - b.vx) * k; b.vy += ((ty - b.y) * 1.6 - b.vy) * k;
    // a squeak ring: bats near its front swerve a little, then carry on
    SHOW.rings.forEach(r => { const rr = (T - r.t0) * 500, dx = b.x - r.x, dy = b.y - r.y, dd = Math.hypot(dx, dy); if (Math.abs(dd - rr) < 20 && dd > 1) { b.vx += dx / dd * 40; b.vy += dy / dd * 40; } });
    b.x += b.vx * dt; b.y += b.vy * dt;
  });
  SHOW.rings = SHOW.rings.filter(r => T - r.t0 < 1.2);
  const cap = Math.min(SHOW_CAPS.length - 1, Math.floor(T / 6));
  if (cap !== SHOW.cap) { SHOW.cap = cap; $('showCap').textContent = SHOW_CAPS[cap]; }
  const out = SHOW.bats.filter(b => b.out).length, shown = T < 12 ? Math.round(out * Math.pow(10, Math.min(3.5, T / 3))) : 0;
  $('showCount').textContent = T < 12 ? '🦇 ' + shown.toLocaleString() + ' bats' : '🦇 millions of bats!';
  if (ac && S.sound && Math.random() < dt * 6) tone(rnd(2600, 4200), rnd(1800, 2600), 0.04, 0.012, 0, rnd(-0.8, 0.8));
}
function drawShow() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // the sky after sunset: no sun, just a warm glow along the hills
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c1840'); g.addColorStop(0.45, '#6a3a78'); g.addColorStop(0.75, '#e0786a'); g.addColorStop(1, '#ffb070');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const T = SHOW.t, mx = W * 0.28, my = H * 0.86;
  // hills and the cave mouth
  ctx.fillStyle = '#2a1a30'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H * 0.82 + Math.sin(x * 0.006 + 1) * H * 0.04 + Math.sin(x * 0.017) * H * 0.015);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0c0610'; ctx.beginPath(); ctx.ellipse(mx, my + 8, 46, 24, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(mx - 46, my + 8, 92, 30);
  // the bats
  const sp = batSprites();
  SHOW.bats.forEach(b => { if (!b.out) return; const z = 16 * b.s * (b.mode ? 1 : 0.8); ctx.drawImage(sp[Math.floor(b.ph) & 3], b.x - z / 2, b.y - z / 2, z, z); });
  // squeak rings
  SHOW.rings.forEach(r => { const rr = (T - r.t0) * 500; ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.6 - (T - r.t0) * 0.5).toFixed(3)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x, r.y, rr, 0, Math.PI * 2); ctx.stroke(); });
  // Dot, with Mama and the pups flying close behind
  const d = SHOW.dot, tr = SHOW.trail;
  [[20, '#7a5a9a', 30], [32, '#b08ad0', 20], [42, '#b08ad0', 20]].forEach(([k, col, s]) => { const p = tr[Math.max(0, tr.length - 1 - k)]; if (p) drawBat(p.x, p.y, s, d.flap + k, d.face, false, col); });
  drawBat(d.x, d.y, 40, d.flap, d.face, false, '#8a64b8', { vx: d.vx / 40, vy: d.vy / 40 });
}
function endShow() { $('showUI').classList.add('hide'); home(); }
$('showDone').addEventListener('click', (e) => { e.stopPropagation(); endShow(); });
$('bFlight').addEventListener('click', () => { if (S.done[LEVELS.findIndex(l => l.name === 'Big Bat Home')]) startShow(); else say('Bring every pup home in Big Bat Home first!', 2500); });

/* ----------------------------- the Cave Maker -----------------------------
   Draw a cave with your finger: Dig makes tunnels, Rock fills them back in,
   then hide pups and moths, paint crystal and moss, and press Play. Before it
   plays, the Maker checks that Dot can reach every pup and moth (checkMade).
   Three caves are kept in the save (S.made), and each change is saved at once. */
const MK = { slot: 0, tool: 'dig', d: null, g: null, m: null, cs: 10, ox: 0, oy: 0, bad: null, drawing: false };
const MK_THEMES = ['blue', 'purple', 'green', 'amber', 'pink'];
function openMaker(slot) {
  audio(); MK.slot = slot || 0; mkLoad();
  ['title', 'result', 'hud', 'pingBtn', 'listenBtn', 'hint', 'say', 'songPad'].forEach(id => $(id).classList.add('hide'));
  game.state = 'maker'; $('maker').classList.remove('hide'); mkTools(); mkMsg('Dig a tunnel, then hide the pups. Papa has to find them!'); mkDraw();
}
function mkLoad() { const d = S.made[MK.slot] || blankMade(); MK.d = d; MK.g = d.g.split(''); MK.m = d.m.split(''); MK.bad = null; }
function mkSave() { const d = MK.d; d.g = MK.g.join(''); d.m = MK.m.join(''); S.made[MK.slot] = d; save(); }
function mkTools() {
  document.querySelectorAll('#mkTools button').forEach(b => b.classList.toggle('on', b.dataset.tool === MK.tool));
  document.querySelectorAll('#mkSlots button').forEach(b => b.classList.toggle('on', +b.dataset.slot === MK.slot));
}
function mkMsg(t, bad) { const el = $('mkMsg'); el.textContent = t; el.classList.toggle('bad', !!bad); }
function mkLayout() { const c = $('mk'), r = c.getBoundingClientRect(), d = MK.d; MK.cs = Math.min(r.width / d.W, r.height / d.H); MK.ox = (r.width - MK.cs * d.W) / 2; MK.oy = (r.height - MK.cs * d.H) / 2; c.width = Math.round(r.width * DPR); c.height = Math.round(r.height * DPR); return r; }
function mkDraw() {
  const c = $('mk'), d = MK.d; mkLayout(); const g = c.getContext('2d'), cs = MK.cs, th = THEMES[d.theme] || THEMES.blue, rgb = th.wall;
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = th.bg0; g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < d.H; y++) for (let x = 0; x < d.W; x++) {
    const i = y * d.W + x, rock = MK.g[i] !== '0' || x === 0 || y === 0 || x === d.W - 1 || y === d.H - 1, px = MK.ox + x * cs, py = MK.oy + y * cs;
    if (!rock) { g.fillStyle = th.bg1; g.fillRect(px, py, cs + 0.5, cs + 0.5); continue; }
    const m = MK.m[i]; g.fillStyle = m === '2' ? '#d8b8ff' : m === '1' ? '#4a8a4a' : `rgb(${rgb.map(v => Math.round(v * 0.35)).join()})`; g.fillRect(px, py, cs + 0.5, cs + 0.5);
  }
  // walls that touch air glow a little, like a squeak just lit them
  g.fillStyle = `rgba(${rgb},.55)`;
  for (let y = 1; y < d.H - 1; y++) for (let x = 1; x < d.W - 1; x++) { const i = y * d.W + x; if (MK.g[i] === '0' || MK.m[i] !== '0') continue; if (MK.g[i - 1] === '0' || MK.g[i + 1] === '0' || MK.g[i - d.W] === '0' || MK.g[i + d.W] === '0') g.fillRect(MK.ox + x * cs + cs * 0.2, MK.oy + y * cs + cs * 0.2, cs * 0.6, cs * 0.6); }
  const at = (x, y) => [MK.ox + x * cs, MK.oy + y * cs];
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.round(cs * 1.8)}px system-ui`;
  const [hx, hy] = at(d.hx, d.hy); g.fillText('🏠', hx, hy);
  d.moths.forEach((p, k) => { const [x, y] = at(p[0], p[1]); g.font = `${Math.round(cs * 1.4)}px system-ui`; if (MK.bad && MK.bad.badMoths.includes(k)) { g.fillStyle = 'rgba(255,80,80,.6)'; g.beginPath(); g.arc(x, y, cs * 1.3, 0, 7); g.fill(); } g.fillText('🦋', x, y); });
  d.pups.forEach((p, k) => { const [x, y] = at(p[0], p[1]); g.font = `${Math.round(cs * 1.8)}px system-ui`; if (MK.bad && MK.bad.badPups.includes(k)) { g.fillStyle = 'rgba(255,80,80,.6)'; g.beginPath(); g.arc(x, y, cs * 1.5, 0, 7); g.fill(); } g.fillText('🦇', x, y); });
  g.textBaseline = 'alphabetic';
}
function mkCell(e) { const r = $('mk').getBoundingClientRect(); return { x: (e.clientX - r.left - MK.ox) / MK.cs, y: (e.clientY - r.top - MK.oy) / MK.cs }; }
function mkBrush(p, first) {
  const d = MK.d, t = MK.tool, W = d.W, H = d.H;
  if (t === 'pup' || t === 'moth') {
    if (!first) return; const list = t === 'pup' ? d.pups : d.moths, near = list.findIndex(q => Math.hypot(q[0] - p.x, q[1] - p.y) < 1.4);
    if (near >= 0) { list.splice(near, 1); sfx.oops(); return; }
    const i = Math.floor(p.y) * W + Math.floor(p.x);
    if (p.x < 1 || p.y < 1 || p.x >= W - 1 || p.y >= H - 1 || MK.g[i] !== '0') { mkMsg(t === 'pup' ? 'Pups go in the tunnels. Dig first!' : 'Moths fly in the tunnels. Dig first!', true); return; }
    if (t === 'pup' && list.length >= 6) { mkMsg('Six pups is the most. Tap a pup to take it away.', true); return; }
    if (t === 'moth' && list.length >= 20) { mkMsg('Twenty moths is the most!', true); return; }
    list.push([Math.floor(p.x) + 0.5, Math.floor(p.y) + 0.5]); t === 'pup' ? sfx.eep(0, 5) : sfx.moth(); return;
  }
  const rad = t === 'dig' ? 1.6 : 1.3;
  for (let y = Math.max(1, Math.floor(p.y - rad)); y <= Math.min(H - 2, Math.ceil(p.y + rad)); y++) for (let x = Math.max(1, Math.floor(p.x - rad)); x <= Math.min(W - 2, Math.ceil(p.x + rad)); x++) {
    if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) > rad) continue; const i = y * W + x;
    if (t === 'dig') { MK.g[i] = '0'; MK.m[i] = '0'; }
    else if (t === 'rock') { const keep = Math.hypot(x + 0.5 - d.hx, y + 0.5 - d.hy) < 3 || d.pups.concat(d.moths).some(q => Math.hypot(q[0] - x - 0.5, q[1] - y - 0.5) < 1.2); if (!keep) MK.g[i] = '1'; }
    else if (MK.g[i] !== '0') MK.m[i] = t === 'crystal' ? '2' : '1';
  }
  if (first) sfx.dig(t);
}
function mkPlay() {
  mkSave(); const r = checkMade(MK.d); MK.bad = r;
  if (r.noPups) { mkMsg('Hide at least one pup for Papa to find! Tap 🦇 Pup, then tap a tunnel.', true); mkDraw(); return false; }
  if (!r.ok) { mkMsg('Dot cannot get to the ones in red. Dig a wider tunnel to them!', true); sfx.oops(); mkDraw(); return false; }
  const d = MK.d, lv = { name: 'My Cave ' + (MK.slot + 1), icon: '✏️', theme: d.theme || 'blue', made: JSON.parse(JSON.stringify(d)), slot: MK.slot, pups: d.pups.length, moths: d.moths.length,
    teach: 'A cave made by you! Find every pup and bring them home to Mama.', fact: 'Real caves are made by water. Over a very, very long time, water slowly melts away rock like limestone.' };
  startLevel(lv); return true;
}
{
  const c = $('mk');
  c.addEventListener('pointerdown', (e) => { e.preventDefault(); audio(); MK.drawing = true; MK.bad = null; try { c.setPointerCapture(e.pointerId); } catch (x) {} mkBrush(mkCell(e), true); mkDraw(); });
  c.addEventListener('pointermove', (e) => { if (!MK.drawing) return; mkBrush(mkCell(e), false); mkDraw(); });
  const up = () => { if (MK.drawing) { MK.drawing = false; mkSave(); } };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  document.querySelectorAll('#mkTools button').forEach(b => b.addEventListener('click', () => { MK.tool = b.dataset.tool; mkTools(); mkMsg({ dig: 'Drag to dig tunnels.', rock: 'Drag to fill rock back in.', pup: 'Tap a tunnel to hide a pup. Tap it again to take it away.', moth: 'Tap a tunnel to add a moth.', crystal: 'Drag on a wall to make singing crystals.', moss: 'Drag on a wall to grow soft moss.' }[MK.tool]); }));
  document.querySelectorAll('#mkSlots button').forEach(b => b.addEventListener('click', () => { mkSave(); MK.slot = +b.dataset.slot; mkLoad(); mkTools(); mkMsg('Cave ' + (MK.slot + 1) + '.'); mkDraw(); }));
  $('mkColor').addEventListener('click', () => { const d = MK.d; d.theme = MK_THEMES[(MK_THEMES.indexOf(d.theme) + 1) % MK_THEMES.length]; mkSave(); mkDraw(); });
  $('mkNew').addEventListener('click', () => { if (!confirm('Start this cave over? The old one goes away.')) return; S.made[MK.slot] = blankMade(); save(); mkLoad(); mkDraw(); mkMsg('A new cave. Start digging!'); });
  $('mkPlay').addEventListener('click', () => mkPlay());
  $('mkBack').addEventListener('click', () => { mkSave(); $('maker').classList.add('hide'); home(); });
  $('bMaker').addEventListener('click', () => openMaker(MK.slot));
  addEventListener('resize', () => { if (game.state === 'maker') mkDraw(); });
}
// the Bat Album screen: a card for every real bat, drawn with the same bat painter as the game
function showAlbum() {
  const g = $('albG'); g.innerHTML = ''; const n = BATS.filter(b => S.album[b.id]).length;
  $('albN').textContent = n + ' of ' + BATS.length;
  BATS.forEach(b => {
    const have = !!S.album[b.id], card = document.createElement('div'); card.className = 'acard' + (have ? '' : ' none');
    const c = document.createElement('canvas'); c.width = 200; c.height = 140; const keep = ctx; ctx = c.getContext('2d'); ctx.scale(2, 2);
    const sz = b.small ? 34 : b.big ? 64 : 48;
    (b.sea ? drawDolphin : drawBat)(50, 40, b.sea ? sz * 0.9 : sz, 1.2, 1, false, have ? b.color : '#25304a', null, { ear: b.ear, spots: have && b.spots, nose: have && b.nose, sleep: !have, beluga: b.id === 'beluga', sperm: b.id === 'sperm' }); ctx = keep;
    const li = LEVELS.findIndex(l => l.friend === b.id);
    card.appendChild(c);
    const t = document.createElement('div'); t.innerHTML = have ? '<b>' + b.name + '</b><small>' + b.where + '</small>' + b.fact : '<b>???</b>' + (li >= 0 ? 'Asleep somewhere in level ' + (li + 1) + ', ' + LEVELS[li].name + '. ' + (b.sea ? 'Click' : 'Squeak') + ' in the quiet corners!' : b.bonus);
    card.appendChild(t); g.appendChild(card);
  });
  $('title').classList.add('hide'); $('album').classList.remove('hide');
}
$('albBack').addEventListener('click', () => { $('album').classList.add('hide'); $('title').classList.remove('hide'); drawLevels(); });
$('bAlbum').addEventListener('click', () => { audio(); showAlbum(); });
const unlocked = (i) => i === 0 || !!S.done[i] || (LEVELS[i].unlockAfter != null ? !!S.done[LEVELS[i].unlockAfter] : !!S.done[i - 1]);
function drawLevels() {
  const box = $('levels'); box.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    if (i === 0 || (LEVELS[i - 1].world || 'cave') !== (lv.world || 'cave')) { const w = WORLDS[lv.world || 'cave'], hd = document.createElement('div'); hd.className = 'whead'; hd.textContent = w.icon + ' ' + w.name; box.appendChild(hd); }
    const b = document.createElement('button'), open = unlocked(i);
    b.className = 'lv' + (open ? '' : ' locked'); b.dataset.i = i;
    b.innerHTML = '<b>' + (open ? lv.icon : '🔒') + '</b>' + (i + 1) + '. ' + lv.name + '<span class="st">' + (S.done[i] ? '✔ 🦋 ' + (S.moths[i] || 0) + '/' + lv.moths : open ? 'Ready!' : '') + '</span>';
    b.addEventListener('click', () => { if (open) startLevel(i); });
    box.appendChild(b);
  });
  let next = 0; while (next < LEVELS.length - 1 && (S.done[next] || !unlocked(next))) next++;
  $('bPlay').textContent = S.done[0] ? '🔊 PLAY ' + LEVELS[next].name : '🔊 PLAY';
  $('bPlay').onclick = () => startLevel(next);
  { const bb = LEVELS.findIndex(l => l.name === 'Big Bat Home'), f = $('bFlight'); f.textContent = S.done[bb] ? '🌅 Bat Flight' : '🔒 Bat Flight'; f.classList.toggle('locked', !S.done[bb]); }
  $('bAlbum').textContent = '📖 Album ' + BATS.filter(b => S.album[b.id]).length + '/' + BATS.length;
}
let sayT = null, sayUntil = 0; const sayQ = [];
function say(t, ms) { const el = $('say'); el.textContent = t; el.classList.remove('hide'); el.style.opacity = 1; clearTimeout(sayT); sayUntil = performance.now() + (ms || 3000); sayT = setTimeout(() => { el.style.opacity = 0; }, ms || 3000); }
// say it when the last words are done
function tell(t, ms) { if (performance.now() > sayUntil && !sayQ.length) say(t, ms); else sayQ.push([t, ms]); }
$('bHome').addEventListener('click', (e) => { e.stopPropagation(); home(); });
$('bHint').addEventListener('click', (e) => { e.stopPropagation(); audio(); hint(false); });
$('bSnd').addEventListener('click', (e) => { e.stopPropagation(); S.sound = !S.sound; save(); $('bSnd').textContent = S.sound ? '🔊' : '🔇'; audio(); });
$('bSnd').textContent = S.sound ? '🔊' : '🔇';

// an iPad going to sleep or switching apps: hush the sound, and pick up again on return
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { ac.suspend && ac.suspend(); game.steer = null; game.keys = {}; } else if (S.sound) ac.resume && ac.resume(); });
/* ----------------------------- the loop ----------------------------- */
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, (now - lastT) / 1000); lastT = now;
  if (game.state === 'show') { showStep(dt); drawShow(); return; }
  update(dt);
  $('listenBtn').classList.toggle('wait', game.listenCd > 0);
  if (sayQ.length && performance.now() > sayUntil + 300) { if (game.state === 'play') say(...sayQ.shift()); else sayQ.length = 0; }
  if (game.cave) { const b = game.bat, f = Math.min(1, dt * (game.state === 'title' ? 1 : 4)); game.cam.x += (b.x - game.cam.x) * f; game.cam.y += (b.y - game.cam.y) * f; }
  if (game.state === 'play' && ac && S.sound && !(game.drips && game.drips.length) && game.lv.world !== 'sea') { dripT -= dt; if (dripT < 0) { dripT = rnd(2.5, 6); sfx.drip(); } }
  if (game.state === 'play' || game.state === 'won') musicStep(dt);
  draw();
}
{ const el = $('build'); if (el) el.textContent = 'Build ' + BUILD.n + ' · ' + BUILD.date; }
if (bonuses().length) save();
loadLevel(0); drawLevels();
window.PING = { SHOW, startShow, endShow, hint, musicStep, MK, openMaker, mkPlay, flee, ok: true, BUILD, game, S, LEVELS, BATS, startLevel, ping, listen, home, openDoor, padTap,
  path: (to) => path(game.cave, game.bat, to), teleport(x, y) { game.trail = []; game.bat.x = x; game.bat.y = y; game.bat.vx = game.bat.vy = 0; game.cam.x = x; game.cam.y = y; },
  _screen: (x, y) => worldToScreen(x, y), solid: (x, y) => solid(game.cave, x, y) };
requestAnimationFrame((t) => { lastT = t; frame(t); });
