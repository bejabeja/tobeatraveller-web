// Kept only in this browser, to be a tap away: never sent, and forgotten after a month or on signing out.
const STORAGE_KEY = "recent-searches";
const MAX_RECENT_SEARCHES = 5;
const KEPT_FOR_MS = 30 * 24 * 60 * 60 * 1000;

const readStored = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(stored) ? stored.filter(({ at }) => Date.now() - at < KEPT_FOR_MS) : [];
  } catch {
    return [];
  }
};

const store = (searches) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(searches));
  } catch {
    // Storage the browser does not let the page use: the search works just the same.
  }
};

export const getRecentSearches = () => readStored().map(({ text }) => text);

export const rememberSearch = (query) => {
  const text = query.trim();
  if (!text) return;
  const others = readStored().filter((search) => search.text.toLowerCase() !== text.toLowerCase());
  store([{ text, at: Date.now() }, ...others].slice(0, MAX_RECENT_SEARCHES));
};

export const clearRecentSearches = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage the browser does not let the page use holds nothing to forget.
  }
};
