import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db/clientPostgres.js', () => ({
    default: { query: vi.fn() },
}));

import db from '../../db/clientPostgres.js';
import { LimitPressureRepository } from '../../repositories/limitPressureRepository.js';
import { FREE_TIER_LIMITS } from '../../utils/freeTierLimits.js';

const TABLE_OF = {
    vanLogEntries: 'van_log_entries',
    lifeDiaryEntries: 'life_diary_entries',
    packingLists: 'packing_lists',
    shoppingListItems: 'shopping_list_items',
    inventoryItems: 'inventory_items',
};

describe('LimitPressureRepository', () => {
    const repo = new LimitPressureRepository();

    beforeEach(() => db.query.mockReset());

    it.each(Object.keys(FREE_TIER_LIMITS))('%s is counted from its own table, for free ordinary accounts only', async (feature) => {
        db.query.mockResolvedValueOnce({ rows: [{ with_any: 7, at_limit: 3 }] });

        const usage = await repo.countUsageByFeature(feature, FREE_TIER_LIMITS[feature]);

        const [query, params] = db.query.mock.calls[0];
        expect(query).toContain(`FROM ${TABLE_OF[feature]} t`);
        expect(query).toContain("u.role = 'user'");
        expect(query).toContain('premium_until');
        expect(params).toEqual([FREE_TIER_LIMITS[feature]]);
        expect(usage).toEqual({ usersWithAny: 7, usersAtLimit: 3 });
    });

    it('counts the members the same way', async () => {
        db.query.mockResolvedValueOnce({ rows: [{ total: 12 }] });

        await expect(repo.countFreeMembers()).resolves.toBe(12);
        expect(db.query.mock.calls[0][0]).toContain("u.role = 'user'");
    });
});
