// GATEWAY hook: your own system's door (WEBHOOK_URL in deploy.json). One POST with JSON when a call is over. Optional.
export default {
  slug: 'hook', service: 'Your webhook',
  async call(env, body) {
    try {
      const r = await fetch(env.WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json', ...(env.WEBHOOK_SECRET ? { authorization: `Bearer ${env.WEBHOOK_SECRET}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
      return r.ok ? { ok: true } : { error: `The webhook answered ${r.status}` };
    } catch (e) { return { error: e.message }; }
  },
};
