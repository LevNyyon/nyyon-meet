// TOOL save_meeting: makes a room, or finds the one already made for the same source + ref and brings it up to date, so a
// system that asks twice (a moved meeting) keeps its link. Returns the row.
import { MODES } from '../lib/knowledge.js';
import { now, rand } from '../lib/util.js';

const str = (v, n) => String(v ?? '').trim().slice(0, n) || null;
export const linksOf = (env, m) => ({ id: m.id, url: `${env.BASE_URL}/r/${m.id}`, host_url: `${env.BASE_URL}/r/${m.id}?k=${m.host_key}`, admin_url: `${env.BASE_URL}/admin?m=${m.id}#m-${m.id}` });
export const who = b => ({ email: str(b.email, 200)?.toLowerCase() || null, name: str(b.name, 120), company: str(b.company, 160) });

export async function saveMeeting(env, b, by) {
  const at = now(), start = b.start_at && !isNaN(Date.parse(b.start_at)) ? new Date(b.start_at).toISOString() : null, p = who(b);
  const f = { title: str(b.title, 160), mode: MODES[b.mode] ? b.mode : 'meeting', start_at: start, source: str(b.source, 60), ref: str(b.ref, 120), ...p,
    lead_url: /^https:\/\//.test(b.lead_url || '') ? str(b.lead_url, 400) : null };
  const old = f.source && f.ref ? await env.DB.prepare('SELECT * FROM meetings WHERE source = ? AND ref = ?').bind(f.source, f.ref).first() : null;
  if (old) {
    await env.DB.prepare('UPDATE meetings SET title = coalesce(?, title), start_at = coalesce(?, start_at), email = coalesce(?, email), name = coalesce(?, name), company = coalesce(?, company), lead_url = coalesce(?, lead_url), changed_at = ?, closed = 0 WHERE id = ?')
      .bind(f.title, f.start_at, f.email, f.name, f.company, f.lead_url, at, old.id).run();
    return env.DB.prepare('SELECT * FROM meetings WHERE id = ?').bind(old.id).first();
  }
  const m = { id: rand(12), host_key: rand(18), ...f, title: f.title || 'Meeting', created_at: at, created_by: by, changed_at: at }, keys = Object.keys(m);
  await env.DB.prepare(`INSERT INTO meetings (${keys}) VALUES (${keys.map(() => '?')})`).bind(...keys.map(k => m[k])).run();
  return m;
}
