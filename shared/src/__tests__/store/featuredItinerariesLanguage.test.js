import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiUrl, setContentLanguage } from '../../utils/apiConfig.js';
import { initFeaturedItineraries } from '../../store/itineraries/itinerariesActions.js';
import { itinerariesReducer } from '../../store/itineraries/itinerariesReducer.js';
import { selectFeaturedItinerariesError, selectFeaturedItinerariesLanguage } from '../../store/itineraries/itinerariesSelectors.js';

const runThunk = async (thunk) => {
    let state = itinerariesReducer(undefined, { type: '@init' });
    await thunk((action) => { state = itinerariesReducer(state, action); });
    return { itineraries: state };
};

beforeEach(() => {
    setApiUrl('http://api.test');
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [{ id: 'asturias' }] });
});

afterEach(() => setContentLanguage(''));

describe('initFeaturedItineraries', () => {
    // Regression: after switching to Spanish the home page kept the routes it had in English.
    it('remembers the language the featured routes were asked in, so a new language asks again', async () => {
        setContentLanguage('es');

        const state = await runThunk(initFeaturedItineraries());

        expect(selectFeaturedItinerariesLanguage(state)).toBe('es');
    });

    // Regression: the failure was stored without a reason, so the home page took it for "no trips".
    it('records that the featured routes could not be loaded', async () => {
        global.fetch = vi.fn().mockRejectedValue(new Error('offline'));

        const state = await runThunk(initFeaturedItineraries());

        expect(selectFeaturedItinerariesError(state)).toBeTruthy();
    });

    it('forgets the failure once they are asked for again', async () => {
        let state = itinerariesReducer(undefined, { type: '@init' });
        global.fetch = vi.fn().mockRejectedValue(new Error('offline'));
        await initFeaturedItineraries()((action) => { state = itinerariesReducer(state, action); });
        global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [{ id: 'asturias' }] });

        await initFeaturedItineraries()((action) => { state = itinerariesReducer(state, action); });

        expect(selectFeaturedItinerariesError({ itineraries: state })).toBeNull();
    });
});
