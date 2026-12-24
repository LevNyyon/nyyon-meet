// Who is logged in. There is one owner: whoever holds the install key (the file .key, the Worker's secret KEY). The key opens
// /admin once and leaves a session cookie. Everybody else is a guest, or a host of one room through its host link.
// ponytail: one key, no accounts. Give a teammate a room's host link; add accounts when several people need /admin.
import { now, rand, sha } from './util.js';

export const COOKIE = '__Host-meet';
export async function who(req, env) {
  const c = (req.headers.get('cookie') || '').match(new RegExp(`${COOKIE}=([\\w-]+)`))?.[1];
  return c && await env.DB.prepare('SELECT 1 FROM logins WHERE hash = ? AND expires_at > ?').bind(await sha(c), now()).first() ? 'owner' : null;
}
// a session: only its fingerprint is stored
export async function keep(env, ms) {
  const t = rand(32);
  await env.DB.batch([env.DB.prepare('DELETE FROM logins WHERE expires_at < ?').bind(now()), env.DB.prepare("INSERT INTO logins (hash, kind, email, expires_at) VALUES (?, 'session', 'owner', ?)").bind(await sha(t), new Date(Date.now() + ms).toISOString())]);
  return t;
}
export const same = async (a, b) => !!a && !!b && await sha(a) === await sha(b);
