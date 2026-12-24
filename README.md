# Nyyon Meet

**Your own video meetings.** Send a link, your guest clicks it, types a name and is in the call, in the browser. Every call is recorded
and transcribed per speaker. It runs on your own Cloudflare account, under your company's name. Site: [meet.nyyon.com](https://meet.nyyon.com/)

![A call in Nyyon Meet](docs/img/call.png)

## What you get

- **A call everybody knows how to use.** Video, sound, screen share, chat, a list of people. Guests need no account and install nothing.
- **Recorded by itself.** Recording starts when the second person joins. Every browser records its own camera and microphone and sends
  it while the call runs, so a closed tab loses nothing. You play all sides on one clock, or save each one.
- **Transcribed, per speaker.** Who said what and when, live in the call and on your page afterwards. The language is heard for every
  piece of speech on its own, so one call can mix Hebrew, English and others.
- **Podcast, one to many.** A second kind of room: the hosts are on stage, everybody else watches and takes part in the chat.
- **One page for you.** Start a call or make a link for later. Every call opens in place: its link, who it was with, recording, transcript, chat.
- **A door for your other systems.** Your booking tool asks for a room and gets a link. After the call your webhook gets the recording link and the transcript.

## Install

You need [Node 22 or newer](https://nodejs.org) and a [Cloudflare](https://dash.cloudflare.com/sign-up) account with R2 storage switched on.
Transcripts use Workers AI on the same account.

```bash
git clone https://github.com/LevNyyon/nyyon-meet
cd nyyon-meet
npm run setup
```

It logs you in to Cloudflare, asks which address you want (`meet.yourcompany.com` if your domain is on Cloudflare, or a `workers.dev` one)
and which name guests should see, installs everything, and opens your meetings page. Press **Start now** and send the link to somebody.

No git? [Download it](https://github.com/LevNyyon/nyyon-meet/archive/refs/heads/main.zip), unzip, and run `npm run setup` in that folder.

**Or let your AI agent do it.** Open the folder in Claude Code, Codex, Cursor or any capable coding agent on your computer and say
"set me up". `AGENTS.md` tells it how. Afterwards it can make links and read you what was said:

```bash
node scripts/meet.mjs new "Intro with Dana" --name "Dana Reyes" --email dana@example.com
node scripts/meet.mjs list
node scripts/meet.mjs get <id>
```

## Use

Your address with `/admin` at the end. **Start now** puts you in a room as the host. **Make a link** is for later. The link you copy is
for guests. A teammate who should be a host of one room gets its host link (`node scripts/meet.mjs get <id>` prints it as `host_url`).

## Good to know

- **Update**: `git pull`, then `npm run setup`. Your calls and settings stay.
- **Locked out**: `npm run setup -- --login` opens the meetings page with your key.
- **Keep `deploy.json` and `.key`.** They belong to your install and are not in git. The key opens everything.
- **How many people**: up to 8 guests in a meeting and about 20 viewers in a podcast. Video goes browser to browser, so a host's computer
  sends one copy per viewer. `LIMITS` in `src/lib/knowledge.js` holds the numbers and names the way to hundreds.
- **Company networks**: two people who are both behind strict networks need a relay. Make a TURN key under Realtime in the Cloudflare
  dashboard, add `"TURN_KEY_ID"` and `"TURN_KEY_TOKEN"` to `.key`, and run `npm run setup`.
- **Your own systems**: add `"WEBHOOK_URL": "https://..."` to `vars` in `deploy.json` (and `"WEBHOOK_SECRET"` to `.key` if you want a
  Bearer header), then `npm run setup`. After each call it gets one POST: who, when, the recording link, the transcript.
  To make rooms from another system: `POST /api/meetings` with your key, see the top of `src/modules/api.js`.
- **Recordings** are in your own R2 bucket, which has no public address. They open only from your meetings page.
- **Tell people they are recorded.** Every call is recorded and the screen says so. In many places you must also say it. That part is yours.
- **Try it on your computer**: copy `.dev.vars.example` to `.dev.vars`, `npm run dev`, open http://localhost:8829/start#key=local-key.
  With several Cloudflare accounts set `CLOUDFLARE_ACCOUNT_ID` first. Guests can only join an installed one.
- **Remove it**: delete the Worker, the D1 database and the R2 bucket, all called `nyyon-meet`, in the Cloudflare dashboard.

## License

MIT, by [Nyyon](https://nyyon.com).
