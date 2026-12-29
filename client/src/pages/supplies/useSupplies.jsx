import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { applyPendingSupplyChanges, CHANGE_KINDS, COLLECTIONS, isNetworkError, isPremiumRequiredError, userFacingError } from "@tobeatraveller/shared";
import { putBack, useUndoableDelete } from "../../hooks/useUndoableDelete";
import { runOrQueue } from "../../offline/outbox";
import { useOutbox, useRefetchAfterSync } from "../../offline/useOutbox";
import { getInventory, getShoppingList, getSuppliesUsage } from "../../services/supplies";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { cacheGet, cacheSet, suppliesCacheKey } from "../../utils/offlineCache";

// Buying is not final for this long: the check is shown at once and the
// purchase is only sent when the window closes, so a slip in the shop can be
// undone (moving an item to the inventory has no server-side way back).
const UNDO_PURCHASE_WINDOW_MS = 5000;
const JUST_BOUGHT_CHANGE_PREFIX = "just-bought-";

// The inventory with what was just ticked as bought already in it, as the notice says, while
// it can still be undone: added to the item of the same name or as one of its own, which has
// no id on the server to act on yet. It is not waiting for a connection, so it is not marked so.
const withPurchasesShown = (inventory, boughtItems) => {
  if (boughtItems.length === 0) return inventory;
  const purchases = boughtItems.map((item) => ({
    id: `${JUST_BOUGHT_CHANGE_PREFIX}${item.id}`,
    collection: COLLECTIONS.SHOPPING_LIST,
    kind: CHANGE_KINDS.PURCHASE,
    entityId: item.id,
    payload: { amount: item.amount },
  }));
  const loaded = new Map(inventory.map((item) => [item.id, item]));
  return applyPendingSupplyChanges({ shoppingList: boughtItems, inventory }, purchases).inventory
    .map((item) => ({ ...item, _pending: loaded.get(item.id)?._pending ?? false, _syncFailed: loaded.get(item.id)?._syncFailed ?? false }));
};
const PURCHASE_UNDO_TOAST_ID = "purchase-undo";
export const LIST_COLLECTION = { shopping: COLLECTIONS.SHOPPING_LIST, inventory: COLLECTIONS.INVENTORY };

