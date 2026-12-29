import { useEffect, useState } from "react";
import { normalizeSearchText } from "@tobeatraveller/shared";
import { getDestinations, getFeaturedItineraries, getItinerariesByFilters } from "../services/itineraries";
import { getAllUsers, getFeaturedUsers } from "../services/users";
import { tripPlace } from "../utils/tripPlace";

export const MIN_QUERY_LENGTH = 2;
const RESULTS_LIMIT = 24;
const NOTHING = { routes: [], totalRoutes: 0, people: [], places: [] };

const placesNamed = (destinations, query, language) => {
  const wanted = normalizeSearchText(query);
  return destinations.filter((place) =>
    [place.name, tripPlace(place, language)].some((name) => normalizeSearchText(name).includes(wanted)));
};

const search = async (query, language) => {
  const [routes, people, destinations] = await Promise.all([
    getItinerariesByFilters({ query, limit: RESULTS_LIMIT, sortBy: "official" }),
    getAllUsers({ searchName: query, limit: RESULTS_LIMIT }),
    getDestinations(),
  ]);
  return {
    routes: routes.itineraries, totalRoutes: routes.totalItems, people: people.users,
    places: placesNamed(destinations, query, language),
  };
};

const suggest = async () => {
  const [routes, people] = await Promise.all([getFeaturedItineraries(), getFeaturedUsers()]);
  return { ...NOTHING, routes: routes ?? [], people: people ?? [] };
};

// What there is by a name; with nothing typed yet, what is worth a look.
export const useSearchResults = (query, language) => {
  const wanted = query.trim();
  const isSearch = wanted.length >= MIN_QUERY_LENGTH;
  const [results, setResults] = useState(NOTHING);
  const [loading, setLoading] = useState(true);
  // A request that failed is not an empty answer: it says so instead of "no results".
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const text = isSearch ? wanted : "";

  useEffect(() => {
    // A slower answer to an earlier search must not replace the one of the last.
    let isLatest = true;
    setLoading(true);
    setFailed(false);
    (text ? search(text, language) : suggest())
      .then((found) => { if (isLatest) setResults(found); })
      .catch(() => {
        if (!isLatest) return;
        setResults(NOTHING);
        setFailed(true);
      })
      .finally(() => { if (isLatest) setLoading(false); });
    return () => { isLatest = false; };
  }, [text, language, attempt]);

  return { ...results, isSearch, loading, failed, retry: () => setAttempt((count) => count + 1) };
};
