import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiUrl, setContentLanguage } from '../../utils/apiConfig.js';
import { initFeaturedItineraries } from '../../store/itineraries/itinerariesActions.js';
import { itinerariesReducer } from '../../store/itineraries/itinerariesReducer.js';
import { selectFeaturedItinerariesLanguage } from '../../store/itineraries/itinerariesSelectors.js';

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
});
