import { describe, expect, it } from 'vitest';
import { hasSomethingOnThePage } from '../../utils/lifeDiaryPage.js';

describe('hasSomethingOnThePage', () => {
    // Regression: a page with only a place and a date was saved, and earned the "First page" badge.
    it('says a page with only a place, a date and blank answers has nothing on it', () => {
        expect(hasSomethingOnThePage({ entryDate: '2026-12-10', location: { name: 'Sagres' }, bestMoment: '  ', memories: '' }, 0)).toBe(false);
    });

    it('counts any written answer', () => {
        expect(hasSomethingOnThePage({ peopleMet: 'Ana, from the van next door' }, 0)).toBe(true);
    });

    it('counts a photo, even with nothing written', () => {
        expect(hasSomethingOnThePage({}, 1)).toBe(true);
    });
});
