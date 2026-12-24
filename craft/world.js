/* ChanceCraft: the blocks, the block grid, the light that spreads through it, and turning it into triangles.
   One block is one metre. Block numbers 0 to 30 are the ones old saved worlds use, so they never change. */
import { TILES } from './tiles.js';
export const T = {}; TILES.forEach((n, i) => T[n] = i);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
export function hash(x, y, z, s) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1442695041) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
export function rng(seed) { let a = seed >>> 0 || 1; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.int = n => Math.floor(r() * n); r.pick = a => a[Math.floor(r() * a.length)]; return r; }

export const B = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, LOG: 5, LEAVES: 6, PLANKS: 7, COBBLE: 8, SNOW: 9, ICE: 10, CACTUS: 11, WATER: 12, LAVA: 13, COAL: 14, IRON: 15, GOLD: 16, DIAMOND: 17,
  BEDROCK: 18, GLASS: 19, BRICK: 20, MOONROCK: 21, MOONDUST: 22, MARSROCK: 23, MARSSAND: 24, CRYSTAL: 25, METAL: 26, ALIEN: 27, OBSIDIAN: 28, BOSSCRYSTAL: 29, JLEAVES: 30,
  SANDSTONE: 31, DARKPLANKS: 32, STONEBRICK: 33, MARBLE: 34, BOOKS: 35, LANTERN: 36, GLOW: 37, BOUNCE: 38, BOOM: 39, RUBY: 40, EMERALD: 41, BLOSSOM: 42, NEEDLES: 43,
  WHITE: 44, RED: 45, ORANGE: 46, YELLOW: 47, GREEN: 48, BLUE: 49, PURPLE: 50, PINK: 51, BLACK: 52, CHEST: 53, TALLGRASS: 54, FRED: 55, FBLUE: 56, FGOLD: 57, MUSHROOM: 58, TORCH: 59, SHARD: 60, FERN: 61, DRYBUSH: 62 };
