/* Makes a shareable Alpine Snow Globe: one HTML file with the page, three.js,
   the people and their pictures all inside it. Needs no internet.

   usage: node tools/build-snowglobe.js
   writes dist/alpine-snow-globe.html (about 10 MB, so it is not committed).

   Only this shared copy gets the "Cartman's version" button, which opens a
   YouTube video. Keep it out of snowglobe.html: Chance uses the arcade. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = (f, enc = 'utf8') => fs.readFileSync(path.join(ROOT, f), enc);
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('expected exactly one: ' + a); return s.replace(a, () => b); };
const js = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const MIME = { jpg: 'image/jpeg', webp: 'image/webp', json: 'application/json', bin: 'application/octet-stream' };

const files = {};
for (const f of fs.readdirSync(path.join(ROOT, 'globe'))) if (f !== 'poster.jpg') files[f] = `data:${MIME[f.split('.').pop()]};base64,` + read('globe/' + f, 'base64');

// the people come out of the page itself, not over the network
let people = swap(read('snowglobe-people.js'), "from './three.module.min.js'", "from 'three'");
people = swap(people, 'const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + \' \' + r.status); return r; })',
  `const get = async u => { const t = atob(window.GLOBE[u.split('/').pop()].split(',')[1]), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return { arrayBuffer: async () => b.buffer, json: async () => JSON.parse(new TextDecoder().decode(b)) }; }`);
people = swap(people, 'loader.loadAsync(base + u)', 'loader.loadAsync(window.GLOBE[u])');
let main = swap(read('snowglobe.js'), "from './three.module.min.js'", "from 'three'");
main = swap(main, "from './snowglobe-people.js'", "from 'people'");
main = swap(main, "if (window.self === window.top && !/claude/.test(location.hostname)) $('home').hidden = false;", '');

let html = swap(read('snowglobe.html'), '<script type="module" src="snowglobe.js"></script>',
  `<script>document.getElementById('still').remove(); window.GLOBE = ${JSON.stringify(files)};</script>
<script type="importmap">${JSON.stringify({ imports: { three: js(read('three.module.min.js')), people: js(people) } })}</script>
<script type="module">\n${main.replace(/<\/script/gi, '<\\/script')}\n</script>`);
html = swap(html, '<link rel="apple-touch-icon" href="icon-180.png">', '');
const EXTRA = `<style>#cartman{position:fixed;z-index:1;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));display:inline-flex;align-items:center;height:44px;padding:0 17px;border-radius:22px;background:#3a0d14cc;color:#fdf0dc;font:600 16px/1 system-ui,sans-serif;text-decoration:none}#cartman:focus-visible{outline:3px solid #ffd98a;outline-offset:2px}@media(max-width:600px){#cartman{top:calc(max(12px,env(safe-area-inset-top)) + 52px);left:auto;right:max(12px,env(safe-area-inset-right));font-size:15px;padding:0 14px}}</style>
<a id="cartman" href="https://www.youtube.com/watch?v=1p0ptkrc844" target="_blank" rel="noopener" aria-label="Cartman's version of O Holy Night, opens YouTube" onclick="const m=document.getElementById('music');if(m.getAttribute('aria-pressed')==='true')m.click()">Cartman's version</a>`;
html = swap(html, '<a id="home" href="index.html" hidden>Arcade</a>', EXTRA);
// message previews do not run scripts, so they see this picture instead of a loading bar that never fills
html = swap(html, '<div id="load">', `<div id="still" style="position:fixed;inset:0;z-index:9;background:#2a0608;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:18px;text-align:center;font:600 18px/1.4 system-ui,sans-serif;color:#fdf0dc"><img alt="A Christmas snow globe" style="max-width:100%;max-height:76vh;border-radius:14px" src="data:image/jpeg;base64,${read('globe/poster.jpg', 'base64')}"><span>To make it move, open this file in a web browser on a computer.</span></div>\n<div id="load">`);
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist/alpine-snow-globe.html'), html);
console.log(`dist/alpine-snow-globe.html (${(html.length / 1048576).toFixed(1)} MB)`);
