import { describe, expect, it } from 'vitest';
import { FREE_TIER_LIMITS } from '../../../../api/src/utils/freeTierLimits.js';
import { FREE_PLAN_LIMITS, PLAN_COMPARISON, PREMIUM_FEATURES, PREMIUM_WELCOME_FEATURES } from '../../utils/constants/premiumFeatures.js';

// The pricing page promises these limits; the API is what enforces them.
describe('FREE_PLAN_LIMITS', () => {
    it('promises the same free limits the API enforces', () => {
        expect(FREE_PLAN_LIMITS).toEqual({
            vanLog: FREE_TIER_LIMITS.vanLogEntries,
            supplies: FREE_TIER_LIMITS.shoppingListItems,
            lifeDiary: FREE_TIER_LIMITS.lifeDiaryEntries,
            packingLists: FREE_TIER_LIMITS.packingLists,
        });
    });

    it('promises one limit for the whole supplies tool, shopping list and inventory alike', () => {
        expect(FREE_TIER_LIMITS.inventoryItems).toBe(FREE_TIER_LIMITS.shoppingListItems);
    });
});

describe('PLAN_COMPARISON', () => {
    // Neither plan shows ads yet, so it can't be sold as a Premium difference.
    it('compares only what actually differs or is included', () => {
        expect(PLAN_COMPARISON.map(row => row.id)).not.toContain('noAds');
    });

    it('shows the free limit for the tools free accounts can use a little', () => {
        const byId = Object.fromEntries(PLAN_COMPARISON.map(row => [row.id, row.free]));

        expect(byId).toMatchObject({ vanLog: 10, supplies: 10, lifeDiary: 10, packingChecklist: 2, aiItineraries: false, core: true });
    });
});

describe('PREMIUM_WELCOME_FEATURES', () => {
    it('points a new subscriber to the AI itineraries first, then to the tools they can now use without limits', () => {
        expect(PREMIUM_WELCOME_FEATURES.map(feature => feature.id)).toEqual(['aiItineraries', 'packingChecklist', 'vanLog']);
    });

    it('reuses the feature copy of the pricing page instead of a copy of its own', () => {
        PREMIUM_WELCOME_FEATURES.forEach((feature) => {
            expect(PREMIUM_FEATURES).toContainEqual(feature);
        });
    });
});
