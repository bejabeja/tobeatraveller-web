import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiUrl } from '../../utils/apiConfig.js';
import { setTokenStorage } from '../../utils/tokenStorage.js';
import { initExploreItineraries, loadMoreExploreItineraries } from '../../store/itineraries/itinerariesActions.js';

const respondLater = () => {
    let resolve;
    const promise = new Promise((done) => { resolve = done; });
    return { promise, resolve };
};
const okResponse = (itineraries, page = 1) => ({ ok: true, status: 200, json: async () => ({ itineraries, totalPages: 3, totalItems: 6, page }) });

beforeEach(() => {
    setApiUrl('http://api.test');
    setTokenStorage({ getItem: async () => null, setItem: async () => {}, removeItem: async () => {} });
});

describe('explore requests that are no longer the latest', () => {
    // Regression: changing the filters quickly let the answer of the older request land last, so the
    // list showed the old filters' trips while the chips showed the new ones.
    it('does not overwrite the list with the answer of an older request', async () => {
        const slow = respondLater();
        const fast = respondLater();
        global.fetch = vi.fn().mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise);
        const dispatched = [];
        const dispatch = (action) => dispatched.push(action);

        const older = initExploreItineraries({ page: 1, category: 'beach' })(dispatch);
        const newer = initExploreItineraries({ page: 1, category: 'city' })(dispatch);
        fast.resolve(okResponse([{ id: 'city-trip' }]));
        await newer;
        slow.resolve(okResponse([{ id: 'beach-trip' }]));
        await older;

        const shown = dispatched.filter((action) => action.type === '@exploreItineraries/setItineraries');
        expect(shown).toHaveLength(1);
        expect(shown[0].payload.itineraries).toEqual([{ id: 'city-trip' }]);
    });

    // Regression: a "load more" started with the old filters was appended to the new filters' list.
    it('drops a load more that the filters have moved on from, without calling it a failure', async () => {
        const slow = respondLater();
        global.fetch = vi.fn().mockReturnValueOnce(slow.promise).mockResolvedValueOnce(okResponse([{ id: 'city-trip' }]));
        const dispatched = [];
        const dispatch = (action) => dispatched.push(action);

        const loadMore = loadMoreExploreItineraries({ page: 2, category: 'beach' })(dispatch);
        await initExploreItineraries({ page: 1, category: 'city' })(dispatch);
        slow.resolve(okResponse([{ id: 'beach-page-2' }], 2));
        const loaded = await loadMore;

        expect(loaded).toBe(true);
        const shown = dispatched.filter((action) => action.type === '@exploreItineraries/setItineraries');
        expect(shown).toHaveLength(1);
        expect(shown[0].payload.itineraries).toEqual([{ id: 'city-trip' }]);
    });
});
