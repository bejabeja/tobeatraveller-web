-- Which version of the terms each account accepted (TERMS_VERSION in the API). Unknown for the
-- accounts from before it was kept.
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_version VARCHAR(10);

-- Pushes to browsers: the token is the address the browser gives, longer than a phone's, and each
-- push is encrypted with its two keys. Phones have none.
ALTER TABLE push_tokens ALTER COLUMN token TYPE VARCHAR(1000);
ALTER TABLE push_tokens ADD COLUMN IF NOT EXISTS p256dh VARCHAR(100);
ALTER TABLE push_tokens ADD COLUMN IF NOT EXISTS auth VARCHAR(50);

-- How many days ahead the owner wants to be told, and a note of their own. The reminders there were
-- keep the 30 days they were told with. The allowed days live in the API (MAINTENANCE_NOTICE_DAYS).
ALTER TABLE vehicle_maintenance_reminders ADD COLUMN IF NOT EXISTS notify_days_before SMALLINT NOT NULL DEFAULT 30;
ALTER TABLE vehicle_maintenance_reminders ADD COLUMN IF NOT EXISTS note VARCHAR(500);
