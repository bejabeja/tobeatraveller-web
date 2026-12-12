import { useEffect, useState } from "react";
import { loadKeepingCopy } from "../offline/keptCopy";
import { getExchangeRates } from "../services/vanLogs";
import { exchangeRatesCacheKey } from "../utils/offlineCache";

// Today's rates from `base`, or null while they come or when they cannot be had: each currency
// is then shown on its own, as before. Without a connection, the rates of the last visit stand in.
export const useExchangeRates = (base) => {
  const [exchangeRates, setExchangeRates] = useState(null);

  useEffect(() => {
    if (!base) return undefined;
    let cancelled = false;
    loadKeepingCopy(exchangeRatesCacheKey(base), () => getExchangeRates(base))
      .then((rates) => { if (!cancelled) setExchangeRates(rates); })
      .catch(() => { if (!cancelled) setExchangeRates(null); });
    return () => { cancelled = true; };
  }, [base]);

  return exchangeRates?.base === base ? exchangeRates : null;
};
