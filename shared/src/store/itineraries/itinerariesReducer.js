import {
    SET_EXPLORE_ITINERARIES,
    SET_EXPLORE_ITINERARIES_ERROR,
    SET_EXPLORE_PAGINATION,
    SET_FEATURED_ITINERARIES,
    SET_LOAD_MORE_ITINERARIES_FAILED,
    SET_FEATURED_ITINERARIES_ERROR,
    SET_FEED, SET_FEED_ERROR, START_LOADING_FEED, START_LOADING_MORE_FEED,
    SET_STATS,
    START_LOADING_EXPLORE_ITINERARIES,
    START_LOADING_FEATURED_ITINERARIES,
    START_LOADING_MORE_ITINERARIES,
    UPDATE_COMMENTS_COUNT,
} from './itinerariesActions';

const initialState = {
    stats: { trips: 0, travelers: 0, destinations: 0 },
    featuredItineraries: {
        data: [],
        loading: false,
        error: null,
    },
    exploreItineraries: {
        data: [],
        loading: false,
        error: null,
        page: 1,
        totalPages: 1,
        totalItems: 0,
    },
    feed: {
        data: [],
        loading: false,
        loadingMore: false,
        error: null,
        page: 1,
        totalPages: 1,
        totalItems: 0,
    },
};

export const itinerariesReducer = (state = initialState, action) => {
    switch (action.type) {
        case START_LOADING_FEATURED_ITINERARIES:
            return { ...state, featuredItineraries: { ...state.featuredItineraries, loading: true, error: null } };

        case SET_FEATURED_ITINERARIES:
            return {
                ...state,
                featuredItineraries: {
                    data: action.payload,
                    language: action.language,
                    loading: false,
                    error: null,
                }
            };

        case SET_FEATURED_ITINERARIES_ERROR:
            return {
                ...state,
                featuredItineraries: {
                    ...state.featuredItineraries,
                    error: action.payload,
                    loading: false
                }
            };

        case START_LOADING_EXPLORE_ITINERARIES:
            return { ...state, exploreItineraries: { ...state.exploreItineraries, loading: true } };

        case START_LOADING_MORE_ITINERARIES:
            return {
                ...state,
                exploreItineraries: {
                    ...state.exploreItineraries,
                    loadingMore: true,
                },
            };
            
        case SET_EXPLORE_ITINERARIES:
            return {
                ...state,
                exploreItineraries: {
                    ...state.exploreItineraries,
                    data: action.payload.page === 1
                        ? action.payload.itineraries
                        : [...state.exploreItineraries.data, ...action.payload.itineraries],
                    loading: false,
                    loadingMore: false,
                    error: null,
                    page: action.payload.page,
                    totalPages: action.payload.totalPages,
                    totalItems: action.payload.totalItems,
                }
            };

        case SET_EXPLORE_ITINERARIES_ERROR:
            return {
                ...state,
                exploreItineraries: {
                    ...state.exploreItineraries,
                    error: action.payload,
                    loading: false,
                    loadingMore: false,
                }
            };

        case SET_LOAD_MORE_ITINERARIES_FAILED:
            return {
                ...state,
                exploreItineraries: {
                    ...state.exploreItineraries,
                    loadingMore: false,
                    page: action.payload.page,
                }
            };

        case SET_EXPLORE_PAGINATION:
            return {
                ...state,
                exploreItineraries: {
                    ...state.exploreItineraries,
                    page: action.payload.page,
                }
            };

        case START_LOADING_FEED:
            return { ...state, feed: { ...state.feed, loading: true, loadingMore: false } };
        case START_LOADING_MORE_FEED:
            return { ...state, feed: { ...state.feed, loadingMore: true } };
        case SET_FEED:
            return {
                ...state,
                feed: {
                    ...state.feed,
                    data: action.payload.append
                        ? [...state.feed.data, ...action.payload.itineraries]
                        : action.payload.itineraries,
                    loading: false, loadingMore: false, error: null,
                    page: action.payload.page,
                    totalPages: action.payload.totalPages,
                    totalItems: action.payload.totalItems,
                },
            };
        case SET_FEED_ERROR:
            return { ...state, feed: { ...state.feed, loading: false, loadingMore: false, error: true } };

        case SET_STATS:
            return { ...state, stats: action.payload };

        case UPDATE_COMMENTS_COUNT: {
            const patch = (list) => list.map((it) =>
                it.id === action.payload.id ? { ...it, commentsCount: action.payload.count } : it
            );
            return {
                ...state,
                featuredItineraries: { ...state.featuredItineraries, data: patch(state.featuredItineraries.data) },
                exploreItineraries: { ...state.exploreItineraries, data: patch(state.exploreItineraries.data) },
            };
        }

        default:
            return state;
    }
};
