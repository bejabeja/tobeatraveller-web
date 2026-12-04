const SECONDS_STALE_WHILE_REVALIDATE_FACTOR = 5;

// For answers that are the same for everyone: Vercel's CDN keeps them for `seconds`, and for a
// while longer serves the kept one while it fetches a fresh one, so the database is asked once
// per window instead of once per visit. Never for anything that depends on who is asking.
export const publicCache = (seconds) => (req, res, next) => {
    res.setHeader(
        'Cache-Control',
        `public, s-maxage=${seconds}, stale-while-revalidate=${seconds * SECONDS_STALE_WHILE_REVALIDATE_FACTOR}`
    );
    next();
};
