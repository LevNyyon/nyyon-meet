// MODULE admin: /admin, for the owner (login with the install key, see lib/auth.js). Start a meeting or a podcast,
// and every room opened in place: its link, who it is with, the recording, the transcript, the chat.
import { page, top } from '../lib/ui.js';
import { esc, go, now, isTz } from '../lib/util.js';
import { COOKIE, who, keep, same } from '../lib/auth.js';
import { GATEWAYS } from '../gateways/index.js';
import { saveMeeting, who as person } from '../tools/save_meeting.js';
import { linesOf, clock, mixed, RTL } from '../lib/transcript.js';
import { MODES } from '../lib/knowledge.js';

const when = (at, tz) => new Date(at).toLocaleString('en-US', { timeZone: isTz(tz) ? tz : 'UTC', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
// the key comes in the address after the # (npm run setup -- --login opens it), so it never reaches a server log; or it is pasted
const login = wrong => page({ title: 'Log in', cls: 'solo', body: `${top()}<main class="center"><div class="card login"><h1>Host login</h1><p>${wrong ? 'That key is not right.' : 'Paste your install key. On the computer it was installed from: npm run setup -- --login'}</p>
<form method="post" action="/admin/in"><label>Key<input type="password" name="key" required autocomplete="current-password"></label><button class="btn wide">Log in</button></form></div></main>
<script>const k = new URLSearchParams(location.hash.slice(1)).get('key'); if (k) { history.replaceState(null, '', location.pathname); document.querySelector('[name=key]').value = k; document.forms[0].submit(); }</script>` });

const row = (env, m, tracks, lines, chat) => {
  const live = m.started_at && !m.ended_at, many = mixed(lines), t0 = tracks.length ? Math.min(...tracks.map(t => t.at)) : 0, url = `${env.BASE_URL}/r/${m.id}`;
  const pills = [m.mode === 'podcast' && 'Podcast', live && 'Live', tracks.length && 'Recorded', m.closed && 'Closed', m.source].filter(Boolean).map(p => `<span class="pill${p === 'Live' ? ' on' : ''}">${esc(p)}</span>`).join('');
  return `<details class="call" id="m-${m.id}"><summary><span class="w">${esc(when(m.start_at || m.created_at, env.TZ))}</span><span class="n">${esc(m.title)}${m.company || m.name ? `<span class="mute"> · ${esc(m.company || m.name)}</span>` : ''}</span><span class="pills">${pills}</span></summary>
<div class="in"><div class="link"><input readonly value="${esc(url)}" aria-label="Invite link" onfocus="this.select()"><button type="button" class="btn ghost" data-copy="${esc(url)}">Copy link</button><a class="btn" href="/r/${m.id}">Open the room</a></div>
<form class="who" method="post" action="/admin/lead"><input type="hidden" name="id" value="${m.id}"><span class="micro">Who it is with</span><input type="email" name="email" placeholder="Email" value="${esc(m.email)}" aria-label="Email"><input name="name" placeholder="Name" value="${esc(m.name)}" aria-label="Name"><input name="company" placeholder="Company" value="${esc(m.company)}" aria-label="Company"><button class="btn ghost">Save</button>
<span class="small">${m.lead_url ? `<a href="${esc(m.lead_url)}" target="_blank" rel="noopener">Open the lead</a> · ` : ''}${!env.WEBHOOK_URL ? '' : m.told_at ? 'Sent to your system' : 'Goes to your system after the call'}</span></form>
${tracks.length ? `<div class="play" data-play='${esc(JSON.stringify(tracks.map(t => ({ id: t.id, name: t.name, kind: t.kind, from: (t.at - t0) / 1000, to: (t.last_at - t0) / 1000 }))))}'><div class="vids"></div><div class="ctl"><button type="button" class="btn ghost">Play</button><input type="range" min="0" step="0.1" value="0" aria-label="Place in the recording"><span class="micro"></span></div>
<p class="dl">${tracks.map(t => `<a href="/admin/track/${t.id}?save=1">Save ${esc(t.name)}${t.kind === 'screen' ? "'s screen" : ''}</a>`).join('')}</p></div>` : ''}
${lines.length ? `<span class="micro">Transcript</span><div class="words">${lines.map(l => `<p dir="${RTL.test(l.lang) ? 'rtl' : 'ltr'}" lang="${esc(l.lang)}"><button type="button" data-to="${l.sec - (t0 && m.started_at ? (t0 - Date.parse(m.started_at)) / 1000 : 0)}">${clock(l.sec)}</button><b>${esc(l.name)}</b>${many && l.lang ? `<span class="pill">${esc(l.lang)}</span> ` : ' '}${esc(l.text)}</p>`).join('')}</div>` : tracks.length ? '<p class="mute">No words in the transcript yet.</p>' : ''}
${chat.length ? `<span class="micro">Chat</span><div class="words">${chat.map(c => `<p><b>${esc(c.name)}</b> <span dir="auto">${esc(c.text)}</span></p>`).join('')}</div>` : ''}
<form method="post" action="/admin/close"><input type="hidden" name="id" value="${m.id}"><button class="quiet">${m.closed ? 'Open the room again' : 'Close the room for good'}</button></form></div></details>`;
};

export default { slug: 'admin', async handle(req, env, ctx, url) {
  const p = url.pathname;
  if (p !== '/admin' && p !== '/start' && !p.startsWith('/admin/')) return null;
  if (p === '/start') return login();
  if (p === '/admin/in' && req.method === 'POST') {
    if (!await same(env.KEY, String((await req.formData()).get('key') || '').trim())) return login(true);
    return go('/admin', { 'set-cookie': `${COOKIE}=${await keep(env, 60 * 864e5)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 86400}` });
  }
  const me = await who(req, env);
  if (!me) return login();
  const tr = p.match(/^\/admin\/track\/([\w-]{36})$/);
  if (tr) {
    const t = await env.DB.prepare('SELECT * FROM tracks WHERE id = ?').bind(tr[1]).first();
    const { results: parts } = await env.DB.prepare('SELECT seq, size FROM parts WHERE track_id = ? ORDER BY seq').bind(tr[1]).all(), size = parts.reduce((n, x) => n + x.size, 0);
    if (!t || !size) return new Response('Not found', { status: 404 });
    const r = (req.headers.get('range') || '').match(/^bytes=(\d*)-(\d*)$/), from = !r ? 0 : r[1] ? +r[1] : Math.max(0, size - +r[2]), to = r?.[1] && r[2] ? Math.min(+r[2], size - 1) : size - 1;
    if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    const type = t.mime.split(';')[0], name = `${t.name} ${new Date(t.at).toISOString().slice(0, 10)}${t.kind === 'screen' ? ' screen' : ''}.${type.split('/')[1]}`;
    return new Response(GATEWAYS.files.stream(env, t.meeting_id, t.id, parts, from, to), { status: r ? 206 : 200, headers: { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=3600', ...(r ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}), ...(url.searchParams.get('save') ? { 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}` } : {}) } });
  }
  if (req.method === 'POST') {
    const f = await req.formData(), id = String(f.get('id') || '');
    if (p === '/admin/new') { const m = await saveMeeting(env, { title: f.get('title'), mode: f.get('mode') }, me); return go(f.get('go') ? `/r/${m.id}` : `/admin?m=${m.id}#m-${m.id}`); }
    // who it is with can be set after the call too: your webhook gets the call again at the next chore
    if (p === '/admin/lead') { const w = person({ email: f.get('email'), name: f.get('name'), company: f.get('company') }); await env.DB.prepare('UPDATE meetings SET email = ?, name = ?, company = ?, told_at = NULL, changed_at = ? WHERE id = ?').bind(w.email, w.name, w.company, now(), id).run(); }
    if (p === '/admin/close') await env.DB.prepare('UPDATE meetings SET closed = 1 - closed, changed_at = ? WHERE id = ?').bind(now(), id).run();
    return go(`/admin?m=${id}#m-${id}`);
  }
  if (p !== '/admin') return null;
  // ponytail: the newest 60 rooms and one more by link; add paging when there are more
  const one = url.searchParams.get('m') || '';
  const { results: list } = await env.DB.prepare('SELECT * FROM meetings ORDER BY (id = ?) DESC, coalesce(start_at, created_at) DESC LIMIT 60').bind(one).all(), ids = JSON.stringify(list.map(m => m.id));
  const { results: tracks } = await env.DB.prepare('SELECT t.* FROM tracks t WHERE meeting_id IN (SELECT value FROM json_each(?)) AND EXISTS (SELECT 1 FROM parts p WHERE p.track_id = t.id) ORDER BY t.at').bind(ids).all();
  const { results: chat } = await env.DB.prepare('SELECT meeting_id, name, text FROM chat WHERE meeting_id IN (SELECT value FROM json_each(?)) ORDER BY id').bind(ids).all();
  const rows = await Promise.all(list.sort((a, b) => (a.start_at || a.created_at) < (b.start_at || b.created_at) ? 1 : -1).map(async m => { const t = tracks.filter(x => x.meeting_id === m.id); return row(env, m, t, t.length ? await linesOf(env, m) : [], chat.filter(c => c.meeting_id === m.id)); }));
  return page({ title: 'Meetings', cls: 'admin', script: 'admin.js', body: `${top()}<main><h1>Meetings</h1>
<form class="card new" method="post" action="/admin/new"><input name="title" maxlength="160" placeholder="What is it about (optional)" aria-label="Title"><select name="mode" aria-label="Kind">${Object.entries(MODES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><button class="btn" name="go" value="1">Start now</button><button class="btn ghost">Make a link</button></form>
<p class="small">A podcast is one to many: you speak and share, everybody else watches and chats.</p>
${rows.join('') || '<p class="mute">No meetings yet. Start one above.</p>'}</main>` });
} };
