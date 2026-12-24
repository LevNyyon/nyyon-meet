// The rules, all in one place. Change a value here and run npm run setup.
export const MODES = { meeting: 'Meeting', podcast: 'Podcast' };

// guests per room; hosts always get in.
// ponytail: video goes browser to browser, so a podcast host sends one copy per viewer and a laptop holds about 20.
// For hundreds: Cloudflare Realtime SFU (one app key), then only the peer part of public/room.js changes.
export const LIMITS = { meeting: 8, podcast: 20, partBytes: 12e6, sayBytes: 4e6, chatChars: 2000 };

export const SPEECH = { model: '@cf/openai/whisper-large-v3-turbo', tries: 5, perRun: 30 };
