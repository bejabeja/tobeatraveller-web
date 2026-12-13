import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

vi.mock('uuid', () => ({ v4: vi.fn(() => 'mock-uuid') }));

import client from '../../db/clientPostgres.js';
import { ItineraryRepository } from '../../repositories/itineraryRepository.js';

const paramOf = (query, params, column) => {
    const columns = query.match(/INSERT INTO itineraries \(([^)]+)\)/)[1].split(',').map(name => name.trim());
    return params[columns.indexOf(column)];
};

describe('ItineraryRepository vehicle type and category', () => {
    const repo = new ItineraryRepository();
    const trip = {
        userId: 'user-1', title: 'Trip', description: '', startDate: '2026-05-01', endDate: '2026-05-10',
        numberOfPeople: 2, budget: 0, currency: 'EUR', photoUrl: '', photoPublicId: '',
        location: { name: 'Assisi', label: 'Assisi, UMB, Italy', lat: 43.07, lon: 12.61 },
    };

    beforeEach(() => {
        client.query.mockReset();
        client.query.mockResolvedValue({ rows: [{ id: 'mock-uuid', user_id: 'user-1' }] });
    });

    it('stores the kind of van the trip is done in', async () => {
        await repo.create({ ...trip, vehicleType: 'motorhome' });

        const [query, params] = client.query.mock.calls[0];
        expect(paramOf(query, params, 'vehicle_type')).toBe('motorhome');
    });

    it('stores no category when none was chosen, instead of a label nobody picked', async () => {
        await repo.create(trip);

        const [query, params] = client.query.mock.calls[0];
        expect(paramOf(query, params, 'category')).toBeNull();
    });

    it('saves the kind of vehicle the update sends', async () => {
        await repo.update('mock-uuid', { ...trip, vehicleType: 'converted_van' });

        const [query, params] = client.query.mock.calls[0];
        expect(query).toMatch(/vehicle_type = CASE WHEN \$21::boolean THEN \$20::varchar ELSE vehicle_type END/);
        expect(params[19]).toBe('converted_van');
        expect(params[20]).toBe(true);
    });

    it('clears the kind of vehicle when the update sends null', async () => {
        await repo.update('mock-uuid', { ...trip, vehicleType: null });

        const [, params] = client.query.mock.calls[0];
        expect(params[19]).toBeNull();
        expect(params[20]).toBe(true);
    });

    it('leaves the kind of vehicle as it was when the update does not send it', async () => {
        await repo.update('mock-uuid', trip);

        const [, params] = client.query.mock.calls[0];
        expect(params[20]).toBe(false);
    });

    it('finds only the trips done in one kind of van', () => {
        const { conditions, values } = repo.buildFilters({ vehicleType: 'camper_van' });

        expect(conditions).toContain('itineraries.vehicle_type = $1');
        expect(values).toEqual(['camper_van']);
    });
});
