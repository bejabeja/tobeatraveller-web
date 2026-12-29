const commentPath = ({ itineraryId, commentId }) => `/itinerary/${itineraryId}/comments${commentId ? `#comment-${commentId}` : ''}`;

// What a browser is told of, and the page of the web each one opens. Only what matters, as
// promised when it is turned on: likes, followers and stamps wait in the app.
const PATHS = {
    maintenance_due: () => '/vehicle',
    comment: commentPath,
    comment_reply: commentPath,
    trip_packing: ({ itineraryId }) => `/itinerary/${itineraryId}`,
};

export const webPathForPush = (data) => PATHS[data.type]?.(data) ?? null;