export const D = [];   // name key, tiles [top, side, bottom], seconds to dig, and what it does
const def = (id, n, t, hard, o) => { D[id] = Object.assign({ n, t: Array.isArray(t) ? t : [t, t, t], hard, solid: true, opaque: true, glow: 0, emit: 0, snd: 'stone' }, o || {}); };
const cut = { opaque: false, cut: true };
def(0, 'Air', 0, 0, { solid: false, opaque: false });
def(B.GRASS, 'Grass', [T.grass_top, T.grass_side, T.dirt], .42, { snd: 'grass' }); def(B.DIRT, 'Dirt', T.dirt, .36, { snd: 'dirt' }); def(B.STONE, 'Stone', T.stone, .9); def(B.SAND, 'Sand', T.sand, .32, { snd: 'sand', falls: true });
def(B.LOG, 'Wood', [T.log_top, T.log_side, T.log_top], .65, { snd: 'wood' }); def(B.LEAVES, 'Leaves', T.leaves, .14, { ...cut, leaf: true, snd: 'grass' }); def(B.PLANKS, 'Planks', T.planks, .55, { snd: 'wood' });
def(B.COBBLE, 'Cobblestone', T.cobble, .9); def(B.SNOW, 'Snow', [T.snow, T.snow_side, T.dirt], .32, { snd: 'snow' }); def(B.ICE, 'Ice', T.ice, .4, { snd: 'glass', slip: true }); def(B.CACTUS, 'Cactus', [T.cactus_top, T.cactus_side, T.cactus_top], .3, { snd: 'grass', prick: true });
def(B.WATER, 'Water', 0, 0, { solid: false, opaque: false, liquid: true }); def(B.LAVA, 'Lava', T.lava, 0, { solid: false, opaque: false, liquid: true, lava: true, glow: 15, emit: 1.5 });
def(B.COAL, 'Coal ore', T.coal, 1, { gem: 1, gc: 0x4a5066 }); def(B.IRON, 'Iron ore', T.iron, 1.1, { gem: 2, gc: 0xe6ae86 }); def(B.GOLD, 'Gold ore', T.gold, 1.1, { gem: 5, gc: 0xffd23f }); def(B.DIAMOND, 'Diamond ore', T.diamond, 1.2, { gem: 10, gc: 0x5ff0f0 });
def(B.BEDROCK, 'Bedrock', T.bedrock, 999); def(B.GLASS, 'Glass', T.glass, .3, { ...cut, snd: 'glass' }); def(B.BRICK, 'Brick', T.brick, .9);
def(B.MOONROCK, 'Moon rock', T.moonrock, .8); def(B.MOONDUST, 'Moon dust', [T.moondust, T.moonrock, T.moonrock], .4, { snd: 'sand' }); def(B.MARSROCK, 'Mars rock', T.marsrock, .8); def(B.MARSSAND, 'Mars sand', [T.marssand, T.marssand, T.marssand], .35, { snd: 'sand' });
def(B.CRYSTAL, 'Crystal', T.crystal, .6, { gem: 3, gc: 0xc48cff, glow: 9, emit: .35, snd: 'glass' }); def(B.METAL, 'Metal', T.metal, 1, { snd: 'metal' }); def(B.ALIEN, 'Alien stone', T.alien, .8); def(B.OBSIDIAN, 'Obsidian', T.obsidian, 1.4);
def(B.BOSSCRYSTAL, 'Power crystal', T.bosscrystal, 1.2, { glow: 14, emit: 1.1, snd: 'glass' }); def(B.JLEAVES, 'Jungle leaves', T.jleaves, .14, { ...cut, leaf: true, snd: 'grass' });
def(B.SANDSTONE, 'Sandstone', [T.sand, T.sandstone, T.sandstone], .7); def(B.DARKPLANKS, 'Dark planks', T.dark_planks, .55, { snd: 'wood' }); def(B.STONEBRICK, 'Stone brick', T.stone_brick, .95); def(B.MARBLE, 'Marble tile', T.marble, .8);
def(B.BOOKS, 'Bookshelf', [T.planks, T.books, T.planks], .5, { snd: 'wood' }); def(B.LANTERN, 'Lantern', T.lantern, .3, { glow: 15, emit: .9, snd: 'glass' }); def(B.GLOW, 'Glow stone', T.glow, .5, { glow: 13, emit: .6, snd: 'glass' });
def(B.BOUNCE, 'Bounce block', T.bounce, .4, { bounce: true, snd: 'bounce' }); def(B.BOOM, 'Boom block', T.boom, .3, { boom: true, snd: 'wood' }); def(B.RUBY, 'Ruby ore', T.ruby, 1.2, { gem: 8, gc: 0xff5577 }); def(B.EMERALD, 'Emerald ore', T.emerald, 1.2, { gem: 8, gc: 0x4fe08a });
def(B.BLOSSOM, 'Blossom', T.blossom, .14, { ...cut, leaf: true, snd: 'grass' }); def(B.NEEDLES, 'Pine needles', T.needles, .14, { ...cut, leaf: true, snd: 'grass' });
['White', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink', 'Black'].forEach((n, i) => def(B.WHITE + i, n + ' block', T['paint_' + n.toLowerCase()], .4, { snd: 'wood' }));
def(B.CHEST, 'Treasure chest', [T.chest_top, T.chest, T.chest_top], .5, { chest: true, snd: 'wood' });
const pl = (id, n, t, o) => def(id, n, t, .05, Object.assign({ solid: false, opaque: false, plant: true, snd: 'grass' }, o));
pl(B.TALLGRASS, 'Tall grass', T.tallgrass); pl(B.FRED, 'Red flowers', T.flower_red); pl(B.FBLUE, 'Blue flowers', T.flower_blue); pl(B.FGOLD, 'Sunflowers', T.flower_gold); pl(B.MUSHROOM, 'Mushroom', T.mushroom, { still: true });
pl(B.TORCH, 'Torch', T.torch, { glow: 14, emit: 1, still: true, snd: 'wood' }); pl(B.SHARD, 'Crystal shard', T.shard, { glow: 7, emit: .7, still: true, gem: 1, gc: 0xc48cff, snd: 'glass' }); pl(B.FERN, 'Fern', T.fern); pl(B.DRYBUSH, 'Dry bush', T.drybush);
export const PLACEABLE = [B.GRASS, B.DIRT, B.STONE, B.COBBLE, B.STONEBRICK, B.MARBLE, B.PLANKS, B.DARKPLANKS, B.LOG, B.BRICK, B.SAND, B.SANDSTONE, B.GLASS, B.LANTERN, B.TORCH, B.GLOW, B.BOUNCE, B.BOOM, B.WHITE, B.RED, B.ORANGE, B.YELLOW, B.GREEN, B.BLUE, B.PURPLE, B.PINK, B.BLACK,
  B.LEAVES, B.JLEAVES, B.NEEDLES, B.BLOSSOM, B.CACTUS, B.TALLGRASS, B.FERN, B.FRED, B.FBLUE, B.FGOLD, B.MUSHROOM, B.DRYBUSH, B.BOOKS, B.SNOW, B.ICE, B.METAL, B.OBSIDIAN, B.CRYSTAL, B.SHARD, B.ALIEN, B.MOONROCK, B.MOONDUST, B.MARSROCK, B.MARSSAND, B.COAL, B.IRON, B.GOLD, B.DIAMOND, B.RUBY, B.EMERALD, B.BEDROCK, B.WATER, B.LAVA];

const OP = new Uint8Array(256), LEAK = new Uint8Array(256), GLOW = new Uint8Array(256); D.forEach((d, i) => { OP[i] = d.opaque ? 1 : 0; LEAK[i] = d.leaf || d.liquid ? 2 : 1; GLOW[i] = d.glow; });
const CH = 16, Q = new Int32Array(1 << 21), QM = Q.length - 1;

export class World {
  constructor(sx, sy, sz, sea) { this.SX = sx; this.SY = sy; this.SZ = sz; this.SEA = sea; this.data = new Uint8Array(sx * sy * sz); this.light = new Uint8Array(sx * sy * sz); this.floor = sea ? sea - 7 : -1; this.NX = sx / CH; this.NZ = sz / CH; this.dirty = new Uint8Array(this.NX * this.NZ).fill(1); this.maxY = sy - 1; }
  ix(x, y, z) { return x + this.SX * (z + this.SZ * y); }
  get(x, y, z) { return x < 0 || z < 0 || x >= this.SX || z >= this.SZ ? (y <= this.floor ? B.STONE : 0) : y < 0 ? (this.floor >= 0 ? B.BEDROCK : 0) : y >= this.SY ? 0 : this.data[x + this.SX * (z + this.SZ * y)]; }
  set(x, y, z, id) { if (x < 0 || z < 0 || x >= this.SX || z >= this.SZ || y < 0 || y >= this.SY) return; this.data[x + this.SX * (z + this.SZ * y)] = id; }
  solid(x, y, z) { return D[this.get(x, y, z)].solid; }
  /* light: the high half of each byte is daylight, the low half is lamps and lava. Both lose one step per block. */
  lightAt(x, y, z) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (x < 0 || z < 0 || x >= this.SX || z >= this.SZ || y >= this.SY) return 0xf0; return y < 0 ? 0 : this.light[x + this.SX * (z + this.SZ * y)]; }
  relight(x0 = 0, z0 = 0, x1 = this.SX - 1, z1 = this.SZ - 1, mark = false) {
    const { SX, SY, SZ, data, light } = this, L = SX * SZ; x0 = Math.max(0, x0); z0 = Math.max(0, z0); x1 = Math.min(SX - 1, x1); z1 = Math.min(SZ - 1, z1);
    const w = x1 - x0 + 1, old = mark ? new Uint8Array(w * (z1 - z0 + 1) * SY) : null; if (mark) { let k = 0; for (let y = 0; y < SY; y++) for (let z = z0; z <= z1; z++) { const i = x0 + SX * (z + SZ * y); old.set(light.subarray(i, i + w), k); k += w; } }
    const flood = shift => {
      let h = 0, t = 0; const mask = 15 << shift, keep = 255 ^ mask, put = (i, v) => { light[i] = light[i] & keep | v << shift; Q[t++ & QM] = i; };
      for (let y = 0; y < SY; y++) for (let z = z0; z <= z1; z++) { const i = x0 + SX * (z + SZ * y); for (let k = i; k < i + w; k++) light[k] &= keep; }
      if (shift) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { let v = 15; for (let y = SY - 1; y >= 0 && v > 0; y--) { const i = x + SX * (z + SZ * y), b = data[i]; if (OP[b]) break; if (LEAK[b] > 1) v--; if (v <= 0) break; light[i] = light[i] & keep | v << 4; } }
        // only cells beside a darker open cell need to spread
        for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (let y = SY - 1; y >= 0; y--) { const i = x + SX * (z + SZ * y), v = light[i] >> 4; if (v < 2) { if (OP[data[i]]) break; continue; } if (x > x0 && !OP[data[i - 1]] && (light[i - 1] >> 4) < v - 1 || x < x1 && !OP[data[i + 1]] && (light[i + 1] >> 4) < v - 1 || z > z0 && !OP[data[i - SX]] && (light[i - SX] >> 4) < v - 1 || z < z1 && !OP[data[i + SX]] && (light[i + SX] >> 4) < v - 1 || y > 0 && !OP[data[i - L]] && (light[i - L] >> 4) < v - 1) Q[t++ & QM] = i; } }
      else for (let y = 0; y < SY; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = x + SX * (z + SZ * y), g = GLOW[data[i]]; if (g) put(i, g); }
      // light coming in from around the box
      const rim = (x, z, i2) => { for (let y = 0; y < SY; y++) { const i = x + SX * (z + SZ * y), v = (light[i + i2] >> shift & 15) - LEAK[data[i]]; if (!OP[data[i]] && v > (light[i] >> shift & 15)) put(i, v); } };
      for (let z = z0; z <= z1; z++) { if (x0 > 0) rim(x0, z, -1); if (x1 < SX - 1) rim(x1, z, 1); } for (let x = x0; x <= x1; x++) { if (z0 > 0) rim(x, z0, -SX); if (z1 < SZ - 1) rim(x, z1, SX); }
      while (h !== t) { const i = Q[h++ & QM], v = light[i] >> shift & 15; if (v < 2) continue; const x = i % SX, y = Math.floor(i / L), z = Math.floor(i / SX) % SZ;
        const go = j => { const b = data[j]; if (OP[b]) return; const n = v - LEAK[b]; if (n > (light[j] >> shift & 15)) put(j, n); }; if (x > x0) go(i - 1); if (x < x1) go(i + 1); if (z > z0) go(i - SX); if (z < z1) go(i + SX); if (y > 0) go(i - L); if (y < SY - 1) go(i + L); }
    };
    flood(4); flood(0);
    if (mark) { let k = 0; const c = new Set(); for (let y = 0; y < SY; y++) for (let z = z0; z <= z1; z++) { const i = x0 + SX * (z + SZ * y); for (let q = 0; q < w; q++, k++) if (old[k] !== light[i + q]) c.add((x0 + q >> 4) + this.NX * (z >> 4)); } for (const i of c) this.dirty[i] = 1; }
  }
  mark(x, z) { for (const [a, b] of [[x, z], [x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1], [x - 1, z - 1], [x + 1, z + 1], [x - 1, z + 1], [x + 1, z - 1]]) if (a >= 0 && b >= 0 && a < this.SX && b < this.SZ) this.dirty[(a >> 4) + this.NX * (b >> 4)] = 1; }
  edit(x, y, z, id) { this.set(x, y, z, id); this.mark(x, z); this.relight(x - 15, z - 15, x + 15, z + 15, true); }
  ground(x, z, from = this.SY - 1) { x = Math.floor(x); z = Math.floor(z); for (let y = Math.min(from, this.SY - 1); y >= 0; y--) if (this.solid(x, y, z)) return y; return -1; }
  ray(o, d, maxD, pred) {   // step from block to block along a line
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z), I = Infinity, ax = sx ? Math.abs(1 / d.x) : I, ay = sy ? Math.abs(1 / d.y) : I, az = sz ? Math.abs(1 / d.z) : I;
    let tx = sx > 0 ? (x + 1 - o.x) * ax : sx < 0 ? (o.x - x) * ax : I, ty = sy > 0 ? (y + 1 - o.y) * ay : sy < 0 ? (o.y - y) * ay : I, tz = sz > 0 ? (z + 1 - o.z) * az : sz < 0 ? (o.z - z) * az : I, nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 400 && t <= maxD; i++) { const id = this.get(x, y, z); if (id && pred(id)) return { x, y, z, nx, ny, nz, t, id }; if (tx < ty && tx < tz) { x += sx; t = tx; tx += ax; nx = -sx; ny = nz = 0; } else if (ty < tz) { y += sy; t = ty; ty += ay; ny = -sy; nx = nz = 0; } else { z += sz; t = tz; tz += az; nz = -sz; nx = ny = 0; } }
    return null;
  }
  pack() { const a = this.data, out = []; let p = a[0], n = 1; for (let i = 1; i < a.length; i++) { if (a[i] === p && n < 65535) n++; else { out.push(n & 255, n >> 8, p); p = a[i]; n = 1; } } out.push(n & 255, n >> 8, p); return new Uint8Array(out); }
  unpack(u) { let k = 0; for (let i = 0; i < u.length; i += 3) { const n = u[i] | u[i + 1] << 8; this.data.fill(u[i + 2], k, k + n); k += n; } return k === this.data.length; }
}

