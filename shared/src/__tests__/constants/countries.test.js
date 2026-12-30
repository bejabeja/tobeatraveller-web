import { describe, expect, it } from 'vitest';
import { ISO_COUNTRY_CODES } from '../../../../api/src/utils/countryCodes.js';
import {
    COUNTRY_NAMES, countryCodesByName, countryFlag, countryName, searchCountryCodes,
} from '../../utils/constants/countries.js';

describe('country display helpers', () => {
    // The API may return any of its ISO codes; each needs a name in the apps.
    it('has a Spanish and an English name for every country code the API can return', () => {
        const missing = ISO_COUNTRY_CODES.filter(code => ['en', 'es', 'ca', 'fr', 'it', 'de'].some(language => !COUNTRY_NAMES[code]?.[language]));

        expect(missing).toEqual([]);
    });

    it('names a country in the viewer language', () => {
        expect(countryName('ES', 'es')).toBe('España');
        expect(countryName('ES', 'en')).toBe('Spain');
        expect(countryName('ES', 'es-ES')).toBe('España');
        expect(countryName('DE', 'fr')).toBe('Allemagne');
        expect(countryName('DE', 'it-IT')).toBe('Germania');
        expect(countryName('ES', 'de')).toBe('Spanien');
    });

    it('names a country in English for a language the apps do not have', () => {
        expect(countryName('DE', 'pt')).toBe('Germany');
    });

    it('falls back to the code for an unknown country', () => {
        expect(countryName('ZZ', 'es')).toBe('ZZ');
    });

    it('builds the flag emoji from the code', () => {
        expect(countryFlag('ES')).toBe('🇪🇸');
        expect(countryFlag('fr')).toBe('🇫🇷');
    });
});

describe('country picker helpers', () => {
    it('lists every country, sorted by its name in the viewer language', () => {
        const codes = countryCodesByName('es');
        const names = codes.map(code => countryName(code, 'es'));

        expect(codes).toHaveLength(Object.keys(COUNTRY_NAMES).length);
        expect(names.indexOf('Alemania')).toBeLessThan(names.indexOf('España'));
        expect(names.indexOf('España')).toBeLessThan(names.indexOf('Francia'));
    });

    it('finds countries by name ignoring case and accents, in the viewer language', () => {
        expect(searchCountryCodes('japon', 'es')).toContain('JP');
        expect(searchCountryCodes('ESPAÑA', 'es')).toEqual(['ES']);
        expect(searchCountryCodes('germany', 'en')).toContain('DE');
    });

    it('also finds a country by its code', () => {
        expect(searchCountryCodes('jp', 'en')).toContain('JP');
    });

    it('lists every country for an empty search', () => {
        expect(searchCountryCodes('  ', 'es')).toEqual(countryCodesByName('es'));
    });
});
