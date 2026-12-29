// A comment just written goes at the end of the list on screen, though on the server there may be
// others before it still to load. It is marked, so as not to count it when asking for the next page.
export const withPostedComment = (comments, posted) => [...comments, { ...posted, isJustPosted: true }];

// Where the next page starts.
export const nextCommentsOffset = (comments) => comments.filter(({ isJustPosted }) => !isJustPosted).length;

// The next page after what was loaded, without repeating any. One just written stays at the end
// until the page it belongs to arrives.
export const withCommentsPage = (comments, page) => {
    const loaded = comments.filter(({ isJustPosted }) => !isJustPosted);
    const loadedIds = new Set(loaded.map(({ id }) => id));
    const pageIds = new Set(page.map(({ id }) => id));
    return [
        ...loaded,
        ...page.filter(({ id }) => !loadedIds.has(id)),
        ...comments.filter(({ id, isJustPosted }) => isJustPosted && !pageIds.has(id)),
    ];
};
