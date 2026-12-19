import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reverseGeocode, searchDestinations, searchPOIs } from '../../services/geocoding.js';
import { setContentLanguage } from '../../utils/apiConfig.js';

describe('searchDestinations', () => {
    beforeEach(() => {
        global.fetch = vi.fn();
    });

    it('maps autocomplete features to {name, country, label, coordinates}', async () => {
        global.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                features: [{
                    properties: { city: 'Madrid', country: 'Spain', formatted: 'Madrid, Spain', lat: 40.4, lon: -3.7 },
                }],
            }),
        });

        const result = await searchDestinations('madr', { apiKey: 'key-1' });

        expect(result).toEqual([{
            name: 'Madrid', country: 'Spain', label: 'Madrid, Spain',
            coordinates: { lat: 40.4, lon: -3.7 },
        }]);
    });

    // Regression: typing "Sevilla" listed "Sevilla, AN, Spain" twice, which looks like a mistake and is no choice at all.
    it('lists a destination once when the service returns it twice', async () => {
        const feature = (lat) => ({ properties: { city: 'Sevilla', country: 'Spain', formatted: 'Sevilla, AN, Spain', lat, lon: -5.99 } });
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [feature(37.38), feature(37.39)] }) });

        const result = await searchDestinations('sevilla', { apiKey: 'key-1' });

        expect(result).toHaveLength(1);
        expect(result[0].coordinates.lat).toBe(37.38);
    });

    it('sends a proximity bias parameter when bias is provided', async () => {
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [] }) });

        await searchDestinations('madr', { apiKey: 'key-1', bias: { lat: 40.4, lon: -3.7 } });

        const requestedUrl = global.fetch.mock.calls[0][0];
        expect(requestedUrl).toContain('bias=proximity%3A-3.7%2C40.4');
    });

    it('returns an empty array when the request fails', async () => {
        global.fetch.mockResolvedValue({ ok: false });

        const result = await searchDestinations('madr', { apiKey: 'key-1' });

        expect(result).toEqual([]);
    });
});

describe('searchPOIs', () => {
    it('filters by amenity and maps to {name, label, coordinates}', async () => {
        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                features: [{ properties: { name: 'Gas station', formatted: 'Gas station, Madrid', lat: 40.4, lon: -3.7 } }],
            }),
        });

        const result = await searchPOIs('gas', { apiKey: 'key-1' });

        expect(global.fetch.mock.calls[0][0]).toContain('type=amenity');
        expect(result).toEqual([{
            name: 'Gas station', label: 'Gas station, Madrid',
            coordinates: { lat: 40.4, lon: -3.7 },
        }]);
    });
});

describe('reverseGeocode', () => {
    beforeEach(() => {
        global.fetch = vi.fn();
    });

    it('returns the first feature mapped like a destination', async () => {
        global.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                features: [{ properties: { city: 'Valencia', country: 'Spain', formatted: 'Carrer Example 8b, 46001 Valencia, Spain', lat: 39.4, lon: -0.4 } }],
            }),
        });

        const result = await reverseGeocode({ lat: 39.4, lon: -0.4, apiKey: 'key-1' });

        expect(result).toEqual({
            name: 'Valencia', country: 'Spain', label: 'Valencia, Spain',
            coordinates: { lat: 39.4, lon: -0.4 },
        });
    });

    // Regression: reverse geocoding the device's exact GPS position returns the most
    // precise feature at that point (a full street address in `formatted`), which used
    // to leak into the label shown for a "use my location" destination field. The label
    // must always be city-level, never the street address, even when Geoapify returns one.
    it('never puts the street-level formatted address in the label', async () => {
        global.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                features: [{
                    properties: {
                        city: 'Vésenaz', country: 'Switzerland',
                        formatted: 'Chemin Des Marèches 8b, 1222 Vésenaz, Switzerland',
                        lat: 46.25, lon: 6.19,
                    },
                }],
            }),
        });

        const result = await reverseGeocode({ lat: 46.25, lon: 6.19, apiKey: 'key-1' });

        expect(result.label).toBe('Vésenaz, Switzerland');
        expect(result.label).not.toContain('Chemin Des Marèches');
    });

    it('returns null when there are no features', async () => {
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [] }) });

        const result = await reverseGeocode({ lat: 0, lon: 0, apiKey: 'key-1' });

        expect(result).toBeNull();
    });

    it('returns null when the request fails', async () => {
        global.fetch.mockResolvedValue({ ok: false });

        const result = await reverseGeocode({ lat: 0, lon: 0, apiKey: 'key-1' });

        expect(result).toBeNull();
    });
});

describe('geocoding language', () => {
    const requestedLanguage = () => new URL(global.fetch.mock.calls[0][0]).searchParams.get('lang');

    beforeEach(() => {
        global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ features: [] }) });
    });
    afterEach(() => setContentLanguage(null));

    // Regression: places named in the app's language split one destination in two ("Sevilla" and
    // "Seville") for the search, the map and the count, which compare the saved name as text.
    it('asks for places in English whatever the language of the app', async () => {
        setContentLanguage('es');

        await searchDestinations('sevilla', { apiKey: 'key-1' });

        expect(requestedLanguage()).toBe('en');
    });

    it('asks for the place of a position in English whatever the language of the app', async () => {
        setContentLanguage('de');

        await reverseGeocode({ lat: 43.3, lon: -5.8, apiKey: 'key-1' });

        expect(requestedLanguage()).toBe('en');
    });

    // Regression: with the app in Spanish the destination showed as "Asturias, Spain". The name stays
    // in English for the search and the counts; only the country shown is in the app's language.
    it('shows the country of a destination in the language of the app, keeping its name in English', async () => {
        setContentLanguage('es');
        global.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({ features: [{ properties: { state: 'Asturias', country: 'Spain', country_code: 'es', formatted: 'Asturias, Spain', lat: 43.3, lon: -5.9 } }] }),
        });

        const [destination] = await searchDestinations('asturias', { apiKey: 'key-1' });

        expect(destination).toEqual(expect.objectContaining({ name: 'Asturias', label: 'Asturias, España' }));
    });

    it('shows the country of a position in the language of the app', async () => {
        setContentLanguage('de');
        global.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({ features: [{ properties: { city: 'Oviedo', country: 'Spain', country_code: 'es', formatted: 'Calle Uría 1, Oviedo, Spain', lat: 43.36, lon: -5.85 } }] }),
        });

        expect((await reverseGeocode({ lat: 43.36, lon: -5.85, apiKey: 'key-1' })).label).toBe('Oviedo, Spanien');
    });

    it('shows the country as the map names it when the app does not know its code', async () => {
        setContentLanguage('es');
        global.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({ features: [{ properties: { state: 'Somewhere', country: 'Neverland', country_code: 'zz', formatted: 'Somewhere, Neverland', lat: 1, lon: 1 } }] }),
        });

        const [destination] = await searchDestinations('somewhere', { apiKey: 'key-1' });

        expect(destination.label).toBe('Somewhere, Neverland');
    });
});
