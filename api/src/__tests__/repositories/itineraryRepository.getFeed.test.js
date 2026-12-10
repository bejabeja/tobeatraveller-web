import { beforeEach, describe, it, expect, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

vi.mock('uuid', () => ({ v4: vi.fn(() => 'mock-uuid') }));

import client from '../../db/clientPostgres.js';
import { ItineraryRepository } from '../../repositories/itineraryRepository.js';

// Regression: following a test account put its trips ("rome weekend", "china weekend")
// on the home page next to the official routes, while Explore already left them out.
describe('ItineraryRepository feed of the people someone follows', () => {
    const repo = new ItineraryRepository();

    beforeEach(() => client.query.mockReset());

    it('leaves out the trips of test accounts', async () => {
        client.query.mockResolvedValue({ rows: [] });

        await repo.getFeedByUserId('user-1');

        expect(client.query.mock.calls[0][0]).toMatch(/u\.role != 'test'/);
    });

    it('leaves them out of the count too, so the pages add up', async () => {
        client.query.mockResolvedValue({ rows: [{ total: '0' }] });

        await repo.getFeedCountByUserId('user-1');

        expect(client.query.mock.calls[0][0]).toMatch(/u\.role != 'test'/);
    });
});