/* ---- triangles. Each corner of each face carries its light, how boxed in it is, and which edges of the face are open (those get rounded). */
class Buf { constructor() { this.n = 0; this.cap = 4096; this.p = new Float32Array(this.cap * 3); this.a = new Uint8Array(this.cap * 16); } room(k) { if (this.n + k <= this.cap) return; this.cap *= 2; const p = new Float32Array(this.cap * 3), a = new Uint8Array(this.cap * 16); p.set(this.p); a.set(this.a); this.p = p; this.a = a; } reset() { this.n = 0; }
  put(x, y, z, nx, ny, nz, layer, u, v, flag, sky, blk, ao, rnd, e0, e1, e2, e3) { const n = this.n++, k = n * 3, a = this.a, j = n * 16; this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; a[j] = nx & 255; a[j + 1] = ny & 255; a[j + 2] = nz & 255; a[j + 3] = 0; a[j + 4] = layer; a[j + 5] = u; a[j + 6] = v; a[j + 7] = flag; a[j + 8] = sky; a[j + 9] = blk; a[j + 10] = ao; a[j + 11] = rnd; a[j + 12] = e0; a[j + 13] = e1; a[j + 14] = e2; a[j + 15] = e3; } }
const BS = new Buf(), BC = new Buf(), BW = new Buf();
// for each face: way out, the way u runs, the way v runs (v goes down the picture)
const F = [[1, 0, 0, 0, 0, 1, 0, -1, 0, 1], [-1, 0, 0, 0, 0, 1, 0, -1, 0, 1], [0, 1, 0, 1, 0, 0, 0, 0, 1, 0], [0, -1, 0, 1, 0, 0, 0, 0, 1, 2], [0, 0, 1, 1, 0, 0, 0, -1, 0, 1], [0, 0, -1, 1, 0, 0, 0, -1, 0, 1]];
const wind = F.map(f => { const c = [f[4] * f[8] - f[5] * f[7], f[5] * f[6] - f[3] * f[8], f[3] * f[7] - f[4] * f[6]]; return c[0] * f[0] + c[1] * f[1] + c[2] * f[2] > 0; });
const CU = [0, 1, 1, 0], CV = [0, 0, 1, 1], AOV = [70, 135, 200, 255];
export function meshChunk(W, cx, cz) {
  BS.reset(); BC.reset(); BW.reset(); const { SX, SY, SZ, data, light } = W, x0 = cx * CH, z0 = cz * CH, L = SX * SZ; const G = (x, y, z) => W.get(x, y, z), LT = (x, y, z) => x < 0 || z < 0 || x >= SX || z >= SZ || y >= SY ? 0xf0 : y < 0 ? 0 : light[x + SX * (z + SZ * y)];
  const ao = [0, 0, 0, 0], ls = [0, 0, 0, 0], lb = [0, 0, 0, 0], e = [0, 0, 0, 0];
  for (let y = 0; y < SY; y++) for (let z = z0; z < z0 + CH; z++) for (let x = x0; x < x0 + CH; x++) {
    const i = x + SX * (z + SZ * y), id = data[i]; if (!id) continue; const inner = x > 0 && z > 0 && y > 0 && x < SX - 1 && z < SZ - 1 && y < SY - 1;
    if (inner && OP[id] && OP[data[i - 1]] && OP[data[i + 1]] && OP[data[i - SX]] && OP[data[i + SX]] && OP[data[i - L]] && OP[data[i + L]]) continue;
    const d = D[id], rnd = Math.floor(hash(x, y, z, 77) * 255), em = Math.round(d.emit * 80);
    if (d.plant) { const l = light[i], s = (l >> 4) * 17, b = (l & 15) * 17, jx = (hash(x, 1, z, 5) - .5) * .3, jz = (hash(x, 2, z, 5) - .5) * .3, hh = d.still ? 1 : .75 + hash(x, 3, z, 5) * .45, wd = d.still ? .5 : .62, t0 = hash(x, 4, z, 5) * 1.5; BC.room(24);
      for (let k = 0; k < (d.still ? 2 : 3); k++) { const a = t0 + k * Math.PI / (d.still ? 2 : 3), ca = Math.cos(a) * wd, sa = Math.sin(a) * wd, f = d.still ? 100 + em : 1; for (let c = 0; c < 4; c++) { const u = CU[c], v = CV[c]; BC.put(x + .5 + jx + (u * 2 - 1) * ca, y + (1 - v) * hh, z + .5 + jz + (u * 2 - 1) * sa, 0, 127, 0, d.t[1], u * 255, v * 255, v ? (d.still ? f : 0) : f, s, b, v ? 150 : 255, rnd, 0, 0, 0, 0); } }
      continue; }
    if (id === B.WATER) { const up = G(x, y + 1, z); if (up === B.WATER) { for (let f = 0; f < 6; f++) { if (f === 2 || f === 3) continue; const q = F[f], nb = G(x + q[0], y, z + q[2]); if (nb !== 0) continue; if (x + q[0] < 0 || z + q[2] < 0 || x + q[0] >= SX || z + q[2] >= SZ) continue; side(BW, x, y, z, q, wind[f], 1); } continue; }
      BW.room(4); let dep = 0; while (dep < 8 && G(x, y - dep, z) === B.WATER) dep++; const sk = (light[i] >> 4) * 17; for (let c = 0; c < 4; c++) { const px = x + CU[c], pz = z + CV[3 - c]; let sh = 0, dd = 0, n = 0; for (let a = -1; a < 1; a++) for (let b = -1; b < 1; b++) { const g = G(px + a, y, pz + b); if (g && g !== B.WATER && !D[g].plant) sh++; else { n++; let q = 0; while (q < 8 && G(px + a, y - q, pz + b) === B.WATER) q++; dd += px + a < 0 || pz + b < 0 || px + a >= SX || pz + b >= SZ ? 7 : q; } } BW.put(px, y + .86, pz, 0, 127, 0, 0, 0, 0, 0, sk, Math.min(255, dd / Math.max(1, n) * 32), sh ? 255 : 0, 0, 0, 0, 0, 0); } continue; }
    const leaf = d.leaf;
    for (let f = 0; f < 6; f++) {
      const q = F[f], ax = x + q[0], ay = y + q[1], az = z + q[2], nb = inner ? data[i + q[0] + q[1] * L + q[2] * SX] : G(ax, ay, az); if (OP[nb]) continue; if (nb === id && !leaf && (d.cut || d.liquid)) continue; if (leaf && D[nb].leaf && (f & 1)) continue;
      if (d.lava && f !== 2 && nb !== 0) continue; if (ay < 0 && W.floor >= 0) continue; if (W.floor >= 0 && (ax < 0 || az < 0 || ax >= SX || az >= SZ)) continue;
      const l0 = LT(ax, ay, az), tile = d.t[q[9]];
      // the 8 cells around this one, in the layer the face looks into
      const O = [], S = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = ax + q[3] * a + q[6] * b, Y = ay + q[4] * a + q[7] * b, Z = az + q[5] * a + q[8] * b; const o = a || b ? OP[G(X, Y, Z)] : 0; O.push(o); S.push(o ? -1 : LT(X, Y, Z)); }
      for (let c = 0; c < 4; c++) { const a = CU[c] ? 1 : -1, b = CV[c] ? 1 : -1, ia = 4 + a, ib = 4 + b * 3, ic = 4 + a + b * 3, s1 = O[ia], s2 = O[ib], co = O[ic]; ao[c] = s1 && s2 ? 0 : 3 - s1 - s2 - co; let s = l0 >> 4, k = l0 & 15, n = 1; for (const j of s1 && s2 ? [ia, ib] : [ia, ib, ic]) if (S[j] >= 0) { s += S[j] >> 4; k += S[j] & 15; n++; } ls[c] = Math.round(s / n * 17); lb[c] = Math.round(k / n * 17); }
      // an edge is open when nothing sits beside the block there, nor in front of that spot
      const op = (a, b, j) => O[j] || OP[G(x + q[3] * a + q[6] * b, y + q[4] * a + q[7] * b, z + q[5] * a + q[8] * b)] ? 0 : 255; if (d.liquid || d.cut) e[0] = e[1] = e[2] = e[3] = 0; else { e[0] = op(-1, 0, 3); e[1] = op(1, 0, 5); e[2] = op(0, -1, 1); e[3] = op(0, 1, 7); }
      const T2 = d.cut ? BC : BS, flip = ao[0] + ao[2] < ao[1] + ao[3] ? 1 : 0, low = d.lava && G(x, y + 1, z) !== B.LAVA ? .1 : 0, fl = leaf ? 2 : 100 + em; T2.room(4);
      for (let k = 0; k < 4; k++) { const c = wind[f] ? (k + flip) & 3 : (3 - k + flip) & 3, u = CU[c], v = CV[c]; const px = x + (q[0] > 0 ? 1 : 0) + q[3] * u, pz = z + (q[2] > 0 ? 1 : 0) + q[5] * u + q[8] * v; let py = y + (q[1] > 0 ? 1 : 0) + (q[7] ? 1 - v : 0); if (low && py > y + .5) py -= low; T2.put(px, py, pz, q[0] * 127, q[1] * 127, q[2] * 127, tile, u * 255, v * 255, fl, ls[c], lb[c], AOV[ao[c]], rnd, e[0], e[1], e[2], e[3]); }
    }
    if (leaf) {   // loose sprays of leaves that break up the square edge of a tree
      let open = 0; for (const q of F) if (!G(x + q[0], y + q[1], z + q[2])) open++; if (open) { const l = Math.max(LT(x, y + 1, z), LT(x + 1, y, z), LT(x - 1, y, z), LT(x, y, z + 1), LT(x, y, z - 1)), s = (l >> 4) * 17, b = (l & 15) * 17; BC.room(8); const t0 = hash(x, y, z, 3) * 3, r = .86; for (let k = 0; k < 2; k++) { const a = t0 + k * 1.57, ca = Math.cos(a) * r, sa = Math.sin(a) * r, tl = (hash(x, y, z, 8 + k) - .5) * .8; for (let c = 0; c < 4; c++) { const u = CU[c] * 2 - 1, v = CV[c] * 2 - 1; BC.put(x + .5 + u * ca + v * tl * sa, y + .5 - v * r * .9, z + .5 + u * sa - v * tl * ca, 0, 110, 60, d.t[0], CU[c] * 255, CV[c] * 255, 3, s, b, v > 0 ? 170 : 240, rnd, 0, 0, 0, 0); } } }
    }
  }
  function side(T2, x, y, z, q, w, k) { T2.room(4); for (let j = 0; j < 4; j++) { const c = w ? j : 3 - j; T2.put(x + (q[0] > 0 ? 1 : 0) + q[3] * CU[c], y + 1 - CV[c], z + (q[2] > 0 ? 1 : 0) + q[5] * CU[c], q[0] * 127, 0, q[2] * 127, 0, 0, 0, k, 255, 128, 0, 0, 0, 0, 0, 0); } }
  return [BS, BC, BW].map(b => b.n ? { n: b.n, p: b.p.slice(0, b.n * 3), a: b.a.slice(0, b.n * 16) } : null);
}
