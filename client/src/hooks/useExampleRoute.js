import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getItineraryById } from "../services/itinerary";

// A route with its days, to show what one is like inside. Null when there is none to show.
export const useExampleRoute = (id) => {
  const { i18n } = useTranslation();
  const { language } = i18n;
  const [route, setRoute] = useState(null);
  const [hasFailed, setHasFailed] = useState(false);

  // Asked again in a new language: the official routes come translated.
  useEffect(() => {
    if (!id) return undefined;
    let cancelled = false;
    setHasFailed(false);
    getItineraryById(id)
      .then((loaded) => { if (!cancelled) setRoute(loaded); })
      .catch(() => { if (!cancelled) { setRoute(null); setHasFailed(true); } });
    return () => { cancelled = true; };
  }, [id, language]);

  return { route, isLoading: Boolean(id) && !route && !hasFailed };
};
