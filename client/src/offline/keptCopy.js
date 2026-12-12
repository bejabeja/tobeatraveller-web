import { isNetworkError } from "@tobeatraveller/shared";
import { cacheGet, cacheSet } from "../utils/offlineCache";

// Loads from the server and keeps a copy; without a connection, the copy of the last
// visit stands in. Any other failure, or no copy yet, fails as the request did.
export const loadKeepingCopy = async (cacheKey, load) => {
  try {
    const result = await load();
    cacheSet(cacheKey, result);
    return result;
  } catch (err) {
    const kept = isNetworkError(err) ? cacheGet(cacheKey) : null;
    if (kept) return kept;
    throw err;
  }
};
