-- Which ad or link a person came from (the utm_ parameters of the address they opened), kept
-- with their sign-up like its country and device, to tell which campaign brings accounts.
ALTER TABLE users ADD COLUMN IF NOT EXISTS signup_utm_source VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS signup_utm_medium VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS signup_utm_campaign VARCHAR(100);
