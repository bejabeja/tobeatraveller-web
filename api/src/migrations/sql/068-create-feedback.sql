-- What people tell the team from "Help us improve": something that fails, something they
-- would like, something they do not like or anything else. Deleted with the account
-- (ON DELETE CASCADE) and purged after a retention window. Only the kind of device is kept,
-- never the IP address or the user agent.
CREATE TABLE IF NOT EXISTS feedback (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind VARCHAR(20) NOT NULL CHECK (kind IN ('bug', 'wish', 'dislike', 'other')),
    message TEXT NOT NULL,
    page VARCHAR(200),
    device VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'seen', 'done')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_feedback_status_created ON feedback (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feedback_user ON feedback (user_id);

CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback (created_at);
