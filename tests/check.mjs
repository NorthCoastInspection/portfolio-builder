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
for (const ref of ['manifest.webmanifest', 'app.css', 'app.js', 'features.js']) ok(html.includes(ref) && shell.includes(ref), `index.html uses ${ref} and it is cached for offline`);
ok(!/href="\/|src="\//.test(html), 'no root-absolute paths in index.html');
ok(/VERSION = 'pb-v\d+\.\d+\.\d+'/.test(sw), 'service worker has a version number');

const plan = JSON.parse(readFileSync(join(root, 'data/plan-steps.json'), 'utf8'));
ok(plan.steps.length === 56, `plan has 56 steps (found ${plan.steps.length})`);
ok(new Set(plan.steps.map((s) => s.id)).size === plan.steps.length, 'plan step ids are unique');
const months = new Set(plan.months.map((m) => m.month));
ok(plan.steps.every((s) => months.has(s.month)), 'every step belongs to a listed month');
ok(plan.months.length === 14 && plan.months[0].month === '2026-12' && plan.months.at(-1).month === '2028-01', 'months run December 2026 to January 2028');
ok(plan.steps.every((s) => s.id === `${s.month}-${String(s.step).padStart(2, '0')}`), 'step ids match the dashboard ids');
ok(plan.steps.every((s) => s.status === 'Not started'), 'all steps start as Not started');
ok(sw.includes("cache: 'reload'"), 'new versions skip the browser cache when saving offline files');
const fbs = JSON.parse(readFileSync(join(root, 'data/feedback-seed.json'), 'utf8'));
ok(fbs.feedback.length === 3 && fbs.points.length === 23 && fbs.summary.length === 29, 'Portfolio Day feedback: 3 reviews, 23 comments, 29 summary points');
ok(fbs.points.every((p) => fbs.feedback.some((f) => f.id === p.feedback)), 'every comment belongs to a review');
ok(fbs.summary.every((x) => x.sources.every((id) => fbs.feedback.some((f) => f.id === id))), 'every summary point names a real review');
console.log(fail ? `\n${fail} check(s) failed` : '\nAll checks passed');
process.exit(fail ? 1 : 0);
