// TOOL tell: after a call, tells your own system (a CRM, a booking tool, a chat channel) through the webhook: who it was with,
// the link to the recording and the transcript. The same id comes again when a call is changed, so store by id.
// No WEBHOOK_URL = nothing to tell, and the call is only marked as done.
import { GATEWAYS } from '../gateways/index.js';
import { linksOf } from './save_meeting.js';
import { transcriptOf } from '../lib/transcript.js';
import { now, log } from '../lib/util.js';

export async function tell(env, m) {
  if (env.WEBHOOK_URL) {
    const { id, url, admin_url } = linksOf(env, m);
    const r = await GATEWAYS.hook.call(env, { event: 'call.ended', id, url, recording_url: admin_url, title: m.title, mode: m.mode, start_at: m.start_at, started_at: m.started_at, ended_at: m.ended_at,
      source: m.source, ref: m.ref, email: m.email, name: m.name, company: m.company, transcript: await transcriptOf(env, m) });
    if (r.error) { await log(env, 'hook.failed', m.id, { error: r.error }); return false; }
  }
  await env.DB.prepare('UPDATE meetings SET told_at = ? WHERE id = ?').bind(now(), m.id).run();
  return true;
}
