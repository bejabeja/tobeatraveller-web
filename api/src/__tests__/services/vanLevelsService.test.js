import { describe, expect, it, vi } from 'vitest';
import { VanLevelsService } from '../../services/vanLevelsService.js';

const savedLevels = (levels) => ({ toDTO: () => levels });

describe('VanLevelsService', () => {
    it('says the levels are unknown, not empty, before the person gives any', async () => {
        const service = new VanLevelsService({ findByUserId: async () => null });

        const levels = await service.getLevels('user-1');

        expect(levels).toEqual({ water: null, gas: null, battery: null, updatedAt: null });
    });

    it('returns the levels the person last gave', async () => {
        const stored = { water: 60, gas: 25, battery: 100, updatedAt: '2026-12-12T08:00:00Z' };
        const service = new VanLevelsService({ findByUserId: async () => savedLevels(stored) });

        expect(await service.getLevels('user-1')).toEqual(stored);
    });

    it('saves only the levels that were given, for that person', async () => {
        const save = vi.fn(async () => savedLevels({ water: 60, gas: 25, battery: 100, updatedAt: '2026-12-12T08:00:00Z' }));
        const service = new VanLevelsService({ save });

        const levels = await service.updateLevels('user-1', { water: 60 });

        expect(save).toHaveBeenCalledWith('user-1', { water: 60 });
        expect(levels.water).toBe(60);
    });
});
