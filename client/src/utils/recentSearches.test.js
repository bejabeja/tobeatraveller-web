import { clearRecentSearches, getRecentSearches, rememberSearch } from "./recentSearches";

const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(() => localStorage.clear());
afterEach(() => jest.useRealTimers());

describe("recent searches", () => {
  it("keeps the last five, the newest first, each once", () => {
    ["Pirineo", "Galicia", "Cabo de Gata", "Alentejo", "Bretaña", "Sicilia", "pirineo"].forEach(rememberSearch);

    expect(getRecentSearches()).toEqual(["pirineo", "Sicilia", "Bretaña", "Alentejo", "Cabo de Gata"]);
  });

  // The privacy policy says so.
  it("forgets them after thirty days", () => {
    jest.useFakeTimers({ now: new Date("2026-12-01") });
    rememberSearch("Pirineo");

    jest.setSystemTime(Date.now() + 31 * DAY_MS);

    expect(getRecentSearches()).toEqual([]);
  });

  it("forgets them when asked", () => {
    rememberSearch("Pirineo");

    clearRecentSearches();

    expect(getRecentSearches()).toEqual([]);
  });

  it("starts empty when what is stored cannot be read", () => {
    localStorage.setItem("recent-searches", "{broken");

    expect(getRecentSearches()).toEqual([]);
  });
});
