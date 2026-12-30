import { useEffect, useState } from "react";
import { getItineraryRoads } from "../services/itinerary";

// The road that arrives at each place of a saved trip. Without them, or until they come, the map
// joins the stops with a straight line. Nothing is asked while there is no id.
export const useTripRoads = (itineraryId) => {
  const [found, setFound] = useState(null);

  useEffect(() => {
    if (!itineraryId) return undefined;
    let isCancelled = false;
    getItineraryRoads(itineraryId)
      .then((roads) => { if (!isCancelled) setFound({ itineraryId, roads }); })
      .catch(() => {});
    return () => { isCancelled = true; };
  }, [itineraryId]);

  return found?.itineraryId === itineraryId ? found?.roads ?? null : null;
};
