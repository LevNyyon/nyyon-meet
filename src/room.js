// The room: one Durable Object per meeting. It introduces the browsers to each other, passes their messages on and keeps the
// chat; the video goes from browser to browser and never through here. It knows when a call began (two people in) and ended.
import { DurableObject } from 'cloudflare:workers';
import { LIMITS } from './lib/knowledge.js';

const now = () => new Date().toISOString();
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  people() { return this.ctx.getWebSockets().filter(w => w.readyState === 1).map(ws => ({ ws, ...ws.deserializeAttachment() })).filter(p => p.id); }
  tell(msg, but) { const s = JSON.stringify(msg); for (const p of this.people()) if (p.id !== but) try { p.ws.send(s); } catch { /* it is leaving */ } }

  async fetch(req) {
    const q = new URL(req.url).searchParams, here = this.people(), meeting = q.get('meeting'), mode = q.get('mode'), host = q.get('host') === '1';
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (!host && here.filter(p => !p.host).length >= LIMITS[mode]) { server.close(4003, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    const me = { id: crypto.randomUUID(), name: q.get('name'), host, meeting, mode };
    server.serializeAttachment(me);
    if (here.length) await this.env.DB.prepare('UPDATE meetings SET started_at = coalesce(started_at, ?), ended_at = NULL WHERE id = ?').bind(now(), meeting).run();
    const { results: chat } = await this.env.DB.prepare('SELECT name, at, text FROM (SELECT * FROM chat WHERE meeting_id = ? ORDER BY id DESC LIMIT 100) ORDER BY id').bind(meeting).all();
    // the newcomer calls everybody who is already here
    server.send(JSON.stringify({ type: 'welcome', id: me.id, host, chat, people: here.map(({ id, name, host, state }) => ({ id, name, host, state })) }));
    this.tell({ type: 'joined', id: me.id, name: me.name, host }, me.id);
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 200000) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    const me = ws.deserializeAttachment();
    if (!me) return;
    // in a podcast the viewers only talk to the hosts, never to each other
    if (m.type === 'signal') { const to = this.people().find(p => p.id === m.to); if (to && (me.mode !== 'podcast' || me.host || to.host)) to.ws.send(JSON.stringify({ type: 'signal', from: me.id, data: m.data })); }
    if (m.type === 'state') { const state = { mic: !!m.state?.mic, cam: !!m.state?.cam, screen: m.state?.screen ? String(m.state.screen).slice(0, 80) : null }; ws.serializeAttachment({ ...me, state }); this.tell({ type: 'state', id: me.id, state }, me.id); }
    if (m.type === 'talk') this.tell({ type: 'talk', id: me.id, on: !!m.on }, me.id);
    if (m.type === 'chat') {
      const text = String(m.text || '').trim().slice(0, LIMITS.chatChars), at = Date.now();
      if (!text || at - (me.said || 0) < 300) return; // nobody types faster than that
      ws.serializeAttachment({ ...me, said: at });
      await this.env.DB.prepare('INSERT INTO chat (meeting_id, name, at, text) VALUES (?, ?, ?, ?)').bind(me.meeting, me.name, at, text).run();
      this.tell({ type: 'chat', from: me.id, name: me.name, at, text });
    }
  }
  async webSocketClose(ws) { await this.left(ws); }
  async webSocketError(ws) { await this.left(ws); }
  async left(ws) {
    const me = ws.deserializeAttachment();
    if (!me) return; // turned away at the door
    this.tell({ type: 'left', id: me.id }, me.id);
    // two minutes for somebody whose connection dropped to come back
    if (!this.people().some(p => p.id !== me.id)) { await this.ctx.storage.put('meeting', me.meeting); await this.ctx.storage.setAlarm(Date.now() + 120000); }
  }
  async alarm() {
    if (this.people().length) return;
    await this.env.DB.prepare('UPDATE meetings SET ended_at = ? WHERE id = ? AND started_at IS NOT NULL').bind(now(), await this.ctx.storage.get('meeting')).run();
  }
  has(id) { return this.people().find(p => p.id === id)?.name ?? null; }
  said(name, at, text, lang) { this.tell({ type: 'said', name, at, text, lang }); }
}
