import { useEffect, useState } from "react";
import { getItinerariesByFilters } from "../services/itineraries";

// The most the API gives at once: a map shows every route, not a page of them.
const MAP_ROUTES_LIMIT = 100;

export const useMapRoutes = ({ filters, sortBy }) => {
  const [state, setState] = useState({ routes: [], loading: true, error: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((current) => ({ ...current, loading: true, error: false }));
    getItinerariesByFilters({ ...filters, sortBy, page: 1, limit: MAP_ROUTES_LIMIT })
      .then(({ itineraries }) => { if (!cancelled) setState({ routes: itineraries, loading: false, error: false }); })
      .catch(() => { if (!cancelled) setState({ routes: [], loading: false, error: true }); });
    return () => { cancelled = true; };
  }, [filters, sortBy, attempt]);

  return { ...state, retry: () => setAttempt((current) => current + 1) };
};
