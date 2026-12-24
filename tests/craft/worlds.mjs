// ChanceCraft: checks every world without a browser. Run: node tests/craft/worlds.mjs
import { readFileSync, existsSync } from 'fs';
import { World, D, B, PLACEABLE } from '../../craft/world.js';
import { LV, BOATS, EXPLORE, generate, buildWorld, exploreWorld, OLD } from '../../craft/levels.js';
import { TABLE } from '../../craft/words.js';
let fails = 0; const ok = (n, v, d = '') => { console.log((v ? '  ok   ' : '  FAIL ') + n, d); if (!v) fails++; };
for (let L = 1; L <= 20; L++) { const l = generate(L), W = l.W, c = LV[L], free = (x, y, z) => !W.solid(x, y, z), s = l.start;
  const stand = free(Math.floor(s.x), Math.floor(s.y), Math.floor(s.z)) && free(Math.floor(s.x), Math.floor(s.y) + 1, Math.floor(s.z)) && !free(Math.floor(s.x), Math.floor(s.y) - 1, Math.floor(s.z));
  const parts = c.boss ? l.parts.length === 0 : l.parts.length === c.spots.length, open = l.chests.every(q => W.get(q.x, q.y, q.z) === B.CHEST && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => free(q.x + a, q.y, q.z + b)));
  const float = l.space || D[W.get(Math.floor(l.boat.x), W.SEA - 1, Math.floor(l.boat.z))].liquid; ok('level ' + L + ' ' + c.name, stand && parts && open && l.chests.length === 3 && float, `${l.parts.length} parts, ${l.chests.length} chests`); }
for (const seed of [4, 11, 777]) { const l = exploreWorld(seed); ok('explore world ' + seed, l.places.length >= 20 && l.chests.length >= 30, `${l.places.length} places, ${l.chests.length} chests`); const a = l.W.pack(), W2 = new World(l.W.SX, l.W.SY, l.W.SZ, l.W.SEA); ok('saves and loads the same', W2.unpack(a) && W2.pack().length === a.length, a.length + ' bytes'); }
const old = new Uint8Array(OLD.SX * OLD.SY * OLD.SZ); old[40 + 80 * (40 + 80 * 20)] = B.BRICK; ok('a Build World from the first version is carried over', buildWorld(old).W.get(80, 28, 80) === B.BRICK);
const keys = new Set(TABLE.map(r => r[0])), need = [...LV, EXPLORE].flatMap(l => [l.name.replace('BOSS: ', ''), l.tip]).concat(BOATS.map(b => b[0]), PLACEABLE.map(i => D[i].n)), ui = readFileSync(new URL('../../chancecraft.html', import.meta.url), 'utf8'); for (const m of ui.matchAll(/data-[tl]="([^"]+)"/g)) need.push(m[1]); for (const f of ['ui.js', 'game.js']) for (const m of readFileSync(new URL('../../craft/' + f, import.meta.url), 'utf8').matchAll(/T\('((?:[^'\\]|\\.)*)'/g)) need.push(m[1]);
const miss = need.filter(k => k && !keys.has(k)); ok('every word has 6 translations', !miss.length && TABLE.every(r => r.length === 7 && r.every(Boolean)), miss.join(' | ')); ok('no long dashes in the words', !/[\u2014\u2013]/.test(JSON.stringify(TABLE)));
const sw = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'), lost = [...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]).filter(f => !existsSync(new URL('../../' + f, import.meta.url))); ok('every offline file exists', !lost.length, lost.join(' '));
console.log(fails ? fails + ' FAILED' : 'all good'); process.exit(fails ? 1 : 0);
