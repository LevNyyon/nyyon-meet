// TOOL transcribe: one piece of somebody's microphone to words. The sound is kept until its words are saved; a try that fails is
// taken again by the cron. Returns { text, lang } ('' for silence, lang as the
// model heard it: he, en, ...), or null when it did not work this time.
import { GATEWAYS } from '../gateways/index.js';
import { sayKey } from '../gateways/files.js';
import { SPEECH } from '../lib/knowledge.js';
import { log } from '../lib/util.js';

export async function transcribe(env, say) {
  const key = sayKey(say.meeting_id, say.id), audio = await GATEWAYS.files.read(env, key);
  const r = audio ? await GATEWAYS.speech.call(env, { model: SPEECH.model, audio }) : { error: 'the sound is gone' };
  if (r.error) {
    await env.DB.prepare('UPDATE says SET tries = tries + 1 WHERE id = ?').bind(say.id).run();
    await log(env, 'speech.failed', say.meeting_id, { say: say.id, error: r.error });
    return null;
  }
  await env.DB.prepare('UPDATE says SET text = ?, lang = ? WHERE id = ?').bind(r.text, r.lang || null, say.id).run();
  await GATEWAYS.files.drop(env, key);
  return { text: r.text, lang: r.lang };
}
