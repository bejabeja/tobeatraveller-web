import { useCallback, useSyncExternalStore } from "react";

// As the styles say them: the bottom bar is on a phone, the narrow menu on a tablet.
const PHONE_QUERY = "(max-width: 767px)";
const TABLET_QUERY = "(min-width: 768px) and (max-width: 1023px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const useMediaQuery = (query) => {
  const subscribe = useCallback((onChange) => {
    const list = window.matchMedia?.(query);
    list?.addEventListener("change", onChange);
    return () => list?.removeEventListener("change", onChange);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false);
};

export const useIsPhone = () => useMediaQuery(PHONE_QUERY);
export const useIsTablet = () => useMediaQuery(TABLET_QUERY);
export const usePrefersReducedMotion = () => useMediaQuery(REDUCED_MOTION_QUERY);
export const useIsDesktop = () => {
  const isPhone = useIsPhone();
  const isTablet = useIsTablet();
  return !isPhone && !isTablet;
};
