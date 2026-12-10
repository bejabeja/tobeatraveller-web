import { FREE_TIER_LIMITS } from '../utils/freeTierLimits.js';

// For the team, counts only: how many free accounts already hold as much as the free plan will
// allow, to decide what goes behind Premium from what people actually use.
export class LimitPressureService {
    constructor(limitPressureRepository) {
        this.limitPressureRepository = limitPressureRepository;
    }

    async getReport() {
        const [members, features] = await Promise.all([
            this.limitPressureRepository.countFreeMembers(),
            Promise.all(Object.entries(FREE_TIER_LIMITS).map(async ([feature, limit]) => ({
                feature,
                limit,
                ...await this.limitPressureRepository.countUsageByFeature(feature, limit),
            }))),
        ]);
        return { members, features };
    }
}
