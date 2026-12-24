// The transcript of a meeting as people read it: who, when in the call, what. Neighbouring pieces of one person in one language
// are joined; a change of language starts a new line, so every line reads in one direction.
// ponytail: the language is heard per piece (8 to 25 seconds). Two languages inside one piece come out in the louder one;
// shorter pieces in public/room.js if that shows.
export async function linesOf(env, m) {
  const { results } = await env.DB.prepare("SELECT name, at, text, lang FROM says WHERE meeting_id = ? AND text <> '' ORDER BY at").bind(m.id).all();
  return join(results, Date.parse(m.started_at || '') || results[0]?.at || 0);
}
export function join(says, zero) {
  const out = [];
  for (const s of says) {
    const last = out.at(-1);
    if (last && last.name === s.name && (last.lang || '') === (s.lang || '') && s.at - last.until < 45000) { last.text += ` ${s.text}`; last.until = s.at; }
    else out.push({ name: s.name, sec: Math.max(0, Math.round((s.at - zero) / 1000)), until: s.at, text: s.text, lang: s.lang || '' });
  }
  return out;
}
export const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const RTL = /^(he|iw|ar|fa|ur|yi)/;
// more than one language in the call: every line says which
export const mixed = lines => new Set(lines.map(l => l.lang).filter(Boolean)).size > 1;
export const transcriptOf = async (env, m) => { const lines = await linesOf(env, m), tag = mixed(lines); return lines.map(l => `[${clock(l.sec)}] ${l.name}${tag && l.lang ? ` (${l.lang})` : ''}: ${l.text}`).join('\n'); };
