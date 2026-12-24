-- id = the room's address, so it is random and long. host_key in a link makes its holder a host without logging in.
-- source + ref: who made the room and its own name for it (your booking system and its meeting), so asking twice gives the same room.
-- email, name, company, lead_url: who the meeting is with. told_at: when your webhook got the finished call.
CREATE TABLE meetings (
  id TEXT PRIMARY KEY, host_key TEXT NOT NULL, title TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'meeting',
  start_at TEXT, source TEXT, ref TEXT, email TEXT, name TEXT, company TEXT, lead_url TEXT,
  created_at TEXT NOT NULL, created_by TEXT, changed_at TEXT NOT NULL, closed INTEGER NOT NULL DEFAULT 0,
  started_at TEXT, ended_at TEXT, told_at TEXT
);
CREATE UNIQUE INDEX meetings_ref ON meetings (source, ref) WHERE ref IS NOT NULL;
CREATE INDEX meetings_when ON meetings (created_at);
-- one recording file per person per kind (camera with microphone, or shared screen), stored in small parts as it is made
CREATE TABLE tracks (id TEXT PRIMARY KEY, meeting_id TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, mime TEXT NOT NULL, at INTEGER NOT NULL, last_at INTEGER NOT NULL);
CREATE INDEX tracks_meeting ON tracks (meeting_id);
CREATE TABLE parts (track_id TEXT NOT NULL, seq INTEGER NOT NULL, size INTEGER NOT NULL, PRIMARY KEY (track_id, seq)) WITHOUT ROWID;
-- what was said: a short piece of one person's microphone. text NULL = not transcribed yet. lang: the language it was heard in
CREATE TABLE says (id TEXT PRIMARY KEY, meeting_id TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL, mime TEXT NOT NULL, text TEXT, lang TEXT, tries INTEGER NOT NULL DEFAULT 0);
CREATE INDEX says_meeting ON says (meeting_id, at);
CREATE INDEX says_open ON says (tries) WHERE text IS NULL;
CREATE TABLE chat (id INTEGER PRIMARY KEY, meeting_id TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL, text TEXT NOT NULL);
CREATE INDEX chat_meeting ON chat (meeting_id, id);
CREATE TABLE logins (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, email TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE activity (id INTEGER PRIMARY KEY, at TEXT NOT NULL, kind TEXT NOT NULL, meeting_id TEXT, payload TEXT);
