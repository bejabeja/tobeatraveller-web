-- Signing in with Google: the account keeps Google's id for the person, and one made with Google
-- has no password until its owner sets one (with "forgot password").
ALTER TABLE users ALTER COLUMN password DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255) UNIQUE;
