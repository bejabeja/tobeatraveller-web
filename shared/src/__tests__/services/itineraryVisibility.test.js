import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiUrl } from '../../utils/apiConfig.js';
import { setTokenStorage } from '../../utils/tokenStorage.js';
import { setItineraryVisibility } from '../../services/itinerary.js';

describe('setItineraryVisibility', () => {
    beforeEach(() => {
        setApiUrl('http://api.test');
        setTokenStorage({ getItem: async () => null, setItem: async () => {}, removeItem: async () => {} });
    });

    it('asks to change only who can see the trip', async () => {
        global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ isPublic: true }) });

        await expect(setItineraryVisibility('trip-1', true)).resolves.toEqual({ isPublic: true });

        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toBe('http://api.test/itineraries/trip-1/visibility');
        expect(options.method).toBe('PATCH');
        expect(JSON.parse(options.body)).toEqual({ isPublic: true });
    });

    it('fails when the API turns it down', async () => {
        global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 409, json: async () => ({ message: 'validation.tripHiddenByModeration' }) });

        await expect(setItineraryVisibility('trip-1', true)).rejects.toBeDefined();
    });
});
