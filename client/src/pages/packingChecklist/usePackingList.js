import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import {
  applyPendingChanges, applyPendingSupplyChanges, CHANGE_KINDS, COLLECTIONS, isNetworkError, moveWithinCategory, userFacingError,
} from "@tobeatraveller/shared";
import { putBack, useUndoableDelete } from "../../hooks/useUndoableDelete";
import { newEntityId, runOrQueue } from "../../offline/outbox";
import { useOutbox, useRefetchAfterSync } from "../../offline/useOutbox";
import { getPackingListItems, getPackingLists } from "../../services/packingChecklist";
import { getShoppingList } from "../../services/supplies";
import { selectAuthUser } from "../../store/auth/authSelectors";
import {
  cacheGet, cacheSet, packingListItemsCacheKey, packingListsCacheKey, suppliesCacheKey,
} from "../../utils/offlineCache";

// No supply category maps cleanly onto every packing category (there's no
// "electronics"/"documents" bucket in the shopping list), so anything without
// an obvious match falls back to "other" rather than guessing wrong.
const PACKING_TO_SUPPLY_CATEGORY = { cleaning: "cleaning", toiletries: "hygiene" };

const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;

const isSameItem = (item, { category, name }) => item.category === category && item.name.toLowerCase() === name.toLowerCase();

