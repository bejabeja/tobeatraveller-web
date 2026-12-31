-- Both were already in the live database but in no migration, so a database made from scratch lacked them.

-- Who took the cover photo and its licence: { author, license, licenseUrl, sourceUrl }.
ALTER TABLE itineraries ADD COLUMN IF NOT EXISTS photo_credit JSONB;

ALTER TABLE itinerary_translations ADD COLUMN IF NOT EXISTS location_name VARCHAR(255);
