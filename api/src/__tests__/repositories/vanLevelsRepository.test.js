import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

import db from '../../db/clientPostgres.js';
import { VanLevelsRepository } from '../../repositories/vanLevelsRepository.js';

const ROW = { user_id: 'user-1', water_percent: 60, gas_percent: null, battery_percent: 90, updated_at: '2026-12-12T08:00:00Z' };

describe('VanLevelsRepository', () => {
    const repo = new VanLevelsRepository();

    beforeEach(() => db.query.mockReset());

    it('keeps the levels left out as they were and clears the ones given as null', async () => {
        db.query.mockResolvedValueOnce({ rows: [ROW] });

        await repo.save('user-1', { water: 60, gas: null });

        const [, params] = db.query.mock.calls[0];
        expect(params).toEqual(['user-1', 60, null, null, true, true, false]);
    });

    it('has nothing for someone who never gave a level', async () => {
        db.query.mockResolvedValueOnce({ rows: [] });

        expect(await repo.findByUserId('user-1')).toBeNull();
    });

    it('reads the percent columns as water, gas and battery', async () => {
        db.query.mockResolvedValueOnce({ rows: [ROW] });

        const levels = await repo.findByUserId('user-1');

        expect(levels.toDTO()).toEqual({ water: 60, gas: null, battery: 90, updatedAt: '2026-12-12T08:00:00Z' });
    });
});
