import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  applyPendingChanges, applyPendingSupplyChanges, COLLECTIONS, currentMonthRange, getVanLogCombinedTotal, getVanLogStatsFromEntries,
  getVanLogMainCurrency, isNetworkError, summarizeVanToday,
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
      getVanLogStats(),
    ]).then(([month, shoppingList, allTime]) => {
      if (cancelled) return;
      setLoaded({ loading: false, ...month.value, shoppingList: shoppingList.value, allStats: allTime.value });
    });
    return () => { cancelled = true; };
  }, [userId, loadCount]);

  const summary = useMemo(() => {
    const stats = loaded.keptEntries
      ? getVanLogStatsFromEntries(applyPendingChanges(loaded.keptEntries, changes, COLLECTIONS.VAN_LOG), currentMonthRange())
      : loaded.stats;
    const shoppingList = loaded.shoppingList
      && applyPendingSupplyChanges({ shoppingList: loaded.shoppingList, inventory: [] }, changes).shoppingList;
    return {
      ...summarizeVanToday({ stats, shoppingList }),
      shoppingNames: (shoppingList ?? []).map(({ name }) => name),
      allTotals: loaded.allStats?.totalsByCurrency ?? null,
      allMainCurrency: getVanLogMainCurrency(loaded.allStats?.byCategory),
    };
  }, [loaded, changes]);

  // Money spent in several currencies is also added up in the one most expenses are in.
  const severalCurrencies = [summary.monthTotals, summary.allTotals].some((totals) => totals?.length > 1);
  const mainCurrency = summary.monthMainCurrency ?? summary.allMainCurrency;
  const exchangeRates = useExchangeRates(severalCurrencies ? mainCurrency : null);
  const combined = (totals) => (totals?.length > 1 ? getVanLogCombinedTotal(totals, exchangeRates) : null);

  return {
    loading: loaded.loading,
    summary: { ...summary, monthCombinedTotal: combined(summary.monthTotals), allCombinedTotal: combined(summary.allTotals) },
  };
};
