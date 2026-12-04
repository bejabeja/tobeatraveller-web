-- Shared counters for the rate limiters: each Vercel instance used to count on its own,
-- so the real allowance was the limit times the number of instances. The key is a hash,
-- never the IP or email itself, and a row only lives until its window ends (a daily job
-- deletes the expired ones).
CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    hits INTEGER NOT NULL,
    reset_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_at ON rate_limits (reset_at);
