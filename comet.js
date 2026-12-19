/* ================================================================
   LITTLE COMET: WAKE THE WORLDS

   A little comet is flung with a slingshot pull and flies through real
   gravity (each world pulls on it by mass over distance squared). Fly
   close to a sleeping world and it wakes up: its colors come back, it
   glows, and it adds its note to the song of that solar system. Wake
   every world to finish the level. Twelve levels go out from Mercury to
   Pluto, then to a pair of dancing stars and a black hole, each with a
   true fact. The comet's tail points away from the Sun, like a real
   comet's.

   Pull back on the comet (anywhere on the screen works) and let go.
   The dotted line shows where it will go. Progress is saved in this
   browser only (localStorage).
   ================================================================ */
import * as THREE from './three.module.min.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
if (!renderer) { $('msg').textContent = 'Little Comet needs a browser with 3D graphics (WebGL). Try Safari or Chrome.'; $('msg').classList.remove('hide'); throw new Error('no webgl'); }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

/* ----------------------------- save ----------------------------- */
const KEY = 'arcade.comet.v1';
const S = Object.assign({ album: {}, daily: {}, cstars: 0, sky: null, stars: {}, dust: 0, sound: true, last: 0, tail: 'ice', spark: 'none', owned: ['ice', 'none'], helper: true, metPip: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/* ----------------------------- the levels -----------------------------
   x runs left to right, z runs top (negative) to bottom (positive).
   mu is how hard a world pulls (its mass times the gravity constant).
   orbit: { around: index of the body it circles (or a point [x, z]), R, T (seconds per lap, negative goes backward), phase } */
const LEVELS = [
  { name: 'Mercury', icon: '☿️', par: 1, sun: [-30, -10], start: [-13, 8],
    fact: 'Mercury is the planet closest to the Sun. A year there lasts only 88 days.',
    bodies: [{ name: 'Mercury', x: 2, z: -2, r: 1.2, mu: 55, look: 'rock', color: 0xb9a99a }],
    dust: [[-8, 4], [-4, 1], [0, -1], [5, 1], [8, 3]] },
  { name: 'Mercury and Venus', icon: '♀️', par: 1, sun: [-30, -6], start: [-14, 8],
    fact: 'Venus is the hottest planet. Its thick clouds trap the heat, so it is even hotter than Mercury.',
    bodies: [{ name: 'Mercury', x: -4, z: -3, r: 1.0, mu: 45, look: 'rock', color: 0xb9a99a }, { name: 'Venus', x: 7, z: 2, r: 1.6, mu: 100, look: 'cloud', color: 0xf0d08a }],
    dust: [[-9, 3], [-1, -5], [3, -3], [10, -1], [11, 5]] },
  { name: 'Earth and the Moon', icon: '🌍', par: 1, sun: [-32, 0], start: [-14, 9],
    fact: 'Earth is the only planet we know of with life on it. The Moon goes around Earth about once a month.',
    bodies: [{ name: 'Earth', x: 3, z: -1, r: 1.7, mu: 130, look: 'earth', color: 0x3f8ad8 }, { name: 'Moon', r: 0.6, mu: 10, look: 'rock', color: 0xd8d4cc, orbit: { around: 0, R: 5.5, T: 10, phase: 2.2 } }],
    dust: [[-8, 5], [-3, 2], [8, -6], [10, 2]] },
  { name: 'Mars', icon: '🔴', par: 2, sun: [-32, 6], start: [-14, 9],
    fact: 'Mars looks red because its dust has rust in it. It has 2 tiny moons, Phobos and Deimos.',
    bodies: [{ name: 'Mars', x: 1, z: -1, r: 1.3, mu: 80, look: 'mars', color: 0xd0623a }, { name: 'Phobos', r: 0.38, mu: 4, look: 'rock', color: 0x9a8a7a, orbit: { around: 0, R: 3.8, T: 5, phase: 0 } }, { name: 'Deimos', r: 0.32, mu: 3, look: 'rock', color: 0xb0a090, orbit: { around: 0, R: 7, T: 12, phase: 3 } }],
    dust: [[-6, 6], [-4, -6], [6, -7], [9, 3], [3, 7]] },
  { name: 'The Asteroid Belt', icon: '🪨', par: 2, sun: [-34, -14], start: [-15, 9], belt: { z: 0.5, gaps: [[-10, -6], [-0.5, 9]] },
    fact: 'The asteroid belt is between Mars and Jupiter. Ceres is the biggest thing in it, a little round dwarf planet.',
    bodies: [{ name: 'Ceres', x: 14, z: -4, r: 0.9, mu: 28, look: 'rock', color: 0xaaa69c }, { name: 'Vesta', x: -4, z: -7, r: 0.6, mu: 16, look: 'rock', color: 0xc8b89c }, { name: 'Pallas', x: 7, z: 6.5, r: 0.55, mu: 14, look: 'rock', color: 0x9c9890 }],
    dust: [[-7, 0.5], [4, 0.5], [0, -5], [12, -2], [-6, 6]] },
  { name: 'Jupiter', icon: '🟠', par: 3, sun: [-36, 0], start: [-15, 10],
    fact: 'Jupiter is the biggest planet. More than 1,000 Earths could fit inside it.',
    bodies: [{ name: 'Jupiter', x: 1, z: -1, r: 2.8, mu: 330, look: 'jupiter', color: 0xd8a878 }, { name: 'Io', r: 0.45, mu: 6, look: 'io', color: 0xe8d060, orbit: { around: 0, R: 5, T: 6, phase: 0.5 } }, { name: 'Europa', r: 0.42, mu: 5, look: 'ice', color: 0xe8e0d0, orbit: { around: 0, R: 7, T: 9, phase: 2.5 } }, { name: 'Ganymede', r: 0.6, mu: 9, look: 'rock', color: 0xa89a88, orbit: { around: 0, R: 9.5, T: 14, phase: 4 } }, { name: 'Callisto', r: 0.55, mu: 8, look: 'rock', color: 0x7a6e62, orbit: { around: 0, R: 12, T: 20, phase: 1.2 } }],
    dust: [[-10, 6], [-6, -8], [8, -9], [11, 6], [-1, 9]] },
  { name: 'Saturn', icon: '🪐', par: 2, sun: [-36, -8], start: [-15, 10],
    fact: 'Saturn\'s rings are made of chunks of ice and rock. Its biggest moon, Titan, has lakes, but they are not water.',
    bodies: [{ name: 'Saturn', x: 2, z: -1, r: 2.4, mu: 260, look: 'saturn', color: 0xe8cc90, rings: [3.2, 5.2] }, { name: 'Enceladus', r: 0.35, mu: 4, look: 'ice', color: 0xf4f8ff, orbit: { around: 0, R: 6.2, T: 7, phase: 1 } }, { name: 'Titan', r: 0.8, mu: 16, look: 'cloud', color: 0xe0a050, orbit: { around: 0, R: 10, T: 15, phase: 3.6 } }],
    dust: [[-9, 5], [-4, -7], [9, -6], [12, 5], [4, 9]] },
  { name: 'Uranus', icon: '🔵', par: 2, sun: [-36, 4], start: [-15, 9],
    fact: 'Uranus spins tipped over on its side, so it rolls around the Sun like a ball.',
    bodies: [{ name: 'Uranus', x: 2, z: -1, r: 2.0, mu: 190, look: 'ice', color: 0x8fe0e8, rings: [2.7, 3.2], ringTilt: 1.45 }, { name: 'Miranda', r: 0.35, mu: 4, look: 'rock', color: 0xb8b0a8, orbit: { around: 0, R: 4.6, T: 6, phase: 2 } }, { name: 'Titania', r: 0.55, mu: 8, look: 'rock', color: 0xa8a098, orbit: { around: 0, R: 8.5, T: 13, phase: 5 } }],
    dust: [[-8, 2], [-3, -6], [8, -7], [10, 5], [1, 8]] },
  { name: 'Neptune', icon: '💙', par: 1, sun: [-38, 0], start: [-15, 9],
    fact: 'Neptune has the fastest winds of any planet. Its big moon Triton goes around it backward.',
    bodies: [{ name: 'Neptune', x: 2, z: -1, r: 2.0, mu: 200, look: 'neptune', color: 0x3a6ae8 }, { name: 'Triton', r: 0.6, mu: 9, look: 'ice', color: 0xe8d8d0, orbit: { around: 0, R: 6.5, T: -11, phase: 1 } }],
    dust: [[-9, 4], [-5, -4], [7, -7], [9, 4]] },
  { name: 'Pluto and Charon', icon: '🤍', par: 1, sun: [-40, -4], start: [-15, 9],
    fact: 'Pluto and its moon Charon are so close in size that they circle around a point between them, like partners dancing.',
    bodies: [{ name: 'Pluto', r: 0.9, mu: 40, look: 'pluto', color: 0xe8d0b0, orbit: { around: [2, -1], R: 1.6, T: 9, phase: 0 } }, { name: 'Charon', r: 0.6, mu: 22, look: 'rock', color: 0xa8a0a0, orbit: { around: [2, -1], R: 3.0, T: 9, phase: Math.PI } }],
    dust: [[-8, 5], [-3, 1], [7, -6], [9, 3]] },
  { name: 'Dancing Stars', icon: '✨', par: 2, sun: [0, 0], start: [-15, 10], noSun: true,
    fact: 'Many stars have a partner star. The two stars circle each other, and some have planets going around both.',
    bodies: [{ name: 'Gold Star', r: 1.3, mu: 170, look: 'star', color: 0xffd060, star: true, orbit: { around: [0, -1], R: 3, T: 9, phase: 0 } }, { name: 'Red Star', r: 1.0, mu: 110, look: 'star', color: 0xff6a4a, star: true, orbit: { around: [0, -1], R: 4.2, T: 9, phase: Math.PI } },
      { name: 'Blue World', r: 0.8, mu: 14, look: 'ice', color: 0x5ab0ff, orbit: { around: [0, -1], R: 10, T: 26, phase: 1 } }, { name: 'Green World', r: 0.8, mu: 14, look: 'earth', color: 0x4ad08a, orbit: { around: [0, -1], R: 13, T: 38, phase: 4 } }],
    dust: [[-10, 5], [-7, -8], [7, -9], [11, 6]] },
  { name: 'The Black Hole', icon: '🕳️', par: 3, sun: [0, 0], start: [-15, 10], noSun: true,
    fact: 'A black hole\'s gravity is so strong that nothing can get out, not even light. Stay away from the middle!',
    bodies: [{ name: 'Black Hole', x: 1, z: -1, r: 0.9, mu: 380, look: 'hole', color: 0x000000, hole: true }, { name: 'Ember', r: 0.6, mu: 8, look: 'mars', color: 0xe07a4a, orbit: { around: 0, R: 6, T: 9, phase: 0 } }, { name: 'Frost', r: 0.6, mu: 8, look: 'ice', color: 0xbfe8ff, orbit: { around: 0, R: 9, T: 15, phase: 2.2 } }, { name: 'Moss', r: 0.7, mu: 10, look: 'earth', color: 0x6ad070, orbit: { around: 0, R: 12.5, T: 24, phase: 4.4 } }],
    dust: [[-9, 6], [-4, -9], [9, -8], [12, 4], [3, 10]] },
  // ---- real planets around other stars (all of these are real, found by astronomers) ----
  { name: 'Proxima Centauri', icon: '🔴', par: 2, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 2,
    fact: 'Proxima Centauri is the closest star to our Sun. It is a small red star, and its planet Proxima b goes around it in only 11 days.',
    bodies: [{ name: 'Proxima Centauri', x: 3, z: -1, r: 1.2, mu: 150, look: 'star', color: 0xff6a3a, star: true },
      { name: 'Proxima d', r: 0.4, mu: 4, look: 'rock', color: 0xc89a80, orbit: { around: 0, R: 3.6, T: 6, phase: 1.5 } },
      { name: 'Proxima b', r: 0.6, mu: 9, look: 'mars', color: 0xd88a60, orbit: { around: 0, R: 6.5, T: 13, phase: 3.6 } }],
    dust: [[-8, 5], [-3, 0], [9, -8], [10, 5]] },
  { name: 'TRAPPIST-1', icon: '7️⃣', par: 3, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 2,
    fact: 'TRAPPIST-1 is a small red star with 7 planets about the size of Earth. All 7 are closer to their star than Mercury is to our Sun.',
    bodies: [{ name: 'TRAPPIST-1', x: 2, z: -1, r: 1.0, mu: 130, look: 'star', color: 0xff5a3a, star: true },
      { name: 'b', say: 'TRAPPIST-1 b', r: 0.42, mu: 4, look: 'rock', color: 0xd0a080, orbit: { around: 0, R: 2.7, T: 4, phase: 0 } },
      { name: 'c', say: 'TRAPPIST-1 c', r: 0.42, mu: 4, look: 'rock', color: 0xc0a890, orbit: { around: 0, R: 3.8, T: 6.4, phase: 2.2 } },
      { name: 'd', say: 'TRAPPIST-1 d', r: 0.36, mu: 3, look: 'cloud', color: 0xd8c0a0, orbit: { around: 0, R: 5.0, T: 10.7, phase: 4.4 } },
      { name: 'e', say: 'TRAPPIST-1 e', r: 0.4, mu: 4, look: 'earth', color: 0x4a90c8, orbit: { around: 0, R: 6.3, T: 16, phase: 1.1 } },
      { name: 'f', say: 'TRAPPIST-1 f', r: 0.44, mu: 4, look: 'ice', color: 0xa8d0e8, orbit: { around: 0, R: 7.7, T: 24, phase: 3.3 } },
      { name: 'g', say: 'TRAPPIST-1 g', r: 0.46, mu: 5, look: 'ice', color: 0xc8e0f0, orbit: { around: 0, R: 9.2, T: 33, phase: 5.5 } },
      { name: 'h', say: 'TRAPPIST-1 h', r: 0.34, mu: 3, look: 'ice', color: 0xe0e8f0, orbit: { around: 0, R: 11, T: 50, phase: 0.6 } }],
    dust: [[-9, 6], [-6, -8], [12, -8], [13, 6], [2, 11]] },
  { name: 'Kepler-16', icon: '🌅', par: 1, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 2,
    fact: 'Kepler-16b goes around two stars at once. From there you would see two suns in the sky, and two sunsets every day!',
    bodies: [{ name: 'Kepler-16 A', r: 1.2, mu: 130, look: 'star', color: 0xffa040, star: true, orbit: { around: [1, -1], R: 1.2, T: 8, phase: 0 } },
      { name: 'Kepler-16 B', r: 0.7, mu: 40, look: 'star', color: 0xff5a3a, star: true, orbit: { around: [1, -1], R: 3.9, T: 8, phase: Math.PI } },
      { name: 'Kepler-16b', r: 0.9, mu: 14, look: 'saturn', color: 0xc8b890, orbit: { around: [1, -1], R: 9.5, T: 36, phase: 2.4 } }],
    dust: [[-9, 5], [-4, -6], [8, -9], [11, 6], [1, 9]] },
  { name: '51 Pegasi', icon: '🔥', par: 1, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 2,
    fact: '51 Pegasi b was the first planet ever found going around a star like our Sun. It is a giant planet so close to its star that a year there lasts only about 4 days.',
    bodies: [{ name: '51 Pegasi', x: 2, z: -1, r: 1.5, mu: 190, look: 'star', color: 0xffe08a, star: true },
      { name: '51 Pegasi b', r: 1.0, mu: 20, look: 'jupiter', color: 0xd08a60, orbit: { around: 0, R: 4.6, T: 5, phase: 2.6 } }],
    dust: [[-8, 6], [-4, 0], [-2, -7], [10, -7], [9, 6]] },
  { name: 'HR 8799', icon: '📸', par: 3, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 2,
    fact: 'HR 8799 has four giant planets. Astronomers took real pictures of them and watched them move around their star over many years.',
    bodies: [{ name: 'HR 8799', x: 2, z: -1, r: 1.5, mu: 210, look: 'star', color: 0xdfe8ff, star: true },
      { name: 'e', say: 'HR 8799 e', r: 0.8, mu: 14, look: 'jupiter', color: 0xc87a5a, orbit: { around: 0, R: 4.2, T: 8, phase: 0.4 } },
      { name: 'd', say: 'HR 8799 d', r: 0.85, mu: 15, look: 'cloud', color: 0xd89a6a, orbit: { around: 0, R: 6.6, T: 14, phase: 2.5 } },
      { name: 'c', say: 'HR 8799 c', r: 0.85, mu: 15, look: 'jupiter', color: 0xb86a50, orbit: { around: 0, R: 9, T: 24, phase: 4.6 } },
      { name: 'b', say: 'HR 8799 b', r: 0.8, mu: 13, look: 'cloud', color: 0xe0a070, orbit: { around: 0, R: 12, T: 40, phase: 1.3 } }],
    dust: [[-9, 6], [-5, -9], [12, -9], [14, 7], [-1, 10]] },
  { name: 'Kepler-90', icon: '🎱', par: 4, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 2,
    fact: 'Kepler-90 has 8 known planets, the same number as our solar system. Its two biggest planets are giants, like Jupiter and Saturn.',
    bodies: [{ name: 'Kepler-90', x: 2, z: -1, r: 1.4, mu: 170, look: 'star', color: 0xfff0b0, star: true },
      { name: 'b', say: 'Kepler-90 b', r: 0.34, mu: 3, look: 'rock', color: 0xb8a898, orbit: { around: 0, R: 2.9, T: 4, phase: 0.3 } },
      { name: 'c', say: 'Kepler-90 c', r: 0.34, mu: 3, look: 'rock', color: 0xa89888, orbit: { around: 0, R: 3.8, T: 5.5, phase: 2.1 } },
      { name: 'i', say: 'Kepler-90 i', r: 0.38, mu: 3, look: 'mars', color: 0xc8805a, orbit: { around: 0, R: 4.8, T: 7.5, phase: 4.0 } },
      { name: 'd', say: 'Kepler-90 d', r: 0.5, mu: 5, look: 'ice', color: 0x9ac8e0, orbit: { around: 0, R: 6.0, T: 10.5, phase: 5.6 } },
      { name: 'e', say: 'Kepler-90 e', r: 0.48, mu: 5, look: 'ice', color: 0x8ab8d8, orbit: { around: 0, R: 7.2, T: 14, phase: 1.2 } },
      { name: 'f', say: 'Kepler-90 f', r: 0.5, mu: 5, look: 'neptune', color: 0x6a9ae0, orbit: { around: 0, R: 8.5, T: 18, phase: 3.1 } },
      { name: 'g', say: 'Kepler-90 g', r: 0.85, mu: 14, look: 'saturn', color: 0xe0c890, orbit: { around: 0, R: 10.4, T: 26, phase: 4.9 } },
      { name: 'h', say: 'Kepler-90 h', r: 0.95, mu: 18, look: 'jupiter', color: 0xd8a878, orbit: { around: 0, R: 12.8, T: 38, phase: 0.9 } }],
    dust: [[-9, 7], [-7, -9], [14, -8], [15, 6], [2, 12]] },
  // ---- far, far away: a star nursery, a pulsar, the middle of our galaxy, and other galaxies ----
  { name: 'The Orion Nebula', icon: '🌸', par: 3, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 3,
    fact: 'The Orion Nebula is a giant cloud of gas and dust where new stars are being born. You can see it as a fuzzy spot in Orion\'s sword, with just your eyes!',
    clouds: [[-5, -5, 4.5, 0xff6ab0], [10, -6, 4, 0x4ad8d0], [10, 5, 4.2, 0xff8a6a], [-2, 5, 3.6, 0xb07aff]],
    bodies: [{ name: 'Trapezium', x: 1.6, z: -1.6, r: 0.42, mu: 40, look: 'star', color: 0xcfe0ff, star: true }, { name: ' ', x: 2.8, z: -1.2, r: 0.36, mu: 35, look: 'star', color: 0xdfe8ff, star: true },
      { name: ' ', x: 1.9, z: -0.2, r: 0.34, mu: 35, look: 'star', color: 0xffffff, star: true }, { name: ' ', x: 3.0, z: -0.5, r: 0.3, mu: 30, look: 'star', color: 0xcfe0ff, star: true },
      { name: 'Baby Star A', say: 'A baby star', x: -5, z: -5, r: 0.55, mu: 16, look: 'star', color: 0xffb0d0, baby: true },
      { name: 'Baby Star B', say: 'A baby star', x: 10, z: -6, r: 0.55, mu: 16, look: 'star', color: 0xa0fff0, baby: true },
      { name: 'Baby Star C', say: 'A baby star', x: 10, z: 5, r: 0.55, mu: 16, look: 'star', color: 0xffd0a0, baby: true },
      { name: 'Baby Star D', say: 'A baby star', x: -2, z: 5, r: 0.5, mu: 14, look: 'star', color: 0xd8c0ff, baby: true }],
    dust: [[-10, 1], [4, -8], [5, 8], [14, 0], [-8, 8]] },
  { name: 'A Pulsar', icon: '🔦', par: 2, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 3, beams: { around: 0, T: 5, len: 17 },
    fact: 'The very first planets ever found around another star go around a pulsar, a tiny, heavy star that spins very fast. Its beams sweep around like a lighthouse.',
    bodies: [{ name: 'Pulsar', x: 2, z: -1, r: 0.55, mu: 200, look: 'star', color: 0xbfe8ff, star: true },
      { name: 'b', say: 'PSR B1257+12 b', r: 0.35, mu: 3, look: 'rock', color: 0xa8a0b0, orbit: { around: 0, R: 4, T: 6, phase: 1 } },
      { name: 'c', say: 'PSR B1257+12 c', r: 0.55, mu: 7, look: 'rock', color: 0x9aa8c0, orbit: { around: 0, R: 7, T: 12, phase: 3.2 } },
      { name: 'd', say: 'PSR B1257+12 d', r: 0.55, mu: 7, look: 'ice', color: 0xb0c8e0, orbit: { around: 0, R: 10, T: 18, phase: 5.2 } }],
    dust: [[-9, 5], [-5, -7], [10, -9], [13, 5], [0, 10]] },
  { name: 'The Middle of the Milky Way', icon: '🌀', par: 3, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 3,
    fact: 'In the very middle of our Milky Way galaxy is a giant black hole called Sagittarius A*. A star named S2 zooms around it every 16 years.',
    bodies: [{ name: 'Sagittarius A*', x: 2, z: -1, r: 1.0, mu: 420, look: 'hole', color: 0x000000, hole: true },
      { name: 'S29', r: 0.42, mu: 6, look: 'star', color: 0xcfe0ff, baby: true, orbit: { around: 0, R: 3.8, T: 4.5, phase: 0.5 } },
      { name: 'S2', r: 0.5, mu: 8, look: 'star', color: 0xa8c8ff, baby: true, orbit: { around: 0, R: 5.6, T: 7.5, phase: 2.6 } },
      { name: 'S1', r: 0.5, mu: 8, look: 'star', color: 0xe0e8ff, baby: true, orbit: { around: 0, R: 8.2, T: -13, phase: 4.4 } },
      { name: 'S4', r: 0.55, mu: 9, look: 'star', color: 0xfff0d0, baby: true, orbit: { around: 0, R: 11, T: 21, phase: 1.4 } }],
    dust: [[-9, 6], [-5, -9], [10, -9], [14, 5], [3, 11]] },
  { name: 'Andromeda and Friends', icon: '🌌', par: 3, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 3,
    fact: 'The Andromeda Galaxy is the biggest galaxy near ours. In about 4 or 5 billion years, Andromeda and our Milky Way will come together and make one giant galaxy. (Galaxies are really much, much farther apart than this!)',
    bodies: [{ name: 'Milky Way', say: 'Our Milky Way', x: -3, z: -2, r: 1.5, mu: 150, look: 'galaxy', color: 0xaac8ff, galaxy: true },
      { name: 'Large Cloud', say: 'The Large Magellanic Cloud', r: 0.6, mu: 8, look: 'galaxy', color: 0xd0e0ff, galaxy: true, irregular: true, orbit: { around: 0, R: 3.8, T: 9, phase: 1 } },
      { name: 'Small Cloud', say: 'The Small Magellanic Cloud', r: 0.45, mu: 6, look: 'galaxy', color: 0xe0d8ff, galaxy: true, irregular: true, orbit: { around: 0, R: 5.6, T: 15, phase: 3.6 } },
      { name: 'Andromeda', say: 'The Andromeda Galaxy', x: 10, z: -4, r: 2.0, mu: 200, look: 'galaxy', color: 0xffd8b0, galaxy: true },
      { name: 'Triangulum', say: 'The Triangulum Galaxy', x: 9, z: 7, r: 1.0, mu: 50, look: 'galaxy', color: 0xb0e0ff, galaxy: true }],
    dust: [[-9, 6], [-8, -8], [3, -9], [16, 1], [2, 4]] },
  // ---- the grand finale: home again, the whole solar system at once ----
  { name: 'Our Whole Solar System', icon: '🎆', par: 4, sun: [0, 0], start: [-15, 10], noSun: true, chapter: 4, finale: true,
    fact: 'Our solar system has 8 planets going around the Sun. The 4 close ones are small and rocky, and the 4 far ones are giants. The far ones take much longer to go around.',
    bodies: [{ name: 'The Sun', x: 2, z: -1, r: 1.6, mu: 200, look: 'star', color: 0xfff0b0, star: true },
      { name: 'Mercury', r: 0.3, mu: 3, look: 'rock', color: 0xb9a99a, orbit: { around: 0, R: 3.0, T: 4, phase: 0.4 } },
      { name: 'Venus', r: 0.45, mu: 5, look: 'cloud', color: 0xf0d08a, orbit: { around: 0, R: 4.2, T: 6.5, phase: 2.2 } },
      { name: 'Earth', r: 0.47, mu: 5, look: 'earth', color: 0x3f8ad8, orbit: { around: 0, R: 5.4, T: 9, phase: 4.1 } },
      { name: 'Mars', r: 0.38, mu: 4, look: 'mars', color: 0xd0623a, orbit: { around: 0, R: 6.6, T: 13, phase: 5.6 } },
      { name: 'Jupiter', r: 1.1, mu: 40, look: 'jupiter', color: 0xd8a878, orbit: { around: 0, R: 8.4, T: 20, phase: 1.0 } },
      { name: 'Saturn', r: 0.95, mu: 32, look: 'saturn', color: 0xe8cc90, rings: [1.25, 1.95], orbit: { around: 0, R: 10.2, T: 28, phase: 3.0 } },
      { name: 'Uranus', r: 0.75, mu: 18, look: 'ice', color: 0x8fe0e8, orbit: { around: 0, R: 11.8, T: 38, phase: 4.8 } },
      { name: 'Neptune', r: 0.75, mu: 18, look: 'neptune', color: 0x3a6ae8, orbit: { around: 0, R: 13.2, T: 50, phase: 0.2 } }],
    dust: [[-9, 6], [-12, -4], [16, -8], [17, 6], [-4, 12]] }
];

// what Pip (a pretend star friend) says at the start of each level
const PIP_LINES = [
  'Pull back on the comet, then let go! Fly near Mercury to wake it up.',
  'Two sleepy planets! Wake one, then the other. Or both at once!',
  'The Moon goes around Earth. Can you wake them both in one flight?',
  'Mars has two tiny moons. Wake all three!',
  'Watch out for the rocks! Fly through the gaps.',
  'Jupiter is so big that it pulls really hard. Let it swing you around!',
  'Saturn has lots of moons. Wake Enceladus and Titan too!',
  'Uranus is tipped on its side. Wake it and its moons!',
  'Triton goes around Neptune backward. Catch them both!',
  'Pluto and Charon dance around each other. Fly close to them!',
  'Two stars! Their gravity can fling you far. Wake the two little worlds.',
  'Do not fall into the black hole! Fly around it to wake the worlds.',
  'Now we visit other stars! This red star is the closest one to our Sun.',
  'Seven planets around one little red star! Wake them all, a few at a time.',
  'This is a real planet with two suns! The two stars dance in the middle.',
  'This giant planet zooms around its star really fast. Time your launch!',
  'Astronomers took real pictures of these four giant planets!',
  'Eight planets, just like our solar system! This is the biggest one yet.',
  'This is where stars are born! The colored clouds slow you down. Wake the baby stars.',
  'A pulsar spins super fast. Fly through a beam and it will give you a zoom!',
  'The middle of our galaxy! Stars zoom around a giant black hole. Do not fall in!',
  'Whole galaxies! Each one has billions of stars. Wake them all up!',
  'Home again! Wake all 8 planets around our Sun to play the Great Song!'
];
LEVELS.forEach((lv, i) => { lv.pip = PIP_LINES[i]; });

/* ----------------------------- scene ----------------------------- */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070418);
const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 900);
scene.add(new THREE.AmbientLight(0x6a5aa8, 0.55));
const sunLight = new THREE.DirectionalLight(0xfff0d8, 2.6); scene.add(sunLight, sunLight.target);
const starLight = new THREE.PointLight(0xffffff, 0, 0, 0); scene.add(starLight);      // the light of a star in the middle of a level
const rimLight = new THREE.DirectionalLight(0x6ab0ff, 0.7); rimLight.position.set(10, 8, 20); scene.add(rimLight);
// the sky: a deep nebula, and thousands of stars
(function sky() {
  const neb = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 p;
      float h(vec3 q){ return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float n(vec3 q){ vec3 i = floor(q), f = fract(q); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y), mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){ vec3 q = p * 3.0; float a = n(q) * 0.5 + n(q * 2.1) * 0.25 + n(q * 4.3) * 0.125;
        vec3 c = mix(vec3(0.02, 0.01, 0.07), vec3(0.22, 0.07, 0.32), smoothstep(0.35, 0.8, a));
        c += vec3(0.04, 0.16, 0.26) * smoothstep(0.55, 0.9, n(q * 1.3 + 7.0));
        gl_FragColor = vec4(c, 1.0); }`
  }));
  scene.add(neb);
  const N = 4000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(150, 380));
    pos.set([v.x, v.y, v.z], i * 3); c.setHSL(rnd(0.55, 0.7), rnd(0, 0.5), rnd(0.55, 0.95)); col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, vertexColors: true, sizeAttenuation: true, transparent: true, depthWrite: false })));
})();
const glowTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const glow = (color, size, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op == null ? 1 : op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); return s; };
// the Sun, off to the side of most levels: it lights the worlds and pushes the comet's tail away
const sunGroup = new THREE.Group(); scene.add(sunGroup);
sunGroup.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfff2c0 })));
sunGroup.add(glow(0xffd070, 34, 0.9)); sunGroup.add(glow(0xff8a30, 60, 0.45));

/* ----------------------------- world looks ----------------------------- */
function surface(look, color) {
  const base = new THREE.Color(color);
  const hex = (c) => '#' + c.getHexString();
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = hex(base); g.fillRect(0, 0, w, h);
    const shade = (k) => hex(base.clone().multiplyScalar(k));
    if (look === 'jupiter' || look === 'saturn' || look === 'neptune') {
      for (let y = 0; y < h; y += 4) { g.fillStyle = shade(0.75 + 0.45 * Math.abs(Math.sin(y * 0.19) * Math.cos(y * 0.07))); g.fillRect(0, y, w, 4 + Math.random() * 3); }
      if (look === 'jupiter') { g.fillStyle = '#c0583a'; g.beginPath(); g.ellipse(w * 0.62, h * 0.64, 18, 9, 0, 0, 7); g.fill(); }
      if (look === 'neptune') { g.fillStyle = '#1a3aa0'; g.beginPath(); g.ellipse(w * 0.4, h * 0.45, 14, 7, 0, 0, 7); g.fill(); }
    } else if (look === 'earth') {
      g.fillStyle = shade(1); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 9; k++) { g.fillStyle = k % 3 ? '#4aa04a' : '#c8a868'; g.beginPath(); g.ellipse(rnd(0, w), rnd(20, h - 20), rnd(14, 40), rnd(10, 24), rnd(0, 3), 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9);
      for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(10, 30), rnd(2, 5), 0, 0, 7); g.fill(); }
    } else if (look === 'mars' || look === 'rock' || look === 'pluto' || look === 'io') {
      for (let k = 0; k < 40; k++) { const r = rnd(2, 10); g.fillStyle = shade(rnd(0.7, 1.15)); g.beginPath(); g.arc(rnd(0, w), rnd(0, h), r, 0, 7); g.fill(); g.strokeStyle = shade(0.6); g.lineWidth = 1; g.stroke(); }
      if (look === 'pluto') { g.fillStyle = '#fff4e8'; g.beginPath(); g.ellipse(w * 0.5, h * 0.6, 26, 18, 0, 0, 7); g.fill(); }
      if (look === 'io') for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? '#e07a2a' : '#5a3a1a'; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(2, 5), 0, 7); g.fill(); }
      if (look === 'mars') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, 6); }
    } else if (look === 'ice' || look === 'cloud') {
      for (let k = 0; k < 30; k++) { g.strokeStyle = shade(rnd(0.8, 1.2)); g.lineWidth = rnd(1, 4); g.beginPath(); const y = rnd(0, h); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rnd(-14, 14), w * 0.6, y + rnd(-14, 14), w, y + rnd(-6, 6)); g.stroke(); }
    }
  });
}
const sleepCol = new THREE.Color(0x5c5c72), babyDim = new THREE.Color(0x4a3a50);
// a small, cloudy (irregular) galaxy, like the Magellanic Clouds
const cloudyTex = canvasTex(128, 128, (g) => { for (let k = 0; k < 60; k++) { const x = 64 + (Math.random() - 0.5) * 70, y = 64 + (Math.random() - 0.5) * 50, rr = 6 + Math.random() * 18, rg = g.createRadialGradient(x, y, 0, x, y, rr); rg.addColorStop(0, 'rgba(255,255,255,.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); } for (let k = 0; k < 300; k++) { g.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.8 + ')'; g.fillRect(64 + (Math.random() - 0.5) * 80, 64 + (Math.random() - 0.5) * 56, 1.5, 1.5); } });
// a spiral galaxy, seen from above: two arms of stars around a bright middle
const galaxyTex = canvasTex(256, 256, (g) => {
  const c = 128, rg = g.createRadialGradient(c, c, 0, c, c, 128); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.12, 'rgba(255,250,230,.8)'); rg.addColorStop(0.5, 'rgba(200,210,255,.18)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  for (let arm = 0; arm < 2; arm++) for (let k = 0; k < 900; k++) {
    const s = Math.random(), a = arm * Math.PI + s * 3.4 * Math.PI / 2 * 1.6, rr = 10 + s * 108, sp = 4 + s * 14;
    const x = c + Math.cos(a) * rr + (Math.random() - 0.5) * sp, y = c + Math.sin(a) * rr + (Math.random() - 0.5) * sp;
    g.fillStyle = 'rgba(255,255,255,' + (0.25 + Math.random() * 0.6) * (1 - s * 0.6) + ')'; g.fillRect(x, y, 1.6, 1.6);
  }
});

/* ----------------------------- bodies, comet, dust ----------------------------- */
let L = null, bodies = [], dusts = [], rocks = [], beamG = null;
const level = new THREE.Group(); scene.add(level);
function bodyPos(b, t, out) {
  if (!b.orbit) return out.set(b.x, 0, b.z);
  const o = b.orbit, c = Array.isArray(o.around) ? { x: o.around[0], z: o.around[1] } : bodyPos(bodies[o.around] || L.bodies[o.around], t, new THREE.Vector3());
  const a = o.phase + (t / o.T) * Math.PI * 2;
  return out.set(c.x + Math.cos(a) * o.R, 0, c.z + Math.sin(a) * o.R);
}
function buildLevel(i) {
  L = typeof i === 'object' ? i : i === MY ? mySkyLevel() : i === DAY ? dayL : LEVELS[i];
  while (level.children.length) level.remove(level.children[0]);
  bodies = L.bodies.map((d, k) => {
    const b = Object.assign({}, d, { i: k, awake: !!d.star, wake: d.star ? 1 : 0, g: new THREE.Group() });
    b.x = d.x || 0; b.z = d.z || 0;
    if (d.hole) {
      b.mesh = new THREE.Mesh(new THREE.SphereGeometry(d.r, 32, 24), new THREE.MeshBasicMaterial({ color: 0x000000 })); b.g.add(b.mesh);
      const disk = new THREE.Mesh(new THREE.RingGeometry(d.r * 1.3, d.r * 3.4, 64), new THREE.MeshBasicMaterial({ map: canvasTex(256, 16, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#fff6d0'); gr.addColorStop(0.3, '#ffa040'); gr.addColorStop(0.7, '#a02a60'); gr.addColorStop(1, 'rgba(60,0,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      disk.rotation.x = -Math.PI / 2 + 0.25; b.g.add(disk); b.disk = disk;
      disk.geometry.attributes.uv.array.forEach((v, j, arr) => { if (j % 2 === 0) { const vx = disk.geometry.attributes.position.array[(j / 2) * 3], vy = disk.geometry.attributes.position.array[(j / 2) * 3 + 1]; arr[j] = (Math.hypot(vx, vy) - d.r * 1.3) / (d.r * 2.1); } });
      b.g.add(glow(0x9a5aff, d.r * 6, 0.35));
    } else {
      const mat = d.star ? new THREE.MeshBasicMaterial({ color: d.color }) : d.baby ? new THREE.MeshBasicMaterial({ color: babyDim.clone() }) : d.galaxy ? null : new THREE.MeshStandardMaterial({ map: surface(d.look, d.color), roughness: 0.85, metalness: 0, color: sleepCol.clone(), emissive: new THREE.Color(d.color), emissiveIntensity: 0 });
      if (d.galaxy) { b.mesh = new THREE.Mesh(new THREE.CircleGeometry(d.r * 1.7, 48), new THREE.MeshBasicMaterial({ map: d.irregular ? cloudyTex : galaxyTex, color: sleepCol.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); b.mesh.rotation.x = -Math.PI / 2 + 0.35; }
      else { b.mesh = new THREE.Mesh(new THREE.SphereGeometry(d.r, 40, 28), mat); b.mesh.rotation.z = 0.3; }
      b.g.add(b.mesh);
      if (d.rings) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(d.rings[0], d.rings[1], 96), new THREE.MeshStandardMaterial({ map: canvasTex(256, 8, (g, w, h) => { for (let x = 0; x < w; x++) { g.fillStyle = 'rgba(230,210,170,' + (0.3 + 0.6 * Math.abs(Math.sin(x * 0.21) * Math.sin(x * 0.05))) + ')'; g.fillRect(x, 0, 1, h); } }), transparent: true, side: THREE.DoubleSide, color: sleepCol.clone(), roughness: 0.8 }));
        ring.geometry.attributes.uv.array.forEach((v, j, arr) => { if (j % 2 === 0) { const p = ring.geometry.attributes.position.array; const vx = p[(j / 2) * 3], vy = p[(j / 2) * 3 + 1]; arr[j] = (Math.hypot(vx, vy) - d.rings[0]) / (d.rings[1] - d.rings[0]); } });
        ring.rotation.x = -Math.PI / 2 + 0.35; if (d.ringTilt) ring.rotation.y = d.ringTilt; b.g.add(ring); b.ring = ring;
      }
      b.halo = glow(d.color, d.r * (d.star ? 7 : d.baby ? 8 : 4.2), d.star ? 0.8 : 0); b.g.add(b.halo);
      // the wake-up ring: a faint circle showing how close to fly
      if (!d.star) { const wr = new THREE.Mesh(new THREE.RingGeometry(wakeR(b) - 0.06, wakeR(b), 72), new THREE.MeshBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); wr.rotation.x = -Math.PI / 2; b.g.add(wr); b.wr = wr; }
    }
    b.label = nameSprite(d.name); b.label.position.set(0, 0, d.r + 0.75); b.g.add(b.label);
    if (!d.star && !d.hole) { b.zzz = [0, 1, 2].map(k => { const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, opacity: 0, depthWrite: false })); z.scale.setScalar(0.7 + k * 0.25); b.g.add(z); return z; }); }
    level.add(b.g);
    return b;
  });
  // the asteroid belt: lots of little rocks to dodge
  rocks = [];
  if (L.belt) {
    const rg = new THREE.DodecahedronGeometry(1, 0), rm = new THREE.MeshStandardMaterial({ color: 0x8a8278, roughness: 0.95, flatShading: true });
    let seed = 7; const sr = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };     // the same rocks every time
    for (let k = 0; k < 40; k++) {
      const x = -17 + (k / 39) * 34 + sr(-0.4, 0.4), z = L.belt.z + sr(-1.6, 1.6), r = sr(0.25, 0.55);
      if (L.belt.gaps.some(([a, b2]) => x > a && x < b2)) continue;              // gaps to fly through
      if (bodies.some(b => Math.hypot(b.x - x, b.z - z) < b.r + 2)) continue;
      const m = new THREE.Mesh(rg, rm); m.position.set(x, 0, z); m.scale.set(r, r * sr(0.7, 1.2), r); m.rotation.set(sr(0, 6), sr(0, 6), 0); level.add(m);
      rocks.push({ x, z, r, m, spin: rnd(-1, 1) });
    }
  }
  // the colored gas clouds of a nebula (they slow the comet a little)
  if (L.clouds) for (const [x, z, R, col] of L.clouds) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(R * 1.25, 40), new THREE.MeshBasicMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, -0.3, z); level.add(m);
    const e = new THREE.Mesh(new THREE.RingGeometry(R - 0.05, R, 64), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, depthWrite: false })); e.rotation.x = -Math.PI / 2; e.position.set(x, -0.2, z); level.add(e);
  }
  // a pulsar's two beams, sweeping around like a lighthouse
  beamG = null;
  if (L.beams) {
    beamG = new THREE.Group(); level.add(beamG);
    const bt = canvasTex(256, 32, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(220,245,255,1)'); gr.addColorStop(1, 'rgba(120,200,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const v = g.createLinearGradient(0, 0, 0, h); });
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(L.beams.len, 1.0), new THREE.MeshBasicMaterial({ map: bt, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.x = s * L.beams.len / 2; if (s < 0) m.rotation.z = Math.PI; beamG.add(m); }
  }
  // stardust to pick up
  dusts = L.dust.map(([x, z]) => { const g = new THREE.Group(); g.position.set(x, 0, z); const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: 0xfff2a0 })); g.add(core); g.add(glow(0xffe070, 1.8, 0.8)); level.add(g); return { x, z, g, core, got: false }; });
  // the launch nest
  const nest = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 10, 48), new THREE.MeshBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.6 })); nest.rotation.x = Math.PI / 2; nest.position.set(L.start[0], 0, L.start[1]); level.add(nest);
  sunGroup.visible = !L.noSun;
  sunGroup.position.set(L.sun[0], -2, L.sun[1]);
  sunLight.position.set(L.noSun ? 0 : L.sun[0], 14, L.noSun ? 0 : L.sun[1]); sunLight.target.position.set(0, 0, 0);
  const mid = bodies.find(b => b.star);
  starLight.intensity = mid ? 3.2 : 0; if (mid) starLight.color.set(mid.color).lerp(new THREE.Color(0xffffff), 0.5);
  sunLight.intensity = L.noSun ? (mid ? 0.35 : 1.2) : 2.6;
  fitCamera();
}
const zTex = canvasTex(64, 64, (g) => { g.font = '900 52px -apple-system, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d8e8ff'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 6; g.fillText('z', 32, 34); });
const wakeR = (b) => (b.r + Math.max(1.3, b.r * 0.7)) * (S.helper ? 1.3 : 1);      // Pip's helper mode makes the wake-up rings bigger
function nameSprite(text) {
  const t = canvasTex(256, 64, (g, w, h) => { g.font = '800 34px -apple-system, "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 6; g.fillText(text, w / 2, h / 2); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0.45, depthWrite: false })); s.scale.set(5.2, 1.3, 1); return s;
}

// the comet
const comet = new THREE.Group(); comet.scale.setScalar(1.5); scene.add(comet);
const cometCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 2), new THREE.MeshBasicMaterial({ color: 0xe8fcff })); comet.add(cometCore);
const cometGlow = glow(0x8ff0ff, 2.6, 0.9); comet.add(cometGlow); comet.add(glow(0xffffff, 1.0, 1));

/* ----------------------------- the comet shop: tails and sparkles bought with stardust ----------------------------- */
// main: the long blue-ish ion tail; dust: the golden dusty tail along the path; glow: the light around the comet
const TAILS = [
  { id: 'ice', name: 'Ice Blue', cost: 0, main: [0.55, 0.95, 1], dust: [1, 0.85, 0.55], glow: 0x8ff0ff },
  { id: 'gold', name: 'Sunny Gold', cost: 10, main: [1, 0.82, 0.35], dust: [1, 0.6, 0.25], glow: 0xffd060 },
  { id: 'rose', name: 'Rose Pink', cost: 15, main: [1, 0.5, 0.75], dust: [1, 0.8, 0.9], glow: 0xff8ac8 },
  { id: 'mint', name: 'Mint Green', cost: 20, main: [0.45, 1, 0.65], dust: [0.85, 1, 0.6], glow: 0x7affa8 },
  { id: 'violet', name: 'Violet', cost: 25, main: [0.7, 0.5, 1], dust: [0.5, 0.75, 1], glow: 0xb48aff },
  { id: 'fire', name: 'Campfire', cost: 30, main: [1, 0.45, 0.2], dust: [1, 0.85, 0.3], glow: 0xff7a3a },
  { id: 'rainbow', name: 'Rainbow', cost: 45, rainbow: true, main: [1, 1, 1], dust: [1, 1, 1], glow: 0xffffff }
];
const SPARKS = [
  { id: 'none', name: 'No sparkles', cost: 0, icon: '·' },
  { id: 'star', name: 'Little Stars', cost: 12, icon: '★', col: 0xfff2a0 },
  { id: 'heart', name: 'Hearts', cost: 18, icon: '♥', col: 0xff7ab0 },
  { id: 'snow', name: 'Snowflakes', cost: 22, icon: '❄', col: 0xd8f4ff },
  { id: 'note', name: 'Music Notes', cost: 28, icon: '♪', col: 0xa8ffcf },
  { id: 'bubble', name: 'Bubbles', cost: 35, icon: '○', col: 0x9ad8ff }
];
const sparkTex = {};
function sparkTexture(id) {
  if (sparkTex[id]) return sparkTex[id];
  return (sparkTex[id] = canvasTex(64, 64, (g) => {
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.shadowColor = 'rgba(255,255,255,.9)'; g.shadowBlur = 6;
    if (id === 'star') { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 11 : 26; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.closePath(); g.fill(); }
    if (id === 'heart') { g.beginPath(); g.moveTo(32, 52); g.bezierCurveTo(4, 32, 10, 8, 32, 22); g.bezierCurveTo(54, 8, 60, 32, 32, 52); g.fill(); }
    if (id === 'snow') { g.lineWidth = 4; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(32 - Math.cos(a) * 24, 32 - Math.sin(a) * 24); g.lineTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); g.stroke(); } }
    if (id === 'note') { g.beginPath(); g.ellipse(24, 46, 10, 7, -0.4, 0, 7); g.fill(); g.lineWidth = 5; g.beginPath(); g.moveTo(33, 44); g.lineTo(33, 10); g.lineTo(48, 18); g.stroke(); }
    if (id === 'bubble') { g.lineWidth = 4; g.beginPath(); g.arc(32, 32, 20, 0, 7); g.stroke(); g.beginPath(); g.arc(25, 24, 5, 0, 7); g.fill(); }
  }));
}
// the sparkles: little shapes the comet leaves behind as it flies
const NS = 90, sPos = new Float32Array(NS * 3), sLife = new Float32Array(NS);
for (let i = 0; i < NS; i++) sPos[i * 3 + 1] = -999;
const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
const sparkPts = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 1.25, map: sparkTexture('star'), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
sparkPts.frustumCulled = false; scene.add(sparkPts);
let sNext = 0, sEvery = 0;
function emitSpark(p) { const i = sNext; sNext = (sNext + 1) % NS; sPos[i * 3] = p.x + rnd(-0.5, 0.5); sPos[i * 3 + 1] = rnd(0, 0.4); sPos[i * 3 + 2] = p.z + rnd(-0.5, 0.5); sLife[i] = rnd(0.9, 1.5); }
const tailNow = () => TAILS.find(t => t.id === S.tail) || TAILS[0];
const sparkNow = () => SPARKS.find(s => s.id === S.spark) || SPARKS[0];
function wearLook() {
  const t = tailNow(), s = sparkNow();
  cometGlow.material.color.set(t.glow);
  if (s.id !== 'none') { sparkPts.material.map = sparkTexture(s.id); sparkPts.material.color.set(s.col); sparkPts.material.needsUpdate = true; }
}
const _rb = new THREE.Color();
function tailCols(now) {
  const t = tailNow();
  if (!t.rainbow) return t;
  _rb.setHSL((now * 0.0016) % 1, 1, 0.55); const m = _rb.toArray(); _rb.setHSL((now * 0.0016 + 0.4) % 1, 1, 0.6);
  return { main: m, dust: _rb.toArray() };
}

// Little Comet's face: it blinks, smiles when a world wakes up, and says "oh!" when pulled back hard
function faceTex(kind) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#1a2a5a'; g.strokeStyle = '#1a2a5a'; g.lineCap = 'round'; g.lineWidth = 7;
    const eye = (x) => {
      if (kind === 'blink') { g.beginPath(); g.moveTo(x - 10, 56); g.lineTo(x + 10, 56); g.stroke(); }
      else if (kind === 'happy') { g.beginPath(); g.arc(x, 60, 11, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      else { g.beginPath(); g.ellipse(x, 54, kind === 'wow' ? 10 : 8, kind === 'wow' ? 13 : 11, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 3, 49, 3.5, 0, 7); g.fill(); g.fillStyle = '#1a2a5a'; }
    };
    eye(44); eye(84);
    g.fillStyle = 'rgba(255,120,160,.45)'; g.beginPath(); g.ellipse(30, 74, 9, 6, 0, 0, 7); g.ellipse(98, 74, 9, 6, 0, 0, 7); g.fill();
    g.lineWidth = 6;
    if (kind === 'wow') { g.fillStyle = '#1a2a5a'; g.beginPath(); g.ellipse(64, 86, 7, 9, 0, 0, 7); g.fill(); }
    else { g.beginPath(); g.arc(64, 74, kind === 'happy' ? 16 : 11, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
  });
}
const FACES = { open: faceTex('open'), blink: faceTex('blink'), happy: faceTex('happy'), wow: faceTex('wow') };
const face = new THREE.Sprite(new THREE.SpriteMaterial({ map: FACES.open, transparent: true, depthTest: false, depthWrite: false }));
face.scale.setScalar(0.62); face.renderOrder = 10; comet.add(face);
let happyT = 0;
// its tail: glowing bits that drift away from the Sun
const NT = 700, tPos = new Float32Array(NT * 3), tCol = new Float32Array(NT * 3), tVel = [], tLife = new Float32Array(NT), tMax = new Float32Array(NT);
for (let i = 0; i < NT; i++) { tVel.push(new THREE.Vector3()); tPos[i * 3 + 1] = -999; }
const tGeo = new THREE.BufferGeometry(); tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
const tail = new THREE.Points(tGeo, new THREE.PointsMaterial({ size: 0.8, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
tail.frustumCulled = false; scene.add(tail);
let tNext = 0;
function emitTail(p, v, n, spread, life, col) {
  for (let k = 0; k < n; k++) {
    const i = tNext; tNext = (tNext + 1) % NT;
    tPos[i * 3] = p.x + rnd(-0.1, 0.1); tPos[i * 3 + 1] = rnd(-0.1, 0.1); tPos[i * 3 + 2] = p.z + rnd(-0.1, 0.1);
    tVel[i].copy(v).add(new THREE.Vector3(rnd(-spread, spread), rnd(-spread, spread) * 0.3, rnd(-spread, spread)));
    tLife[i] = tMax[i] = life * rnd(0.6, 1.2); tCol[i * 3] = col[0]; tCol[i * 3 + 1] = col[1]; tCol[i * 3 + 2] = col[2];
  }
}
// the aiming line (dots) and the pull band
const NAIM = 96, aimPos = new Float32Array(NAIM * 3);
const aimGeo = new THREE.BufferGeometry(); aimGeo.setAttribute('position', new THREE.BufferAttribute(aimPos, 3));
const aimDots = new THREE.Points(aimGeo, new THREE.PointsMaterial({ size: 1.0, map: glowTex, color: 0xbff8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
aimDots.frustumCulled = false; scene.add(aimDots);
const band = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.8 }));
scene.add(band);
// Pip's help: a gold path and a gold ring that shows where to pull back to
const NGHOST = 160, ghostPos = new Float32Array(NGHOST * 3);
const ghostGeo = new THREE.BufferGeometry(); ghostGeo.setAttribute('position', new THREE.BufferAttribute(ghostPos, 3));
const ghostDots = new THREE.Points(ghostGeo, new THREE.PointsMaterial({ size: 0.8, map: glowTex, color: 0xffc830, transparent: true, opacity: 0.95, depthWrite: false }));
ghostDots.frustumCulled = false; ghostDots.visible = false; scene.add(ghostDots);
const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.1, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9 }));
pullRing.rotation.x = Math.PI / 2; pullRing.visible = false; scene.add(pullRing);
const ghostBand = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0xffd24a, dashSize: 0.4, gapSize: 0.3, transparent: true, opacity: 0.8 }));
ghostBand.visible = false; scene.add(ghostBand);

/* ----------------------------- physics -----------------------------
   Real gravity: each world pulls the comet toward it, more strongly the
   closer it is (mu divided by the distance squared). A little softening
   keeps it gentle right next to a world. */
const STEP = 1 / 240, SOFT = 0.25, BOUND = 34, MAXFLY = 22;
const _bp = new THREE.Vector3();
function accel(px, pz, t, out) {
  let ax = 0, az = 0;
  for (let k = 0; k < bodies.length; k++) {
    const b = bodies[k]; bodyPos(b, t, _bp);
    const dx = _bp.x - px, dz = _bp.z - pz, d2 = dx * dx + dz * dz + SOFT, inv = b.mu / (d2 * Math.sqrt(d2));
    ax += dx * inv; az += dz * inv;
  }
  out.x = ax; out.z = az; return out;
}
// what is the comet touching at this moment? ('crash', 'gone', or a list of worlds it is close enough to wake)
function touch(px, pz, t, flyT) {
  for (const b of bodies) { bodyPos(b, t, _bp); const d = Math.hypot(_bp.x - px, _bp.z - pz); if (d < b.r * (b.hole ? 1.2 : b.galaxy ? 0.45 : 0.92) + 0.2) return { crash: b }; }
  for (const r of rocks) if (Math.hypot(r.x - px, r.z - pz) < r.r + 0.25) return { crash: r };
  if (Math.abs(px) > BOUND * 1.25 || Math.abs(pz) > BOUND || flyT > MAXFLY) return { gone: true };
  return null;
}
// fly forward from a launch, for the aiming dots (and for the tests)
// gas clouds slow the comet down a little; a pulsar's beams give it a zoom (the same in the dotted path and in flight)
const _bp2 = new THREE.Vector3(), XS = { vx: 0, vz: 0, cool: 0 };
const beamAngle = (t) => (t / L.beams.T) * Math.PI * 2;
function extras(px, pz, t, s) {
  if (L.clouds) for (const c of L.clouds) if ((px - c[0]) ** 2 + (pz - c[1]) ** 2 < c[2] * c[2]) { const k = 1 - 0.9 * STEP; s.vx *= k; s.vz *= k; }
  if (L.beams) {
    s.cool -= STEP;
    if (s.cool <= 0) {
      bodyPos(bodies[L.beams.around], t, _bp2); const dx = px - _bp2.x, dz = pz - _bp2.z, d = Math.hypot(dx, dz);
      if (d > 1.3 && d < L.beams.len) {
        let da = (Math.atan2(dz, dx) - beamAngle(t)) % Math.PI; if (da < 0) da += Math.PI; da = Math.min(da, Math.PI - da);
        if (da * d < 0.5) { const sp = Math.hypot(s.vx, s.vz) || 1, ns = Math.min(VMAX * 1.15, sp * 1.35 + 1); s.vx *= ns / sp; s.vz *= ns / sp; s.cool = 0.6; return true; }
      }
    }
  }
  return false;
}
function simulate(sx, sz, vx, vz, t0, secs, onWake) {
  const out = []; let px = sx, pz = sz, t = t0; const a = { x: 0, z: 0 }, xs = { vx: 0, vz: 0, cool: 0 };
  const n = Math.round(secs / STEP);
  for (let i = 0; i < n; i++) {
    accel(px, pz, t, a); vx += a.x * STEP; vz += a.z * STEP;
    if (L.clouds || L.beams) { xs.vx = vx; xs.vz = vz; extras(px, pz, t, xs); vx = xs.vx; vz = xs.vz; }
    px += vx * STEP; pz += vz * STEP; t += STEP;
    if (i % 14 === 0) out.push([px, pz]);
    if (onWake) for (const b of bodies) if (!b.star && !b.hole) { bodyPos(b, t, _bp); if (Math.hypot(_bp.x - px, _bp.z - pz) < wakeR(b)) onWake(b); }
    const hit = touch(px, pz, t, (i + 1) * STEP); if (hit) { out.hit = hit; break; }
  }
  return out;
}

/* ----------------------------- sound: each world has a note ----------------------------- */
const AC = window.AudioContext || window.webkitAudioContext;
let ac = null;
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];       // a happy five-note (pentatonic) scale over two octaves
function audio() {
  if (!AC) return;
  if (!ac) { ac = new AC(); const m = ac.createGain(); m.gain.value = 0.8; m.connect(ac.destination); ac.master = m; const len = ac.sampleRate, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; ac.noise = buf; }
  if (ac.state === 'suspended') ac.resume();
}
function tone(f, dur, vol, type, delay, f2) {
  if (!ac || !S.sound) return;
  const t = ac.currentTime + (delay || 0);
  let o;
  if (type === 'noise') { o = ac.createBufferSource(); o.buffer = ac.noise; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(f, t); bp.frequency.exponentialRampToValueAtTime(f2 || f, t + dur); bp.Q.value = 1.5; o.connect(bp); o.out = bp; }
  else { o = ac.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); o.out = o; }
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.out.connect(g); g.connect(ac.master); o.start(t); o.stop(t + dur + 0.05);
}
const noteOf = (b) => SCALE[(b.i * 2 + Math.max(0, LEVELS.indexOf(L))) % SCALE.length];
const sfx = {
  launch: (k) => tone(300 + k * 25, 0.5, 0.2, 'noise', 0, 1800 + k * 120),
  wake: (b) => { const f = noteOf(b); tone(f, 1.6, 0.18, 'sine'); tone(f * 2, 1.0, 0.07, 'triangle', 0.04); tone(f * 1.5, 1.2, 0.05, 'sine', 0.1); },
  dust: () => { tone(1568, 0.25, 0.06, 'triangle'); tone(2093, 0.3, 0.05, 'triangle', 0.06); },
  crash: () => { tone(160, 0.4, 0.3, 'sine', 0, 60); tone(900, 0.3, 0.15, 'noise', 0, 200); },
  win: () => [0, 2, 4, 5, 7].forEach((k, i) => tone(SCALE[k], 1.2, 0.12, 'triangle', i * 0.12))
};
// the song: every awake world plays its note in turn, softly, over and over
let songT = 0, songI = 0;
function song(dt) {
  if (game.state === 'title') return;
  songT -= dt; if (songT > 0) return; songT = 0.42;
  const awake = bodies.filter(b => b.awake && !b.star && !b.hole); if (!awake.length) return;
  const b = awake[songI++ % awake.length]; tone(noteOf(b), 0.9, 0.045, 'sine'); if (songI % 4 === 0) tone(noteOf(awake[0]) / 2, 1.6, 0.035, 'triangle');
}

/* ----------------------------- the game ----------------------------- */
const game = { state: 'title', li: 0, t: 0, shots: 0, dust: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), flyT: 0, aim: null, resetT: 0 };
let winT = null;
function startLevel(i) {
  audio(); clearTimeout(winT);
  game.li = i; if (i >= 0) S.last = i; save();
  $('night').classList.add('hide'); nightG.visible = false;
  level.visible = true; $('shop').classList.add('hide'); $('make').classList.add('hide'); orbitG.visible = false;
  stopLook(); $('album').classList.add('hide');
  buildLevel(i); sunGroup.visible = !L.noSun;
  Object.assign(game, { state: 'aim', t: 0, shots: 0, dust: 0, flyT: 0, aim: null });
  game.p.set(L.start[0], 0, L.start[1]); game.v.set(0, 0, 0);
  $('title').classList.add('hide'); $('win').classList.add('hide'); $('hud').classList.remove('hide');
  $('lvlName').innerHTML = L.icon + ' ' + L.name + '<small>' + (i === MY ? 'The sky you made' : i === DAY ? L.sub : 'Level ' + (i + 1) + ' of ' + LEVELS.length) + '</small>';
  PIP.misses = 0; clearHelp();
  $('pip').classList.remove('hide'); placePip();
  pipSay(!S.metPip ? 'Hi! I am Pip, a pretend star. ' + L.pip + '<small>Tap me any time and I will show you a way.</small>' : L.pip, 7000);
  if (!S.metPip) { S.metPip = true; save(); }
  hud();
}
function hud() {
  const n = bodies.filter(b => !b.star && !b.hole), a = n.filter(b => b.awake).length;
  $('awake').textContent = a + '/' + n.length; $('shots').textContent = game.shots; $('dust').textContent = game.dust;
}
function launch(vx, vz) {
  if (game.state !== 'aim') return false;
  game.v.set(vx, 0, vz); game.state = 'fly'; game.flyT = 0; game.acc = 0; XS.cool = 0; game.shots++; game.shotWoke = 0;
  sfx.launch(Math.min(8, Math.hypot(vx, vz) / 3)); hud();
  clearHelp(); pipQuiet();
  return true;
}
function wakeUp(b) {
  if (b.awake || b.star || b.hole) return;
  b.awake = true; game.shotWoke = (game.shotWoke || 0) + 1; sfx.wake(b); happyT = 1.6;
  const key = b.say || b.name, card = game.li >= 0 && !S.album[key]; if (game.li >= 0) { S.album[key] = 1; save(); }
  toast(card ? '📖 New card: ' + key + '!' : key + ' is awake!');
  for (let k = 0; k < 40; k++) { bodyPos(b, game.t, _bp); emitTail(_bp, new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 6)), 1, 0.4, 1.2, new THREE.Color(b.color).toArray()); }
  hud();
  if (bodies.every(x => x.awake || x.star || x.hole)) { clearTimeout(winT); const li = game.li; winT = setTimeout(() => { if (game.li === li && game.state !== 'title') win(); }, 900); }
}
function backToNest(crashed) {
  game.state = 'reset'; game.resetT = crashed ? 0.9 : 0.4;
  if (game.shotWoke) { PIP.misses = 0; if (Math.random() < 0.5) pipSay(['Great flying!', 'Wow, look at it glow!', 'You did it! Keep going!', 'Yay! Listen to its note!'][Math.floor(Math.random() * 4)], 2500); return; }
  PIP.misses++;
  if (PIP.misses >= (S.helper ? 1 : 2)) { pipSay('Tap me and I will show you a way! ⭐', 9000); $('pipB').classList.add('wiggle'); }
  else pipSay(crashed ? 'Bonk! That is okay. Try a different pull.' : 'So close! Try again.', 3500);
}
function win() {
  if (game.state === 'won' || !bodies.every(x => x.awake || x.star || x.hole)) return;
  game.state = 'won'; sfx.win();
  const n = game.shots <= L.par ? 3 : game.shots <= L.par + 1 ? 2 : 1;
  const prev = game.li < 0 ? 3 : S.stars[game.li] || 0; if (n > prev) S.stars[game.li] = n;
  let lit = null;
  if (game.li === DAY && L.today && !S.daily[L.today]) { S.daily[L.today] = n; if (S.cstars < CONS_TOTAL) { lit = consOf(S.cstars); S.cstars++; } }
  const joined = prev ? [] : KEYS.filter(k => k.lv === game.li).map(k => k.name);
  S.dust += game.dust; save();
  $('winT').textContent = L.finale ? 'You woke the universe!' : game.li === DAY ? (L.today ? 'Today\'s sky is awake!' : 'All awake!') : game.li === MY ? 'Your sky is awake!' : game.li === LEVELS.length - 1 ? 'You woke them all!' : 'All awake!';
  $('winS').textContent = '⭐'.repeat(n) + '☆'.repeat(3 - n);
  $('winF').innerHTML = (lit ? '🌟 A new star lit up in ' + lit.c.name + ' in your Night Sky!<br><br>' : '') + '💡 ' + L.fact + (joined.length ? '<br><br>🎵 ' + joined.join(' and ') + (joined.length > 1 ? ' joined' : ' joined') + ' your Sky Song!' : '') + (game.dust ? '<br><br>✨ You caught ' + game.dust + ' stardust. You have ' + S.dust + ' in all for the Comet Shop.' : '');
  $('bNext').textContent = L.finale ? '🎆 Grand Finale' : game.li === DAY ? (lit ? '🌌 See it!' : L.today ? '🌌 Night Sky' : '🎲 Another!') : game.li === MY ? '✏️ Change my sky' : game.li < LEVELS.length - 1 ? 'Next ▶' : '🏠 Menu';
  const li = game.li; setTimeout(() => { if (game.li === li && game.state === 'won') $('win').classList.remove('hide'); }, 600);
}
let toastT = null;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1500); }
function home() { clearTimeout(winT); stopLook(); $('album').classList.add('hide'); game.state = 'title'; $('make').classList.add('hide'); $('night').classList.add('hide'); nightG.visible = false; orbitG.visible = false; if (game.li < 0) game.li = S.last || 0; $('hud').classList.add('hide'); $('pip').classList.add('hide'); clearHelp(); $('win').classList.add('hide'); $('shop').classList.add('hide'); level.visible = false; sunGroup.visible = false; $('title').classList.remove('hide'); drawLevels(); }
const CHAPTERS = ['☀️ Our Solar System', '✨ Stars and a Black Hole', '🔭 Real Planets of Other Stars', '🌌 Far, Far Away', '🎆 The Grand Finale'];
function unlocked(i) { return i === 0 || (S.stars[i - 1] || 0) > 0 || (S.stars[i] || 0) > 0; }
function drawLevels() {
  $('dustAll').textContent = S.dust;
  const done = !!S.daily[todayKey()]; $('bDay').classList.toggle('done', done); $('dayNote').textContent = done ? '✓ Done today!' : S.cstars < CONS_TOTAL ? 'A new star tonight!' : 'A new sky today!';
  $('nightNote').textContent = S.cstars + ' of ' + CONS_TOTAL + ' stars lit';
  { const [n, all] = albumCount(); $('albumNote').textContent = n + ' of ' + all + ' cards'; }
  const fin = finaleOpen(); $('bFinale').classList.toggle('locked', !fin); $('finaleNote').textContent = fin ? 'Watch the show!' : 'Finish level ' + LEVELS.length;
  const box = $('levels'); box.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const ch = lv.chapter || (i >= 10 ? 1 : 0);
    if (i === 0 || ch !== (LEVELS[i - 1].chapter || (i - 1 >= 10 ? 1 : 0))) { const h = document.createElement('div'); h.className = 'chap'; h.textContent = CHAPTERS[ch]; box.appendChild(h); }
    const b = document.createElement('button'), st = S.stars[i] || 0, open = unlocked(i);
    b.className = 'lv' + (open ? '' : ' locked'); b.dataset.i = i;
    b.innerHTML = '<b>' + (open ? lv.icon : '🔒') + '</b>' + (i + 1) + '. ' + lv.name + '<span class="st">' + (st ? '⭐'.repeat(st) + '☆'.repeat(3 - st) : open ? 'Ready!' : '') + '</span>';
    b.addEventListener('click', () => { if (open) startLevel(i); });
    box.appendChild(b);
  });
  let next = 0; while (next < LEVELS.length - 1 && S.stars[next]) next++;
  $('bPlay').textContent = S.stars[0] ? '☄️ PLAY Level ' + (next + 1) : '☄️ PLAY';
  $('bPlay').onclick = () => startLevel(next);
}
/* ----------------------------- Pip, a pretend star friend who helps -----------------------------
   Pip talks in a bubble at the bottom of the screen. Tap Pip and it looks for a good launch (with the
   game's own gravity), holds the worlds still, and shows it: a gold path and a gold ring to pull back to. */
const PIP = { misses: 0, help: null, searching: false };
let pipT = null;
function pipSay(html, ms) {
  const el = $('pipSay'); el.innerHTML = html; el.classList.remove('off');
  clearTimeout(pipT); pipT = setTimeout(() => el.classList.add('off'), ms || 5000);
}
function pipQuiet() { clearTimeout(pipT); $('pipSay').classList.add('off'); }
function placePip() { const tall = innerWidth < innerHeight; $('pip').classList.toggle('left', tall); $('pip').classList.toggle('right', !tall); }
addEventListener('resize', placePip);
function clearHelp() { PIP.help = null; game.hold = false; ghostDots.visible = pullRing.visible = ghostBand.visible = false; $('pipB').classList.remove('wiggle'); }
function pipHelp() {
  audio();
  if (game.state !== 'aim' || PIP.searching) return false;
  if (PIP.help) { pipSay('Pull the comet back to the gold ring, then let go!', 6000); return true; }
  PIP.searching = true; game.hold = true; $('pipB').classList.remove('wiggle');
  pipSay('Let me look for a way... 🔭', 4000);
  const t0 = game.t, sx = L.start[0], sz = L.start[1], li = game.li; let a = 0, best = null;
  const step = () => {
    if (game.state !== 'aim' || game.li !== li) { PIP.searching = false; return; }
    for (let k = 0; k < 10 && a < 360; k++, a += 4) for (let sp = 5; sp <= 21; sp += 1.5) {
      const vx = Math.cos(a * Math.PI / 180) * sp, vz = Math.sin(a * Math.PI / 180) * sp, got = new Set();
      const pts = simulate(sx, sz, vx, vz, t0, 9, (b) => { if (!b.awake) got.add(b); });
      const score = got.size * 10 - (pts.hit && pts.hit.crash ? 3 : 0) - sp * 0.05;
      if (got.size && (!best || score > best.score)) best = { score, vx, vz, pts, n: got.size };
    }
    if (a < 360) { requestAnimationFrame(step); return; }
    PIP.searching = false;
    if (!best) { game.hold = false; pipSay('Hmm, that is a tricky one. Try a gentle pull!', 5000); return; }
    PIP.help = best; showHelp(best);
    pipSay('Pull the comet back to the gold ring, then let go! I will hold the worlds still.', 8000);
    [4, 5, 7].forEach((k, i) => tone(SCALE[k], 0.4, 0.06, 'triangle', i * 0.09));
  };
  requestAnimationFrame(step);
  return true;
}
function showHelp(h) {
  const n = Math.min(h.pts.length, NGHOST);
  for (let i = 0; i < NGHOST; i++) { const q = h.pts[Math.min(i, h.pts.length - 1)]; ghostPos[i * 3] = q[0]; ghostPos[i * 3 + 1] = i < n ? 0.04 : -999; ghostPos[i * 3 + 2] = q[1]; }
  ghostGeo.attributes.position.needsUpdate = true;
  pullRing.position.set(L.start[0] - h.vx / PULL, 0.05, L.start[1] - h.vz / PULL);
  const bp = ghostBand.geometry.attributes.position; bp.setXYZ(0, L.start[0], 0.05, L.start[1]); bp.setXYZ(1, pullRing.position.x, 0.05, pullRing.position.z); bp.needsUpdate = true;
  ghostBand.computeLineDistances();
  ghostDots.visible = pullRing.visible = ghostBand.visible = true;
}
$('pipB').addEventListener('click', (e) => { e.stopPropagation(); if (!pipHelp()) pipSay(game.state === 'fly' ? 'Wheee! Watch it fly!' : 'Hi! I am Pip, a pretend star.', 2500); });
$('bHelp').addEventListener('click', () => { S.helper = !S.helper; save(); drawHelper(); audio(); tone(SCALE[S.helper ? 5 : 2], 0.3, 0.08, 'sine'); });
function drawHelper() { $('bHelp').textContent = S.helper ? '⭐ Pip helps: ON' : '⭐ Pip helps: OFF'; }
drawHelper();

/* ----------------------------- the comet shop screen ----------------------------- */
let shopTab = 'tails';
function openShop() {
  audio(); clearTimeout(winT);
  game.state = 'shop'; game.aim = null; level.visible = false; sunGroup.visible = false;
  $('title').classList.add('hide'); $('shop').classList.remove('hide');
  drawShop();
}
function closeShop() { $('shop').classList.add('hide'); home(); }
function swatch(it, kind) {
  if (kind === 'sparks') return '<span class="sw" style="background:rgba(255,255,255,.08);color:#' + new THREE.Color(it.col || 0xffffff).getHexString() + '">' + it.icon + '</span>';
  const c = (a) => 'rgb(' + a.map(v => Math.round(v * 255)).join(',') + ')';
  const bg = it.rainbow ? 'conic-gradient(#ff6a6a,#ffd060,#7aff8a,#6ac8ff,#b48aff,#ff6a6a)' : 'radial-gradient(circle at 35% 35%, #fff 0 18%, ' + c(it.main) + ' 45%, ' + c(it.dust) + ')';
  return '<span class="sw" style="background:' + bg + '"></span>';
}
function drawShop() {
  $('shopDust').textContent = S.dust;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === shopTab));
  const list = shopTab === 'tails' ? TAILS : SPARKS, cur = shopTab === 'tails' ? S.tail : S.spark, box = $('items');
  box.innerHTML = '';
  list.forEach(it => {
    const own = S.owned.includes(it.id), b = document.createElement('button');
    b.className = 'item' + (cur === it.id ? ' on' : '') + (!own && S.dust < it.cost ? ' poor' : ''); b.dataset.id = it.id;
    b.innerHTML = swatch(it, shopTab) + it.name + '<span class="pr">' + (cur === it.id ? '✓ Wearing' : own ? 'Wear it' : '✨ ' + it.cost) + '</span>';
    b.addEventListener('click', () => shopPick(it));
    box.appendChild(b);
  });
}
function shopPick(it) {
  audio();
  const own = S.owned.includes(it.id);
  if (!own) {
    if (S.dust < it.cost) { toast('You need ' + (it.cost - S.dust) + ' more stardust!'); tone(220, 0.3, 0.08, 'triangle'); return false; }
    S.dust -= it.cost; S.owned.push(it.id); toast('You got ' + it.name + '!');
    [0, 2, 4, 7].forEach((k, i) => tone(SCALE[k], 0.6, 0.1, 'triangle', i * 0.08));
  } else tone(SCALE[4], 0.3, 0.08, 'sine');
  if (TAILS.includes(it)) S.tail = it.id; else S.spark = it.id;
  happyT = 1.2; save(); wearLook(); drawShop();
  return true;
}
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => { shopTab = t.dataset.tab; drawShop(); }));
$('bShop').addEventListener('click', openShop);
$('bShopDone').addEventListener('click', closeShop);

$('bRetry').addEventListener('click', (e) => { e.stopPropagation(); startLevel(game.li); });
$('bHome').addEventListener('click', (e) => { e.stopPropagation(); if (game.li === MY) openMake(); else home(); });
$('bSnd').addEventListener('click', (e) => { e.stopPropagation(); S.sound = !S.sound; save(); $('bSnd').textContent = S.sound ? '🔊' : '🔇'; audio(); });
$('bSnd').textContent = S.sound ? '🔊' : '🔇';
$('bAgain').addEventListener('click', () => startLevel(game.li));
$('bNext').addEventListener('click', () => { if (L && L.finale) finale(); else if (game.li === DAY) { if (L.today) openNight(true); else surpriseSky(); } else if (game.li === MY) openMake(); else if (game.li < LEVELS.length - 1) startLevel(game.li + 1); else home(); });

/* ----------------------------- Sky Song: the worlds you wake become an instrument -----------------------------
   Every planet you wake in the levels joins the Sky Song. Big, far-out planets sing low notes and small,
   close-in ones sing high notes, like the keys of a piano. Tap them to play, record a song, and play it back. */
const KEYS = [
  { name: 'Neptune', lv: 8, look: 'neptune', color: 0x3a6ae8, r: 1.05, f: 196.0, kind: 'ice' },
  { name: 'Uranus', lv: 7, look: 'ice', color: 0x8fe0e8, r: 1.05, f: 220.0, kind: 'ice' },
  { name: 'Saturn', lv: 6, look: 'saturn', color: 0xe8cc90, r: 1.2, f: 261.63, kind: 'gas', rings: true },
  { name: 'Jupiter', lv: 5, look: 'jupiter', color: 0xd8a878, r: 1.4, f: 293.66, kind: 'gas' },
  { name: 'Mars', lv: 3, look: 'mars', color: 0xd0623a, r: 0.7, f: 329.63, kind: 'rock' },
  { name: 'Earth', lv: 2, look: 'earth', color: 0x3f8ad8, r: 0.85, f: 392.0, kind: 'rock' },
  { name: 'Venus', lv: 1, look: 'cloud', color: 0xf0d08a, r: 0.82, f: 440.0, kind: 'rock' },
  { name: 'Mercury', lv: 0, look: 'rock', color: 0xb9a99a, r: 0.6, f: 523.25, kind: 'rock' },
  { name: 'Moon', lv: 2, look: 'rock', color: 0xd8d4cc, r: 0.5, f: 659.25, kind: 'bell', row: 1 },
  { name: 'Pluto', lv: 9, look: 'pluto', color: 0xe8d0b0, r: 0.5, f: 587.33, kind: 'bell', row: 1 },
  { name: 'Two Stars', lv: 10, look: 'star', color: 0xffd060, r: 0.8, f: 783.99, kind: 'twinkle', row: 1, star: true },
  { name: 'Black Hole', lv: 11, look: 'hole', color: 0x000000, r: 0.7, f: 65.4, kind: 'boom', row: 1, hole: true }
];
const songG = new THREE.Group(); songG.visible = false; scene.add(songG);
const SONG = { keys: [], rec: null, playing: [], cometTo: null, ripples: [] };
const keyOpen = (k) => (S.stars[k.lv] || 0) > 0;
function playKey(i, quiet) {
  const k = KEYS[i]; if (!k) return;
  audio();
  const f = k.f;
  if (k.kind === 'gas') { tone(f, 1.8, 0.16, 'sine'); tone(f * 2, 1.4, 0.05, 'triangle', 0.02); tone(f * 1.5, 1.6, 0.04, 'sine', 0.05); }
  else if (k.kind === 'ice') { tone(f, 1.6, 0.15, 'sine'); tone(f * 3, 1.0, 0.04, 'sine', 0.01); tone(f * 2, 1.2, 0.05, 'triangle', 0.03); }
  else if (k.kind === 'rock') { tone(f, 1.4, 0.15, 'sine'); tone(f * 2.76, 0.6, 0.05, 'sine'); tone(f * 2, 0.9, 0.04, 'triangle', 0.02); }
  else if (k.kind === 'bell') { tone(f, 1.8, 0.12, 'sine'); tone(f * 2.76, 1.0, 0.05, 'sine'); tone(f * 5.4, 0.5, 0.03, 'sine'); }
  else if (k.kind === 'twinkle') [0, 2, 4].forEach((s, j) => tone(SCALE[5 + s] * 1.0, 0.8, 0.07, 'triangle', j * 0.06));
  else if (k.kind === 'boom') { tone(f, 1.6, 0.3, 'sine', 0, 40); tone(400, 0.9, 0.08, 'noise', 0, 80); }
  tone(f * (k.kind === 'boom' ? 1 : 1), 1.2, 0.035, 'sine', 0.28);     // a soft echo, like singing in a big room
  const key = SONG.keys[i]; if (key) { key.pop = 1; SONG.cometTo = key.g.position; ripple(key); }
  if (SONG.rec && !quiet) { SONG.rec.notes.push([Math.round(performance.now() - SONG.rec.t0), i]); if (SONG.rec.notes.length >= 120) stopRec(); }
}
const rippleGeo = new THREE.RingGeometry(0.92, 1, 48);
function ripple(key) {
  const m = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: KEYS[key.i].hole ? 0xb48aff : KEYS[key.i].color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.copy(key.g.position); m.userData.r = KEYS[key.i].r * 1.2 * key.g.userData.base; songG.add(m); SONG.ripples.push(m);
}
function songPos(u, v, out) { return camera.aspect < 1 ? out.set(v, 0, u) : out.set(u, 0, -v); }     // u runs across the screen, v up it
function buildSong() {
  while (songG.children.length) songG.remove(songG.children[0]);
  SONG.ripples = [];
  const tall = camera.aspect < 1, W = tall ? 12.4 : 16.5;
  // wide: the eight planets in one row (low notes on the left, like a piano) and the extras below; tall: three rows of four
  const rows = tall ? [KEYS.slice(0, 4), KEYS.slice(4, 8), KEYS.slice(8)] : [KEYS.filter(k => !k.row), KEYS.filter(k => k.row)];
  const vs = tall ? [9.5, 1.5, -6.5] : [4, -5];
  SONG.keys = KEYS.map((k, i) => {
    const ri = rows.findIndex(rw => rw.includes(k)), row = rows[ri], j = row.indexOf(k), n = row.length;
    const u = -W + (j + 0.5) * (2 * W / n), v = vs[ri];
    const g = new THREE.Group(); songPos(u, v, g.position); songG.add(g);
    g.userData.base = tall ? 1.45 : 1.25;
    const open = keyOpen(k);
    let mesh;
    if (k.hole) { mesh = new THREE.Mesh(new THREE.SphereGeometry(k.r, 32, 20), new THREE.MeshBasicMaterial({ color: 0x000000 })); g.add(glow(0x9a5aff, k.r * 5, open ? 0.6 : 0.15)); }
    else if (k.star) { mesh = new THREE.Group(); [[-0.45, 0xffd060, 0.55], [0.5, 0xff6a4a, 0.42]].forEach(([dx, c, rr]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(rr, 24, 16), new THREE.MeshBasicMaterial({ color: open ? c : 0x5c5c72 })); s.position.x = dx; mesh.add(s); }); }
    else mesh = new THREE.Mesh(new THREE.SphereGeometry(k.r, 36, 24), new THREE.MeshStandardMaterial({ map: surface(k.look, k.color), roughness: 0.85, color: open ? 0xffffff : sleepCol.clone(), emissive: new THREE.Color(k.color), emissiveIntensity: open ? 0.18 : 0.02 }));
    mesh.rotation.z = 0.3; g.add(mesh);
    if (k.rings) { const ring = new THREE.Mesh(new THREE.RingGeometry(k.r * 1.3, k.r * 1.75, 64), new THREE.MeshBasicMaterial({ color: open ? 0xe8d8a8 : 0x5c5c72, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.rotateOnWorldAxis(tall ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0), -1.0); g.add(ring); }
    const halo = glow(k.hole ? 0x9a5aff : k.color, k.r * 4.5, open ? 0.35 : 0); g.add(halo);
    const label = nameSprite(open ? k.name : 'Level ' + (k.lv + 1)); label.material.opacity = open ? 0.9 : 0.5; label.scale.set(4.2, 1.05, 1);
    if (tall) label.position.set(-(k.r + 1.1), 0, 0); else label.position.set(0, 0, k.r + 1.0); g.add(label);
    let zz = null;
    if (!open) { zz = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, opacity: 0.8, depthWrite: false })); zz.scale.setScalar(0.9); zz.position.set(k.r * 0.7, k.r + 0.6, -k.r * 0.5); g.add(zz); }
    const hit = new THREE.Mesh(new THREE.SphereGeometry(Math.max(1.5, k.r * 1.4), 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.i = i; g.add(hit);
    return { i, g, mesh, halo, hit, open, zz, pop: 0 };
  });
}
function openSong() {
  audio(); clearTimeout(winT);
  game.state = 'song'; game.aim = null; level.visible = false; sunGroup.visible = false;
  ['title', 'win', 'hud', 'pip'].forEach(id => $(id).classList.add('hide')); $('song').classList.remove('hide');
  buildSong(); songG.visible = true;
  const n = SONG.keys.filter(k => k.open).length;
  $('songSub').textContent = n ? 'Tap the worlds you woke. Each one sings its own note!' : 'Wake worlds in the levels and they will sing here!';
  $('bPlaySong').disabled = !(S.song && S.song.length); $('bPlaySong').style.opacity = S.song && S.song.length ? 1 : 0.45;
  game.p.set(0, 0, 0); SONG.cometTo = null;
}
function closeSong() { stopSongPlay(); if (SONG.rec) stopRec(); songG.visible = false; $('song').classList.add('hide'); home(); }
function tapSong(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(SONG.keys.map(k => k.hit), false)[0];
  if (!hit) return;
  const key = SONG.keys[hit.object.userData.i];
  if (key.open) playKey(key.i);
  else { tone(150, 0.4, 0.06, 'triangle'); toast('Wake ' + KEYS[key.i].name + ' in level ' + (KEYS[key.i].lv + 1) + '!'); key.pop = 0.5; }
}
function startRec() { stopSongPlay(); SONG.rec = { t0: performance.now(), notes: [] }; $('bRec').textContent = '⏹ Stop'; $('bRec').classList.add('rec'); toast('Recording! Tap the worlds.'); setTimeout(() => { if (SONG.rec && performance.now() - SONG.rec.t0 > 29500) stopRec(); }, 30000); }
function stopRec() {
  const r = SONG.rec; SONG.rec = null; $('bRec').textContent = '⏺ Record'; $('bRec').classList.remove('rec');
  if (r && r.notes.length) { const t0 = r.notes[0][0]; S.song = r.notes.map(([t, i]) => [t - t0, i]); save(); toast('Song saved! Tap ▶ to hear it.'); $('bPlaySong').disabled = false; $('bPlaySong').style.opacity = 1; }
}
function stopSongPlay() { SONG.playing.forEach(clearTimeout); SONG.playing = []; }
function playSong(notes) { stopSongPlay(); notes.forEach(([t, i]) => SONG.playing.push(setTimeout(() => playKey(i, true), t + 200))); }
function pipSong() {
  const open = KEYS.map((k, i) => i).filter(i => keyOpen(KEYS[i]) && !KEYS[i].hole);
  if (!open.length) { toast('Wake some worlds first!'); return; }
  open.sort((a, b) => KEYS[a].f - KEYS[b].f);
  const notes = []; let j = Math.floor(open.length / 2);
  for (let n = 0; n < 16; n++) { notes.push([n * 330 + (n % 4 === 3 ? 160 : 0), open[j]]); j = clamp(j + [-1, 1, 1, -1, 2, -2, 0][Math.floor(Math.random() * 7)], 0, open.length - 1); }
  notes.push([16 * 330 + 200, open[0]]);
  playSong(notes);
}
$('bSong').addEventListener('click', openSong);
$('bSongDone').addEventListener('click', closeSong);
$('bRec').addEventListener('click', () => SONG.rec ? stopRec() : startRec());
$('bPlaySong').addEventListener('click', () => { if (S.song && S.song.length) playSong(S.song); });
$('bPipSong').addEventListener('click', pipSong);
function songFrame(dt, now) {
  for (const k of SONG.keys) {
    k.pop = Math.max(0, k.pop - dt * 2.2);
    const s = 1 + 0.35 * Math.sin(k.pop * Math.PI) * (k.pop > 0 ? 1 : 0);
    k.g.scale.setScalar(s * k.g.userData.base);
    k.mesh.rotation.y += dt * 0.35;
    if (k.open) k.halo.material.opacity = 0.3 + k.pop * 0.6;
    if (k.zz) k.zz.material.opacity = 0.5 + 0.4 * Math.sin(now * 0.003 + k.i);
    k.g.position.y = k.open ? Math.sin(now * 0.0016 + k.i * 0.7) * 0.15 : 0;
  }
  for (let j = SONG.ripples.length - 1; j >= 0; j--) {
    const m = SONG.ripples[j]; m.userData.r += dt * 4; m.scale.setScalar(m.userData.r); m.material.opacity -= dt * 1.3;
    if (m.material.opacity <= 0) { songG.remove(m); m.material.dispose(); SONG.ripples.splice(j, 1); }
  }
  // Little Comet zooms to each world as it sings, and floats about in between
  const tgt = SONG.cometTo ? _v.set(SONG.cometTo.x, 0, SONG.cometTo.z).add(songPos(0, 1.6, new THREE.Vector3())) : songPos(Math.sin(now * 0.0005) * 6, 0.4, new THREE.Vector3());
  const before = game.p.clone(); game.p.lerp(tgt, Math.min(1, dt * 5)); game.v.copy(game.p).sub(before).divideScalar(Math.max(dt, 0.001));
  if (game.v.lengthSq() < 0.5) game.v.set(-0.8, 0, 0.3);
  awayFromSun.copy(game.v).negate().normalize();
}

/* ----------------------------- Make a Sky: build your own pretend solar system -----------------------------
   Pick a kind of world and tap space: it goes into orbit around your star at that distance. Worlds far
   from the star go around more slowly (Kepler's law, true for real planets too: the time for one trip
   grows with the distance to the power 1.5). Then fly the comet through it and wake everything up. */
const MY = -1;
const WORLD_KINDS = [
  { id: 'rock', name: 'Rocky', look: 'rock', color: 0xc0a088, r: 0.6, mu: 18, sw: 'radial-gradient(circle at 35% 35%,#e8d0b8,#a08068 60%,#5a4434)' },
  { id: 'ocean', name: 'Ocean', look: 'earth', color: 0x3f8ad8, r: 0.75, mu: 26, sw: 'radial-gradient(circle at 35% 35%,#bfe4ff,#3f8ad8 55%,#2a8a4a)' },
  { id: 'red', name: 'Red', look: 'mars', color: 0xd0623a, r: 0.6, mu: 18, sw: 'radial-gradient(circle at 35% 35%,#ffb08a,#d0623a 60%,#7a2a14)' },
  { id: 'giant', name: 'Giant', look: 'jupiter', color: 0xd8a878, r: 1.5, mu: 110, sw: 'repeating-linear-gradient(0deg,#e8c8a0 0 5px,#b8885a 5px 9px)' },
  { id: 'rings', name: 'Rings', look: 'saturn', color: 0xe8cc90, r: 1.2, mu: 85, rings: true, sw: 'radial-gradient(ellipse 70% 22% at 50% 50%,transparent 60%,#e8d8a8 62% 80%,transparent 82%),radial-gradient(circle,#e8cc90 0 38%,transparent 40%)' },
  { id: 'ice', name: 'Ice', look: 'ice', color: 0x8fe0e8, r: 1.0, mu: 60, sw: 'radial-gradient(circle at 35% 35%,#f0ffff,#8fe0e8 60%,#3a8aa0)' },
  { id: 'moon', name: 'Moon', look: 'rock', color: 0xd8d4cc, r: 0.35, mu: 4, moon: true, sw: 'radial-gradient(circle at 35% 35%,#fff,#c8c4bc 60%,#7a7670)' }
];
const STAR_KINDS = [
  { id: 'sun', label: 'Sun-like star', name: 'A star like our Sun', color: 0xffe08a, r: 1.6, mu: 170, fact: 'A star like our Sun! Our Sun is a medium-size star.' },
  { id: 'red', label: 'Red dwarf', name: 'A red dwarf', color: 0xff6a3a, r: 1.1, mu: 110, fact: 'A red dwarf! These small, cool red stars are the most common stars of all.' },
  { id: 'blue', label: 'Blue star', name: 'A blue star', color: 0xbfd8ff, r: 2.1, mu: 240, fact: 'A blue star! Blue stars are big, and they are the hottest stars.' }
];
const PRETEND_NAMES = ['Pebble', 'Bubbles', 'Ziggy', 'Marble', 'Puff', 'Sprout', 'Biscuit', 'Jelly', 'Noodle', 'Button', 'Waffle', 'Dot'];
const MAKE = { tool: 'rock', t: 0 }, SKY_C = [2, -2], MAXW = 10;
const sky = () => S.sky || (S.sky = { star: 'sun', worlds: [], n: 0 });
const starKind = () => STAR_KINDS.find(s => s.id === sky().star) || STAR_KINDS[0];
const orbitT = (R) => 0.82 * Math.pow(R, 1.5);      // farther out, slower (Kepler's third law)
function mySkyLevel() {
  const sk = sky(), st = starKind(), worlds = sk.worlds;
  const bodies = [{ name: st.label, x: SKY_C[0], z: SKY_C[1], r: st.r, mu: st.mu, look: 'star', color: st.color, star: true }];
  const idx = {};
  worlds.filter(w => !w.moonOf).forEach(w => { const k = WORLD_KINDS.find(x => x.id === w.kind); idx[w.id] = bodies.length; bodies.push({ name: w.name, r: k.r, mu: k.mu, look: k.look, color: k.color, rings: k.rings ? [k.r * 1.35, k.r * 2.1] : undefined, orbit: { around: 0, R: w.R, T: orbitT(w.R), phase: w.phase }, wid: w.id }); });
  worlds.filter(w => w.moonOf && idx[w.moonOf] != null).forEach(w => { bodies.push({ name: w.name, r: 0.35, mu: 4, look: 'rock', color: 0xd8d4cc, orbit: { around: idx[w.moonOf], R: w.R, T: 4 + w.R, phase: w.phase }, wid: w.id }); });
  return { name: 'My Sky', icon: '🪐', par: Math.max(1, Math.ceil((bodies.length - 1) / 3)), sun: [0, 0], start: [-15, 10], noSun: true, my: true,
    fact: 'Worlds far from their star go around more slowly than close ones. That is true for real planets too! (Your sky is pretend, but the gravity is real.)',
    pip: 'This is the sky you made! Wake up all your worlds.', bodies, dust: [[-9, 6], [-6, -9], [13, -9], [14, 7]] };
}
const orbitG = new THREE.Group(); orbitG.visible = false; scene.add(orbitG);
function drawMake() {
  buildLevel(MY);
  bodies.forEach(b => { if (!b.star) { b.awake = true; b.wake = 1; } });      // in the maker, worlds show their colors
  while (orbitG.children.length) orbitG.remove(orbitG.children[0]);
  for (const b of bodies) if (b.orbit && b.orbit.around === 0) {
    const pts = []; for (let k = 0; k <= 96; k++) { const a = k / 96 * Math.PI * 2; pts.push(new THREE.Vector3(SKY_C[0] + Math.cos(a) * b.orbit.R, 0, SKY_C[1] + Math.sin(a) * b.orbit.R)); }
    orbitG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.25 })));
  }
  level.children.forEach(c => { if (c.geometry && c.geometry.type === 'TorusGeometry') c.visible = false; });      // no nest while building
  dusts.forEach(d => d.g.visible = false);
  const n = sky().worlds.length;
  $('makeSub').textContent = n ? n + ' of ' + MAXW + ' worlds. Tap ☄️ Fly when you are ready!' : 'Pick a world below, then tap space to put it in orbit!';
  $('bFly').disabled = !n; $('bFly').style.opacity = n ? 1 : 0.45;
  document.querySelectorAll('.tool').forEach(t => t.classList.toggle('on', t.dataset.tool === MAKE.tool));
}
function openMake() {
  audio(); clearTimeout(winT);
  game.state = 'make'; game.li = MY; game.aim = null; game.t = MAKE.t; level.visible = true; sunGroup.visible = false; orbitG.visible = true;
  ['title', 'win', 'hud', 'pip', 'shop'].forEach(id => $(id).classList.add('hide')); $('make').classList.remove('hide');
  drawMake();
}
function makePlace(x, z) {
  const sk = sky(), st = starKind(), dx = x - SKY_C[0], dz = z - SKY_C[1], d = Math.hypot(dx, dz);
  if (d < st.r + 0.6) {      // tapping the star changes what kind of star it is
    sk.star = STAR_KINDS[(STAR_KINDS.indexOf(st) + 1) % STAR_KINDS.length].id; save(); drawMake(); toast(starKind().name + '!'); pipSay(starKind().fact, 5000); $('pip').classList.remove('hide'); placePip();
    tone(SCALE[3], 0.5, 0.1, 'sine'); return 'star';
  }
  if (MAKE.tool === 'erase') {
    let best = null, bd = 2.2;
    for (const b of bodies) if (!b.star) { bodyPos(b, game.t, _bp); const e = Math.hypot(_bp.x - x, _bp.z - z); if (e < bd + b.r) { bd = e - b.r; best = b; } }
    if (!best) return null;
    sk.worlds = sk.worlds.filter(w => w.id !== best.wid && w.moonOf !== best.wid); save(); drawMake(); tone(500, 0.25, 0.08, 'triangle', 0, 200); toast('Pop!'); return 'erase';
  }
  if (sk.worlds.length >= MAXW) { toast('Your sky is full!'); return null; }
  const kind = WORLD_KINDS.find(k => k.id === MAKE.tool), name = PRETEND_NAMES[(sk.n || 0) % PRETEND_NAMES.length];
  let w;
  if (kind.moon) {
    let host = null, hd = 4;
    for (const b of bodies) if (b.orbit && b.orbit.around === 0) { bodyPos(b, game.t, _bp); const e = Math.hypot(_bp.x - x, _bp.z - z); if (e < hd) { hd = e; host = b; } }
    if (!host) { toast('Tap next to a planet to give it a moon!'); return null; }
    const R = host.r + 1.1 + sk.worlds.filter(v => v.moonOf === host.wid).length * 0.7;
    bodyPos(host, game.t, _bp); const ang = Math.atan2(z - _bp.z, x - _bp.x);
    w = { id: 'w' + Date.now() + Math.floor(Math.random() * 999), kind: 'moon', name, moonOf: host.wid, R, phase: ang - game.t / (4 + R) * Math.PI * 2 };
  } else {
    const R = clamp(d, st.r + 2.2, 11.5), ang = Math.atan2(dz, dx);
    w = { id: 'w' + Date.now() + Math.floor(Math.random() * 999), kind: kind.id, name, R, phase: ang - game.t / orbitT(R) * Math.PI * 2 };
  }
  sk.worlds.push(w); sk.n = (sk.n || 0) + 1; save(); drawMake();
  tone(SCALE[Math.min(9, sk.worlds.length - 1)], 0.6, 0.1, 'triangle'); toast(name + '!');
  return w;
}
function flyMySky() { if (!sky().worlds.length) return; MAKE.t = game.t; orbitG.visible = false; $('make').classList.add('hide'); startLevel(MY); game.t = MAKE.t; }      // the worlds carry on from where they were
document.querySelectorAll('.tool').forEach(t => t.addEventListener('click', () => { MAKE.tool = t.dataset.tool; audio(); tone(SCALE[2], 0.15, 0.06, 'sine'); drawMake(); }));
$('bMake').addEventListener('click', openMake);
$('bFly').addEventListener('click', flyMySky);
$('bMakeDone').addEventListener('click', () => { MAKE.t = game.t; game.li = S.last || 0; home(); });

/* ----------------------------- Today's Sky, Surprise Sky and My Night Sky -----------------------------
   A new pretend sky is made from today's date (on this iPad, no internet), the same all day. Before it is
   played, Pip checks it can really be finished (by searching launches through the game's own gravity) and
   sets its par from that. Waking today's sky lights one star in a real constellation in My Night Sky. */
const DAY = -2;
let dayL = null;
const todayKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function seeded(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
const SKY_FACTS = [
  'Light from the Sun takes about 8 minutes to reach Earth.',
  'A day on Venus is longer than its whole year!',
  'Jupiter\'s Great Red Spot is a giant storm that is bigger than Earth.',
  'Saturn is so light for its size that it would float in water, if you had a big enough bathtub!',
  'The footprints astronauts left on the Moon can last a very long time, because there is no wind there to blow them away.',
  'Neptune takes about 165 years to go around the Sun once.',
  'Mars has the tallest volcano we know of. It is called Olympus Mons.',
  'The Sun is so big that about a million Earths could fit inside it.',
  'The Milky Way is our galaxy. It has hundreds of billions of stars.',
  'Stars twinkle because their light wiggles as it passes through the air around Earth.',
  'A comet is a ball of ice and dust. When it comes near the Sun, the ice turns into a glowing tail.',
  'Uranus and Neptune are called ice giants. They are mostly made of icy stuff, like water and ammonia.'
];
function genSky(seed, title, sub) {
  const R = seeded(seed), pick = (a) => a[Math.floor(R() * a.length)];
  const st = pick(STAR_KINDS), cx = Math.round(R() * 4) - 1, cz = -Math.round(R() * 3) - 1;
  const bodies = [{ name: st.label, x: cx, z: cz, r: st.r, mu: st.mu, look: 'star', color: st.color, star: true }];
  const slots = [3.8, 5.4, 7.0, 8.6, 10.2, 11.8].filter(s => s > st.r + 2), n = 3 + Math.floor(R() * 3), used = [];
  while (used.length < Math.min(n, slots.length)) { const s = pick(slots); if (!used.includes(s)) used.push(s); }
  used.sort((a, b) => a - b);
  const kinds = WORLD_KINDS.filter(k => !k.moon), names = PRETEND_NAMES.slice().sort(() => R() - 0.5);
  used.forEach((Rr, j) => {
    const k = Rr < 6 ? pick(kinds.filter(x => x.r < 1)) : pick(kinds);
    const T = orbitT(Rr) * (R() < 0.2 ? -1 : 1);
    bodies.push({ name: names[j], r: k.r, mu: k.mu, look: k.look, color: k.color, rings: k.rings ? [k.r * 1.35, k.r * 2.1] : undefined, orbit: { around: 0, R: Rr, T, phase: R() * 6.28 } });
    if (k.r >= 1.2 && R() < 0.5) bodies.push({ name: names[j + 6] || 'Moonlet', r: 0.35, mu: 4, look: 'rock', color: 0xd8d4cc, orbit: { around: bodies.length - 1, R: k.r + 1.2, T: 5, phase: R() * 6.28 } });
  });
  const dust = [];
  while (dust.length < 5) { const x = -12 + R() * 28, z = -11 + R() * 21; if (Math.hypot(x - cx, z - cz) > st.r + 2.5 && Math.hypot(x + 15, z - 10) > 4) dust.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10]); }
  return { name: title, sub, icon: title === 'Surprise Sky' ? '🎲' : '📅', par: 3, sun: [0, 0], start: [-15, 10], noSun: true,
    fact: pick(SKY_FACTS) + ' (This sky is pretend, made just for you.)', pip: 'A brand new sky! The ' + st.label.toLowerCase() + ' in the middle pulls hard.', bodies, dust };
}
// can it really be finished? a greedy search through the real gravity (like tests/comet/solve.js); returns the launches it took, or 0
function checkSky(lv) {
  const keep = S.helper; S.helper = false; buildLevel(lv);
  const need = bodies.filter(b => !b.star && !b.hole), awake = new Set(); let t = 0, shots = 0;
  while (awake.size < need.length && shots < 6) {
    let best = null;
    for (let a = 0; a < 360; a += 6) for (let sp = 5; sp <= 21; sp += 2.5) {
      const vx = Math.cos(a * Math.PI / 180) * sp, vz = Math.sin(a * Math.PI / 180) * sp, got = new Set();
      const pts = simulate(lv.start[0], lv.start[1], vx, vz, t, 10, (b) => { if (!awake.has(b.i)) got.add(b.i); });
      const score = got.size * 10 - (pts.hit && pts.hit.crash ? 0.5 : 0);
      if (got.size && (!best || score > best.score)) best = { score, got, dur: pts.length * 14 / 240 };
    }
    shots++;
    if (!best) { t += 2; continue; }
    best.got.forEach(i => awake.add(i)); t += best.dur + 1.5;
  }
  S.helper = keep;
  return awake.size === need.length ? shots : 0;
}
function readySky(seed, title, sub) {
  for (let k = 0; k < 8; k++) { const lv = genSky(seed + '#' + k, title, sub), shots = checkSky(lv); if (shots && shots <= 4) { lv.par = shots; return lv; } }
  const lv = genSky(seed + '#easy', title, sub); lv.bodies = lv.bodies.slice(0, 3).map(b => Object.assign({}, b, { orbit: b.orbit && Object.assign({}, b.orbit, { around: 0 }) })); lv.par = Math.max(1, checkSky(lv) || 3); return lv;
}
function busy(text, then) { $('busyT').textContent = text; $('busy').classList.remove('hide'); setTimeout(() => { try { then(); } finally { $('busy').classList.add('hide'); } }, 60); }
function todaySky() {
  audio(); const key = todayKey();
  busy('Pip is drawing today\'s sky...', () => { dayL = readySky('day:' + key, 'Today\'s Sky', new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })); dayL.today = key; startLevel(DAY); });
}
function surpriseSky() {
  audio();
  busy('Pip is drawing a surprise sky...', () => { dayL = readySky('surprise:' + Date.now() + ':' + Math.random(), 'Surprise Sky', 'A brand new sky, just for now'); startLevel(DAY); });
}
// real constellations (star positions are drawn by hand, close to how they look in the sky)
const CONS = [
  { name: 'the Big Dipper', icon: '🥄', fact: 'The Big Dipper is part of a bigger star picture called the Great Bear. The two stars at the end of its bowl point to the North Star.',
    stars: [[0, 0], [0.1, 1.2], [1.5, 1.5], [1.6, 0.5], [2.7, 0.3], [3.7, 0.35], [4.8, 0.9]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]] },
  { name: 'Cassiopeia', icon: '👑', fact: 'Cassiopeia looks like a W. It is named for a queen in old stories from Greece, and it goes around the North Star all night.',
    stars: [[0, 0.4], [1, 1.4], [2, 0.6], [3, 1.5], [4, 0]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { name: 'Orion', icon: '🏹', fact: 'Orion is named for a hunter in old stories from Greece. The three stars in a row are his belt, and Betelgeuse, on his shoulder, is a giant red star.',
    stars: [[0, 0], [2.2, 0.2], [0.9, 2.2], [1.3, 2.05], [1.7, 1.9], [0.5, 4.1], [2.7, 3.8]], lines: [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]], red: 0 },
  { name: 'Cygnus the Swan', icon: '🦢', fact: 'Cygnus is the Swan, flying along the Milky Way. Its brightest stars also make a shape called the Northern Cross.',
    stars: [[0, 0], [1.3, 1.3], [3.0, 3.3], [0, 2.6], [2.5, -0.1]], lines: [[0, 1], [1, 2], [3, 1], [1, 4]] },
  { name: 'the Little Dipper', icon: '⭐', fact: 'The North Star, Polaris, is at the end of the Little Dipper\'s handle. It stays in almost the same spot in the sky all night.',
    stars: [[0, 0], [1, 0.3], [1.9, 0.8], [2.6, 1.4], [3.6, 1.7], [3.9, 0.7], [2.9, 0.5]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], big: 0 }
];
const CONS_TOTAL = CONS.reduce((s, c) => s + c.stars.length, 0);
function consOf(k) { let i = 0; for (const c of CONS) { if (k < i + c.stars.length) return { c, j: k - i, start: i }; i += c.stars.length; } return null; }
const nightG = new THREE.Group(); nightG.visible = false; scene.add(nightG);
const NIGHT = { ci: 0, fresh: -1, stars: [] };
function drawNight() {
  while (nightG.children.length) nightG.remove(nightG.children[0]);
  const c = CONS[NIGHT.ci], start = CONS.slice(0, NIGHT.ci).reduce((s, x) => s + x.stars.length, 0);
  const xs = c.stars.map(p => p[0]), ys = c.stars.map(p => p[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), tall = camera.aspect < 1;
  const sc = Math.min((tall ? 22 : 30) / Math.max(w, 0.1), (tall ? 22 : 15) / Math.max(h, 0.1)), mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
  const pos = c.stars.map(([x, y]) => songPos((x - mx) * sc, -(y - my) * sc + (tall ? 1.5 : 1), new THREE.Vector3()));
  const litN = clamp(S.cstars - start, 0, c.stars.length);
  NIGHT.stars = pos.map((p, j) => {
    const lit = j < litN, g = new THREE.Group(); g.position.copy(p); nightG.add(g);
    const col = c.red === j ? 0xff9a6a : 0xfff4d0;
    const core = glow(col, lit ? (c.big === j ? 3.4 : 2.6) : 1.1, lit ? 1 : 0.5); g.add(core);
    const halo = glow(col, lit ? 7 : 2, lit ? 0.45 : 0.12); g.add(halo);
    return { g, core, halo, lit, pop: start + j === NIGHT.fresh ? 1.6 : 0, next: !lit && j === litN };
  });
  const seg = [];
  c.lines.forEach(([a, b]) => { if (a < litN && b < litN) seg.push(pos[a], pos[b]); });
  if (seg.length) nightG.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.55 })));
  const done = litN === c.stars.length;
  $('nightSub').textContent = c.icon + ' ' + c.name[0].toUpperCase() + c.name.slice(1) + ': ' + litN + ' of ' + c.stars.length + ' stars lit' + (done ? ' ✓' : '');
  $('nightFact').innerHTML = done ? '💡 ' + c.fact : litN ? 'Wake Today\'s Sky each day to light the next star. When every star is lit, you will learn about ' + c.name + '!' : 'Wake Today\'s Sky to light the first star of ' + c.name + '!';
  const box = $('consChips'); box.innerHTML = '';
  let at = 0;
  CONS.forEach((cc, i) => {
    const n = clamp(S.cstars - at, 0, cc.stars.length); at += cc.stars.length;
    const b = document.createElement('button'), open = i === 0 || S.cstars >= CONS.slice(0, i).reduce((s, x) => s + x.stars.length, 0);
    b.className = 'chip' + (i === NIGHT.ci ? ' on' : '') + (open ? '' : ' lock'); b.textContent = (open ? cc.icon : '🔒') + ' ' + (n === cc.stars.length ? '✓' : n + '/' + cc.stars.length);
    b.addEventListener('click', () => { if (open) { NIGHT.ci = i; NIGHT.fresh = -1; drawNight(); } });
    box.appendChild(b);
  });
  $('bNightDay').classList.toggle('hide', !!S.daily[todayKey()]);
}
function openNight(fresh) {
  audio(); clearTimeout(winT);
  game.state = 'night'; game.aim = null; level.visible = false; sunGroup.visible = false; nightG.visible = true;
  ['title', 'win', 'hud', 'pip', 'shop', 'make', 'song'].forEach(id => $(id).classList.add('hide')); $('night').classList.remove('hide');
  const k = Math.max(0, Math.min(CONS_TOTAL - 1, S.cstars - (fresh ? 1 : 0)));
  NIGHT.ci = CONS.indexOf((consOf(fresh ? S.cstars - 1 : Math.min(S.cstars, CONS_TOTAL - 1)) || consOf(k)).c); NIGHT.fresh = fresh ? S.cstars - 1 : -1;
  drawNight();
  if (fresh) [0, 4, 7, 9].forEach((s, i) => tone(SCALE[s], 1.2, 0.08, 'sine', 0.4 + i * 0.15));
}
function nightFrame(dt, now) {
  for (const s of NIGHT.stars) {
    s.pop = Math.max(0, s.pop - dt * 0.8);
    const tw = s.lit ? 1 + 0.08 * Math.sin(now * 0.004 + s.g.position.x) : s.next ? 1 + 0.5 * (0.5 + 0.5 * Math.sin(now * 0.005)) : 1;
    s.g.scale.setScalar(tw + s.pop * 1.2);
  }
}
$('bDay').addEventListener('click', todaySky);
$('bSurprise').addEventListener('click', surpriseSky);
$('bNight').addEventListener('click', () => openNight(false));
$('bNightDay').addEventListener('click', todaySky);
$('bNightDone').addEventListener('click', () => home());

/* ----------------------------- Space Album: a card for every real world you wake -----------------------------
   Each world woken in a level gets a card with a picture and a true fact. Tap a card to see the world big
   and spinning. Pretend worlds (in Dancing Stars and the Black Hole) are labeled pretend. */
const FACTS = {
  'Mercury': 'Mercury is the smallest planet and the closest to the Sun. It has almost no air.',
  'Venus': 'Venus spins backward compared to most planets, so there the Sun comes up in the west.',
  'Earth': 'Earth is the only planet we know of with oceans of water on top. It is our home!',
  'Moon': 'The Moon is about 4 times narrower than Earth. Twelve astronauts have walked on it.',
  'Mars': 'Mars has the biggest canyon we know of. Robots called rovers drive around on Mars today.',
  'Phobos': 'Phobos is so close to Mars that it goes all the way around Mars 3 times a day.',
  'Deimos': 'Deimos is one of the smallest moons we know of. It is only about as wide as a big city.',
  'Ceres': 'Ceres is a dwarf planet. A spacecraft called Dawn visited it and found bright, salty spots.',
  'Vesta': 'Vesta is one of the biggest things in the asteroid belt. It has a giant mountain near its south pole.',
  'Pallas': 'Pallas is a big asteroid. Its path around the Sun is very tilted.',
  'Jupiter': 'Jupiter has more than 90 moons, and a giant storm called the Great Red Spot.',
  'Io': 'Io has more volcanoes than anywhere else we know. Some shoot stuff high up into space.',
  'Europa': 'Europa has a shell of ice with a big ocean of water hiding under it.',
  'Ganymede': 'Ganymede is the biggest moon of all. It is even bigger than the planet Mercury!',
  'Callisto': 'Callisto is covered with craters. It is one of the most cratered places we know.',
  'Saturn': 'Saturn has more moons than any other planet, and the biggest, brightest rings.',
  'Enceladus': 'Enceladus shoots fountains of icy water out into space from near its south pole.',
  'Titan': 'Titan is the only moon with thick air. It rains there, but the rain is not water.',
  'Uranus': 'Uranus has the coldest air of any planet. It is a pale blue-green ice giant.',
  'Miranda': 'Miranda has one of the tallest cliffs we know of, much taller than any on Earth.',
  'Titania': 'Titania is the biggest moon of Uranus.',
  'Neptune': 'Neptune is the farthest planet from the Sun. People found it by doing math before anyone saw it!',
  'Triton': 'Triton is so cold that it has geysers of icy nitrogen. Neptune may have caught it long ago.',
  'Pluto': 'Pluto is a dwarf planet with a big icy plain shaped like a heart.',
  'Charon': 'Charon is Pluto\'s biggest moon. It is about half as wide as Pluto.',
  'Proxima d': 'Proxima d is a small planet, lighter than Earth, that goes around its star in about 5 days.',
  'Proxima b': 'Proxima b is the closest planet we know of outside our solar system.',
  'TRAPPIST-1 e': 'TRAPPIST-1 e is not too hot and not too cold for water, which makes scientists very curious about it.',
  'Kepler-16b': 'Kepler-16b goes around two stars. It is about as heavy as Saturn.',
  '51 Pegasi b': '51 Pegasi b is a hot giant planet. Finding it won a Nobel Prize in 2019.',
  'Kepler-90 i': 'Kepler-90 i was found in 2017 by a computer program that learned to spot planets.',
  'S2': 'S2 zooms around the giant black hole every 16 years. Watching it helped prove the black hole is there, and won a Nobel Prize.',
  'Our Milky Way': 'Our home galaxy! The Sun is one of its hundreds of billions of stars.',
  'The Large Magellanic Cloud': 'The Large Magellanic Cloud is a small galaxy that goes around ours. People in the south can see it with just their eyes.',
  'The Small Magellanic Cloud': 'The Small Magellanic Cloud is another little galaxy near ours. It is easy to see from the south, too.',
  'The Andromeda Galaxy': 'Andromeda is one of the farthest things you can see with just your eyes. Its light takes about 2.5 million years to reach us.',
  'The Triangulum Galaxy': 'Triangulum is the third biggest galaxy in our group of galaxies, called the Local Group.'
};
const LEVEL_FACTS = {
  10: 'This world is pretend, made up for the game. Real planets that go around two stars have been found, though!',
  11: 'This world is pretend, made up for the game. A real world would need to stay far away from a black hole!',
  13: 'One of the seven planets of TRAPPIST-1. They are so close together that from one, the others would look as big as our Moon in the sky.',
  16: 'One of four giant planets around HR 8799. Each one is several times heavier than Jupiter.',
  17: 'One of the 8 planets around the star Kepler-90, the same number of planets as our solar system.',
  18: 'A baby star, just being born from gas and dust. Our Sun was a baby star like this about 4.6 billion years ago.',
  19: 'A planet around a pulsar. Planets like this were the first ever found outside our solar system, in 1992.',
  20: 'A star zooming around Sagittarius A*, the giant black hole in the middle of our galaxy.'
};
let ALBUM = null;
function albumList() {
  if (ALBUM) return ALBUM;
  const seen = new Set(); ALBUM = [];
  LEVELS.forEach((lv, li) => lv.bodies.forEach(d => {
    if (d.star || d.hole) return;
    const key = d.say || d.name; if (seen.has(key)) return; seen.add(key);
    ALBUM.push({ key, d, li, fact: FACTS[key] || LEVEL_FACTS[li] || lv.fact, pretend: li === 10 || li === 11 });
  }));
  return ALBUM;
}
// cards from before the album existed: every world in a level you have finished
LEVELS.forEach((lv, li) => { if (S.stars[li]) lv.bodies.forEach(d => { if (!d.star && !d.hole) S.album[d.say || d.name] = 1; }); });
const thumbs = {};
function thumb(e) {
  if (thumbs[e.key]) return thumbs[e.key];
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = e.d;
  if (d.galaxy) { g.fillStyle = '#000'; g.globalCompositeOperation = 'lighter'; g.drawImage((d.irregular ? cloudyTex : galaxyTex).image, 0, 0, 128, 128); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#' + new THREE.Color(d.color).getHexString(); g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'destination-in'; g.drawImage((d.irregular ? cloudyTex : galaxyTex).image, 0, 0, 128, 128); }
  else if (d.baby) { const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, '#fff'); rg.addColorStop(0.35, '#' + new THREE.Color(d.color).getHexString()); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); }
  else {
    const R = d.rings ? 36 : 54, tex = surface(d.look, d.color).image;
    if (d.rings) { g.strokeStyle = 'rgba(230,210,170,.85)'; g.lineWidth = 9; g.beginPath(); g.ellipse(64, 64, 60, 16, -0.3, 0, Math.PI * 2); g.stroke(); }
    g.save(); g.beginPath(); g.arc(64, 64, R, 0, 7); g.clip(); g.drawImage(tex, 0, 0, tex.width / 2, tex.height, 64 - R, 64 - R, R * 2, R * 2);
    const sh = g.createRadialGradient(64 - R * 0.4, 64 - R * 0.4, R * 0.1, 64, 64, R); sh.addColorStop(0, 'rgba(255,255,255,.25)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 128); g.restore();
    if (d.rings) { g.strokeStyle = 'rgba(230,210,170,.85)'; g.lineWidth = 9; g.beginPath(); g.ellipse(64, 64, 60, 16, -0.3, 0, Math.PI); g.stroke(); }
  }
  return (thumbs[e.key] = c.toDataURL());
}
function albumCount() { const l = albumList(); return [l.filter(e => S.album[e.key]).length, l.length]; }
function openAlbum() {
  audio(); clearTimeout(winT); stopLook();
  game.state = 'album'; level.visible = false; sunGroup.visible = false;
  ['title', 'win', 'hud', 'pip', 'look'].forEach(id => $(id).classList.add('hide')); $('album').classList.remove('hide');
  const [n, all] = albumCount(); $('albumSub').textContent = n + ' of ' + all + ' cards. Wake worlds in the levels to get more!';
  const box = $('albumGrid'); box.innerHTML = '';
  let ch = -1;
  albumList().forEach((e, i) => {
    const c = LEVELS[e.li].chapter || (e.li >= 10 ? 1 : 0);
    if (c !== ch) { ch = c; const h = document.createElement('div'); h.className = 'chap'; h.textContent = CHAPTERS[c]; box.appendChild(h); }
    const got = !!S.album[e.key], b = document.createElement('button');
    b.className = 'acard' + (got ? '' : ' lock');
    b.innerHTML = '<img alt="" src="' + thumb(e) + '">' + (got ? e.key : '?') + '<small>' + (got ? LEVELS[e.li].name : 'Level ' + (e.li + 1)) + '</small>';
    b.addEventListener('click', () => { if (got) openLook(i); else { toast('Wake it in level ' + (e.li + 1) + '!'); tone(180, 0.3, 0.06, 'triangle'); } });
    box.appendChild(b);
  });
}
const lookG = new THREE.Group(); lookG.visible = false; scene.add(lookG);
let lookI = 0, lookMesh = null;
function openLook(i) {
  audio(); lookI = i; const e = albumList()[i], d = e.d;
  game.state = 'look'; $('album').classList.add('hide'); $('look').classList.remove('hide');
  while (lookG.children.length) lookG.remove(lookG.children[0]);
  const tall = camera.aspect < 1, size = tall ? 6.5 : 5.2, g = new THREE.Group(); lookG.add(g);
  if (d.galaxy) { lookMesh = new THREE.Mesh(new THREE.CircleGeometry(size * 1.5, 64), new THREE.MeshBasicMaterial({ map: d.irregular ? cloudyTex : galaxyTex, color: d.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); lookMesh.rotation.x = -Math.PI / 2 + 0.6; g.add(lookMesh); lookMesh.userData.flat = true; }
  else if (d.baby) { lookMesh = new THREE.Mesh(new THREE.SphereGeometry(size * 0.45, 40, 28), new THREE.MeshBasicMaterial({ color: d.color })); g.add(lookMesh); g.add(glow(d.color, size * 3.5, 0.9)); }
  else {
    lookMesh = new THREE.Mesh(new THREE.SphereGeometry(size, 64, 40), new THREE.MeshStandardMaterial({ map: surface(d.look, d.color), roughness: 0.85, emissive: new THREE.Color(d.color), emissiveIntensity: 0.12 })); lookMesh.rotation.z = 0.25; g.add(lookMesh);
    if (d.rings) { const s = size / d.r, ring = new THREE.Mesh(new THREE.RingGeometry(d.rings[0] * s, d.rings[1] * s, 96), new THREE.MeshBasicMaterial({ color: 0xe8d8a8, transparent: true, opacity: 0.65, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.rotateOnWorldAxis(tall ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0), tall ? -1.1 : -1.1); if (d.ringTilt) ring.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), 1.2); g.add(ring); }
    g.add(glow(d.color, size * 3, 0.25));
  }
  songPos(0, tall ? 5 : 3.5, g.position); g.position.y = 2;
  lookG.visible = true; sunLight.position.set(-20, 18, -10); sunLight.intensity = 2.4; starLight.intensity = 0;
  $('lookName').textContent = (e.d.say || e.d.name); $('lookFrom').textContent = (e.pretend ? 'Pretend world · ' : '') + 'from ' + LEVELS[e.li].icon + ' ' + LEVELS[e.li].name;
  $('lookFact').textContent = '💡 ' + e.fact;
  tone(noteOfKey(i), 1.0, 0.08, 'sine');
}
const noteOfKey = (i) => SCALE[i % SCALE.length];
function stepLook(k) { const l = albumList(); let i = lookI; for (let n = 0; n < l.length; n++) { i = (i + k + l.length) % l.length; if (S.album[l[i].key]) { openLook(i); return; } } }
function stopLook() { lookG.visible = false; $('look').classList.add('hide'); }
$('bAlbum').addEventListener('click', openAlbum);
$('bAlbumDone').addEventListener('click', () => { $('album').classList.add('hide'); home(); });
$('bLookBack').addEventListener('click', openAlbum);
$('bPrev').addEventListener('click', () => stepLook(-1));
$('bNextCard').addEventListener('click', () => stepLook(1));

/* ----------------------------- the Grand Finale -----------------------------
   After the last level: the camera rises and circles our whole, awake solar system while the Great Song
   plays on the planets (each one glows as it sings), with fireworks in every planet's color. Then a
   Little Comet Captain card shows everything you did. */
const FIN = { t: 0, notes: [], fire: 0, end: 34 };
const finaleOpen = () => !!S.stars[LEVELS.length - 1];
// the Great Song: a little tune on the Sky Song keys (0 Neptune ... 7 Mercury, 8 Moon, 10 the stars)
const GREAT_SONG = [[5, 1], [6, 1], [7, 2], [6, 1], [5, 1], [4, 2], [3, 1], [4, 1], [5, 2], [2, 2],
  [3, 1], [4, 1], [5, 1], [6, 1], [7, 2], [8, 2], [7, 1], [6, 1], [5, 1], [3, 1], [2, 2], [0, 2], [10, 2], [5, 4]];
function finale() {
  if (!finaleOpen()) { toast('Finish level ' + LEVELS.length + ' first!'); return; }
  audio(); clearTimeout(winT);
  ['title', 'win', 'hud', 'pip', 'album', 'look', 'night', 'make', 'song', 'shop'].forEach(id => $(id).classList.add('hide'));
  buildLevel(LEVELS.length - 1); level.visible = true; sunGroup.visible = false;
  bodies.forEach(b => { b.awake = true; b.wake = 1; }); dusts.forEach(d => d.g.visible = false);
  level.children.forEach(c => { if (c.geometry && c.geometry.type === 'TorusGeometry') c.visible = false; });
  while (orbitG.children.length) orbitG.remove(orbitG.children[0]);
  for (const b of bodies) if (b.orbit) { const c = bodies[0], pts = []; for (let k = 0; k <= 128; k++) { const a = k / 128 * Math.PI * 2; pts.push(new THREE.Vector3(c.x + Math.cos(a) * b.orbit.R, 0, c.z + Math.sin(a) * b.orbit.R)); } orbitG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: b.color, transparent: true, opacity: 0.3 }))); }
  orbitG.visible = true;
  game.state = 'finale'; game.li = LEVELS.length - 1; game.t = 0; FIN.t = 0; FIN.fire = 1.5;
  $('finale').classList.remove('hide'); $('finCard').classList.add('hide'); $('bFinSkip').classList.remove('hide');
  $('finT').style.opacity = 0;
  FIN.notes.forEach(clearTimeout); FIN.notes = [];
  let at = 3200;
  for (let rep = 0; rep < 2; rep++) for (const [k, len] of GREAT_SONG) { FIN.notes.push(setTimeout(() => finNote(k), at)); at += len * 300; }
  const say = [[600, 'You woke the whole universe!'], [7000, 'Every world is singing!'], [14000, 'Planets, stars and galaxies...'], [21000, '...all awake, because of you!']];
  say.forEach(([t, s]) => FIN.notes.push(setTimeout(() => { $('finT').textContent = s; $('finT').style.opacity = 1; FIN.notes.push(setTimeout(() => { $('finT').style.opacity = 0; }, 4800)); }, t)));
  FIN.notes.push(setTimeout(finCard, FIN.end * 1000));
}
function finNote(k) {
  if (game.state !== 'finale') return;
  playKey(k, true);
  const name = KEYS[k].name, b = bodies.find(x => x.name === name);
  if (b) { b.pop = 1; bodyPos(b, game.t, _bp); for (let j = 0; j < 24; j++) emitTail(_bp, new THREE.Vector3(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 5)), 1, 0.3, 1.0, new THREE.Color(b.color).toArray()); }
}
function finCard() {
  if (game.state !== 'finale') return;
  $('finT').style.opacity = 0; $('bFinSkip').classList.add('hide');
  const won = LEVELS.filter((l, i) => S.stars[i]).length, stars = Object.keys(S.stars).filter(k => +k >= 0).reduce((s, k) => s + (S.stars[k] || 0), 0), [cards, all] = albumCount();
  $('finStats').innerHTML = '<div><b>' + won + ' / ' + LEVELS.length + '</b>levels</div><div><b>⭐ ' + stars + '</b>stars</div><div><b>📖 ' + cards + ' / ' + all + '</b>album cards</div><div><b>🌌 ' + S.cstars + ' / ' + CONS_TOTAL + '</b>night sky stars</div>';
  $('finCard').classList.remove('hide');
  [0, 2, 4, 5, 7, 9].forEach((s, i) => tone(SCALE[s], 1.4, 0.09, 'triangle', i * 0.1));
}
function endFinale() { FIN.notes.forEach(clearTimeout); FIN.notes = []; $('finale').classList.add('hide'); fitCamera(); home(); }
function finaleFrame(dt, now) {
  FIN.t += dt; game.t += dt;
  const tall = camera.aspect < 1, k = Math.min(1, FIN.t / 10), ang = FIN.t * 0.12, R = 30 + k * 10, h = 22 + k * 10;
  camera.position.set(2 + Math.cos(ang) * R, h, -1 + Math.sin(ang) * R); camera.lookAt(2, 0, -1);
  for (const b of bodies) {
    bodyPos(b, game.t, _bp); b.g.position.copy(_bp);
    if (b.galaxy) b.mesh.rotation.z += dt * 0.25; else if (b.mesh) b.mesh.rotation.y += dt * 0.5;
    b.pop = Math.max(0, (b.pop || 0) - dt * 1.5);
    if (!b.star) { b.mesh.material.color.set(0xffffff); b.mesh.material.emissiveIntensity = 0.2 + b.pop * 0.6; b.halo.material.opacity = 0.5 + b.pop * 0.5; b.g.scale.setScalar(1 + b.pop * 0.5); if (b.ring) b.ring.material.color.set(0xffffff); }
    if (b.wr) b.wr.material.opacity = 0; if (b.zzz) b.zzz.forEach(z => z.material.opacity = 0);
    b.label.material.opacity = 0;
  }
  starLight.position.set(2, 0.5, -1);
  // fireworks in planet colors
  if ((FIN.fire -= dt) <= 0) {
    FIN.fire = rnd(0.35, 0.9);
    const c = new THREE.Color().setHSL(Math.random(), 0.9, 0.65).toArray(), p = new THREE.Vector3(rnd(-12, 16), rnd(4, 12), rnd(-14, 12));
    for (let j = 0; j < 60; j++) { const v = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(4, 7)); emitTail(p, v, 1, 0.1, 1.4, c); tPos[((tNext - 1 + NT) % NT) * 3 + 1] = p.y; }
    tone(rnd(900, 1600), 0.5, 0.025, 'noise', 0, 300);
  }
  // Little Comet flies big loops around the Sun
  const a = FIN.t * 0.5; game.p.set(2 + Math.cos(a) * 16, 0, -1 + Math.sin(a) * 16); game.v.set(-Math.sin(a) * 8, 0, Math.cos(a) * 8);
  awayFromSun.set(game.p.x - 2, 0, game.p.z + 1).normalize();
}
$('bFinale').addEventListener('click', finale);
$('bFinSkip').addEventListener('click', () => { FIN.notes.forEach(clearTimeout); FIN.notes = []; finCard(); });
$('bFinAgain').addEventListener('click', finale);
$('bFinHome').addEventListener('click', endFinale);

/* ----------------------------- aiming: pull back and let go ----------------------------- */
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ndc = new THREE.Vector2();
function toWorld(cx, cy, out) { ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(plane, out); }
const PULL = 2.4, VMAX = 24;
function aimVel(from, to) { const dx = from.x - to.x, dz = from.z - to.z, d = Math.hypot(dx, dz), sp = Math.min(VMAX, d * PULL); return d < 0.01 ? [0, 0] : [dx / d * sp, dz / d * sp]; }
canvas.addEventListener('pointerdown', (e) => {
  audio();
  if (game.state === 'song') { tapSong(e.clientX, e.clientY); return; }
  if (game.state === 'make') { const w = toWorld(e.clientX, e.clientY, new THREE.Vector3()); if (w) makePlace(w.x, w.z); return; }
  if (game.state !== 'aim') return;
  const w = toWorld(e.clientX, e.clientY, new THREE.Vector3()); if (!w) return;
  game.aim = { id: e.pointerId, from: w.clone(), to: w.clone() };
  try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
});
canvas.addEventListener('pointermove', (e) => {
  if (!game.aim || e.pointerId !== game.aim.id) return;
  const w = toWorld(e.clientX, e.clientY, new THREE.Vector3()); if (w) game.aim.to.copy(w);
});
function release(e) {
  if (!game.aim || e.pointerId !== game.aim.id) return;
  const [vx, vz] = aimVel(game.aim.from, game.aim.to); game.aim = null;
  if (Math.hypot(vx, vz) > 2.5) launch(vx, vz);
}
canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);

/* ----------------------------- camera ----------------------------- */
function fitCamera() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  // fit the play area (about 36 x 26) to the screen, looking down at an angle
  // on a tall screen the view turns sideways, so the long side of the play area runs up the screen (and you launch from the bottom)
  const tall = camera.aspect < 1, halfW = tall ? 14 : 19, halfH = tall ? 18.5 : 14, fov = camera.fov * Math.PI / 180;
  const needH = Math.max(halfH, halfW / camera.aspect) * 1.08;
  const dist = needH / Math.tan(fov / 2) * 1.02;
  const tilt = 0.95;                                 // about 54 degrees down
  if (tall) { camera.position.set(-Math.cos(tilt) * dist * 0.92 - 1, Math.sin(tilt) * dist, 0); camera.lookAt(-1.2, 0, 0); }
  else { camera.position.set(0, Math.sin(tilt) * dist, Math.cos(tilt) * dist * 0.92 + 1); camera.lookAt(0, 0, 1.2); }
  camera.updateProjectionMatrix();
}
addEventListener('resize', () => { if (game.state !== 'finale') fitCamera(); else { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } if (game.state === 'song') buildSong(); if (game.state === 'night') drawNight(); });

/* ----------------------------- each frame ----------------------------- */
let last = performance.now();
const _a = { x: 0, z: 0 }, _v = new THREE.Vector3(), awayFromSun = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, (now - last) / 1000); last = now;
  const playing = game.state !== 'title' && game.state !== 'shop' && game.state !== 'song' && game.state !== 'make' && game.state !== 'night' && game.state !== 'album' && game.state !== 'look' && game.state !== 'finale';
  if (game.state === 'finale') finaleFrame(dt, now);
  if (game.state === 'look' && lookMesh) { if (lookMesh.userData.flat) lookMesh.rotation.z += dt * 0.2; else lookMesh.rotation.y += dt * 0.35; }
  if (game.state === 'night') nightFrame(dt, now);
  if (game.state === 'make') { game.t += dt; for (const b of bodies) { bodyPos(b, game.t, _bp); b.g.position.copy(_bp); if (b.mesh) b.mesh.rotation.y += dt * 0.4; if (b.zzz) b.zzz.forEach(z => z.material.opacity = 0); if (b.wr) b.wr.material.opacity = 0; if (!b.star && !b.hole) { b.mesh.material.color.set(0xffffff); b.mesh.material.emissiveIntensity = 0.18; b.halo.material.opacity = 0.4; b.label.material.opacity = 0.9; if (b.ring) b.ring.material.color.set(0xffffff); } } const mid = bodies[0]; starLight.position.set(mid.g.position.x, 0.5, mid.g.position.z); }
  if (game.state === 'song') songFrame(dt, now);
  if (playing && L) {
    // fly: fixed little steps, with the worlds' clock moving exactly with them, so a launch always flies the same
    // path (the one the dotted line showed)
    if (game.state === 'fly') {
      game.acc += dt;
      while (game.acc >= STEP && game.state === 'fly') {
        game.acc -= STEP;
        accel(game.p.x, game.p.z, game.t, _a); game.v.x += _a.x * STEP; game.v.z += _a.z * STEP;
        if (L.clouds || L.beams) { XS.vx = game.v.x; XS.vz = game.v.z; if (extras(game.p.x, game.p.z, game.t, XS)) { tone(600, 0.35, 0.1, 'sawtooth', 0, 1400); toast('Zoom!'); } game.v.x = XS.vx; game.v.z = XS.vz; }
        game.p.x += game.v.x * STEP; game.p.z += game.v.z * STEP; game.flyT += STEP; game.t += STEP;
        for (const b of bodies) if (!b.awake && !b.star && !b.hole) { bodyPos(b, game.t, _bp); if (Math.hypot(_bp.x - game.p.x, _bp.z - game.p.z) < wakeR(b)) wakeUp(b); }
        for (const d of dusts) if (!d.got && Math.hypot(d.x - game.p.x, d.z - game.p.z) < 0.9) { d.got = true; game.dust++; d.g.visible = false; sfx.dust(); hud(); }
        const hit = touch(game.p.x, game.p.z, game.t, game.flyT);
        if (hit) { if (hit.crash) { sfx.crash(); for (let k = 0; k < 50; k++) emitTail(game.p, new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 7)), 1, 0.5, 1, [1, 0.8, 0.5]); toast(hit.crash.hole ? 'Gulp! Too close!' : 'Bonk! Try again!'); } backToNest(!!hit.crash); }
      }
    } else if (game.state === 'reset') {
      game.t += dt; game.resetT -= dt;
      if (game.resetT <= 0) { game.state = 'aim'; game.p.set(L.start[0], 0, L.start[1]); game.v.set(0, 0, 0); }
    } else if (game.state === 'aim') {
      if (!game.aim && !game.hold) game.t += dt;      // the worlds hold still while you aim (and while Pip shows a way), so the dotted path is exact
      game.p.set(L.start[0], 0, L.start[1]);
    }
    // the worlds move along their orbits and wake up slowly
    for (const b of bodies) {
      bodyPos(b, game.t, _bp); b.g.position.copy(_bp);
      if (b.galaxy) b.mesh.rotation.z += dt * 0.25; else if (b.mesh) b.mesh.rotation.y += dt * (b.star ? 0.3 : 0.4);
      if (camera.aspect < 1) b.label.position.set(-(b.r + 0.95), 0, 0); else b.label.position.set(0, 0, b.r + 0.8);     // the name sits under each world
      if (b.disk) b.disk.rotation.z += dt * 0.9;
      b.wake = clamp(b.wake + (b.awake ? dt / 1.2 : -dt), 0, 1);
      if (!b.star && !b.hole) {
        const k = b.wake;
        if (b.baby) b.mesh.material.color.copy(babyDim).lerp(new THREE.Color(b.color), k);
        else if (b.galaxy) b.mesh.material.color.copy(sleepCol).lerp(new THREE.Color(b.color), k);
        else { b.mesh.material.color.copy(sleepCol).lerp(new THREE.Color(0xffffff), k); b.mesh.material.emissiveIntensity = 0.06 + k * 0.12; }
        b.halo.material.opacity = k * (b.baby ? 0.85 : 0.55); b.label.material.opacity = 0.45 + k * 0.5;
        if (b.ring) b.ring.material.color.copy(sleepCol).lerp(new THREE.Color(0xffffff), k);
        if (b.wr) b.wr.material.opacity = (1 - k) * (0.18 + 0.1 * Math.sin(now * 0.004 + b.i));
        // sleepy z z z floating up from sleeping worlds
        b.zzz.forEach((z, j) => { const ph = ((now * 0.00045 + j / 3 + b.i * 0.37) % 1); z.position.set(b.r * 0.6 + ph * 1.2, b.r + ph * 2.2, -b.r * 0.4 - ph * 0.8); z.material.opacity = (1 - k) * Math.sin(ph * Math.PI) * 0.9; });
      }
    }
    { const mid = bodies.find(b => b.star); if (mid) starLight.position.set(mid.g.position.x, 0.5, mid.g.position.z); }
    for (const r of rocks) r.m.rotation.y += dt * r.spin;
    if (beamG) { bodyPos(bodies[L.beams.around], game.t, _bp); beamG.position.set(_bp.x, 0.1, _bp.z); beamG.rotation.y = -beamAngle(game.t); }
    for (const d of dusts) if (!d.got) { d.core.rotation.y += dt * 2; d.g.position.y = Math.sin(now * 0.003 + d.x) * 0.15; }
    song(dt);
  }
  // the comet and its tail (which points away from the Sun)
  comet.visible = (playing && game.state !== 'reset') || game.state === 'song' || game.state === 'finale';
  comet.position.copy(game.p);
  if (L) { if (L.noSun) awayFromSun.copy(game.v).negate().normalize(); else awayFromSun.set(game.p.x - L.sun[0], 0, game.p.z - L.sun[1]).normalize(); }
  // in the shop, Little Comet flies loops so you can see the tail you picked
  const loop = game.state === 'shop' || game.state === 'title' || game.state === 'album';
  if (loop) {
    const a = now * 0.0011, tall = camera.aspect < 1, R = tall ? 7 : 8.5;
    const cx = tall ? 8 : 0, cz = tall ? 0 : -6.5;
    game.p.set(cx + Math.cos(a) * R, 0, cz + Math.sin(a) * R * 0.55);
    game.v.set(-Math.sin(a) * R, 0, Math.cos(a) * R * 0.55).multiplyScalar(1.1);
    awayFromSun.copy(game.v).negate().normalize();
    comet.visible = true; comet.scale.setScalar(2.4);
  } else comet.scale.setScalar(game.state === 'song' ? 1.8 : game.state === 'finale' ? 2.2 : 1.5);
  if (game.state === 'song') awayFromSun.copy(game.v).negate().normalize();
  const tc = tailCols(now);
  const flying = game.state === 'fly' || loop || game.state === 'song' || game.state === 'finale';
  if ((playing && (game.state === 'fly' || game.state === 'aim')) || loop || game.state === 'song' || game.state === 'finale') {
    const sp = game.v.length();
    emitTail(game.p, _v.copy(awayFromSun).multiplyScalar(flying ? 3 + sp * 0.1 : 1.2).addScaledVector(game.v, 0.25), flying ? 6 : 2, 0.35, flying ? 1.1 : 0.6, tc.main);
    if (flying) emitTail(game.p, _v.copy(game.v).multiplyScalar(-0.15), 2, 0.25, 0.7, tc.dust);    // a dusty tail along its path
    if (flying && S.spark !== 'none' && (sEvery -= dt) <= 0) { sEvery = 0.07; emitSpark(game.p); }
  }
  for (let i = 0; i < NS; i++) { if (sLife[i] <= 0) continue; sLife[i] -= dt; sPos[i * 3 + 1] += dt * 0.5; if (sLife[i] <= 0) sPos[i * 3 + 1] = -999; }
  sGeo.attributes.position.needsUpdate = true; sparkPts.visible = S.spark !== 'none';
  // Little Comet's face
  happyT -= dt;
  const pullHard = game.aim && Math.hypot(game.aim.from.x - game.aim.to.x, game.aim.from.z - game.aim.to.z) * PULL > VMAX * 0.7;
  face.material.map = happyT > 0 ? FACES.happy : pullHard ? FACES.wow : (now % 3600) < 140 ? FACES.blink : FACES.open;
  for (let i = 0; i < NT; i++) {
    if (tLife[i] <= 0) continue;
    tLife[i] -= dt; tPos[i * 3] += tVel[i].x * dt; tPos[i * 3 + 1] += tVel[i].y * dt; tPos[i * 3 + 2] += tVel[i].z * dt;
    const f = Math.max(0, tLife[i] / tMax[i]); tCol[i * 3] *= 0.985 + 0.015 * f; tCol[i * 3 + 1] *= 0.985 + 0.015 * f; tCol[i * 3 + 2] *= 0.985 + 0.015 * f;
    if (tLife[i] <= 0) tPos[i * 3 + 1] = -999;
  }
  tGeo.attributes.position.needsUpdate = true; tGeo.attributes.color.needsUpdate = true;
  // aiming: the pull band and the dotted path
  const aiming = game.state === 'aim' && game.aim;
  aimDots.visible = band.visible = !!aiming;
  if (aiming) {
    const [vx, vz] = aimVel(game.aim.from, game.aim.to);
    const pts = simulate(game.p.x, game.p.z, vx, vz, game.t, S.helper ? 3.6 : 2.6);
    const onIt = PIP.help && Math.hypot(vx - PIP.help.vx, vz - PIP.help.vz) < 1.3;
    aimDots.material.color.set(onIt ? 0xffd24a : 0xbff8ff);
    if (onIt && !game.aim.cheered) { game.aim.cheered = true; pipSay('Yes! That is it! Let go!', 2500); tone(SCALE[7], 0.25, 0.06, 'sine'); }
    for (let i = 0; i < NAIM; i++) { const q = pts[Math.min(i, pts.length - 1)] || [game.p.x, game.p.z]; aimPos[i * 3] = q[0]; aimPos[i * 3 + 1] = i < pts.length ? 0.05 : -999; aimPos[i * 3 + 2] = q[1]; }
    aimGeo.attributes.position.needsUpdate = true;
    const bp = band.geometry.attributes.position; bp.setXYZ(0, game.p.x, 0.05, game.p.z); bp.setXYZ(1, game.p.x - vx / PULL, 0.05, game.p.z - vz / PULL); bp.needsUpdate = true;
    cometCore.scale.setScalar(1 + Math.hypot(vx, vz) / VMAX * 0.4);
  } else cometCore.scale.setScalar(1);
  if (pullRing.visible) pullRing.scale.setScalar(1 + 0.15 * Math.sin(now * 0.008));
  renderer.render(scene, camera);
}

fitCamera();
buildLevel(Math.min(S.last || 0, LEVELS.length - 1));
drawLevels(); wearLook(); level.visible = false; sunGroup.visible = false;
export const BUILD = { n: 10, date: '2026-12-18', note: 'The Grand Finale: our whole solar system as the last level, then a show where every world sings the Great Song.' };
{ const el = document.getElementById('build'); if (el) el.textContent = 'Build ' + BUILD.n + ' · ' + BUILD.date; }
window.COMET = { ok: true, BUILD, game, LEVELS, S, startLevel, launch, simulate, finale, endFinale, FIN, openAlbum, openLook, albumList, albumCount, extrasTest: (x, z, t, vx, vz) => { const s = { vx, vz, cool: 0 }; extras(x, z, t, s); return Math.hypot(s.vx, s.vz); }, genSky, checkSky, readySky, todaySky, surpriseSky, openNight, todayKey, CONS, CONS_TOTAL, get dayL() { return dayL; }, playSky: (lv) => { dayL = lv; startLevel(DAY); }, openMake, makePlace, flyMySky, MAKE, WORLD_KINDS, openShop, closeShop, shopPick, pipHelp, PIP, openSong, closeSong, playKey, keyScreen: (i) => { const p = SONG.keys[i].g.getWorldPosition(new THREE.Vector3()).project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }, startRec, stopRec, playSong, pipSong, KEYS, SONG, TAILS, SPARKS, get bodies() { return bodies; }, wakeR, bodyPos, home };
requestAnimationFrame((t) => { last = t; frame(t); });
