// The call. Video goes browser to browser (one connection per other person), the server only introduces them (src/room.js).
// A meeting: everybody sees everybody. A podcast: the hosts are on stage, everybody else watches and chats, sending nothing.
// Recording starts by itself when a second person is in, and stops when they are gone or you leave.
const D = window.DATA, app = document.getElementById('app'), base = `/r/${D.id}`, podcast = D.mode === 'podcast', watcher = podcast && !D.host;
const el = (tag, props = {}, ...kids) => { const { aria, data, ...p } = props, e = Object.assign(document.createElement(tag), p); for (const k in aria) e.setAttribute(`aria-${k}`, aria[k]); Object.assign(e.dataset, data); e.append(...kids.flat().filter(k => k != null)); return e; };
const I = { mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3', cam: 'M3 7h12v10H3zM15 11l6-3v8l-6-3', screen: 'M3 5h18v11H3zM8 20h8M12 8v5M9.5 10.5 12 8l2.5 2.5',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 19a6 6 0 0 1 12 0M16 5.2a3 3 0 0 1 0 5.6M18 19a6 6 0 0 0-2-4.5', chat: 'M4 5h16v11H9l-5 4z', words: 'M4 6h16M4 11h16M4 16h9', leave: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9' };
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${I[n]}"/>`; return s; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const saved = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
let me = { name: D.name || saved('meet-name'), host: D.host }, cam = null, screen = null, on = { mic: true, cam: true }, level = 0, sound = null, ws = null, ice = [], leaving = false;
const peers = new Map(), roster = new Map(); // peers: who I have a connection with. roster: everybody else in the room

/* before the call: see yourself, type your name, join. A podcast viewer only types a name */
const EMPTY = { video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };
async function open(pick = {}) {
  const want = { video: { ...EMPTY.video, ...(pick.cam ? { deviceId: { exact: pick.cam } } : {}) }, audio: { ...EMPTY.audio, ...(pick.mic ? { deviceId: { exact: pick.mic } } : {}) } };
  cam?.getTracks().forEach(t => t.stop()); cam = null;
  // no camera is fine, a voice is enough
  cam = await navigator.mediaDevices.getUserMedia(want).catch(e => e.name === 'NotAllowedError' ? Promise.reject(e) : navigator.mediaDevices.getUserMedia({ audio: want.audio }));
  for (const t of cam.getTracks()) t.enabled = on[t.kind === 'audio' ? 'mic' : 'cam'];
}
async function lobby() {
  const say = el('p', { className: 'err', role: 'alert' }), name = el('input', { value: me.name, maxLength: 60, autocomplete: 'name', required: true }), join = el('button', { className: 'btn wide', textContent: watcher ? 'Join' : 'Join the call' });
  const mics = el('select'), cams = el('select'), video = el('video', { muted: true, autoplay: true, playsInline: true, className: 'mirror' });
  const form = el('form', { className: 'card', onsubmit: e => { e.preventDefault(); me.name = name.value.trim() || 'Guest'; join.disabled = true; join.textContent = 'Joining'; enter(); } },
    el('span', { className: 'micro', textContent: podcast ? 'Live session' : 'Video call' }), el('h1', { textContent: D.title }), el('label', {}, 'Your name', name), el('label', { hidden: true }, 'Microphone', mics), el('label', { hidden: true }, 'Camera', cams), say, join,
    el('p', { className: 'small', textContent: 'This call is recorded and transcribed. By joining you agree to that.' }));
  if (!window.RTCPeerConnection || !window.WebSocket) { say.textContent = 'This browser cannot do video calls. Open the link in Chrome, Safari, Edge or Firefox.'; join.disabled = true; }
  if (watcher) { app.replaceChildren(el('main', { className: 'lobby one' }, form)); if (!me.name) name.focus(); return; }
  const show = async () => {
    try { await open({ mic: mics.value, cam: cams.value }); video.srcObject = cam; say.textContent = cam.getVideoTracks().length ? '' : 'No camera found. You can join with your voice.'; }
    catch (e) { say.textContent = `${e.name === 'NotAllowedError' ? 'Your browser is blocking the camera and microphone. Allow them for this page and reload' : 'No microphone found. Plug one in and reload'}, or join now to watch, listen and chat.`; return; }
    const all = await navigator.mediaDevices.enumerateDevices();
    for (const [sel, kind, now] of [[mics, 'audioinput', cam.getAudioTracks()[0]], [cams, 'videoinput', cam.getVideoTracks()[0]]]) { sel.replaceChildren(...all.filter(d => d.kind === kind).map(d => el('option', { value: d.deviceId, textContent: d.label || 'Default', selected: d.deviceId === now?.getSettings().deviceId }))); sel.parentElement.hidden = sel.options.length < 2; }
  };
  mics.onchange = cams.onchange = show;
  app.replaceChildren(el('main', { className: 'lobby' }, el('div', { className: 'frame' }, video, el('div', { className: 'bar' }, toggle('mic'), toggle('cam'))), form));
  if (!me.name) name.focus();
  if (navigator.mediaDevices?.getUserMedia && window.MediaRecorder) await show(); else say.textContent = 'This browser cannot share a camera. You can join to watch, listen and chat.';
}
function toggle(k) {
  const label = { mic: ['Mute', 'Unmute'], cam: ['Stop video', 'Start video'] }[k], b = el('button', { type: 'button', className: 'ctl', data: { k } }, icon(k), el('span'));
  const draw = () => { b.classList.toggle('no', !on[k]); b.lastChild.textContent = label[on[k] ? 0 : 1]; b.setAttribute('aria-pressed', false); b.setAttribute('aria-label', label[on[k] ? 0 : 1]); };
  b.onclick = () => { on[k] = !on[k]; cam?.getTracks().filter(t => t.kind === (k === 'mic' ? 'audio' : 'video')).forEach(t => t.enabled = on[k]); draw(); tiles.get('me')?.draw(); state(); };
  draw(); return b;
}

/* the call */
const tiles = new Map(), stage = el('div', { className: 'tiles' }), wait = el('p', { className: 'wait' }), rec = el('span', { className: 'rec', hidden: true });
const tap = el('button', { type: 'button', className: 'btn tap', hidden: true, textContent: 'Click to turn on sound', onclick: () => { tap.hidden = true; for (const t of tiles.values()) t.video.play().catch(() => {}); } });
function tile(id, { name, self = false, share = false }) {
  if (tiles.has(id)) return tiles.get(id);
  const video = el('video', { autoplay: true, playsInline: true, muted: self, className: self && !share ? 'mirror' : '' }), tag = el('span', { className: 'who' }), box = el('div', { className: `tile${self ? ' self' : ''}${share ? ' share' : ''}` }, video, el('span', { className: 'letter', textContent: name.trim()[0]?.toUpperCase() || '?' }), tag);
  const t = { box, video, share, state: { mic: true, cam: true }, draw() { const s = self && !share ? myState() : t.state; box.classList.toggle('dark', !share && !s.cam); tag.textContent = `${self ? 'You' : name}${share ? ', screen' : !s.mic ? ', muted' : ''}`; },
    // a browser may refuse sound before the visitor has clicked anything on the page
    play(s) { if (video.srcObject !== s) { video.srcObject = s; if (!self) video.play().catch(() => { tap.hidden = false; }); } } };
  tiles.set(id, t); stage.append(box); t.draw(); lay(); return t;
}
const untile = id => { tiles.get(id)?.box.remove(); tiles.delete(id); lay(); };
function lay() {
  const faces = [...tiles.values()].filter(t => !t.share).length, sharing = faces < tiles.size;
  stage.dataset.n = faces; stage.classList.toggle('sharing', sharing); stage.classList.toggle('duo', faces === 2 && tiles.has('me') && !sharing);
  wait.textContent = watcher ? ([...roster.values()].some(p => p.host) ? '' : 'The session has not started yet. Stay on this page.') : roster.size ? '' : 'Waiting for others to join.';
}
const send = m => ws?.readyState === 1 && ws.send(JSON.stringify(m));
const myState = () => ({ mic: on.mic && !!cam, cam: on.cam && !!cam?.getVideoTracks().length, screen: screen?.id || null });
const state = () => { send({ type: 'state', state: myState() }); drawPeople(); };

/* the side panel: chat, people, live transcript. One at a time, opened from the bar */
const clock = at => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const rich = text => text.split(/(https?:\/\/[^\s]+)/).map((s, i) => i % 2 ? el('a', { href: s, target: '_blank', rel: 'noopener noreferrer', textContent: s }) : s);
const near = box => box.scrollHeight - box.scrollTop - box.clientHeight < 80;
const chatLog = el('div', { className: 'log', aria: { live: 'polite' } }), chatIn = el('input', { maxLength: 2000, placeholder: 'Message everyone', autocomplete: 'off', aria: { label: 'Message' } });
const peopleList = el('ul', { className: 'log people' }), wordsLog = el('div', { className: 'log' }, el('p', { className: 'mute', textContent: 'What people say shows up here a few seconds later.' }));
const panes = {
  chat: el('div', { className: 'pane' }, el('h2', { textContent: 'Chat' }), chatLog, el('form', { onsubmit: e => { e.preventDefault(); if (chatIn.value.trim() && send({ type: 'chat', text: chatIn.value }) !== false) chatIn.value = ''; } }, chatIn, el('button', { className: 'btn', textContent: 'Send' }))),
  people: el('div', { className: 'pane' }, el('h2', { textContent: 'People' }), peopleList),
  words: el('div', { className: 'pane' }, el('h2', { textContent: 'Transcript' }), wordsLog),
};
const side = el('aside', { className: 'side', hidden: true }, Object.values(panes)), btn = {}, badge = { chat: el('i', { className: 'badge' }), people: el('i', { className: 'badge' }) };
let unread = 0;
function panel(k) {
  const shut = !side.hidden && side.dataset.k === k;
  side.hidden = shut; side.dataset.k = k;
  for (const n in panes) { panes[n].hidden = n !== k; btn[n]?.setAttribute('aria-pressed', !shut && n === k); }
  if (k === 'chat' && !shut) { unread = 0; badge.chat.textContent = ''; chatLog.scrollTop = chatLog.scrollHeight; chatIn.focus(); }
}
function addChat(m) {
  const stick = near(chatLog);
  chatLog.append(el('p', {}, el('b', { textContent: m.from === me.id ? 'You' : m.name }), el('span', { className: 'micro', textContent: clock(m.at) }), el('span', { dir: 'auto', className: 'txt' }, rich(m.text))));
  if (stick) chatLog.scrollTop = chatLog.scrollHeight;
  if (m.from && m.from !== me.id && (side.hidden || side.dataset.k !== 'chat')) badge.chat.textContent = ++unread;
}
function drawPeople() {
  const all = [{ name: `${me.name} (you)`, host: me.host, state: myState() }, ...roster.values()];
  peopleList.replaceChildren(...all.map(p => el('li', {}, el('span', { className: 'av', textContent: p.name.trim()[0]?.toUpperCase() || '?' }), el('span', { className: 'nm', textContent: p.name }), p.host ? el('span', { className: 'pill', textContent: 'Host' }) : null, podcast && !p.host ? null : el('span', { className: 'micro', textContent: p.state?.mic === false ? 'Muted' : '' }))));
  badge.people.textContent = all.length; lay();
}

async function enter() {
  try { localStorage.setItem('meet-name', me.name); } catch { /* private window */ }
  document.body.classList.add('live');
  sound = new AudioContext(); await sound.resume().catch(() => {});
  ice = (await fetch(`${base}/ice`).then(r => r.json()).catch(() => ({}))).iceServers || [];
  const ctl = (k, label, onclick) => btn[k] = el('button', { type: 'button', className: 'ctl', onclick, aria: { pressed: false } }, icon(k), el('span', { textContent: label }), badge[k]);
  const copy = el('button', { type: 'button', className: 'quiet', textContent: 'Copy invite link', onclick: async () => { await navigator.clipboard.writeText(location.origin + base).catch(() => {}); copy.textContent = 'Link copied'; setTimeout(() => copy.textContent = 'Copy invite link', 1500); } });
  app.replaceChildren(el('main', { className: 'call' },
    el('header', {}, el('span', { className: 'title', textContent: D.title }), podcast ? el('span', { className: 'pill', textContent: 'Podcast' }) : null, rec, copy),
    el('div', { className: 'mid' }, el('div', { className: 'stage' }, stage, wait, tap), side),
    el('footer', { className: 'bar' }, el('div', {}, cam ? [toggle('mic'), toggle('cam')] : null),
      el('div', {}, !watcher && navigator.mediaDevices?.getDisplayMedia ? el('button', { type: 'button', className: 'ctl', id: 'share', onclick: present }, icon('screen'), el('span', { textContent: 'Share screen' })) : null, ctl('people', 'People', () => panel('people')), ctl('chat', 'Chat', () => panel('chat')), ctl('words', 'Transcript', () => panel('words'))),
      el('div', {}, el('button', { type: 'button', className: 'ctl out', onclick: leave }, icon('leave'), el('span', { textContent: 'Leave' }))))));
  if (cam && !watcher) tile('me', { name: me.name, self: true }).play(cam);
  if (watcher) panel('chat');
  connect(); setInterval(() => ws?.readyState === 1 && ws.send('ping'), 20000);
}
function connect() {
  ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}${base}/ws?${new URLSearchParams({ name: me.name, k: D.key })}`);
  // in a podcast a viewer is only connected to the hosts
  const linked = p => !podcast || me.host || p.host;
  ws.onmessage = async e => {
    if (e.data === 'pong') return;
    const m = JSON.parse(e.data), p = peers.get(m.id);
    if (m.type === 'welcome') { me.id = m.id; me.host = m.host; chatLog.replaceChildren(); for (const c of m.chat) addChat(c); for (const x of m.people) { roster.set(x.id, x); if (linked(x)) peer(x, true); } state(); record(); }
    if (m.type === 'joined') { roster.set(m.id, m); if (linked(m)) peer(m, false); state(); record(); }
    if (m.type === 'left') { roster.delete(m.id); drop(m.id); drawPeople(); record(); }
    if (m.type === 'state') { if (roster.has(m.id)) roster.get(m.id).state = m.state; if (p) { p.state = m.state; show(p); } drawPeople(); }
    if (m.type === 'talk') p?.tile?.box.classList.toggle('talk', m.on);
    if (m.type === 'signal') await peers.get(m.from)?.signal(m.data);
    if (m.type === 'chat') addChat(m);
    if (m.type === 'said') { const stick = near(wordsLog); wordsLog.querySelector('p.mute')?.remove(); wordsLog.append(el('p', { dir: /^(he|iw|ar|fa|ur|yi)/.test(m.lang || '') ? 'rtl' : 'ltr', lang: m.lang || '' }, el('b', { textContent: m.name }), m.text)); if (stick) wordsLog.scrollTop = wordsLog.scrollHeight; }
  };
  ws.onclose = async e => {
    if (leaving) return;
    if (e.code === 4003) return over('The room is full', 'Ask your host to let you in later.');
    for (const id of [...peers.keys()]) drop(id);
    roster.clear(); drawPeople(); record(); wait.textContent = 'Connection lost. Joining again.';
    await sleep(2000); if (!leaving) connect();
  };
}

/* one other person. The newcomer calls and the one already here answers: when both called at once, Chrome lost the network
   addresses in the rollback and calls stayed black (seen in real calls). After that "perfect negotiation" lets
   either side add a screen. Somebody with no camera or microphone asks to receive only */
function peer({ id, name, host, state: st }, calls) {
  const pc = new RTCPeerConnection({ iceServers: ice }), p = { id, name, host, pc, state: st, streams: new Map(), screenSenders: [] }, polite = calls;
  let making = false, ignore = false;
  // ponytail: a podcast host sends one copy per viewer, so each copy is kept light; goes away with an SFU (see knowledge.js LIMITS)
  const add = (t, s) => { const sender = pc.addTrack(t, s); if (podcast && t.kind === 'video') { const q = sender.getParameters(); if (q.encodings?.[0]) { q.encodings[0].maxBitrate = 700000; sender.setParameters(q).catch(() => {}); } } return sender; };
  const mine = () => {
    if (p.added) return; p.added = true;
    if (cam) for (const t of cam.getTracks()) add(t, cam); else if (calls) for (const k of ['audio', 'video']) pc.addTransceiver(k, { direction: 'recvonly' });
    if (screen) for (const t of screen.getTracks()) p.screenSenders.push(add(t, screen));
  };
  p.add = add; peers.set(id, p);
  pc.ontrack = ({ streams: [s] }) => { if (s) { p.streams.set(s.id, s); show(p); } };
  pc.onicecandidate = ({ candidate }) => send({ type: 'signal', to: id, data: { candidate } });
  pc.onnegotiationneeded = async () => { try { making = true; await pc.setLocalDescription(); send({ type: 'signal', to: id, data: { description: pc.localDescription } }); } catch (e) { console.error(e); } finally { making = false; } };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && calls) pc.restartIce(); p.tile?.box.classList.toggle('weak', ['disconnected', 'failed'].includes(pc.connectionState)); };
  p.signal = async ({ description, candidate }) => {
    try {
      if (description) {
        ignore = !polite && description.type === 'offer' && (making || pc.signalingState !== 'stable');
        if (ignore) return;
        await pc.setRemoteDescription(description);
        if (description.type === 'offer') { mine(); await pc.setLocalDescription(); send({ type: 'signal', to: id, data: { description: pc.localDescription } }); }
      } else if (candidate) await pc.addIceCandidate(candidate).catch(e => { if (!ignore) throw e; });
    } catch (e) { console.error(e); }
  };
  if (!podcast || host) p.tile = tile(id, { name }); // a podcast viewer has no picture
  if (calls) mine();
}
function show(p) {
  if (!p.tile) return;
  const shareId = p.state?.screen, face = [...p.streams.values()].find(s => s.id !== shareId && s.active);
  p.tile.state = p.state || p.tile.state; p.tile.draw();
  if (face) p.tile.play(face);
  if (shareId && p.streams.has(shareId)) tile(`${p.id}:s`, { name: p.name, share: true }).play(p.streams.get(shareId)); else untile(`${p.id}:s`);
}
function drop(id) { const p = peers.get(id); if (!p) return; p.pc.close(); peers.delete(id); untile(`${id}:s`); untile(id); }

async function present() {
  if (screen) return unpresent();
  try { screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } }, audio: true }); } catch { return; }
  screen.getVideoTracks()[0].onended = unpresent;
  tile('me:s', { name: me.name, self: true, share: true }).play(screen);
  for (const p of peers.values()) if (p.added) for (const t of screen.getTracks()) p.screenSenders.push(p.add(t, screen));
  document.querySelector('#share span').textContent = 'Stop sharing'; state(); record();
}
function unpresent() {
  if (!screen) return;
  screen.getTracks().forEach(t => t.stop()); screen = null; untile('me:s');
  for (const p of peers.values()) { p.screenSenders.forEach(s => p.pc.removeTrack(s)); p.screenSenders = []; }
  document.querySelector('#share span').textContent = 'Share screen'; state(); record();
}

/* recording: your own camera with your microphone, and your screen while you share it, in 4 second parts */
const kind = list => window.MediaRecorder && list.find(t => MediaRecorder.isTypeSupported(t));
// avc3, not avc1: a camera or a shared window that changes size mid call would end an avc1 recording
const VIDEO = kind(['video/mp4;codecs=avc3.42E01F,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']), AUDIO = kind(['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm']);
const recs = { cam: null, screen: null }; let queue = Promise.resolve(), began = 0, ticking = null;
// parts go up one after the other, each tried until it is in
const up = (url, body) => { queue = queue.then(async () => { for (let i = 0; i < 8; i++) { const r = await fetch(url, { method: 'POST', body }).catch(() => null); if (r && (r.ok || (r.status >= 400 && r.status < 500))) return; await sleep(Math.min(1000 * 2 ** i, 15000)); } }); return queue; };
function record() {
  lay();
  const live = roster.size > 0;
  for (const [k, stream] of [['cam', cam], ['screen', screen]]) { if (live && stream && AUDIO && !recs[k]) start(k, stream); if ((!live || !stream) && recs[k]) stop(k); }
  if (live && !began) began = Date.now();
  rec.hidden = !live;
  ticking ||= setInterval(() => { const s = Math.floor((Date.now() - began) / 1000); if (began) rec.textContent = `REC ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 1000);
}
async function start(k, stream) {
  const mine = recs[k] = { n: 0 };
  const type = stream.getVideoTracks().length ? VIDEO : AUDIO;
  const made = await fetch(`${base}/track`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ peer: me.id, kind: k, mime: type }) }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (recs[k] !== mine) return; // stopped while it was asked for
  if (!made) { recs[k] = null; await sleep(3000); return record(); }
  mine.t = made.track; mine.skew = made.now - Date.now();
  mine.rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: k === 'screen' ? 900000 : 700000, audioBitsPerSecond: 64000 });
  mine.rec.ondataavailable = e => { if (e.data.size) up(`${base}/part?t=${mine.t}&n=${mine.n++}`, e.data); };
  mine.rec.onstop = () => mine.over?.();
  mine.rec.onerror = e => { console.error('recording', e.error); if (recs[k] === mine) { stop(k); record(); } };
  mine.rec.start(4000);
  if (k === 'cam') listen(mine);
}
function stop(k) { const r = recs[k]; recs[k] = null; if (!r) return Promise.resolve(); r.deaf?.(); return r.rec && r.rec.state !== 'inactive' ? new Promise(ok => { r.over = ok; r.rec.stop(); }) : Promise.resolve(); }

