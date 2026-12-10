import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GeoapifyService } from '../../services/geoapifyService.js';

const placesResponse = (features, ok = true) => ({ ok, status: ok ? 200 : 429, json: async () => ({ features }) });
const campsite = (name, lat, lon) => ({ properties: { name, formatted: `${name}, Asturias, España`, lat, lon } });

describe('GeoapifyService.findCampsiteNear()', () => {
    let fetchMock;

    beforeEach(() => {
        fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
    });
    afterEach(() => vi.unstubAllGlobals());

    it('looks for campsites and motorhome areas around the point, the nearest first', async () => {
        fetchMock.mockResolvedValue(placesResponse([]));

        await new GeoapifyService('key').findCampsiteNear({ lat: 43.54, lon: -5.66 });

        const url = new URL(fetchMock.mock.calls[0][0]);
        expect(url.searchParams.get('categories')).toBe('camping.camp_site,camping.caravan_site');
        expect(url.searchParams.get('filter')).toMatch(/^circle:-5.66,43.54,\d+$/);
        expect(url.searchParams.get('bias')).toBe('proximity:-5.66,43.54');
    });

    it('gives the nearest one that has a name, with its address and coordinates', async () => {
        fetchMock.mockResolvedValue(placesResponse([campsite(undefined, 43.5, -5.6), campsite('Camping Deva', 43.51, -5.61)]));

        const found = await new GeoapifyService('key').findCampsiteNear({ lat: 43.54, lon: -5.66 });

        expect(found).toEqual({ name: 'Camping Deva', label: 'Camping Deva, Asturias, España', lat: 43.51, lon: -5.61 });
    });

    it('gives nothing when there is none around', async () => {
        fetchMock.mockResolvedValue(placesResponse([]));

        expect(await new GeoapifyService('key').findCampsiteNear({ lat: 64.1, lon: -21.9 })).toBeNull();
    });

    it('does not ask anything without a key, as on a server where it is not set', async () => {
        expect(await new GeoapifyService(undefined).findCampsiteNear({ lat: 43.54, lon: -5.66 })).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('fails when Geoapify refuses the request, so the caller can stop asking', async () => {
        fetchMock.mockResolvedValue(placesResponse([], false));

        await expect(new GeoapifyService('key').findCampsiteNear({ lat: 43.54, lon: -5.66 })).rejects.toThrow('429');
    });
});
