import { useEffect, useState } from "react";
import { getRouteCountries } from "../services/itineraries";

// The countries with routes, most of them first. Without them the other filters still work, so a
// failure only leaves their pills out.
export const useRouteCountries = () => {
  const [countries, setCountries] = useState([]);

  useEffect(() => {
    let cancelled = false;
    getRouteCountries()
      .then((loaded) => { if (!cancelled) setCountries(loaded); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return countries;
};