/* words: your microphone in pieces of 8 to 25 seconds, cut where you pause, each a whole little sound file. A piece in which you
   said nothing is not sent: a speech model makes words up out of silence. The same ear tells the others when you are talking */
function listen(r) {
  const mic = new MediaStream(cam.getAudioTracks()), an = sound.createAnalyser(), src = sound.createMediaStreamSource(mic), buf = new Float32Array(1024);
  an.fftSize = 1024; src.connect(an);
  let cur, quiet = 6, talking = false;
  const piece = () => {
    const c = { at: Date.now(), loud: 0, rec: new MediaRecorder(mic, { mimeType: AUDIO, audioBitsPerSecond: 48000 }) }, parts = [];
    c.rec.ondataavailable = e => parts.push(e.data);
    c.rec.onstop = () => { if (c.loud > 3) up(`${base}/say?t=${r.t}&at=${Math.round(c.at + r.skew)}`, new Blob(parts, { type: AUDIO })); c.done?.(); };
    c.rec.start(); return c;
  };
  cur = piece();
  const iv = setInterval(() => {
    an.getFloatTimeDomainData(buf); level = Math.sqrt(buf.reduce((n, x) => n + x * x, 0) / buf.length);
    if (level > 0.01 && on.mic) { cur.loud++; quiet = 0; } else quiet++;
    const now = on.mic && quiet < 6;
    if (now !== talking) { talking = now; tiles.get('me')?.box.classList.toggle('talk', now); send({ type: 'talk', on: now }); }
    const age = Date.now() - cur.at;
    if ((age > 8000 && quiet > 5) || age > 25000) { const old = cur; cur = piece(); old.rec.stop(); } // the next one starts first, so no word falls between
  }, 100);
  r.deaf = () => { clearInterval(iv); src.disconnect(); if (talking) send({ type: 'talk', on: false }); tiles.get('me')?.box.classList.remove('talk'); r.last = new Promise(ok => { cur.done = ok; cur.rec.stop(); }); };
}

async function leave() {
  if (leaving) return; leaving = true;
  const cams = recs.cam; if (cams || recs.screen) over('Saving the recording', 'Keep this page open for a moment.', true);
  await Promise.all([stop('cam'), stop('screen')]); await cams?.last; await queue;
  ws?.close(); for (const id of [...peers.keys()]) drop(id);
  cam?.getTracks().forEach(t => t.stop()); screen?.getTracks().forEach(t => t.stop()); sound?.close();
  over('You left the call', D.host ? 'The recording and the transcript are on the meetings page.' : 'Thank you for your time.');
}
function over(h, p, busy) {
  document.body.classList.remove('live');
  app.replaceChildren(el('main', { className: 'center' }, el('h1', { textContent: h }), el('p', { textContent: p }), ...(busy ? [] : [el('button', { type: 'button', className: 'btn', textContent: 'Join again', onclick: () => location.reload() }), ...(D.host ? [el('a', { className: 'quiet', href: `/admin?m=${D.id}#m-${D.id}`, textContent: 'Open the meetings page' })] : [])])));
}
// ponytail: closing the tab without Leave can lose the last 4 seconds of your own side; everything before is already saved
addEventListener('beforeunload', e => { if (!leaving && recs.cam) e.preventDefault(); });
lobby();
