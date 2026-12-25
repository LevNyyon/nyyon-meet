// The host. It hands a request to the modules in order and runs the chores. No product logic here.
import room from './modules/room.js';
import admin from './modules/admin.js';
import api from './modules/api.js';
import { chores } from './workflows/chores.js';
import { plain, brand } from './lib/ui.js';
export { Room } from './room.js';

const MODULES = [api, room, admin];
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), from = req.headers.get('origin'), machine = url.pathname.startsWith('/api/');
    if (url.pathname === '/health') return Response.json({ ok: true });
    brand(env.COMPANY);
    // another site may not post here in a visitor's name (the API has its own key and no cookies)
    if (!machine && req.method !== 'GET' && from && from !== url.origin) return Response.json({ msg: 'Wrong origin.', error: 'Wrong origin.' }, { status: 403 });
    try { for (const m of MODULES) { const r = await m.handle(req, env, ctx, url); if (r) return r; } }
    catch (e) { console.log('request failed', url.pathname, e.stack || e.message); return machine || req.method !== 'GET' ? Response.json({ msg: 'Something went wrong. Try again.', error: 'Something went wrong. Try again.' }, { status: 500 }) : plain({ title: 'Something went wrong', text: 'Try again in a minute.', status: 500 }); }
    if (url.pathname === '/') return plain({ title: 'Video meetings', text: 'Open the link in your invite to join a call. Nothing to install.', link: { url: '/admin', label: 'Host login' } });
    return plain({ title: 'Nothing here', text: 'The page you asked for does not exist.', status: 404 });
  },
  async scheduled(_, env) { await chores(env); },
};
