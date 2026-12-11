-- A trip is written in one language. These hold another language's version of the official
-- routes, shown to whoever uses the app in that language; the owner always sees the original.
-- A stop is one visit to a place within one trip: a trip can sleep twice at the same campsite,
-- with a different day written on each.
CREATE TABLE IF NOT EXISTS itinerary_translations (
    itinerary_id UUID NOT NULL REFERENCES itineraries(id) ON DELETE CASCADE,
    language VARCHAR(5) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    location_label TEXT,
    PRIMARY KEY (itinerary_id, language)
);

CREATE TABLE IF NOT EXISTS itinerary_place_translations (
    itinerary_place_id UUID NOT NULL REFERENCES itinerary_places(id) ON DELETE CASCADE,
    language VARCHAR(5) NOT NULL,
    title VARCHAR(255),
    description TEXT,
    PRIMARY KEY (itinerary_place_id, language)
);
