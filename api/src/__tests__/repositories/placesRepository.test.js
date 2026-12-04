import { describe, it, expect, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

vi.mock('uuid', () => ({ v4: vi.fn(() => 'mock-uuid') }));

import client from '../../db/clientPostgres.js';
import { PlacesRepository } from '../../repositories/placesRepository.js';

const row = { id: 'place-1', title: 'Fushimi Inari', label: 'Fushimi Inari', latitude: 34.9, longitude: 135.7, category: 'monument' };

describe('PlacesRepository dayNumber propagation', () => {
    const repo = new PlacesRepository();

    it('insertPlace reports the place dayNumber, not the default', async () => {
        client.query.mockResolvedValue({ rows: [row] });

        const place = await repo.insertPlace({
            infoPlace: { name: 'Fushimi Inari', lat: 34.9, lon: 135.7 },
            category: 'monument',
            orderIndex: 0,
            dayNumber: 3,
            description: 'desc',
        });

        expect(place.dayNumber).toBe(3);
    });

    it('updatePlace reports the place dayNumber, not the default', async () => {
        client.query.mockResolvedValue({ rows: [row] });

        const place = await repo.updatePlace({
            id: 'place-1',
            infoPlace: { name: 'Fushimi Inari', lat: 34.9, lon: 135.7 },
            category: 'monument',
            orderIndex: 0,
            dayNumber: 2,
            description: 'desc',
        });

        expect(place.dayNumber).toBe(2);
    });
});

describe('PlacesRepository shared places', () => {
    const repo = new PlacesRepository();
    const placeData = { id: 'place-1', infoPlace: { name: 'My name', lat: 34.9, lon: 135.7 }, category: 'park', orderIndex: 0, dayNumber: 1 };

    // Regression: a trip at the same coordinates as someone else's overwrote that place's name and
    // category, changing every trip that used it.
    it('insertPlace reuses an existing place without overwriting its name or category', async () => {
        client.query.mockReset();
        client.query.mockResolvedValue({ rows: [row] });

        await repo.insertPlace(placeData);

        const [query] = client.query.mock.calls[0];
        expect(query).toMatch(/DO UPDATE SET latitude = places\.latitude/);
        expect(query).not.toMatch(/DO UPDATE SET title/);
    });

    it('updatePlace only edits a place that no other trip uses', async () => {
        client.query.mockReset();
        client.query.mockResolvedValue({ rows: [row], rowCount: 1 });

        await repo.updatePlace(placeData, 'trip-1');

        const [query, params] = client.query.mock.calls[0];
        expect(query).toMatch(/NOT EXISTS/);
        expect(params[6]).toBe('trip-1');
    });

    it('updatePlace leaves a shared place as it is when the stop stays where it was', async () => {
        client.query.mockReset();
        client.query
            .mockResolvedValueOnce({ rows: [], rowCount: 0 })
            .mockResolvedValueOnce({ rows: [row] });

        const place = await repo.updatePlace(placeData, 'trip-1');

        expect(client.query.mock.calls[1][0]).toMatch(/SELECT \* FROM places/);
        expect(place.id).toBe('place-1');
        expect(client.query).toHaveBeenCalledTimes(2);
    });

    // Regression: a stop moved to another town in a trip that shares its place (every cloned trip)
    // answered success and kept the old town, because the shared place was left as it was.
    it('updatePlace gives the place at the new coordinates when a shared stop is moved', async () => {
        client.query.mockReset();
        client.query
            .mockResolvedValueOnce({ rows: [], rowCount: 0 })
            .mockResolvedValueOnce({ rows: [row] })
            .mockResolvedValueOnce({ rows: [{ ...row, id: 'place-at-new-spot', latitude: 35.0, longitude: 136.0 }] });

        const place = await repo.updatePlace({ ...placeData, infoPlace: { name: 'Elsewhere', lat: 35.0, lon: 136.0 } }, 'trip-1');

        expect(place.id).toBe('place-at-new-spot');
        expect(client.query.mock.calls[2][0]).toMatch(/INSERT INTO places/);
    });

    it('updatePlace refuses to move a place onto coordinates another place already has, by reusing that one', async () => {
        client.query.mockReset();
        client.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
        client.query.mockResolvedValueOnce({ rows: [row] });
        client.query.mockResolvedValueOnce({ rows: [{ ...row, id: 'existing-there' }] });

        await repo.updatePlace(placeData, 'trip-1');

        expect(client.query.mock.calls[0][0]).toMatch(/other\.id <> \$1 AND other\.latitude = \$4/);
    });
});

describe('PlacesRepository.getPlacesInBounds()', () => {
    const repo = new PlacesRepository();

    it('queries with the bounds in minLat, maxLat, minLon, maxLon order', async () => {
        client.query.mockResolvedValue({ rows: [] });

        await repo.getPlacesInBounds({ minLat: 40, maxLat: 41, minLon: -1, maxLon: 1 });

        const [, params] = client.query.mock.calls.at(-1);
        expect(params).toEqual([40, 41, -1, 1]);
    });

    it('maps sample itinerary columns to camelCase', async () => {
        client.query.mockResolvedValue({
            rows: [{
                id: 'place-1', title: 'Fushimi Inari', label: 'Fushimi Inari, Kyoto',
                category: 'monument', lat: 34.9, lon: 135.7, count: 2,
                sample_itinerary_id: 'itin-1', sample_itinerary_title: 'Japan trip', sample_photo_url: 'https://example.com/p.jpg',
            }],
        });

        const [place] = await repo.getPlacesInBounds({ minLat: 0, maxLat: 90, minLon: 0, maxLon: 180 });

        expect(place).toEqual({
            id: 'place-1', name: 'Fushimi Inari', label: 'Fushimi Inari, Kyoto',
            category: 'monument', lat: 34.9, lon: 135.7, count: 2,
            sampleItineraryId: 'itin-1', sampleItineraryTitle: 'Japan trip', samplePhotoUrl: 'https://example.com/p.jpg',
        });
    });
});
