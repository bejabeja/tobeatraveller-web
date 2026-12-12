-- How full the van's fresh water tank, gas bottle and leisure battery are, as the person last
-- said, in percent: one row per person, gone with their account.
CREATE TABLE IF NOT EXISTS van_levels (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    water_percent SMALLINT CHECK (water_percent BETWEEN 0 AND 100),
    gas_percent SMALLINT CHECK (gas_percent BETWEEN 0 AND 100),
    battery_percent SMALLINT CHECK (battery_percent BETWEEN 0 AND 100),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
