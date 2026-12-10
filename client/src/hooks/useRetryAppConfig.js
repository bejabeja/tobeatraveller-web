import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { loadAppConfig, selectAppConfigFailed } from "@tobeatraveller/shared";

// When the app settings could not be loaded, ask again as soon as the person is back on the
// page or the connection returns, instead of keeping the guess for the whole visit.
export const useRetryAppConfig = () => {
  const dispatch = useDispatch();
  const failed = useSelector(selectAppConfigFailed);

  useEffect(() => {
    if (!failed) return undefined;
    const retry = () => {
      if (document.visibilityState === "visible") dispatch(loadAppConfig());
    };
    document.addEventListener("visibilitychange", retry);
    window.addEventListener("online", retry);
    return () => {
      document.removeEventListener("visibilitychange", retry);
      window.removeEventListener("online", retry);
    };
  }, [failed, dispatch]);
};
