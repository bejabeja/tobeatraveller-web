import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  applyPendingChanges, applyPendingSupplyChanges, COLLECTIONS, currentMonthRange, getVanLogStatsFromEntries, isNetworkError,
  summarizeVanToday,
} from "@tobeatraveller/shared";
import { useOutbox } from "../offline/useOutbox";
import { getShoppingList } from "../services/supplies";
import { getVanLogStats } from "../services/vanLogs";
import { selectAuthUser } from "../store/auth/authSelectors";
import { cacheGet, suppliesCacheKey, vanLogEntriesCacheKey } from "../utils/offlineCache";

// What the Home of someone in a van shows. Each answer stands on its own: if the
// shopping list cannot be loaded, the month is still shown (see summarizeVanToday).
// Without a connection, what Expenses and Supplies kept stands in, with what waits to be
// sent on top.
export const useVanToday = () => {
  const userId = useSelector(selectAuthUser)?.id;
  const { changes } = useOutbox();
  const [loaded, setLoaded] = useState({ loading: true });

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
  }, [userId]);

  return useMemo(() => {
    const stats = loaded.keptEntries
      ? getVanLogStatsFromEntries(applyPendingChanges(loaded.keptEntries, changes, COLLECTIONS.VAN_LOG), currentMonthRange())
      : loaded.stats;
    const shoppingList = loaded.shoppingList
      && applyPendingSupplyChanges({ shoppingList: loaded.shoppingList, inventory: [] }, changes).shoppingList;
    return { loading: loaded.loading, summary: summarizeVanToday({ stats, shoppingList }) };
  }, [loaded, changes]);
};
