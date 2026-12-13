// Checks run before each publish: node tests/check.mjs
import {readFileSync, existsSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fail++; };
const m = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));
ok(m.name && m.short_name, 'manifest has a name');
ok(m.display === 'standalone', 'manifest opens full screen');
ok(m.start_url === './' && m.scope === './', 'manifest start and scope are relative (works under /portfolio-builder/)');
const pngSize = (p) => { const b = readFileSync(join(root, p)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
for (const i of m.icons) { const [w, h] = pngSize(i.src); ok(i.sizes === `${w}x${h}`, `icon ${i.src} is ${i.sizes}`); }
ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'), 'manifest has 192 and 512 icons (needed to install on Android)');
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const shell = [...sw.matchAll(/'\.\/([^']*)'/g)].map((x) => x[1]).filter(Boolean);
for (const f of shell) ok(existsSync(join(root, f)), `offline file exists: ${f}`);
const html = readFileSync(join(root, 'index.html'), 'utf8');
for (const ref of ['manifest.webmanifest', 'app.css', 'app.js']) ok(html.includes(ref) && shell.includes(ref), `index.html uses ${ref} and it is cached for offline`);
ok(!/href="\/|src="\//.test(html), 'no root-absolute paths in index.html');
ok(/VERSION = 'pb-v\d+\.\d+\.\d+'/.test(sw), 'service worker has a version number');
console.log(fail ? `\n${fail} check(s) failed` : '\nAll checks passed');
process.exit(fail ? 1 : 0);
