import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiUrl } from '../../utils/apiConfig.js';
import { setTokenStorage } from '../../utils/tokenStorage.js';
import { getItinerariesByUserId } from '../../services/itineraries.js';

describe('getItinerariesByUserId', () => {
    beforeEach(() => {
        setApiUrl('http://api.test');
        setTokenStorage({ getItem: async () => null, setItem: async () => {}, removeItem: async () => {} });
    });

    // Regression-in-waiting: the API answers 404 to someone blocked with the profile's owner;
    // that must leave the profile open with no trips, not fail the whole profile.
    it('gives no trips, instead of failing, when the API answers not found', async () => {
        global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({ message: 'User not found' }) });

        await expect(getItinerariesByUserId('user-1')).resolves.toEqual([]);
    });

    it('still fails on any other error', async () => {
        global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({ message: 'boom' }) });

        await expect(getItinerariesByUserId('user-1')).rejects.toBeDefined();
    });
});
