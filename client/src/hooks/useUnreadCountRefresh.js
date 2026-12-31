import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { refreshUnreadCount } from "@tobeatraveller/shared";

// Well over the 5 minutes without queries after which the database goes to sleep: asking more
// often, one tab left open kept it awake day and night and used up its hours of the month.
export const UNREAD_COUNT_REFRESH_MS = 15 * 60_000;

// Keeps the count of notifications fresh while the page is in sight. Moving between pages also
// refreshes it (see App).
export const useUnreadCountRefresh = (isAuthenticated) => {
  const dispatch = useDispatch();

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const refreshIfInSight = () => {
      if (document.visibilityState === "visible") dispatch(refreshUnreadCount());
    };
    dispatch(refreshUnreadCount());
    const interval = setInterval(refreshIfInSight, UNREAD_COUNT_REFRESH_MS);
    document.addEventListener("visibilitychange", refreshIfInSight);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfInSight);
    };
  }, [dispatch, isAuthenticated]);
};
