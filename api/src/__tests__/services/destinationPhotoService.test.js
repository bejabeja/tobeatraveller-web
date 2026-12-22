import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DestinationPhotoService } from '../../services/destinationPhotoService.js';

const json = (body) => ({ ok: true, status: 200, json: async () => body });
const entity = (id, { image, lat, lon, sitelinks = {} }) => ({
    id,
    sitelinks,
    claims: {
        ...(image ? { P18: [{ mainsnak: { datavalue: { value: image } } }] } : {}),
        ...(lat !== undefined ? { P625: [{ mainsnak: { datavalue: { value: { latitude: lat, longitude: lon } } } }] } : {}),
    },
});
const commonsFile = ({ artist = 'Hervé Simon', license = 'CC BY-SA 2.0' } = {}) => ({
    query: { pages: { 1: { imageinfo: [{
        thumburl: 'https://upload.wikimedia.org/thumb/Tuscany.jpg/1920px-Tuscany.jpg?utm_source=commons.wikimedia.org',
        descriptionurl: 'https://commons.wikimedia.org/wiki/File:Tuscany.jpg',
        extmetadata: { Artist: { value: `<a href="/wiki/User:Herve">${artist}</a>` }, LicenseShortName: { value: license }, LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/2.0' } },
    }] } } },
});

// Answers each Wikimedia request by what it asks for.
const wikimedia = ({ entities, wikipediaImage = null, file = commonsFile() }) => vi.fn(async (url) => {
    const params = new URL(url).searchParams;
    if (params.get('action') === 'wbsearchentities') return json({ search: entities.map(({ id }) => ({ id })) });
    if (params.get('action') === 'wbgetentities') return json({ entities: Object.fromEntries(entities.map((found) => [found.id, found])) });
    if (url.includes('wikipedia.org')) return json({ query: { pages: { 1: wikipediaImage ? { pageimage: wikipediaImage } : {} } } });
    return json(file);
});

const tuscany = { name: 'Toscana', lat: 43.4, lon: 11.1, language: 'es' };

describe('DestinationPhotoService.findPhotoOf()', () => {
    let fetchMock;

    afterEach(() => vi.unstubAllGlobals());
    const stub = (answers) => {
        fetchMock = wikimedia(answers);
        vi.stubGlobal('fetch', fetchMock);
    };

    it('gives the place\'s own photo, with who took it and under which licence', async () => {
        stub({ entities: [entity('Q1273', { image: 'Tuscany.jpg', lat: 43.35, lon: 11.02 })] });

        const photo = await new DestinationPhotoService().findPhotoOf(tuscany);

        expect(photo).toEqual({
            url: 'https://upload.wikimedia.org/thumb/Tuscany.jpg/1920px-Tuscany.jpg',
            credit: {
                author: 'Hervé Simon', license: 'CC BY-SA 2.0',
                licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tuscany.jpg',
            },
        });
    });

    it('says who it is to Wikimedia, which limits clients that do not', async () => {
        stub({ entities: [entity('Q1273', { image: 'Tuscany.jpg', lat: 43.35, lon: 11.02 })] });

        await new DestinationPhotoService().findPhotoOf(tuscany);

        expect(fetchMock.mock.calls[0][1].headers['User-Agent']).toMatch(/^ToBeATraveller/);
    });

    // A destination called like something else (Sagres the beer) must not get its picture.
    it('leaves out a place with the destination\'s name that is far from the trip', async () => {
        stub({ entities: [
            entity('Q-beer', { image: 'Sagres_beer.jpg', lat: 52.37, lon: 4.9 }),
            entity('Q-town', { image: 'Sagres23.jpg', lat: 37.01, lon: -8.94 }),
        ] });

        await new DestinationPhotoService().findPhotoOf({ name: 'Sagres', lat: 37.0, lon: -8.94 });

        const asked = fetchMock.mock.calls.map(([url]) => new URL(url).searchParams.get('titles')).filter(Boolean);
        expect(asked).toEqual(['File:Sagres23.jpg']);
    });

    // Regression: the main image of a region is often its map, which is no cover.
    it('takes the photo of the place\'s Wikipedia article when its own image is a map', async () => {
        stub({
            entities: [entity('Q3934', { image: 'Asturias_in_Spain.svg', lat: 43.36, lon: -5.85, sitelinks: { eswiki: { title: 'Asturias' } } })],
            wikipediaImage: 'El_angliru.jpg',
        });

        await new DestinationPhotoService().findPhotoOf({ name: 'Asturias', lat: 43.3, lon: -5.9, language: 'es' });

        const asked = fetchMock.mock.calls.map(([url]) => new URL(url).searchParams.get('titles')).filter(Boolean);
        expect(asked).toEqual(['Asturias', 'File:El_angliru.jpg']);
    });

    it('gives nothing when there are only drawings of the place', async () => {
        stub({
            entities: [entity('Q35581', { image: 'Hokkaido_in_Japan.svg', lat: 43.06, lon: 141.35, sitelinks: { enwiki: { title: 'Hokkaido' } } })],
            wikipediaImage: 'Hokkaido_map.svg',
        });

        expect(await new DestinationPhotoService().findPhotoOf({ name: 'Hokkaido', lat: 43.06, lon: 141.35 })).toBeNull();
    });

    it('gives nothing when no place with that name is near the trip', async () => {
        stub({ entities: [entity('Q1', { image: 'Elsewhere.jpg' })] });

        expect(await new DestinationPhotoService().findPhotoOf(tuscany)).toBeNull();
    });

    it('leaves the author empty when the file does not say who took it, instead of showing Commons\' notice', async () => {
        stub({
            entities: [entity('Q1141172', { image: 'Lamedo.jpg', lat: 43.15, lon: -4.8 })],
            file: commonsFile({ artist: 'No machine-readable author provided. Someone assumed.' }),
        });

        const photo = await new DestinationPhotoService().findPhotoOf({ name: 'Picos de Europa', lat: 43.2, lon: -4.85 });

        expect(photo.credit.author).toBeNull();
    });
});
