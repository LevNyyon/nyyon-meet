// The one check: a real call between two headless Chrome pages with a fake camera and a spoken sound file, against `npm run dev`.
// A meeting (both see each other, chat, recording parts and words arrive) and a podcast (the viewer sees the host and sends nothing).
//   node scripts/smoke.mjs          needs the dev server on :8829 with KEY=local-key in .dev.vars, and a Mac with Chrome and ffmpeg
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const BASE = 'http://localhost:8829', PORT = 9341, dir = mkdtempSync(`${tmpdir()}/meet-smoke-`), wav = `${dir}/hello.wav`;
execFileSync('say', ['-o', `${dir}/say.aiff`, 'Hello, this is a test of the recording. The quick brown fox jumps over the lazy dog.']);
// Chrome only reads a plain wav (and only with its audio sandbox off: the sandbox cannot open the file), and a second of silence at the end gives the recorder a pause to cut at
execFileSync('ffmpeg', ['-loglevel', 'error', '-i', `${dir}/say.aiff`, '-af', 'apad=pad_dur=1.5', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', wav]);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}/profile`, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--disable-features=AudioServiceSandbox', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const api = (path, body) => fetch(`${BASE}${path}`, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer local-key', 'content-type': 'application/json' }, body: body && JSON.stringify(body) }).then(r => r.json());
async function tab(url) {
  const t = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' }).then(r => r.json()), ws = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(); let n = 0;
  await new Promise(ok => ws.onopen = ok);
  ws.onmessage = e => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); };
  return async js => { const id = ++n, r = await new Promise(ok => { wait.set(id, ok); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: `(async () => { ${js} })()`, awaitPromise: true, returnByValue: true } })); }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'page error'); return r.result.result.value; };
}
const join = name => `document.querySelector('form input').value = ${JSON.stringify(name)}; await new Promise(r => setTimeout(r, 1500)); document.querySelector('form button.btn').click(); await new Promise(r => setTimeout(r, 4000));`;
const seen = `return [...document.querySelectorAll('.tile:not(.self) video')].map(v => v.videoWidth)`;
try {
  for (let i = 0; i < 50 && !await fetch(`http://127.0.0.1:${PORT}/json/version`).catch(() => null); i++) await sleep(200);

  const m = await api('/api/meetings', { title: 'Smoke meeting', source: 'smoke', ref: `m${Date.now()}` });
  const a = await tab(m.host_url), b = await tab(m.url); await sleep(1500);
  await a(join('Host Hana')); await b(join('Guest Gil'));
  await b(`document.querySelector('.pane form input') || document.querySelectorAll('.bar .ctl')[4].click(); const i = document.querySelector('.pane form input'); i.value = 'hello from the guest'; document.querySelector('.pane form .btn').click();`);
  await sleep(22000); // long enough for a few 4 second parts and one piece of speech
  const [va, vb] = [await a(seen), await b(seen)];
  assert.ok(va.length === 1 && va[0] > 0, `host does not see the guest: ${va}`); assert.ok(vb.length === 1 && vb[0] > 0, `guest does not see the host: ${vb}`);
  assert.match(await a(`return document.querySelector('.log').innerText`), /hello from the guest/, 'chat did not arrive');
  await a(`document.querySelector('.ctl.out').click(); await new Promise(r => setTimeout(r, 6000));`); await b(`document.querySelector('.ctl.out').click(); await new Promise(r => setTimeout(r, 6000));`);
  let after; for (let i = 0; i < 20; i++) { after = await api(`/api/meetings/${m.id}`); if (after.transcript) break; await sleep(2000); }
  assert.ok(after.recorded, 'no recording parts stored'); assert.ok(after.started_at, 'the call never started');
  assert.match(after.transcript, /test|fox|recording/i, `no words: ${after.transcript}`);
  console.log('meeting ok\n' + after.transcript);

  const p = await api('/api/meetings', { title: 'Smoke podcast', mode: 'podcast' });
  const h = await tab(p.host_url), v = await tab(p.url); await sleep(1500);
  await v(join('Viewer Vera')); await h(join('Host Hana')); await sleep(6000);
  const vv = await v(seen), hv = await h(`return document.querySelectorAll('.tile').length`);
  assert.ok(vv.length === 1 && vv[0] > 0, `viewer does not see the host: ${vv}`); assert.equal(hv, 1, 'the host should only see their own picture');
  assert.equal(await v(`return !!document.querySelector('#share') || !!document.querySelector('[data-k=mic]')`), false, 'a viewer got send controls');
  console.log('podcast ok');
} finally { chrome.kill(); await sleep(500); rmSync(dir, { recursive: true, force: true }); }
