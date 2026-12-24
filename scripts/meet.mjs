#!/usr/bin/env node
// Your meetings from the command line, for you or your AI agent. It uses deploy.json and .key of this folder.
//   new ["What it is about"] [--podcast] [--at 2027-01-05T15:00:00Z] [--name "Ann Lee"] [--email ann@acme.com] [--company "Acme"]
//       prints the link for guests (url) and yours (host_url)
//   list              the newest 50
//   get <id>          one meeting with its transcript
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
const { positionals: [cmd, x], values: o } = parseArgs({ allowPositionals: true, options: { podcast: { type: 'boolean' }, ...Object.fromEntries(['at', 'name', 'email', 'company'].map(k => [k, { type: 'string' }])) } });
const of = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')), base = process.env.MEET_URL || of('deploy.json').vars.BASE_URL, key = process.env.MEET_KEY || of('.key').KEY;
const call = async (path, body) => { const r = await fetch(`${base}/api/meetings${path}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }), j = await r.json().catch(() => ({ error: r.status })); if (!r.ok) { console.error(j.error); process.exit(1); } return j; };
if (cmd === 'new') console.log(await call('', { title: x, mode: o.podcast ? 'podcast' : 'meeting', start_at: o.at, name: o.name, email: o.email, company: o.company }));
else if (cmd === 'list') console.table((await call('')).map(m => ({ id: m.id, title: m.title, mode: m.mode, when: m.start_at || m.started_at || '', with: m.company || m.name || '', url: m.url })));
else if (cmd === 'get' && x) { const { transcript, ...m } = await call(`/${x}`); console.log(m); console.log(transcript || 'No transcript yet.'); }
else { console.error('usage: meet.mjs new ["title"] [--podcast] [--at <time>] [--name --email --company] | list | get <id>'); process.exit(2); }
