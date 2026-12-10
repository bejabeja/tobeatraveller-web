import { describe, it, expect, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

vi.mock('uuid', () => ({ v4: vi.fn(() => 'mock-uuid') }));

import client from '../../db/clientPostgres.js';
import { ItineraryRepository } from '../../repositories/itineraryRepository.js';

describe('ItineraryRepository.findFeatured()', () => {
    const repo = new ItineraryRepository();

    // Regression: the home page featured the most liked trips, all city breaks, on an app for van life.
    it('puts the trips by van first, and the most liked among them', async () => {
        client.query.mockResolvedValue({ rows: [] });

        await repo.findFeatured(3);

        const [queryText, params] = client.query.mock.calls[0];
        expect(queryText).toMatch(/ORDER BY\s+itineraries\.by_van DESC,\s*likes_count DESC/);
        expect(params).toEqual([3]);
    });

    it('only offers public trips of real accounts', async () => {
        client.query.mockResolvedValue({ rows: [] });

        await repo.findFeatured(3);

        const [queryText] = client.query.mock.calls[0];
        expect(queryText).toMatch(/itineraries\.is_public = true/);
        expect(queryText).toMatch(/users\.role != 'test'/);
    });
});
