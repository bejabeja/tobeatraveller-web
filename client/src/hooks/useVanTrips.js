import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getItinerariesByFilters } from "../services/itineraries";

const VAN_TRIPS_LIMIT = 6;
// The first thing they see: the official routes, not whichever trip by van was made last.
const OFFICIAL_FIRST = "official";

export const useVanTrips = (limit = VAN_TRIPS_LIMIT) => {
  const { i18n } = useTranslation();
  const { language } = i18n;
  const [loaded, setLoaded] = useState({ trips: [], total: 0, isLoading: true, hasError: false });
  const [attempt, setAttempt] = useState(0);

  // Asked again in a new language: the official routes come translated.
  useEffect(() => {
    let cancelled = false;
    setLoaded((current) => ({ ...current, isLoading: true, hasError: false }));
    getItinerariesByFilters({ withVehicle: "true", sortBy: OFFICIAL_FIRST, limit })
      .then(({ itineraries, totalItems }) => { if (!cancelled) setLoaded({ trips: itineraries ?? [], total: totalItems ?? 0, isLoading: false, hasError: false }); })
      .catch(() => { if (!cancelled) setLoaded({ trips: [], total: 0, isLoading: false, hasError: true }); });
    return () => { cancelled = true; };
  }, [language, attempt, limit]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  return { ...loaded, retry };
};
