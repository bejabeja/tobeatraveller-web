export const selectStats = (state) => state.itineraries.stats;
export const selectFeaturedItineraries = (state) => state.itineraries.featuredItineraries.data;
// The official routes come in the language the list was asked in.
export const selectFeaturedItinerariesLanguage = (state) => state.itineraries.featuredItineraries.language;
export const selectFeaturedItinerariesLoading = (state) => state.itineraries.featuredItineraries.loading;
export const selectFeaturedItinerariesError = (state) => state.itineraries.featuredItineraries.error;

export const selectExploreItineraries = (state) => state.itineraries.exploreItineraries.data;
export const selectExploreItinerariesLoading = (state) => state.itineraries.exploreItineraries.loading;
export const selectExploreItinerariesLoadingMore = (state) => state.itineraries.exploreItineraries.loadingMore;
export const selectExploreItinerariesError = (state) => state.itineraries.exploreItineraries.error;

export const selectExplorePage = (state) => state.itineraries.exploreItineraries.page;
export const selectExploreTotalPages = (state) => state.itineraries.exploreItineraries.totalPages;
export const selectExploreTotalItems = (state) => state.itineraries.exploreItineraries.totalItems;

export const selectFeed = (state) => state.itineraries.feed.data;
export const selectFeedLoading = (state) => state.itineraries.feed.loading;
export const selectFeedFailed = (state) => Boolean(state.itineraries.feed.error);
export const selectFeedLoadingMore = (state) => state.itineraries.feed.loadingMore;
export const selectFeedPage = (state) => state.itineraries.feed.page;
export const selectFeedTotalPages = (state) => state.itineraries.feed.totalPages;
