import { describe, expect, it } from 'vitest';
import { recapShareFigures, recapSlides, recapYear, summarizeRecapForSharing } from '../../utils/recap.js';

const at = (isoDate) => new Date(`${isoDate}T12:00:00Z`);

const recap = (overrides = {}) => ({
    year: 2026,
    hasActivity: true,
    countries: { codes: ['PT', 'ES'], newCodes: ['PT'], privateCodes: [], top: { code: 'PT', days: 20 } },
    daysOnRoad: 87,
    trips: { count: 2, publicCount: 1, longest: { title: 'Portugal', days: 21 } },
    vanLog: { entries: 40, nights: 25, refuels: 9, liters: 413 },
    diary: { entries: 15, wouldReturn: 11 },
    badges: ['countries_1'],
    ...overrides,
});

describe('recapYear', () => {
    it.each([['2026-12-01', 2026], ['2027-01-31', 2026]])('on %s is the recap of %i', (date, year) => {
        expect(recapYear(at(date))).toBe(year);
    });

    it.each(['2026-11-30', '2027-02-01'])('is out of season on %s', (date) => {
        expect(recapYear(at(date))).toBeNull();
    });
});

describe('recapSlides', () => {
    it('has a slide for each part of the year with something in it, between the cover and sharing', () => {
        expect(recapSlides(recap())).toEqual(['cover', 'countries', 'days', 'trips', 'van', 'diary', 'badges', 'share']);
    });

    it('skips the parts with nothing in them', () => {
        const slides = recapSlides(recap({
            trips: { count: 0, longest: null },
            diary: { entries: 0, wouldReturn: 0 },
            badges: [],
        }));

        expect(slides).toEqual(['cover', 'countries', 'days', 'van', 'share']);
    });

    it('has only the empty slide for a year with nothing logged', () => {
        expect(recapSlides(recap({ hasActivity: false }))).toEqual(['empty']);
    });
});

describe('summarizeRecapForSharing', () => {
    // Regression: with "Include private too" unticked, the image of TBAT1 said "2 trips", all of them private.
    it('counts only the public trips unless the private ones are included', () => {
        expect(summarizeRecapForSharing(recap(), 'jane').trips).toBe(1);
        expect(summarizeRecapForSharing(recap(), 'jane', { includePrivate: true }).trips).toBe(2);
    });

    it('keeps figures only, never text from the recap', () => {
        const summary = summarizeRecapForSharing(recap(), 'jane');

        expect(summary).toEqual({
            username: 'jane', year: 2026, countryCount: 2, newCountryCount: 1, flagCodes: ['PT', 'ES'],
            hiddenCountries: 0, daysOnRoad: 87, trips: 1, nights: 25, refuels: 9, memories: 15, stamps: 1,
            hasPrivateCountries: false,
        });
        expect(JSON.stringify(summary)).not.toContain('Portugal');
    });

    // As on the passport image: the countries only the owner sees (from
    // private trips, expenses or diary) go out only if they choose so.
    it('leaves out the countries only the owner sees, from the flags and the counts', () => {
        const withPrivate = recap({ countries: { codes: ['PT', 'ES', 'FR'], newCodes: ['PT', 'FR'], privateCodes: ['FR'], top: null } });

        expect(summarizeRecapForSharing(withPrivate, 'jane')).toMatchObject({
            countryCount: 2, newCountryCount: 1, flagCodes: ['PT', 'ES'], hasPrivateCountries: true,
        });
    });

    it('includes them when the owner chooses to', () => {
        const withPrivate = recap({ countries: { codes: ['PT', 'ES', 'FR'], newCodes: ['PT', 'FR'], privateCodes: ['FR'], top: null } });

        expect(summarizeRecapForSharing(withPrivate, 'jane', { includePrivate: true })).toMatchObject({
            countryCount: 3, newCountryCount: 2, flagCodes: ['PT', 'ES', 'FR'], hasPrivateCountries: true,
        });
    });
});

describe('recapShareFigures', () => {
    const figureKeys = (summary) => recapShareFigures(summary).map(figure => figure.key);

    // Regression: a year with no nights nor stamps showed only two figures on a half-empty card.
    it('fills the card with the other figures of the year when nights and stamps are zero', () => {
        const summary = summarizeRecapForSharing(recap({
            countries: { codes: [], newCodes: [], privateCodes: [], top: null },
            vanLog: { entries: 4, nights: 0, refuels: 3, liters: 120 },
            badges: [],
        }), 'jane');

        expect(recapShareFigures(summary)).toEqual([
            { key: 'days', value: 87 },
            { key: 'trips', value: 1 },
            { key: 'refuels', value: 3 },
            { key: 'memories', value: 15 },
        ]);
    });

    it('shows up to six figures when there are no flags to make room for', () => {
        const summary = summarizeRecapForSharing(recap({ countries: { codes: [], newCodes: [], privateCodes: [], top: null } }), 'jane');

        expect(figureKeys(summary)).toEqual(['days', 'trips', 'nights', 'refuels', 'memories', 'stamps']);
    });

    it('keeps to four figures when the flags take the bottom of the card', () => {
        expect(figureKeys(summarizeRecapForSharing(recap(), 'jane'))).toEqual(['countries', 'days', 'trips', 'nights']);
    });
});
