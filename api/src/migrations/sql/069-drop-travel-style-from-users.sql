-- The app is for van life now: it no longer asks how a person travels, and every account gets the
-- van tools. An answer nothing reads any more is not kept (data minimisation).
ALTER TABLE users DROP COLUMN IF EXISTS travel_style;
