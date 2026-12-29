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

    // Regression: "Cantabria" was offered twice, as a region and as a place, with a different label each.
    it('lists a region once, with its plainest label, when it also comes as a place', async () => {
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [
            { properties: { result_type: 'amenity', name: 'Cantabria', county: 'Cantabria', state: 'Cantabria', country: 'Spain', country_code: 'es', formatted: 'Cantabria, CB, Spain', category: 'administrative', lat: 43.16, lon: -4.09 } },
            { properties: { result_type: 'state', name: 'Cantabria', state: 'Cantabria', country: 'Spain', country_code: 'es', formatted: 'Cantabria, Spain', category: 'administrative', lat: 43.2, lon: -4.03 } },
        ] }) });

        const result = await searchDestinations('cantabria', { apiKey: 'key-1' });

        expect(result).toHaveLength(1);
        expect(result[0].label).not.toContain('CB');
    });

    // Regression: "Barcelona" was offered twice, as the city and as its province.
    it('keeps where the city is when its province has a plainer label', async () => {
        const feature = (formatted, lat, lon) => ({ properties: { city: 'Barcelona', country: 'Spain', country_code: 'es', formatted, lat, lon } });
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [
            feature('Barcelona, Barcelonès, CT, Spain', 41.38, 2.18), feature('Barcelona, CT, Spain', 41.73, 1.99),
        ] }) });

        const result = await searchDestinations('barcelona', { apiKey: 'key-1' });

        expect(result).toHaveLength(1);
        expect(result[0].label).not.toContain('Barcelonès');
        expect(result[0].coordinates).toEqual({ lat: 41.38, lon: 2.18 });
    });

    it('lists a city and its province once when nothing tells them apart', async () => {
        const feature = (lat, lon) => ({ properties: { city: 'Toledo', country: 'Spain', formatted: 'Toledo, CM, Spain', lat, lon } });
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [feature(39.86, -4.02), feature(39.8, -4.6)] }) });

        const result = await searchDestinations('toledo', { apiKey: 'key-1' });

        expect(result.map(({ coordinates }) => coordinates.lon)).toEqual([-4.02]);
    });

    it('keeps two towns with the same name that are far apart', async () => {
        const feature = (formatted, lat, lon) => ({ properties: { city: 'Santa Cruz', country: 'Spain', formatted, lat, lon } });
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [
            feature('Santa Cruz, CO, Spain', 37.78, -4.6), feature('Santa Cruz, CN, Spain', 28.47, -16.25),
        ] }) });

        const result = await searchDestinations('santa cruz', { apiKey: 'key-1' });

        expect(result).toHaveLength(2);
    });

    // Regression: choosing "Picos de Europa, Cabrales" saved only "Cabrales", the town it is in.
    it('keeps the name of a place that is not a town, like a national park', async () => {
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [{ properties: {
            result_type: 'amenity', name: 'Picos de Europa', city: 'Cabrales', country: 'Spain', formatted: 'Picos de Europa, 33554 Cabrales, Spain', lat: 43.2, lon: -4.85,
        } }] }) });

        const [destination] = await searchDestinations('picos de europa', { apiKey: 'key-1' });

        expect(destination.name).toBe('Picos de Europa');
    });

    // Regression: "Picos de Europa" suggested a café in Santander, a bus stop and a street in
    // San Sebastián de los Reyes, which are not places to travel to.
    it('leaves out the cafés, stops and streets that only share the name', async () => {
        const feature = (properties) => ({ properties: { country: 'Spain', formatted: `${properties.name}, Spain`, lat: 43.46, lon: -3.8, ...properties } });
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [
            feature({ result_type: 'amenity', name: 'Parque Nacional de Picos de Europa', category: 'leisure.park.nature_reserve;natural.protected_area' }),
            feature({ result_type: 'amenity', name: 'Picos de Europa', street: 'Calle Vargas', category: 'catering.cafe' }),
            feature({ result_type: 'amenity', name: 'Picos de Europa - Tablas de Daimiel', street: 'Bulevar Picos de Europa', category: 'public_transport.bus' }),
            feature({ result_type: 'street', name: 'Bulevar Picos de Europa', street: 'Bulevar Picos de Europa', city: 'San Sebastián de los Reyes' }),
        ] }) });

        const result = await searchDestinations('picos de europa', { apiKey: 'key-1' });

        expect(result.map((destination) => destination.name)).toEqual(['Parque Nacional de Picos de Europa']);
    });

    // Regression: leaving out every result with a street left out a campsite on a main road.
    it('keeps a place to travel to that is on a road, like a campsite', async () => {
        global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: [{ properties: {
            result_type: 'amenity', name: 'Camping Picos de Europa', street: 'Carretera Cangas de Onís - Panes', category: 'camping.camp_site',
            country: 'Spain', formatted: 'Camping Picos de Europa, 33556 Avín, Spain', lat: 43.33, lon: -4.95,
        } }] }) });

        const result = await searchDestinations('camping picos de europa', { apiKey: 'key-1' });

        expect(result.map((destination) => destination.name)).toEqual(['Camping Picos de Europa']);
    });

    describe('in an app that is not in English', () => {
        beforeEach(() => setContentLanguage('es'));
        afterEach(() => setContentLanguage('en'));

        const munich = { country_code: 'de', lat: 48.1371, lon: 11.5754 };
        const answers = { en: { ...munich, city: 'Munich', country: 'Germany', formatted: 'Munich, BY, Germany' }, es: { ...munich, city: 'Múnich', country: 'Alemania', formatted: 'Múnich, BY, Alemania' } };
        const mapAnswers = (failing) => global.fetch.mockImplementation(async (url) => {
            const language = new URL(url).searchParams.get('lang');
            return { ok: language !== failing, json: async () => ({ features: [{ properties: answers[language] }] }) };
        });

        // Regression: "Sevilla" was offered as "Seville, AN, España".
        it('shows the place in the language of the app, and saves its name in English', async () => {
            mapAnswers();

            const [destination] = await searchDestinations('munich', { apiKey: 'key-1' });

            expect(destination).toMatchObject({ name: 'Munich', country: 'Germany', label: 'Múnich, BY, Alemania' });
        });

        it('still offers the place when the answer in that language fails', async () => {
            mapAnswers('es');

            const [destination] = await searchDestinations('munich', { apiKey: 'key-1' });

            expect(destination.name).toBe('Munich');
        });

        it('names where someone is in the language of the app, and saves it in English', async () => {
            mapAnswers();

            const place = await reverseGeocode({ lat: 48.1371, lon: 11.5754, apiKey: 'key-1' });

            expect(place).toMatchObject({ name: 'Munich', country: 'Germany', label: 'Múnich, Alemania' });
        });
    });

    describe('areas the map search does not find', () => {
        const mapFinds = (...features) => global.fetch.mockResolvedValue({ ok: true, json: async () => ({ features: features.map((properties) => ({ properties })) }) });

        afterEach(() => setContentLanguage('en'));

        // Regression: "Algarve" only offered a district of a city in Brazil.
        it('offers the area first, before the places that share its name', async () => {
            mapFinds({ result_type: 'suburb', name: 'Algarve', city: 'Alvorada', country: 'Brazil', country_code: 'br', formatted: 'Algarve, Alvorada, RS, Brazil', lat: -30.03, lon: -51.08 });

            const result = await searchDestinations('algarve', { apiKey: 'key-1' });

            expect(result.map(({ name, country }) => [name, country])).toEqual([['Algarve', 'Portugal'], ['Alvorada', 'Brazil']]);
        });

        it('finds it by its name in another language and without accents, and saves the one in English', async () => {
            setContentLanguage('es');
            mapFinds();

            const [corsica] = await searchDestinations('corcega', { apiKey: 'key-1' });

            expect(corsica).toMatchObject({ name: 'Corsica', country: 'France', label: 'Córcega, Francia' });
        });

        it('names a country once', async () => {
            setContentLanguage('es');
            mapFinds();

            const [iceland] = await searchDestinations('islandia', { apiKey: 'key-1' });

            expect(iceland.label).toBe('Islandia');
        });

        it('does not repeat an area the map also finds', async () => {
            mapFinds({ result_type: 'state', state: 'Corsica', country: 'France', country_code: 'fr', formatted: 'Corsica, France', lat: 42.4, lon: 8.7 });

            const result = await searchDestinations('corsica', { apiKey: 'key-1' });

            expect(result).toHaveLength(1);
        });

        it('does not offer an area for letters in the middle of its name', async () => {
            mapFinds();

            expect(await searchDestinations('garve', { apiKey: 'key-1' })).toEqual([]);
        });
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
    it('says what kind of place each one is, for its stop to start with the right icon', async () => {
        global.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                features: [
                    { properties: { name: 'Camping Covadonga', category: 'camping.camp_site', formatted: 'Camping Covadonga, Spain', lat: 43.3, lon: -5.05 } },
                    { properties: { name: 'Catedral de Burgos', category: 'commercial.tickets_and_lottery', formatted: 'Catedral de Burgos, Spain', lat: 42.34, lon: -3.7 } },
                ],
            }),
        });

        const result = await searchPOIs('cov', { apiKey: 'key-1' });

        expect(result.map(({ suggestedCategory }) => suggestedCategory)).toEqual(['camping', 'monument']);
    });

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
            suggestedCategory: null,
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
