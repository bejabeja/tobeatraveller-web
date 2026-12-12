-- The van itself and what it needs done to it. One profile per person, with only what helps the
-- reminders (no plate or VIN: nothing here needs them), and both go with their account.
CREATE TABLE IF NOT EXISTS vehicles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(60),
    make VARCHAR(60),
    model VARCHAR(60),
    year SMALLINT CHECK (year BETWEEN 1950 AND 2100),
    fuel_type VARCHAR(20) CHECK (fuel_type IN ('diesel', 'petrol', 'lpg', 'electric', 'hybrid', 'other')),
    -- Read by hand from the dashboard; the fill-ups in the van log give it too, the higher wins.
    odometer_km INTEGER CHECK (odometer_km >= 0),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Due on a date, at some km, or whichever comes first. With an interval it comes back once done.
CREATE TABLE IF NOT EXISTS vehicle_maintenance_reminders (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind VARCHAR(20) NOT NULL CHECK (kind IN ('oil', 'itv', 'insurance', 'tyres', 'service', 'timing_belt', 'gas', 'other')),
    label VARCHAR(80),
    due_on DATE,
    due_km INTEGER CHECK (due_km >= 0),
    interval_months SMALLINT CHECK (interval_months BETWEEN 1 AND 120),
    interval_km INTEGER CHECK (interval_km BETWEEN 100 AND 500000),
    last_done_on DATE,
    last_done_km INTEGER CHECK (last_done_km >= 0),
    -- Which due and stage the owner was last told about, so each one is told once.
    notified_for VARCHAR(60),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (due_on IS NOT NULL OR due_km IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_vehicle_maintenance_reminders_user ON vehicle_maintenance_reminders (user_id);

ALTER TABLE notification_preferences ADD COLUMN IF NOT EXISTS notify_on_maintenance BOOLEAN NOT NULL DEFAULT true;
