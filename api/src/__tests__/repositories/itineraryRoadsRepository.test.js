import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

import db from '../../db/clientPostgres.js';
import { ItineraryRoadsRepository } from '../../repositories/itineraryRoadsRepository.js';

describe('ItineraryRoadsRepository', () => {
    const repository = new ItineraryRoadsRepository();
    beforeEach(() => db.query.mockReset());

    it('has nothing for a trip whose roads were never asked', async () => {
        db.query.mockResolvedValueOnce({ rows: [] });

        expect(await repository.findByItineraryId('t1')).toBeNull();
    });

    // An array given as it is would be sent as a Postgres array, which a JSONB column refuses.
    it('sends the lists as JSON', async () => {
        db.query.mockResolvedValueOnce({});

        await repository.save('t1', { stopsKey: 'key', roads: [null, [[43, -5]]], pending: [2] });

        expect(db.query.mock.calls[0][1]).toEqual(['t1', 'key', '[null,[[43,-5]]]', '[2]']);
    });
});
