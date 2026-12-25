// MODULE room: the call (/r/<id>). Anybody with the link joins as a guest and types a name; the logged in owner, or a
// link with ?k=<host key>, is a host. Every browser records its own camera and microphone and sends it here in small parts
// while the call runs, so nothing is lost when a tab closes.
import { page, plain } from '../lib/ui.js';
import { log } from '../lib/util.js';
import { who, same } from '../lib/auth.js';
import { GATEWAYS } from '../gateways/index.js';
import { partKey, sayKey } from '../gateways/files.js';
import { transcribe } from '../tools/transcribe.js';
import { LIMITS } from '../lib/knowledge.js';

const no = (msg, status = 400) => Response.json({ msg, error: msg }, { status });
const MIME = /^(video|audio)\/(webm|mp4)\b[\w;=.," -]*$/;
export default { slug: 'room', async handle(req, env, ctx, url) {
  const r = url.pathname.match(/^\/r\/([\w-]{16})(?:\/(ws|ice|track|part|say))?$/);
  if (!r) return null;
  const [, id, what] = r, q = k => url.searchParams.get(k) || '';
  const m = await env.DB.prepare('SELECT * FROM meetings WHERE id = ?').bind(id).first();
  // a room closed in the middle of a call still takes what was already being recorded
  if (!m || (m.closed && what !== 'part' && what !== 'say')) return what ? no('This room is closed.', 410) : plain({ title: m ? 'This room is closed' : 'This room does not exist', text: m ? 'Ask your host for a new link.' : 'Check the link in your invite.', status: m ? 410 : 404 });
  const room = env.ROOM.get(env.ROOM.idFromName(id));

  if (!what || what === 'ws') {
    const member = await who(req, env), keyed = await same(m.host_key, q('k')), host = !!member || keyed;
    if (!what) return page({ title: m.title, cls: 'room', script: 'room.js', body: '<div id="app"></div><noscript>This page needs JavaScript.</noscript>',
      data: { id, key: keyed ? m.host_key : '', title: m.title, mode: m.mode, host, name: '' } });
    if (req.headers.get('upgrade') !== 'websocket') return no('Expected a websocket.', 426);
    if (req.headers.get('origin') !== url.origin) return no('Wrong origin.', 403);
    const to = new URL('https://room/'); to.searchParams.set('meeting', id); to.searchParams.set('mode', m.mode); to.searchParams.set('name', q('name').trim().slice(0, 60) || 'Guest'); if (host) to.searchParams.set('host', '1');
    return room.fetch(new Request(to, req));
  }
  if (what === 'ice') { const i = await GATEWAYS.relay.call(env); if (i.error) await log(env, 'relay.failed', id, { error: i.error }); return Response.json({ iceServers: i.iceServers }); }
  if (req.method !== 'POST') return null;
  if (what === 'track') {
    // only somebody who is in the room right now may start a recording; its id is then the key for the parts that follow
    const b = await req.json().catch(() => ({})), name = await room.has(String(b.peer || ''));
    if (name === null || !['cam', 'screen'].includes(b.kind) || !MIME.test(b.mime || '')) return no('Not in the room.', 403);
    const t = crypto.randomUUID(), at = Date.now();
    await env.DB.prepare('INSERT INTO tracks (id, meeting_id, name, kind, mime, at, last_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(t, id, name, b.kind, b.mime, at, at).run();
    return Response.json({ track: t, now: at });
  }
  const t = await env.DB.prepare('SELECT * FROM tracks WHERE id = ? AND meeting_id = ?').bind(q('t'), id).first(), max = what === 'say' ? LIMITS.sayBytes : LIMITS.partBytes;
  if (!t) return no('Unknown recording.', 404);
  if (+(req.headers.get('content-length') || Infinity) > max) return no('Too big.', 413);
  const body = await req.arrayBuffer();
  if (!body.byteLength) return Response.json({ ok: true });
  if (what === 'part') {
    const seq = +q('n');
    if (!Number.isInteger(seq) || seq < 0 || seq > 20000) return no('Bad part.');
    await GATEWAYS.files.put(env, partKey(id, t.id, seq), body);
    await env.DB.batch([env.DB.prepare('INSERT INTO parts (track_id, seq, size) VALUES (?1, ?2, ?3) ON CONFLICT DO UPDATE SET size = ?3').bind(t.id, seq, body.byteLength), env.DB.prepare('UPDATE tracks SET last_at = ? WHERE id = ?').bind(Date.now(), t.id)]);
    return Response.json({ ok: true });
  }
  const say = { id: crypto.randomUUID(), meeting_id: id, name: t.name, at: Math.min(Date.now(), +q('at') || Date.now()), mime: t.mime };
  await GATEWAYS.files.put(env, sayKey(id, say.id), body);
  await env.DB.prepare('INSERT INTO says (id, meeting_id, name, at, mime) VALUES (?, ?, ?, ?, ?)').bind(say.id, id, say.name, say.at, say.mime).run();
  ctx.waitUntil((async () => { const r = await transcribe(env, say); if (r?.text) await room.said(say.name, say.at, r.text, r.lang); })());
  return Response.json({ ok: true });
} };
