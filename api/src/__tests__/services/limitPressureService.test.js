import { describe, expect, it, vi } from 'vitest';
import { LimitPressureService } from '../../services/limitPressureService.js';
import { FREE_TIER_LIMITS } from '../../utils/freeTierLimits.js';

describe('LimitPressureService', () => {
    it('reports, for every limited tool, how many free members reach the limit the services enforce', async () => {
        const limitPressureRepository = {
            countFreeMembers: vi.fn().mockResolvedValue(40),
            countUsageByFeature: vi.fn(async (feature, limit) => ({ usersWithAny: limit * 2, usersAtLimit: limit })),
        };
        const service = new LimitPressureService(limitPressureRepository);

        const report = await service.getReport();

        expect(report.members).toBe(40);
        expect(report.features).toHaveLength(Object.keys(FREE_TIER_LIMITS).length);
        expect(report.features).toContainEqual({
            feature: 'packingLists', limit: FREE_TIER_LIMITS.packingLists,
            usersWithAny: FREE_TIER_LIMITS.packingLists * 2, usersAtLimit: FREE_TIER_LIMITS.packingLists,
        });
        expect(limitPressureRepository.countUsageByFeature).toHaveBeenCalledWith('vanLogEntries', FREE_TIER_LIMITS.vanLogEntries);
    });
});
