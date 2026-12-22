import { afterEach, describe, expect, it, vi } from 'vitest';
import { WikidataPlacesService } from '../../services/wikidataPlacesService.js';

const json = (body) => ({ ok: true, status: 200, json: async () => body });
const entry = (id, coordinates) => ({
    id,
    claims: coordinates ? { P625: [{ mainsnak: { datavalue: { value: { latitude: coordinates[0], longitude: coordinates[1] } } } }] } : {},
});
const wikidataWith = (entries) => vi.fn(async (url) => (new URL(url).searchParams.get('action') === 'wbsearchentities'
    ? json({ search: entries.map(({ id }) => ({ id })) })
    : json({ entities: Object.fromEntries(entries.map((found) => [found.id, found])) })));

describe('WikidataPlacesService.findPlaceNear()', () => {
    afterEach(() => vi.unstubAllGlobals());

    // Regression: the map does not know the Ruta del Cares, and it was left out of a route in the Picos.
    it('finds a well-known trail the map does not know, where it really is', async () => {
        vi.stubGlobal('fetch', wikidataWith([entry('Q-cares', [43.239, -4.89])]));

        const found = await new WikidataPlacesService().findPlaceNear({ name: 'Ruta del Cares', lat: 43.2, lon: -4.85, language: 'es' });

        expect(found).toEqual({ lat: 43.239, lon: -4.89 });
    });

    // A "Cueva del Mundo" the model put in the Picos matched a cave 500 km away.
    it('does not take a place with that name far from where the model put it', async () => {
        vi.stubGlobal('fetch', wikidataWith([entry('Q-far', [38.455, -2.439]), entry('Q-nowhere', null)]));

        expect(await new WikidataPlacesService().findPlaceNear({ name: 'Cueva del Mundo', lat: 43.2, lon: -4.85 })).toBeNull();
    });

    it('finds nothing for a place Wikidata does not know, as one the model invented', async () => {
        vi.stubGlobal('fetch', wikidataWith([]));

        expect(await new WikidataPlacesService().findPlaceNear({ name: 'Quesería La Fuentona', lat: 43.2, lon: -4.9 })).toBeNull();
    });
});
