import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { TRIP_QUICK_DURATIONS, exploreTripCategories, pickableTripCategory, itineraryCategories, placeCategories, tripCategoryLabelKey } from '../../utils/constants/constants.js';
import { SUPPORTED_APP_LANGUAGES, toAppLanguage } from '../../utils/constants/languages.js';

describe('toAppLanguage', () => {
    it('keeps the language of a regional code the apps have', () => {
        expect(toAppLanguage('fr-FR')).toBe('fr');
        expect(toAppLanguage('it')).toBe('it');
    });

    it('falls back to English for a language the apps do not have, or none', () => {
        expect(toAppLanguage('pt-BR')).toBe('en');
        expect(toAppLanguage(undefined)).toBe('en');
    });

    it('offers every language that has a translation file', () => {
        expect(SUPPORTED_APP_LANGUAGES).toEqual(['es', 'ca', 'en', 'fr', 'it', 'de']);
    });
});

// The apps show categories as t(`tripCategories.${value}`), keys the static
// check of locale keys can't see.
describe('category names', () => {
    const LOCALES = ['es', 'ca', 'en', 'fr', 'it', 'de'].map(language => [language, JSON.parse(readFileSync(new URL(`../../locales/${language}.json`, import.meta.url)))]);

    it.each(LOCALES)('names every trip and place category in %s', (_, locale) => {
        const missing = [
            ...itineraryCategories.filter(({ value }) => !locale.tripCategories?.[value]).map(({ value }) => `tripCategories.${value}`),
            ...placeCategories.filter(({ value }) => !locale.placeCategories?.[value]).map(({ value }) => `placeCategories.${value}`),
        ];

        expect(missing).toEqual([]);
    });
});

describe('tripCategoryLabelKey', () => {
    it('names a category whatever its case, and the first of several', () => {
        expect(tripCategoryLabelKey('Adventure')).toBe('tripCategories.adventure');
        expect(tripCategoryLabelKey('relax, culture')).toBe('tripCategories.relax');
    });

    it('gives nothing for a category the apps do not know, or none', () => {
        expect(tripCategoryLabelKey('ballooning')).toBeNull();
        expect(tripCategoryLabelKey(undefined)).toBeNull();
    });
});

// Every trip is in a van: "Road trip" repeated "by van" on every card and in every form.
describe('road trip as a category', () => {
    it('is no longer shown on a trip that still has it', () => {
        expect(tripCategoryLabelKey('roadtrip')).toBeNull();
    });

    it('is no longer a category, while the rest still are', () => {
        const values = itineraryCategories.map(({ value }) => value);
        expect(values).not.toContain('roadtrip');
        expect(values).toEqual(expect.arrayContaining(['romantic', 'party', 'family']));
    });
});

describe('pickableTripCategory', () => {
    // Regression: a trip or a draft with road trip opened with it picked but unseen,
    // so it was saved again with no way to take it back.
    it('opens a category the apps no longer know with none, so saving drops it', () => {
        expect(pickableTripCategory('roadtrip')).toBeNull();
    });

    it('keeps a category trips can be given', () => {
        expect(pickableTripCategory('romantic')).toBe('romantic');
    });

    it('reads a category written in another case', () => {
        expect(pickableTripCategory('Family')).toBe('family');
    });

    it('takes the first of an old AI plan with several', () => {
        expect(pickableTripCategory('adventure,culture')).toBe('adventure');
    });

    it('opens with none when the trip has none', () => {
        expect(pickableTripCategory(null)).toBeNull();
        expect(pickableTripCategory('')).toBeNull();
    });
});

describe('Explore categories', () => {
    it('leave out party and romantic, still given to trips but too rare by van to filter by', () => {
        const values = exploreTripCategories.map(({ value }) => value);
        expect(values).not.toEqual(expect.arrayContaining(['party']));
        expect(values).not.toContain('romantic');
        expect(values).not.toContain('roadtrip');
        expect(values).toContain('family');
        expect(tripCategoryLabelKey('party')).toBe('tripCategories.party');
    });
});

describe('TRIP_QUICK_DURATIONS', () => {
    it('reaches months, as life in a van does', () => {
        expect(Math.max(...TRIP_QUICK_DURATIONS.map(({ days }) => days))).toBeGreaterThanOrEqual(90);
    });
});
