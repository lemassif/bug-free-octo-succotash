/* Makes a playable build of PING!: one self-contained HTML
   file (the page, the game, and the cave engine all inside it)
   that runs from a download, a USB stick or an email attachment, with no internet.

   usage: node tools/build-ping.js
   writes dist/ping.html (the latest build) and
          dist/ping-build-NN.html (this build, kept forever),
   where NN is BUILD.n in ping.js. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(ROOT, 'ping.html'), 'utf8');
const game = fs.readFileSync(path.join(ROOT, 'ping.js'), 'utf8');
const engine = fs.readFileSync(path.join(ROOT, 'ping-engine.js'));
const n = +(game.match(/BUILD = \{ n: (\d+)/) || [0, 0])[1];
if (/^import /m.test(engine.toString())) throw new Error('ping-engine.js must not import anything (it rides inside a data URL)');
// the engine rides along inside an import map, so the game's own import line works unchanged
const map = '<script type="importmap">' + JSON.stringify({ imports: {
  './ping-engine.js': 'data:text/javascript;base64,' + engine.toString('base64') } }) + '</script>';
const tag = '<script type="module" src="ping.js"></script>';
if (!html.includes(tag)) throw new Error('ping.html no longer loads ping.js the expected way');
html = html.replace(tag, () => map + '\n<script type="module">\n' + game.replace(/<\/script/gi, '<\\/script') + '\n</script>');
// a single file has no neighbors: no manifest, no icons, no service worker, and the Arcade button has nowhere to go
html = html.replace(/<link rel="manifest"[^>]*>\n?/, '').replace(/<link rel="apple-touch-icon"[^>]*>\n?/, '')
  .replace(/<script>if \('serviceWorker'[^\n]*<\/script>\n?/, '')
  .replace(/<div class="row"><a class="btn alt" href="index.html"[^>]*>🏠 Arcade<\/a><\/div>/, '');
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const pad = String(n).padStart(2, '0');
fs.writeFileSync(path.join(ROOT, 'dist', 'ping.html'), html);
fs.writeFileSync(path.join(ROOT, 'dist', `ping-build-${pad}.html`), html);
console.log(`build ${n}: dist/ping.html and dist/ping-build-${pad}.html (${(html.length / 1024).toFixed(0)} KB)`);
