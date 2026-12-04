// Tells whether a response is still the one being waited for: a list that is refetched while a
// request is in flight (new filters, a new search) must not be overwritten when the older,
// slower request answers last.
export const createLatestRequestTracker = () => {
    let latest = 0;
    return {
        start: () => {
            latest += 1;
            return latest;
        },
        isLatest: (requestId) => requestId === latest,
    };
};
