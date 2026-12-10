import { useEffect, useState } from "react";
import { getItinerariesByFilters } from "../services/itineraries";

const VAN_TRIPS_LIMIT = 3;

// An extra shelf on the home page: if it cannot be loaded there is simply no shelf, and the page
// has the featured trips below it.
export const useVanTrips = () => {
  const [vanTrips, setVanTrips] = useState([]);

  useEffect(() => {
    let cancelled = false;
    getItinerariesByFilters({ byVan: "true", limit: VAN_TRIPS_LIMIT })
      .then(({ itineraries }) => { if (!cancelled) setVanTrips(itineraries ?? []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return vanTrips;
};
