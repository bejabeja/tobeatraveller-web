import { useEffect, useState } from 'react';
import { getMyRecap, recapYear } from '@tobeatraveller/shared';

// A user's year that had something in it keeps it, so once known it is not asked
// again on every profile or passport visit. A year with nothing is asked
// again: the first trip may come later in the same session.
let knownWithActivity = null;

const isKnownWithActivity = (userId, year) => knownWithActivity?.userId === userId && knownWithActivity.year === year;

// Whether the signed-in user's yearly recap has something to show. Out of
// season, while it loads, or when it can't be loaded, there's nothing to offer.
export const useRecapHasActivity = (userId) => {
  const year = recapYear();
  const [userWithActivity, setUserWithActivity] = useState(null);

  useEffect(() => {
    if (year === null || !userId || isKnownWithActivity(userId, year)) return undefined;
    let cancelled = false;
    getMyRecap()
      .then((recap) => {
        if (!recap?.hasActivity) return;
        knownWithActivity = { userId, year };
        if (!cancelled) setUserWithActivity(userId);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [userId, year]);

  return year !== null && Boolean(userId) && (isKnownWithActivity(userId, year) || userWithActivity === userId);
};
