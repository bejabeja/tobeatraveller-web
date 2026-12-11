import { getItinerariesByFilters, getFeaturedItineraries, getStats, getFeedItineraries } from "../../services/itineraries.js";
import { createLatestRequestTracker } from "../../utils/latestRequest.js";
import { getContentLanguage } from "../../utils/apiConfig.js";

const exploreRequests = createLatestRequestTracker();

export const START_LOADING_FEATURED_ITINERARIES = "@featuredItineraries/init/start";
export const SET_FEATURED_ITINERARIES = "@featuredItineraries/init/success";
export const SET_FEATURED_ITINERARIES_ERROR = "@featuredItineraries/init/fail";
export const START_LOADING_EXPLORE_ITINERARIES = "@exploreItineraries/startLoading";
export const SET_EXPLORE_ITINERARIES = "@exploreItineraries/setItineraries";
export const SET_EXPLORE_ITINERARIES_ERROR = "@exploreItineraries/setError";
export const SET_EXPLORE_PAGINATION = "@exploreItineraries/setPagination";
export const START_LOADING_MORE_ITINERARIES = "@exploreItineraries/startLoadingMore";
export const SET_LOAD_MORE_ITINERARIES_FAILED = "@exploreItineraries/loadMoreFailed";
export const SET_STATS = "@stats/set";
export const UPDATE_COMMENTS_COUNT = "@itinerary/updateCommentsCount";

export const updateCommentsCount = (id, count) => ({
    type: UPDATE_COMMENTS_COUNT,
    payload: { id, count },
});

export const initFeaturedItineraries = () => {
    return async (dispatch) => {
        dispatch({ type: START_LOADING_FEATURED_ITINERARIES });
        const language = getContentLanguage();

        try {
            const featuredItineraries = await getFeaturedItineraries();

            dispatch({
                type: SET_FEATURED_ITINERARIES,
                payload: featuredItineraries,
                language,
            });
        } catch {
            dispatch({ type: SET_FEATURED_ITINERARIES_ERROR, payload: 'Error fetching featured itineraries' });
        }
    };
};


export const initExploreItineraries = (filters) => async (dispatch) => {
    const requestId = exploreRequests.start();
    dispatch({ type: START_LOADING_EXPLORE_ITINERARIES });
    try {
        const response = await getItinerariesByFilters(filters);
        if (!exploreRequests.isLatest(requestId)) return;
        const { itineraries, totalPages, totalItems, page } = response;

        dispatch({
            type: SET_EXPLORE_ITINERARIES,
            payload: { itineraries, totalPages, totalItems, page }
        });
    } catch (error) {
        if (!exploreRequests.isLatest(requestId)) return;
        dispatch({
            type: SET_EXPLORE_ITINERARIES_ERROR,
            payload: 'Error fetching explore itineraries'
        });
    }
};


// A page the filters have since moved on from is dropped, and answered as loaded: it was
// replaced, not failed, so the person must not see an error for it.
export const loadMoreExploreItineraries = (filters) => async (dispatch) => {
    const requestId = exploreRequests.start();
    dispatch({ type: START_LOADING_MORE_ITINERARIES });

    try {
        const response = await getItinerariesByFilters(filters);
        if (!exploreRequests.isLatest(requestId)) return true;
        const { itineraries, totalPages, totalItems } = response;

        dispatch({
            type: SET_EXPLORE_ITINERARIES,
            payload: { itineraries, totalPages, totalItems, page: filters.page },
        });
        return true;
    } catch (error) {
        if (!exploreRequests.isLatest(requestId)) return true;
        dispatch({
            type: SET_LOAD_MORE_ITINERARIES_FAILED,
            payload: { page: filters.page - 1 },
        });
        return false;
    }
};

export const initStats = () => async (dispatch) => {
    try {
        const stats = await getStats();
        dispatch({ type: SET_STATS, payload: stats });
    } catch (error) {
        // stats are non-critical, fail silently
    }
};

// ─── Feed (itineraries from followed users) ───────────────────────────────────
export const START_LOADING_FEED = "@feed/startLoading";
export const START_LOADING_MORE_FEED = "@feed/startLoadingMore";
export const SET_FEED = "@feed/set";
export const SET_FEED_ERROR = "@feed/error";

export const initFeed = (page = 1) => async (dispatch) => {
    dispatch({ type: page === 1 ? START_LOADING_FEED : START_LOADING_MORE_FEED });
    try {
        const { itineraries, totalPages, totalItems, currentPage } = await getFeedItineraries(page);
        dispatch({ type: SET_FEED, payload: { itineraries, totalPages, totalItems, page: currentPage, append: page > 1 } });
        return true;
    } catch {
        dispatch({ type: SET_FEED_ERROR });
        return false;
    }
};

export const setExplorePagination = (page) => (dispatch) => {
    dispatch({
        type: SET_EXPLORE_PAGINATION,
        payload: { page }
    });
};
