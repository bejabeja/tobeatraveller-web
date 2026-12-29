// The seasons and what a route is good for, as Explore filters them. The web has the same names in
// client/src/utils/routeFilters.js.

// Months counted from 0 (December), as "month % 12" gives them.
export const SEASON_MONTHS = Object.freeze({
    winter: [0, 1, 2],
    spring: [3, 4, 5],
    summer: [6, 7, 8],
    autumn: [9, 10, 11],
});

// Told from the stops: nobody has to say it when saving a trip. The least number of stops of those
// kinds leaves out a route along the mountains with one beach.
export const IDEAL_FOR_STOPS = Object.freeze({
    beaches: { categories: ['beach', 'island'], minStops: 2 },
    nature: { categories: ['nature', 'park'], minStops: 5 },
    towns: { categories: ['city'], minStops: 4 },
    heritage: { categories: ['monument'], minStops: 3 },
});
