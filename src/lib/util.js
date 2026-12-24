export const now = () => new Date().toISOString();
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const js = v => JSON.stringify(v).replace(/</g, '\\u003c');
export const rand = (n = 18) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' })[c]);
export const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
export const go = (to, headers = {}) => new Response(null, { status: 303, headers: { location: to, ...headers } });
export const isTz = tz => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return !!tz; } catch { return false; } };
export const whenOf = (at, tz) => new Date(at).toLocaleString('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
export const log = (env, kind, meeting, payload = {}) => env.DB.prepare('INSERT INTO activity (at, kind, meeting_id, payload) VALUES (?, ?, ?, ?)').bind(now(), kind, meeting || null, JSON.stringify(payload).slice(0, 2000)).run().catch(e => console.log('activity failed', kind, e.message));
