// GATEWAY relay: Cloudflare Realtime TURN. Gives a browser short lived addresses to send its video through when the two sides
// cannot reach each other directly (most company networks). Without a key only the direct way (STUN) is offered.
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478'] }];
export default {
  slug: 'relay', service: 'Cloudflare Realtime TURN',
  async call(env, { ttl = 6 * 3600 } = {}) {
    if (!env.TURN_KEY_ID || !env.TURN_KEY_TOKEN) return { iceServers: STUN };
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${env.TURN_KEY_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl }), signal: AbortSignal.timeout(5000) });
      const out = await r.json();
      return out.iceServers ? { iceServers: [out.iceServers].flat() } : { iceServers: STUN, error: `TURN answered ${r.status}` };
    } catch (e) { return { iceServers: STUN, error: e.message }; }
  },
};
