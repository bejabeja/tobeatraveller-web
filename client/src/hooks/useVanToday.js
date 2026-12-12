import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  applyPendingChanges, applyPendingSupplyChanges, COLLECTIONS, currentMonthRange, getVanLogCombinedTotal, getVanLogStatsFromEntries,
  isNetworkError, summarizeVanToday,
} from "@tobeatraveller/shared";
import { useOutbox, useRefetchAfterSync } from "../offline/useOutbox";
import { useExchangeRates } from "./useExchangeRates";
import { getShoppingList } from "../services/supplies";
import { getVanLogStats } from "../services/vanLogs";
import { selectAuthUser } from "../store/auth/authSelectors";
import { cacheGet, suppliesCacheKey, vanLogEntriesCacheKey } from "../utils/offlineCache";

// What the Home of someone in a van shows. Each answer stands on its own: if the
// shopping list cannot be loaded, the month is still shown (see summarizeVanToday).
// Without a connection, what Expenses and Supplies kept stands in, with what waits to be
// sent on top. Once those are sent, it asks again: the kept copy does not have them.
export const useVanToday = () => {
  const userId = useSelector(selectAuthUser)?.id;
  const { changes } = useOutbox();
  const [loaded, setLoaded] = useState({ loading: true });
  const [loadCount, setLoadCount] = useState(0);
  useRefetchAfterSync(() => setLoadCount((count) => count + 1));

  useEffect(() => {
    let cancelled = false;
    const keptOr = (cacheKey, pick) => (err) => {
      const kept = isNetworkError(err) ? cacheGet(cacheKey) : null;
      if (kept) return pick(kept);
      throw err;
    };
    Promise.allSettled([
      getVanLogStats(currentMonthRange()).then((stats) => ({ stats }), keptOr(vanLogEntriesCacheKey(userId), (entries) => ({ keptEntries: entries }))),
      getShoppingList().catch(keptOr(suppliesCacheKey(userId), (supplies) => supplies.shoppingList ?? [])),
    ]).then(([month, shoppingList]) => {
      if (cancelled) return;
      setLoaded({ loading: false, ...month.value, shoppingList: shoppingList.value });
    });
    return () => { cancelled = true; };
  }, [userId, loadCount]);

  const summary = useMemo(() => {
    const stats = loaded.keptEntries
      ? getVanLogStatsFromEntries(applyPendingChanges(loaded.keptEntries, changes, COLLECTIONS.VAN_LOG), currentMonthRange())
      : loaded.stats;
    const shoppingList = loaded.shoppingList
      && applyPendingSupplyChanges({ shoppingList: loaded.shoppingList, inventory: [] }, changes).shoppingList;
    return summarizeVanToday({ stats, shoppingList });
  }, [loaded, changes]);

  // A month spent in several currencies is also added up in the one most expenses are in.
  const severalCurrencies = (summary.monthTotals?.length ?? 0) > 1;
  const exchangeRates = useExchangeRates(severalCurrencies ? summary.monthMainCurrency : null);
  const monthCombinedTotal = severalCurrencies ? getVanLogCombinedTotal(summary.monthTotals, exchangeRates) : null;

  return { loading: loaded.loading, summary: { ...summary, monthCombinedTotal } };
};
