-- MIZERO: ownership check before the private chat opens (branch verify-before-chat).
--
-- Run by hand on Neon BEFORE deploying this backend. Safe to run more than
-- once (IF NOT EXISTS); it only adds a new table and changes no existing data.
-- (The backend would also create it at startup via create_all.)
--
-- One row per match whose FOUND report has security questions:
--   status:   pending -> submitted -> accepted | rejected (owner may retry) | locked
--   attempts: how many times the LOST reporter has submitted answers (max 3)
-- The questions and the owner's answers stay in the existing
-- ownership_verifications table; nothing is added to it.

BEGIN;

CREATE TABLE IF NOT EXISTS chat_verifications (
    id          SERIAL PRIMARY KEY,
    match_id    INTEGER NOT NULL UNIQUE REFERENCES matches (id),
    status      VARCHAR(20) NOT NULL DEFAULT 'pending',
    attempts    INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at  TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_chat_verifications_id ON chat_verifications (id);

COMMIT;

-- Check afterwards:
--   SELECT to_regclass('public.chat_verifications');