// The shopping list and what is in the van, with what still waits for a connection already
// applied, and what moves things between them: buying, with its time to undo it, and deleting.
export const useSupplies = () => {
  const { t } = useTranslation();
  const s = (key, vars) => t(`supplies.${key}`, vars);
  // The session user, not the full profile: it is there even when the page opens offline,
  // so the lists kept from the last visit can still be found.
  const authUser = useSelector(selectAuthUser);
  const cacheKey = suppliesCacheKey(authUser?.id);
  const [serverSupplies, setServerSupplies] = useState({ shoppingList: [], inventory: [] });
  const [showingCached, setShowingCached] = useState(false);
  const { changes } = useOutbox();
  const suppliesWithPending = useMemo(
    () => applyPendingSupplyChanges(serverSupplies, changes),
    [serverSupplies, changes]
  );
  const updateServerList = (listKey) => (update) =>
    setServerSupplies((prev) => ({ ...prev, [listKey]: update(prev[listKey]) }));
  const setShoppingList = updateServerList("shoppingList");
  const setInventory = updateServerList("inventory");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { scheduleDelete, isPendingDelete } = useUndoableDelete();
  // What was ticked as bought, by id: waiting out its undo window, then until the lists
  // that already have it come back from the server.
  const [purchasesShown, setPurchasesShown] = useState(() => new Map());
  // What waits out its undo window is hidden here too: one never sent lives only in the queue,
  // so taking it off the loaded list would leave it on screen.
  const shoppingList = suppliesWithPending.shoppingList.filter((item) => !isPendingDelete(item.id));
  const inventory = withPurchasesShown(
    suppliesWithPending.inventory.filter((item) => !isPendingDelete(item.id)),
    // Once queued without a connection, the purchase is in the outbox and counted from there.
    [...purchasesShown.values()].filter((item) => !changes.some((change) => change.kind === CHANGE_KINDS.PURCHASE && change.entityId === item.id)),
  );
  const [freeTierUsage, setFreeTierUsage] = useState(null);
  const pendingPurchases = useRef({});

  const showSupplies = (supplies) => {
    setServerSupplies({
      shoppingList: supplies.shoppingList.filter((item) => !isPendingDelete(item.id)),
      inventory: supplies.inventory.filter((item) => !isPendingDelete(item.id)),
    });
    setError(null);
  };

  const purchaseItem = (item, amount = item.amount) => runOrQueue({
    collection: COLLECTIONS.SHOPPING_LIST,
    kind: CHANGE_KINDS.PURCHASE,
    entityId: item.id,
    payload: { amount },
    label: item.name,
  });

  // Purchases sent one after another each ask for the lists again: an answer older than the one
  // on screen would bring back what was bought meanwhile.
  const lastRequestId = useRef(0);
  const shownRequestId = useRef(0);

  const loadData = ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    const requestId = ++lastRequestId.current;
    const isOutdated = () => requestId < shownRequestId.current;
    return Promise.all([getShoppingList(), getInventory()])
      .then(([shoppingRes, inventoryRes]) => {
        if (isOutdated()) return;
        shownRequestId.current = requestId;
        showSupplies({ shoppingList: shoppingRes, inventory: inventoryRes });
        setShowingCached(false);
        cacheSet(cacheKey, { shoppingList: shoppingRes, inventory: inventoryRes });
      })
      .catch((err) => {
        if (isOutdated()) return;
        const cached = isNetworkError(err) ? cacheGet(cacheKey) : null;
        if (cached) {
          showSupplies({ shoppingList: cached.shoppingList ?? [], inventory: cached.inventory ?? [] });
          setShowingCached(true);
          return;
        }
        setError(isPremiumRequiredError(err) ? "premium" : "error");
      })
      .finally(() => setLoading(false));
  };

  const loadUsage = () => {
    getSuppliesUsage().then(setFreeTierUsage).catch(() => {});
  };

  useEffect(() => { loadData(); loadUsage(); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- loaded once on opening the page
  useRefetchAfterSync(() => loadData({ silent: true }));

  // A pending purchase's timer is not cancelled by React on unmount, so it
  // would finish against a page nobody sees. Leaving the page finalizes the
  // purchases still waiting instead.
  useEffect(() => () => {
    Object.values(pendingPurchases.current).forEach(({ item, timeoutId }) => {
      clearTimeout(timeoutId);
      purchaseItem(item).catch(() => toast.error(s("saveError")));
    });
    toast.dismiss(PURCHASE_UNDO_TOAST_ID);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- only on leaving the page, not when the language changes

  const removeItem = (listType, item) => {
    const [loadedList, setList] = listType === "shopping"
      ? [serverSupplies.shoppingList, setShoppingList]
      : [serverSupplies.inventory, setInventory];
    // Undo puts back the loaded copy, not the one with waiting changes on top: those are
    // still in the queue and would show twice.
    const index = loadedList.findIndex((loaded) => loaded.id === item.id);
    const loadedItem = loadedList[index];
    // A purchase still waiting would move it to the inventory before the delete reaches the server.
    undoPurchase(item);
    setList((prev) => prev.filter((other) => other.id !== item.id));
    scheduleDelete({
      id: item.id,
      message: s("deleted"),
      errorMessage: s("deleteError"),
      deleteOnServer: () => runOrQueue({
        collection: LIST_COLLECTION[listType], kind: CHANGE_KINDS.DELETE, entityId: item.id, label: item.name,
      }),
      restore: () => setList((prev) => (loadedItem ? putBack(prev, loadedItem, index) : [...prev])),
      onDeleted: loadUsage,
    });
  };

  const setPurchasePending = (item, isPending) => setPurchasesShown((prev) => {
    const next = new Map(prev);
    if (isPending) next.set(item.id, item); else next.delete(item.id);
    return next;
  });

  // One notice for all the purchases waiting out the undo window, not one per
  // product: ticking a whole shop in a row would otherwise pile up a toast for
  // each. It says how many are pending and undoes them together.
  const syncPurchaseToast = () => {
    const pending = Object.values(pendingPurchases.current).map(({ item }) => item);
    if (pending.length === 0) {
      toast.dismiss(PURCHASE_UNDO_TOAST_ID);
      return;
    }
    toast.custom(
      () => (
        <div className="supplies__undo-toast">
          <span>
            {pending.length === 1
              ? s("movedToInventory", { name: pending[0].name })
              : s("purchasedCount", { count: pending.length })}
          </span>
          <button type="button" className="supplies__undo-btn" onClick={undoAllPurchases}>
            {s("undo")}
          </button>
        </div>
      ),
      { id: PURCHASE_UNDO_TOAST_ID, duration: Infinity }
    );
  };

  const commitPurchase = async (item) => {
    delete pendingPurchases.current[item.id];
    syncPurchaseToast();
    try {
      const { queued } = await purchaseItem(item);
      if (!queued) {
        setShoppingList((prev) => prev.filter((candidate) => candidate.id !== item.id));
        loadUsage();
        await loadData({ silent: true });
      }
    } catch (err) {
      toast.error(userFacingError(t, err, s("saveError")));
    } finally {
      setPurchasePending(item, false);
    }
  };

  const undoPurchase = (item) => {
    const pending = pendingPurchases.current[item.id];
    if (!pending) return;
    clearTimeout(pending.timeoutId);
    delete pendingPurchases.current[item.id];
    setPurchasePending(item, false);
    syncPurchaseToast();
  };

  const undoAllPurchases = () => {
    Object.values(pendingPurchases.current).forEach(({ item }) => undoPurchase(item));
  };

  const startPurchase = (item) => {
    setPurchasePending(item, true);
    pendingPurchases.current[item.id] = {
      item,
      timeoutId: setTimeout(() => commitPurchase(item), UNDO_PURCHASE_WINDOW_MS),
    };
    syncPurchaseToast();
  };

  return {
    shoppingList, inventory, setShoppingList, setInventory, loading, error, showingCached, freeTierUsage,
    isBought: (item) => purchasesShown.has(item.id), loadData, loadUsage, purchaseItem, startPurchase, undoPurchase, removeItem,
  };
};
