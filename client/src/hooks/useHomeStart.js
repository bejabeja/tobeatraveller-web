import { useSelector } from "react-redux";
import { selectMyItineraries, selectMyItinerariesError, selectMyItinerariesLoaded } from "../store/user/userInfoSelectors";
import { useVanStatus } from "./useVanStatus";
import { useVanToday } from "./useVanToday";

// What the top of Home shows. Someone who has never added an expense and still lacks a trip or
// their van gets the first steps instead of figures at zero. `isStarting` is undefined until that
// is known; what could not be loaded counts as done, not to ask for something they may have.
export const useHomeStart = () => {
  const { loading, summary } = useVanToday();
  const { vehicleData, levels } = useVanStatus();
  const itineraries = useSelector(selectMyItineraries);
  const tripsFailed = Boolean(useSelector(selectMyItinerariesError));
  const tripsKnown = useSelector(selectMyItinerariesLoaded) || tripsFailed;

  const hasTrip = tripsFailed || itineraries?.length > 0;
  const hasVan = vehicleData === null || Boolean(vehicleData?.vehicle);
  const neverSpent = summary.monthTotals?.length === 0 && summary.allTotals?.length === 0;

  let isStarting;
  if (!loading && !neverSpent) isStarting = false;
  else if (!loading && tripsKnown && vehicleData !== undefined) isStarting = !(hasTrip && hasVan);

  return { isStarting, hasTrip, hasVan, summary, vehicleData, levels };
};
