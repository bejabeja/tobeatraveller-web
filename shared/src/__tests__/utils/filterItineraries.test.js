import { describe, expect, it } from 'vitest';
import { filterItineraries } from '../../utils/filterItineraries.js';

const makeItinerary = (overrides = {}) => ({
    id: '1',
    category: 'adventure',
    budget: '1000',
    location: { name: 'Bali' },
    title: 'Volcano trek',
    description: 'Hiking around active volcanoes',
    tripTotalDays: 7,
    startDate: '2025-06-01',
    currency: 'USD',
    numberOfPeople: 1,
    isPublic: true,
    ...overrides,
});

describe('filterItineraries', () => {
    const idsFor = (trips, filters) => filterItineraries(trips, filters).map(({ id }) => id);

    it('keeps the trips of the country asked for', () => {
        const trips = [makeItinerary({ id: 'es', location: { name: 'Asturias', countryCode: 'ES' } }), makeItinerary({ id: 'none' })];

        expect(idsFor(trips, { country: 'ES' })).toEqual(['es']);
    });

    // Regression: on the profile, "by van" and the kind of vehicle could be pressed and changed nothing.
    it('keeps the trips in a vehicle, or in the kind asked for', () => {
        const trips = [makeItinerary({ id: 'van', vehicleType: 'camper_van' }), makeItinerary({ id: 'car', vehicleType: 'car' }), makeItinerary({ id: 'plane' })];

        expect(idsFor(trips, { withVehicle: 'true' })).toEqual(['van', 'car']);
        expect(idsFor(trips, { vehicleType: 'car' })).toEqual(['car']);
    });

    // Regression: a trip with no category was in no filter, not even "other".
    it('counts a trip with no category as other', () => {
        const trips = [makeItinerary({ id: 'none', category: null }), makeItinerary({ id: 'family', category: 'family' })];

        expect(filterItineraries(trips, { category: 'other' }).map(({ id }) => id)).toEqual(['none']);
    });

    it('still finds a trip by the category it has, also the first of several', () => {
        const trips = [makeItinerary({ id: 'several', category: 'adventure,culture' }), makeItinerary({ id: 'none', category: null })];

        expect(filterItineraries(trips, { category: 'adventure' }).map(({ id }) => id)).toEqual(['several']);
    });

    it('returns an empty array for non-array input', () => {
        expect(filterItineraries(null, {})).toEqual([]);
        expect(filterItineraries(undefined, {})).toEqual([]);
    });

    it('matches query against the destination name', () => {
        const itineraries = [makeItinerary({ location: { name: 'Bali' } })];
        expect(filterItineraries(itineraries, { query: 'bali' })).toHaveLength(1);
    });

    it('matches query against the title when the destination does not match', () => {
        const itineraries = [makeItinerary({ location: { name: 'Tokyo' }, title: 'Volcano trek' })];
        expect(filterItineraries(itineraries, { query: 'volcano' })).toHaveLength(1);
    });

    it('matches query against the description when destination and title do not match', () => {
        const itineraries = [makeItinerary({
            location: { name: 'Tokyo' }, title: 'City break', description: 'Exploring active volcanoes',
        })];
        expect(filterItineraries(itineraries, { query: 'volcano' })).toHaveLength(1);
    });

    it('excludes itineraries matching none of destination/title/description', () => {
        const itineraries = [makeItinerary({
            location: { name: 'Tokyo' }, title: 'City break', description: 'Sushi and temples',
        })];
        expect(filterItineraries(itineraries, { query: 'volcano' })).toHaveLength(0);
    });

    it('keeps the older destination-only filter working independently of query', () => {
        const itineraries = [makeItinerary({ location: { name: 'Bali' } })];
        expect(filterItineraries(itineraries, { destination: 'bali' })).toHaveLength(1);
        expect(filterItineraries(itineraries, { destination: 'tokyo' })).toHaveLength(0);
    });

    // new Date(null) is 1970: an undated experience used to pass any "until" date.
    it('leaves out an experience without a date when filtering by start date', () => {
        const undated = makeItinerary({ startDate: null });

        expect(filterItineraries([undated], { startDateMax: '2026-12-31' })).toHaveLength(0);
        expect(filterItineraries([undated], {})).toHaveLength(1);
    });
});
