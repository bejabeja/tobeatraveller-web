-- What the odometer read at a fill-up: with the one before, it gives the km driven, the cost per km and the consumption.
ALTER TABLE van_log_entries ADD COLUMN IF NOT EXISTS odometer_km INTEGER CHECK (odometer_km >= 0);
