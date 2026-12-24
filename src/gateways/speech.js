// GATEWAY speech: Workers AI on this Cloudflare account. One short sound file in, its words out, in the language that was spoken:
// no language is given, so the model hears which one it is for every piece on its own (a call may mix Hebrew, English and others).
import { Buffer } from 'node:buffer';
export default {
  slug: 'speech', service: 'Cloudflare Workers AI',
  async call(env, { model, audio }) {
    try { const r = await env.AI.run(model, { audio: Buffer.from(audio).toString('base64'), vad_filter: true }); return { text: String(r?.text || '').trim(), lang: String(r?.transcription_info?.language || r?.language || '').toLowerCase().slice(0, 8) }; }
    catch (e) { return { error: e.message || String(e) }; }
  },
};
