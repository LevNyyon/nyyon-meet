# Nyyon Meet: notes for agents

Video meetings for one company, on its own Cloudflare account: one Worker, D1, R2, one Durable Object per room, Workers AI for the
transcript. No build step, one dependency (wrangler). Keep it small.

**If the person says "set me up"**
1. Node 22 or newer. `npm run setup` installs the rest.
2. Ask them two things: which address (`meet.theircompany.com` if that domain is on their Cloudflare account, or a workers.dev one), and
   the name guests should see in the corner.
3. `npm run setup -- --domain <domain> --company "<name>"` (`--domain ""` for workers.dev). With several Cloudflare accounts it lists them:
   ask, then add `--account <id>`. It opens a Cloudflare login in their browser when needed. It says so when they have to switch
   something on (R2): that is theirs to do. Then run it again, it goes on where it stopped.
4. Their meetings page opens by itself. Never ask for their key in the chat, and never print `.key`.

**Working for them afterwards**: `node scripts/meet.mjs new "title" [--podcast] [--at <time>] [--name --email --company]` makes a room and
prints `url` (for guests) and `host_url` (theirs, do not send it to guests). `list` shows the newest, `get <id>` prints one with its
transcript. Sending a link to somebody is their word, not yours.

| Page | What |
|---|---|
| `/r/<id>` | The call. Anybody with the link is a guest and types a name. The owner, or `?k=<host key>`, is a host |
| `/admin` | Start a meeting or a podcast; every room opened in place: link, who it is with, recording, transcript, chat |
| `/start` | Login with the install key (`npm run setup -- --login` opens it with the key after the #) |
| `/api/meetings` | The door for other systems and for you (Bearer key). Contract at the top of `src/modules/api.js` |

**Two kinds of room** (`meetings.mode`): `meeting`, everybody sees and hears everybody; `podcast`, one to many: hosts are on stage, guests
watch and chat and send nothing.

**Layers**: `src/gateways` (files, speech, relay, hook: one outside service each, no reasoning), `src/tools` (one job each),
`src/workflows/chores.js` (every 5 minutes), `src/modules` (room, admin, api), `src/lib/knowledge.js` (the rules).

**How it works**
- Video goes browser to browser. `src/room.js` only introduces people and keeps the chat. The newcomer calls, the one already there
  answers: do not let both call at once (Chrome then loses the addresses and the picture stays black).
- The ceiling is `LIMITS` in `src/lib/knowledge.js`: a host sends one copy per viewer. For hundreds of viewers: Cloudflare Realtime SFU,
  then only the `peer` part of `public/room.js` changes.
- Recording: every browser records its own camera and microphone (and screen) and sends 4 second parts to R2 while the call runs. The
  admin page plays all sides on one clock.
- Words: the microphone in pieces cut at pauses, through Whisper on Workers AI, with no language given, so each piece is heard in its
  own language (`says.lang`). A failed piece is tried again by the cron.
- After a call `src/tools/tell.js` posts it to `WEBHOOK_URL` if there is one.
- One owner: the install key (`KEY`, its copy is `.key`) opens `/admin` and the API. No accounts and no email in it.
- `wrangler.json` is the template. `deploy.json` is this install, written by `scripts/setup.mjs`, never in git.
- The installer waits until the domain's own name server knows the new address before it opens it. Do not simplify that away: a computer that
  asks too early remembers "not found" for half an hour.

**Run it here**: copy `.dev.vars.example` to `.dev.vars`, `npm run dev`, open http://localhost:8829/start#key=local-key. Workers AI is real
in dev too, so it needs their Cloudflare login (`CLOUDFLARE_ACCOUNT_ID` when they have several accounts).
**The one check**: `npm run check` with the dev server up, on a Mac with Chrome and ffmpeg. A real call between two headless Chrome
pages: video both ways, chat, recording, words, and a podcast viewer. Ship with `npm run setup`.
