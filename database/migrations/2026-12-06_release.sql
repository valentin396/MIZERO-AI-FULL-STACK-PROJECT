-- MIZERO release: database changes needed on Neon before (or as) the new backend runs.
--
-- Review first. Safe to run more than once: every statement is IF NOT EXISTS,
-- and nothing drops, renames or rewrites existing data.
--
-- Note: the new backend also creates these itself at startup
-- (Base.metadata.create_all + _add_missing_columns in backend/app/main.py),
-- so running this by hand is optional; it lets you apply and check the
-- changes before deploying instead of during the first boot.
--
-- Generated from the SQLAlchemy models on the `release` branch and tested on
-- a copy of the schema from `main`.

BEGIN;

-- 1. Private finder <-> owner chat (one conversation per match) ------------
CREATE TABLE IF NOT EXISTS conversations (
    id          SERIAL PRIMARY KEY,
    match_id    INTEGER NOT NULL UNIQUE REFERENCES matches (id),
    owner_id    INTEGER NOT NULL REFERENCES users (id),   -- filed the LOST report
    finder_id   INTEGER NOT NULL REFERENCES users (id),   -- filed the FOUND report
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at  TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_conversations_id ON conversations (id);

CREATE TABLE IF NOT EXISTS messages (
    id               SERIAL PRIMARY KEY,
    conversation_id  INTEGER NOT NULL REFERENCES conversations (id),
    sender_id        INTEGER NOT NULL REFERENCES users (id),
    body             TEXT NOT NULL,
    image_url        VARCHAR(500),
    read_at          TIMESTAMP WITH TIME ZONE,
    created_at       TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_messages_id ON messages (id);
CREATE INDEX IF NOT EXISTS ix_messages_conversation_id ON messages (conversation_id);

-- 2. Soft delete for reports (DELETE /api/items/{id}) -----------------------
-- Nullable, no default: a metadata-only change in Postgres (no table
-- rewrite, no long lock). Existing reports get NULL = not deleted.
ALTER TABLE items ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- 3. Columns from earlier releases, already added at startup by the current
--    production backend. Listed so the schema is complete; no-ops if present.
ALTER TABLE items ADD COLUMN IF NOT EXISTS verification_questions TEXT;            -- ownership verification
ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS mode VARCHAR(10) DEFAULT 'rule'; -- AI vs rule-based chatbot

-- The chatbot photo-report flow needs no new columns: it stores its draft
-- in chat_sessions.draft (TEXT) and uses chat_sessions.step values
-- 'PHOTO_ASK' / 'PHOTO_REVIEW' (VARCHAR(30)). Closed matches use
-- matches.status = 'closed' (VARCHAR(30)).

COMMIT;

-- Optional checks after running:
--   SELECT column_name FROM information_schema.columns WHERE table_name = 'items' AND column_name = 'deleted_at';
--   SELECT to_regclass('public.conversations'), to_regclass('public.messages');
