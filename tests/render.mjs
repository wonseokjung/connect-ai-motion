// Render smoke test: the real pipeline (bundle, Remotion, the browser, ffmpeg) turns the hello example into video.
// Slow (it bundles and may download the browser once), so it is apart from tests/run.mjs. Run: npm run test:render
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {projectPaths} from '../lib/project.mjs';
import {loadData} from '../lib/check.mjs';
import {render, renderStillAt} from '../lib/render.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-render-'));
process.on('exit', () => { try { fs.rmSync(dir, {recursive: true, force: true}); } catch {} });
// file by file, not fs.cpSync(.., {recursive: true}): that silently ends Node 24 on Windows when the kit's path has Korean letters
const copyDir = (from, to) => { fs.mkdirSync(to, {recursive: true}); for (const e of fs.readdirSync(from, {withFileTypes: true})) (e.isDirectory() ? copyDir : fs.copyFileSync)(path.join(from, e.name), path.join(to, e.name)); };
copyDir(path.join(KIT, 'examples', 'hello'), dir);

const P = projectPaths(dir);
fs.mkdirSync(P.out, {recursive: true});
const data = await loadData(P);
const first = data.story.beats[0].id;
const t = Date.now();

// one beat of the 16:9 film at a quarter size: enough to prove every stage runs end to end
const [mp4] = await render(P, data, {aspects: ['16x9'], only: first, scale: 0.25, sheet: false, log: () => {}});
assert.ok(fs.existsSync(mp4), 'mp4 written');
assert.ok(fs.statSync(mp4).size > 2000, `mp4 is ${fs.statSync(mp4).size} bytes`);
assert.ok(!fs.readdirSync(P.out).some((f) => f.includes('.part')), 'no half-written file left');
console.log(`  ok 1 16:9 render of beat "${first}" (${(fs.statSync(mp4).size / 1024).toFixed(0)} KB)`);

// a 9:16 still in the middle of the film
const jpg = await renderStillAt(P, data, {aspect: '9x16', frame: 30, file: path.join(P.out, 'still_9x16.jpg')});
assert.ok(fs.statSync(jpg).size > 2000, `still is ${fs.statSync(jpg).size} bytes`);
console.log(`  ok 2 9:16 still (${(fs.statSync(jpg).size / 1024).toFixed(0)} KB)`);

console.log(`\nrender smoke test passed in ${((Date.now() - t) / 1000).toFixed(0)} s.`);
process.exit(0);
