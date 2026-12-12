const CACHE_PREFIX = "offline-cache:";

export const cacheGet = (key) => {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const cacheSet = (key, value) => {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Best-effort: a full or blocked storage must not break the page.
  }
};

export const lifeDiaryCacheKey = (userId) => `lifediary:${userId}`;
export const packingListsCacheKey = (userId) => `packinglists:${userId}`;
export const packingListItemsCacheKey = (userId, listId) => `packinglist:${userId}:${listId}`;
export const vehicleCacheKey = (userId) => `vehicle:${userId}`;
export const vanLevelsCacheKey = (userId) => `vanlevels:${userId}`;
export const suppliesCacheKey = (userId) => `supplies:${userId}`;
export const vanLogEntriesCacheKey = (userId) => `vanlog:entries:${userId}`;
export const exchangeRatesCacheKey = (base) => `exchange-rates:${base}`;
export const offlineEditingCacheKey = (userId) => `offline-editing:${userId}`;

// What is kept is personal data: it goes on sign-out instead of staying readable in a
// browser someone else may use next.
export const cacheClearAll = () => {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(CACHE_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Best-effort, like the rest of the cache.
  }
};
