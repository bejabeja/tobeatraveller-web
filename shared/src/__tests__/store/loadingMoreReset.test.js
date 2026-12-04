import { describe, expect, it } from 'vitest';
import { usersReducer } from '../../store/users/usersReducer.js';
import { itinerariesReducer } from '../../store/itineraries/itinerariesReducer.js';
import { SET_EXPLORE_ITINERARIES_ERROR, START_LOADING_MORE_ITINERARIES } from '../../store/itineraries/itinerariesActions.js';

// Regression: a "load more" that was superseded by a new search is dropped without telling the
// store, so when the new search failed nothing ever reset the flag and the button spun for good.
describe('a failed search while a "load more" was in flight', () => {
    it('stops the users list from loading more', () => {
        const loadingMore = usersReducer(undefined, { type: '@users/all/loadMoreStart' });

        const failed = usersReducer(loadingMore, { type: '@users/all/fail', payload: 'boom' });

        expect(failed.all.loadingMore).toBe(false);
    });

    it('stops the explore list from loading more', () => {
        const loadingMore = itinerariesReducer(undefined, { type: START_LOADING_MORE_ITINERARIES });

        const failed = itinerariesReducer(loadingMore, { type: SET_EXPLORE_ITINERARIES_ERROR, payload: 'boom' });

        expect(failed.exploreItineraries.loadingMore).toBe(false);
    });
});
