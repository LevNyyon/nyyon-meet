// WORKFLOW chores, every 5 minutes: words still missing, then every finished call your webhook did not get yet. Ordered tools;
// each step stands on its own, one failing leaves the other running.
import { transcribe } from '../tools/transcribe.js';
import { tell } from '../tools/tell.js';
import { SPEECH } from '../lib/knowledge.js';

export async function chores(env, t = Date.now()) {
  const all = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results;
  const step = async (name, f) => { try { await f(); } catch (e) { console.log('chore failed', name, e.stack || e.message); } };
  await step('transcribe', async () => { for (const s of await all('SELECT * FROM says WHERE text IS NULL AND tries < ? AND at < ? ORDER BY at LIMIT ?', SPEECH.tries, t - 60000, SPEECH.perRun)) await transcribe(env, s); });
  // the call is over and every piece of it has its words (or was given up on); a week of tries, then it is left alone
  await step('tell', async () => { for (const m of await all('SELECT * FROM meetings m WHERE ended_at IS NOT NULL AND ended_at > ? AND (told_at IS NULL OR told_at < ended_at) AND NOT EXISTS (SELECT 1 FROM says s WHERE s.meeting_id = m.id AND s.text IS NULL AND s.tries < ?) LIMIT 20', new Date(t - 7 * 864e5).toISOString(), SPEECH.tries)) await tell(env, m); });
}
