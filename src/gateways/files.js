// GATEWAY files: the recordings bucket (R2). A recording is a row of small parts, written while the call runs.
export const partKey = (meeting, track, seq) => `${meeting}/${track}/${String(seq).padStart(6, '0')}`;
export const sayKey = (meeting, id) => `${meeting}/say/${id}`;
export default {
  slug: 'files', service: 'Cloudflare R2',
  put: (env, key, body) => env.FILES.put(key, body),
  read: async (env, key) => { const o = await env.FILES.get(key); return o && o.arrayBuffer(); },
  drop: (env, key) => env.FILES.delete(key),
  // the bytes from..to (both included) of a recording, across its parts
  stream(env, meeting, track, parts, from, to) {
    const { readable, writable } = new FixedLengthStream(to - from + 1);
    (async () => {
      let at = 0;
      for (const p of parts) {
        const a = Math.max(from, at), b = Math.min(to, at + p.size - 1);
        if (a <= b) {
          const o = await env.FILES.get(partKey(meeting, track, p.seq), { range: { offset: a - at, length: b - a + 1 } });
          if (!o) throw new Error(`part ${p.seq} is missing`);
          await o.body.pipeTo(writable, { preventClose: true });
        }
        at += p.size;
      }
      await writable.close();
    })().catch(e => writable.abort(e).catch(() => {})); // the viewer jumped elsewhere or closed the page
    return readable;
  },
};
