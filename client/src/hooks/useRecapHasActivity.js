import { useEffect, useState } from "react";
import { recapYear } from "@tobeatraveller/shared";
import { getMyRecap } from "../services/recap";

// A user's year that had something in it keeps it, so once known it is not asked
// again on every profile or passport visit. A year with nothing is asked
// again: the first trip may come later in the same visit.
let knownWithActivity = null;

const isKnownWithActivity = (userId, year) => knownWithActivity?.userId === userId && knownWithActivity.year === year;

// Whether the signed-in user's yearly recap has something to show. Out of
// season, while it loads, or when it can't be loaded, there's nothing to offer.
const useRecapHasActivity = (userId) => {
  const year = recapYear();
  const [userWithActivity, setUserWithActivity] = useState(null);

  useEffect(() => {
    if (year === null || !userId || isKnownWithActivity(userId, year)) return undefined;
    let isCurrent = true;
    getMyRecap()
      .then((recap) => {
        if (!recap?.hasActivity) return;
        knownWithActivity = { userId, year };
        if (isCurrent) setUserWithActivity(userId);
      })
      .catch(() => {});
    return () => { isCurrent = false; };
  }, [userId, year]);

  return year !== null && Boolean(userId) && (isKnownWithActivity(userId, year) || userWithActivity === userId);
};

export default useRecapHasActivity;
