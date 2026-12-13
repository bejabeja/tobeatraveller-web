-- What a trip was slept in (a camper van, a converted van, a motorhome or a car), and the person's own
-- vehicle on the profile. The allowed values live in the API (VEHICLE_TYPES), not in a CHECK, so a new
-- kind needs no migration.
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(30);
ALTER TABLE itineraries ADD COLUMN IF NOT EXISTS vehicle_type VARCHAR(30);

-- The kind of vehicle replaces "by van": a trip with one was slept in a vehicle. The trips by van so
-- far, the seeded routes among them, were done in a camper van.
UPDATE itineraries SET vehicle_type = 'camper_van' WHERE by_van AND vehicle_type IS NULL;
-- Explore opens on the trips with a vehicle.
CREATE INDEX IF NOT EXISTS idx_itineraries_with_vehicle ON itineraries (vehicle_type) WHERE vehicle_type IS NOT NULL;

-- Only adds: by_van stays, and categories are left as they are, because the API deployed before this
-- one still reads and writes them. Dropping by_van and "roadtrip" goes in a later migration, run once
-- the API that uses vehicle_type is live.
