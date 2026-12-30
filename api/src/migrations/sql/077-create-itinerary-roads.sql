-- The road between the stops of a trip, to draw it on its map: asked once to the map service, and
-- again only when the stops change (stops_key). One path for each place, the one that arrives at it,
-- or null where there is no road to it. pending has the places whose road could not be asked yet (the
-- service failed, or the trip is too long for one go). It goes when its trip does.
CREATE TABLE IF NOT EXISTS itinerary_roads (
    itinerary_id UUID PRIMARY KEY REFERENCES itineraries(id) ON DELETE CASCADE,
    stops_key VARCHAR(64) NOT NULL,
    roads JSONB NOT NULL,
    pending JSONB NOT NULL DEFAULT '[]',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