// A packing list with its things, what is still waiting for a connection already applied, and
// every change to them. Adding and editing answer whether it was done, for the form to close.
export const usePackingList = (listId) => {
  const { t } = useTranslation();
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const [list, setList] = useState(null);
  // The session user, not the full profile: it is there even when the page opens offline,
  // so the list kept from the last visit can still be found.
  const userId = useSelector(selectAuthUser)?.id;
  const [serverItems, setItems] = useState([]);
  const [showingCached, setShowingCached] = useState(false);
  const { changes } = useOutbox();
  const itemsWithPending = useMemo(
    () => applyPendingChanges(serverItems, changes, COLLECTIONS.PACKING_CHECKLIST).filter((item) => item.listId === listId),
    [serverItems, changes, listId]
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [addingToShoppingList, setAddingToShoppingList] = useState(null); // item id in flight
  const [restarting, setRestarting] = useState(false);
  const [serverShoppingList, setShoppingList] = useState([]);
  // What waits to go on the shopping list counts too (added from here offline, say).
  const shoppingList = useMemo(
    () => applyPendingSupplyChanges({ shoppingList: serverShoppingList, inventory: [] }, changes).shoppingList,
    [serverShoppingList, changes]
  );
  const { scheduleDelete, isPendingDelete } = useUndoableDelete();
  // What waits out its undo window is hidden here too: one never sent lives only in the queue,
  // so taking it off the loaded list would leave it on screen.
  const items = itemsWithPending.filter((item) => !isPendingDelete(item.id));

  const loadList = () => {
    setLoading(true);
    Promise.all([getPackingLists(), getPackingListItems(listId)])
      .then(([listsResult, listItems]) => {
        setList(listsResult.lists.find((candidate) => candidate.id === listId) ?? null);
        setItems(listItems.filter(i => !isPendingDelete(i.id)));
        setError(null);
        setShowingCached(false);
        cacheSet(packingListsCacheKey(userId), listsResult);
        cacheSet(packingListItemsCacheKey(userId, listId), listItems);
      })
      .catch((err) => {
        const keptLists = isNetworkError(err) ? cacheGet(packingListsCacheKey(userId)) : null;
        const keptItems = isNetworkError(err) ? cacheGet(packingListItemsCacheKey(userId, listId)) : null;
        if (keptLists && keptItems) {
          setList(keptLists.lists.find((candidate) => candidate.id === listId) ?? null);
          setItems(keptItems.filter(i => !isPendingDelete(i.id)));
          setError(null);
          setShowingCached(true);
          return;
        }
        setError(err?.status === NOT_FOUND_STATUS ? "notFound" : "error");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadList(); }, [listId]); // eslint-disable-line react-hooks/exhaustive-deps -- loaded once per list
  useRefetchAfterSync(loadList);

  // Only to show what's already on it; the list works just the same without.
  // Asked again on coming back to the tab, since it may have changed on the
  // shopping list meanwhile.
  useEffect(() => {
    // Offline, the shopping list kept by Supplies stands in.
    const loadShoppingList = () => getShoppingList().then(setShoppingList).catch((err) => {
      const kept = isNetworkError(err) ? cacheGet(suppliesCacheKey(userId)) : null;
      if (kept) setShoppingList(kept.shoppingList ?? []);
    });
    loadShoppingList();
    window.addEventListener("focus", loadShoppingList);
    return () => window.removeEventListener("focus", loadShoppingList);
  }, [userId]);

  const restart = async () => {
    setRestarting(true);
    try {
      const { queued, result } = await runOrQueue({
        collection: COLLECTIONS.PACKING_CHECKLIST, kind: CHANGE_KINDS.RESTART_LIST, entityId: listId, label: list?.name,
      });
      if (!queued) setItems(result.filter(i => !isPendingDelete(i.id)));
      toast.success(p("restartDone"));
    } catch (err) {
      toast.error(userFacingError(t, err, p("saveError")));
    } finally {
      setRestarting(false);
    }
  };

  const toggleChecked = async (item) => {
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, checked: !i.checked } : i));
    try {
      await updateItem(item, { checked: !item.checked });
    } catch (err) {
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, checked: item.checked } : i));
      toast.error(userFacingError(t, err, p("saveError")));
    }
  };

  const removeItem = (item) => {
    // Undo puts back the loaded copy, not the one with waiting changes on top: those are
    // still in the queue and would show twice.
    const index = serverItems.findIndex((loaded) => loaded.id === item.id);
    const loadedItem = serverItems[index];
    setItems(prev => prev.filter(i => i.id !== item.id));
    scheduleDelete({
      id: item.id,
      message: p("itemDeleted", { name: item.name }),
      errorMessage: p("deleteError"),
      deleteOnServer: () => runOrQueue({
        collection: COLLECTIONS.PACKING_CHECKLIST, kind: CHANGE_KINDS.DELETE, entityId: item.id, label: item.name,
      }),
      restore: () => setItems(prev => (loadedItem ? putBack(prev, loadedItem, index) : [...prev])),
    });
  };

  const addToShoppingList = async (item) => {
    setAddingToShoppingList(item.id);
    const entityId = newEntityId();
    try {
      const { queued, result } = await runOrQueue({
        collection: COLLECTIONS.SHOPPING_LIST,
        kind: CHANGE_KINDS.CREATE,
        entityId,
        payload: {
          id: entityId,
          name: item.name,
          category: PACKING_TO_SUPPLY_CATEGORY[item.category] ?? "other",
          amount: item.quantity ?? 1,
          unit: "units",
        },
        label: item.name,
      });
      if (!queued) setShoppingList(prev => [...prev, result]);
      toast.success(p("addedToShoppingList", { name: item.name }));
    } catch (err) {
      toast.error(userFacingError(t, err, p("saveError")));
    } finally {
      setAddingToShoppingList(null);
    }
  };

  const updateItem = (item, payload) => runOrQueue({
    collection: COLLECTIONS.PACKING_CHECKLIST, kind: CHANGE_KINDS.UPDATE, entityId: item.id, payload, label: item.name,
  });

  const editItem = async (item, edits) => {
    // Same check the server does, so a change kept offline is not bound to fail once sent.
    if (items.some((other) => other.id !== item.id && isSameItem(other, edits))) {
      toast.error(p("itemAlreadyInCategory"));
      return false;
    }
    try {
      const { queued, result } = await updateItem(item, edits);
      if (!queued) setItems(prev => prev.map(i => i.id === result.id ? result : i));
      return true;
    } catch (err) {
      toast.error(err?.status === CONFLICT_STATUS ? p("itemAlreadyInCategory") : userFacingError(t, err, p("saveError")));
      return false;
    }
  };

  const moveItem = async (item, direction) => {
    const moves = moveWithinCategory(items, item.id, direction);
    if (moves.length === 0) return;
    const previous = serverItems;
    const placed = Object.fromEntries(moves.map(({ id, position }) => [id, position]));
    setItems(prev => prev.map(i => (i.id in placed ? { ...i, position: placed[i.id] } : i)));
    try {
      await Promise.all(moves.map(({ id, position }) => updateItem(items.find(i => i.id === id), { position })));
    } catch (err) {
      setItems(previous);
      toast.error(userFacingError(t, err, p("saveError")));
    }
  };

  const addItem = async ({ name, category }) => {
    if (items.some((item) => isSameItem(item, { category, name }))) {
      toast.error(p("itemAlreadyInCategory"));
      return false;
    }
    const entityId = newEntityId();
    try {
      const { queued, result } = await runOrQueue({
        collection: COLLECTIONS.PACKING_CHECKLIST,
        kind: CHANGE_KINDS.CREATE,
        entityId,
        payload: { id: entityId, listId, category, name },
        label: name,
      });
      if (!queued) setItems(prev => [...prev, result]);
      return true;
    } catch (err) {
      toast.error(userFacingError(t, err, p("saveError")));
      return false;
    }
  };

  return {
    list, setList, items, shoppingList, loading, error, showingCached, restarting, addingToShoppingList,
    loadList, restart, toggleChecked, removeItem, addToShoppingList, editItem, moveItem, addItem,
  };
};
