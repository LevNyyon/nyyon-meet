// MODULE api: the door for your other systems and for an AI agent on your computer (Bearer KEY, the install key).
//   POST /api/meetings { title, mode?, start_at?, source?, ref?, email?, name?, company?, lead_url? } -> { id, url, host_url, admin_url }
//        the same source + ref gives the same room again, so a moved meeting keeps its link
//   GET  /api/meetings        the newest 50
//   GET  /api/meetings/<id>   or   GET /api/meetings?source=&ref=   -> the links plus started_at, ended_at, recorded, transcript
import { same } from '../lib/auth.js';
import { saveMeeting, linksOf } from '../tools/save_meeting.js';
import { transcriptOf } from '../lib/transcript.js';

export default { slug: 'api', async handle(req, env, ctx, url) {
  const r = url.pathname.match(/^\/api\/meetings(?:\/([\w-]{16}))?$/);
  if (!r) return null;
  if (!await same(env.KEY, (req.headers.get('authorization') || '').replace(/^Bearer /, ''))) return Response.json({ error: 'Wrong key.' }, { status: 401 });
  if (req.method === 'POST' && !r[1]) {
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== 'object') return Response.json({ error: 'Send JSON.' }, { status: 400 });
    return Response.json(linksOf(env, await saveMeeting(env, b, `api:${b.source || ''}`)));
  }
  if (req.method !== 'GET') return null;
  const q = k => url.searchParams.get(k);
  if (!r[1] && !q('ref')) return Response.json((await env.DB.prepare('SELECT * FROM meetings ORDER BY coalesce(start_at, created_at) DESC LIMIT 50').all()).results.map(m => ({ ...linksOf(env, m), title: m.title, mode: m.mode, start_at: m.start_at, started_at: m.started_at, ended_at: m.ended_at, name: m.name, company: m.company, email: m.email })));
  const m = r[1] ? await env.DB.prepare('SELECT * FROM meetings WHERE id = ?').bind(r[1]).first() : await env.DB.prepare('SELECT * FROM meetings WHERE source = ? AND ref = ?').bind(q('source'), q('ref')).first();
  if (!m) return Response.json({ error: 'No such meeting.' }, { status: 404 });
  const rec = await env.DB.prepare('SELECT count(*) n FROM tracks t WHERE meeting_id = ? AND EXISTS (SELECT 1 FROM parts p WHERE p.track_id = t.id)').bind(m.id).first();
  return Response.json({ ...linksOf(env, m), title: m.title, mode: m.mode, start_at: m.start_at, started_at: m.started_at, ended_at: m.ended_at, recorded: rec.n > 0, transcript: await transcriptOf(env, m) });
} };
