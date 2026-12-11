import { useEffect, useState } from "react";
import { getExchangeRates } from "../services/vanLogs";

// Today's rates from `base`, or null while they come or when they cannot be had: the stats then
// show each currency on its own, as they did before.
export const useExchangeRates = (base) => {
  const [exchangeRates, setExchangeRates] = useState(null);

  useEffect(() => {
    if (!base) return undefined;
    let cancelled = false;
    getExchangeRates(base)
      .then((rates) => { if (!cancelled) setExchangeRates(rates); })
      .catch(() => { if (!cancelled) setExchangeRates(null); });
    return () => { cancelled = true; };
  }, [base]);

  return exchangeRates?.base === base ? exchangeRates : null;
};
