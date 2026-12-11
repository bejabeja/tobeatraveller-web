import { describe, expect, it } from 'vitest';
import { placeCategoriesToPick } from '../../utils/constants/constants.js';

const values = (categories) => categories.map(({ value }) => value);

// Regression: a route in a van offered "Flight" and "Vineyard" as types of place.
describe('placeCategoriesToPick', () => {
    it('does not offer a flight or a vineyard for a new place', () => {
        const offered = values(placeCategoriesToPick(undefined));

        expect(offered).not.toContain('flight');
        expect(offered).not.toContain('vineyard');
        expect(offered).toContain('camping');
    });

    it('keeps the type a place already has, so editing it does not change it', () => {
        const offered = values(placeCategoriesToPick('flight'));

        expect(offered).toContain('flight');
        expect(offered).not.toContain('vineyard');
    });
});
