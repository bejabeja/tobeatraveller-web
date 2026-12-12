import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { DELETION_TOAST_OPTIONS } from "../../utils/toastOptions";
import { useTranslation } from "react-i18next";
import {
  IoAddOutline, IoArrowBack, IoCartOutline, IoCheckmarkCircle, IoChevronDown, IoChevronUp, IoCloseOutline, IoCopyOutline,
  IoCreateOutline, IoListOutline, IoMapOutline, IoPencilOutline, IoRepeatOutline, IoSearchOutline, IoSwapVerticalOutline,
  IoTrashOutline, IoUnlinkOutline,
} from "react-icons/io5";
import { useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  copyListName, isOnShoppingList, isPackingListCapReachedError, isVehicleCheck, localCalendarDay, MOVE_DOWN, MOVE_UP, moveWithinCategory, normalizeSearchText,
  packingCategories, tripsToLinkTo, userFacingError, applyPendingChanges, applyPendingSupplyChanges, CHANGE_KINDS, COLLECTIONS,
  isNetworkError,
} from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import SelectMenu from "../../components/form/SelectMenu";
import TripActionsMenu from "../../components/itineraries/TripActionsMenu";
import Modal from "../../components/modal/Modal";
import ToolEmptyState from "../../components/toolPage/ToolEmptyState";
import ToolHeader from "../../components/toolPage/ToolHeader";
import { getShoppingList } from "../../services/supplies";
import {
  deletePackingList, duplicatePackingList, getPackingListItems, getPackingLists, updatePackingList,
} from "../../services/packingChecklist";
import { selectMyItineraries } from "../../store/user/userInfoSelectors";
import { selectAuthUser } from "../../store/auth/authSelectors";
import PendingChangesNotice from "../../components/pendingChanges/PendingChangesNotice";
import { newEntityId, runOrQueue } from "../../offline/outbox";
import { useOutbox, useRefetchAfterSync } from "../../offline/useOutbox";
import {
  cacheGet, cacheSet, packingListItemsCacheKey, packingListsCacheKey, suppliesCacheKey,
} from "../../utils/offlineCache";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { putBack, useUndoableDelete } from "../../hooks/useUndoableDelete";
import PackingItemFormModal from "./PackingItemFormModal";
import PackingListFormModal from "./PackingListFormModal";
import PackingListTripModal from "./PackingListTripModal";
import "./PackingChecklist.scss";

// No supply category maps cleanly onto every packing category (there's no
// "electronics"/"documents" bucket in the shopping list), so anything without
// an obvious match falls back to "other" rather than guessing wrong.
const PACKING_TO_SUPPLY_CATEGORY = { cleaning: "cleaning", toiletries: "hygiene" };

// A short list is read at a glance; the search box only helps a long one.
const SEARCH_FROM_ITEMS = 15;
const DEFAULT_NEW_ITEM_CATEGORY = "other";
const LISTS_PATH = "/packing-checklist";
const SKELETON_ITEMS = 4;
const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;

const byPosition = (a, b) => a.position - b.position;
// Ticked things sink to the bottom, except while reordering, where the list
// shows the order it's saved in.
const byCheckedThenPosition = (a, b) => Number(a.checked) - Number(b.checked) || byPosition(a, b);

const PackingList = () => {
  const { t } = useTranslation();
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const { listId } = useParams();
  const navigate = useNavigate();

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
  const [newItemName, setNewItemName] = useState("");
  const [newItemCategory, setNewItemCategory] = useState(DEFAULT_NEW_ITEM_CATEGORY);
  const [addingToShoppingList, setAddingToShoppingList] = useState(null); // item id in flight
  const [restarting, setRestarting] = useState(false);
  const [search, setSearch] = useState("");
  const [renaming, setRenaming] = useState(false);
  usePageMeta({ title: list?.name });
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [capReached, setCapReached] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [reordering, setReordering] = useState(false);
  const [serverShoppingList, setShoppingList] = useState([]);
  // What waits to go on the shopping list counts too (added from here offline, say).
  const shoppingList = useMemo(
    () => applyPendingSupplyChanges({ shoppingList: serverShoppingList, inventory: [] }, changes).shoppingList,
    [serverShoppingList, changes]
  );
  const [choosingTrip, setChoosingTrip] = useState(false);
  const trips = tripsToLinkTo(useSelector(selectMyItineraries), localCalendarDay());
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

  const categoryLabel = (value) => {
    const fallback = packingCategories.find(c => c.value === value)?.label ?? value;
    return p(`category.${value}`, fallback);
  };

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

  const rename = async ({ name }) => {
    try {
      setList(await updatePackingList(listId, { name }));
      setRenaming(false);
    } catch (err) {
      toast.error(userFacingError(t, err, p("saveError")));
    }
  };

  const linkTrip = async (itineraryId) => {
    try {
      setList(await updatePackingList(listId, { itineraryId }));
      if (itineraryId) trackEvent(ANALYTICS_EVENTS.PACKING_LIST_LINKED_TO_TRIP);
      setChoosingTrip(false);
    } catch (err) {
      toast.error(userFacingError(t, err, p("saveError")));
    }
  };

  const duplicate = async () => {
    try {
      const copy = await duplicatePackingList(listId, copyListName(list.name, name => p("copyName", { name })));
      navigate(`${LISTS_PATH}/${copy.id}`);
    } catch (err) {
      if (isPackingListCapReachedError(err)) setCapReached(true);
      else toast.error(userFacingError(t, err, p("saveError")));
    }
  };

  const removeList = async () => {
    setDeleting(true);
    try {
      await deletePackingList(listId);
      toast.success(p("listDeleted"), DELETION_TOAST_OPTIONS);
      navigate(LISTS_PATH);
    } catch (err) {
      toast.error(userFacingError(t, err, p("deleteError")));
      setDeleting(false);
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

  const saveItem = async (edits) => {
    // Same check the server does, so a change kept offline is not bound to fail once sent.
    if (items.some(other => other.id !== editingItem.id && other.category === edits.category
      && other.name.toLowerCase() === edits.name.toLowerCase())) {
      toast.error(p("itemAlreadyInCategory"));
      return;
    }
    try {
      const { queued, result } = await updateItem(editingItem, edits);
      if (!queued) setItems(prev => prev.map(i => i.id === result.id ? result : i));
      setEditingItem(null);
    } catch (err) {
      toast.error(err?.status === CONFLICT_STATUS ? p("itemAlreadyInCategory") : (userFacingError(t, err, p("saveError"))));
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

  const addItem = async (event) => {
    event.preventDefault();
    const name = newItemName.trim();
    if (!name) return;
    if (items.some(item => item.category === newItemCategory && item.name.toLowerCase() === name.toLowerCase())) {
      toast.error(p("itemAlreadyInCategory"));
      return;
    }
    const entityId = newEntityId();
    try {
      const { queued, result } = await runOrQueue({
        collection: COLLECTIONS.PACKING_CHECKLIST,
        kind: CHANGE_KINDS.CREATE,
        entityId,
        payload: { id: entityId, listId, category: newItemCategory, name },
        label: name,
      });
      if (!queued) setItems(prev => [...prev, result]);
      setNewItemName("");
    } catch (err) {
      toast.error(userFacingError(t, err, p("saveError")));
    }
  };

  // Deleted elsewhere (on the phone, say): trying again wouldn't help.
  if (error === "notFound" || (!loading && !error && !list)) {
    return (
      <section className="packing-checklist section__container">
        <ToolEmptyState Icon={IoListOutline} text={p("listNotFound")} actionLabel={p("allLists")} onAction={() => navigate(LISTS_PATH)} />
      </section>
    );
  }

  if (error) {
    return (
      <section className="section__container">
        <FeatureLoadState status="error" feature="packingChecklist" onRetry={loadList} />
      </section>
    );
  }

  const totalCount = items.length;
  const checkedCount = items.filter(i => i.checked).length;
  const canReorder = totalCount > 1;
  const query = normalizeSearchText(search.trim());
  const matchesQuery = (item) => !query || normalizeSearchText(item.name).includes(query);
  const visibleCategories = packingCategories
    .map(({ value }) => ({
      category: value,
      items: items.filter(i => i.category === value && matchesQuery(i)).sort(reordering ? byPosition : byCheckedThenPosition),
    }))
    .filter(({ items: categoryItems }) => categoryItems.length > 0);

  return (
    <section className="packing-checklist section__container">
      <Link to={LISTS_PATH} className="packing-checklist__back">
        <IoArrowBack aria-hidden="true" /> {p("allLists")}
      </Link>

      {/* The list's own name, not the page's, once it arrives: "Packing lists" was a name that went away. */}
      <ToolHeader title={list ? list.name : <span className="skeleton skeleton--text packing-checklist__title-skeleton" />}>
        {totalCount > 0 && (
          <span className={`packing-checklist__progress ${checkedCount === totalCount ? "packing-checklist__progress--complete" : ""}`}>
            {p("progress", { checked: checkedCount, total: totalCount })}
          </span>
        )}
        {list && (
          <TripActionsMenu
            toggleClassName="packing-checklist__menu-toggle"
            items={[
              { key: "rename", label: p("rename"), Icon: IoCreateOutline, onSelect: () => setRenaming(true) },
              { key: "trip", label: list.itinerary ? p("changeTrip") : p("linkToTrip"), Icon: IoMapOutline, onSelect: () => setChoosingTrip(true) },
              ...(list.itinerary ? [{ key: "unlink", label: p("unlinkTrip"), Icon: IoUnlinkOutline, onSelect: () => linkTrip(null) }] : []),
              { key: "duplicate", label: p("duplicate"), Icon: IoCopyOutline, onSelect: duplicate },
              { key: "delete", label: p("deleteList"), Icon: IoTrashOutline, onSelect: () => setConfirmingDelete(true), danger: true },
            ]}
          />
        )}
      </ToolHeader>

      {showingCached && <p className="packing-checklist__cached" role="status">{t("common.showingCachedData")}</p>}
      <PendingChangesNotice />

      {list?.itinerary && (
        <Link to={`/itinerary/${list.itinerary.id}`} className="packing-checklist__trip">
          <IoMapOutline aria-hidden="true" /> {p("forTrip", { title: list.itinerary.title })}
        </Link>
      )}

      <form className="packing-checklist__add-row packing-checklist__add-row--main" onSubmit={addItem}>
        <input
          type="text"
          className="packing-checklist__add-input"
          placeholder={p("addItemPlaceholder")}
          aria-label={p("addItemPlaceholder")}
          value={newItemName}
          onChange={(event) => setNewItemName(event.target.value)}
        />
        <SelectMenu
          variant="compact"
          className="packing-checklist__add-category"
          ariaLabel={p("categoryLabel")}
          options={packingCategories.map(({ value }) => ({ value, label: categoryLabel(value) }))}
          value={newItemCategory}
          onChange={setNewItemCategory}
        />
        <button type="submit" className="packing-checklist__add-btn" aria-label={p("add")}>
          <IoAddOutline />
        </button>
      </form>

      {(checkedCount > 0 || canReorder) && (
        <div className="packing-checklist__toolbar">
          {totalCount >= SEARCH_FROM_ITEMS && (
            <div className="packing-checklist__search">
              <IoSearchOutline className="packing-checklist__search-icon" />
              <input
                type="text"
                className="packing-checklist__search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={p("searchPlaceholder")}
                aria-label={p("searchPlaceholder")}
              />
              {search && (
                <button type="button" className="packing-checklist__search-clear" onClick={() => setSearch("")} aria-label={t("common.close")}>
                  <IoCloseOutline />
                </button>
              )}
            </div>
          )}
          <div className="packing-checklist__toolbar-actions">
            {checkedCount > 0 && !reordering && (
              <button type="button" className="btn btn--ghost packing-checklist__restart" onClick={restart} disabled={restarting}>
                <IoRepeatOutline /> {restarting ? t("common.loading") : p("restart")}
              </button>
            )}
            {canReorder && (
              <button
                type="button"
                className={`btn ${reordering ? "btn--primary" : "btn--ghost"} packing-checklist__restart`}
                onClick={() => setReordering(value => !value)}
                aria-pressed={reordering}
              >
                <IoSwapVerticalOutline /> {reordering ? p("reorderDone") : p("reorder")}
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="packing-checklist__categories" role="status" aria-busy="true" aria-label={t("common.loading")}>
          <div className="packing-checklist__category">
            <span className="skeleton skeleton--text packing-checklist__category-title-skeleton" />
            <div className="packing-checklist__items">
              {Array.from({ length: SKELETON_ITEMS }, (_, i) => (
                <div key={i} className="packing-checklist__item">
                  <span className="packing-checklist__item-label">
                    <span className="skeleton packing-checklist__checkbox-skeleton" />
                    <span className="skeleton skeleton--text packing-checklist__item-name-skeleton" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : totalCount === 0 ? (
        <div className="packing-checklist__empty"><p>{p("noItems")}</p></div>
      ) : visibleCategories.length === 0 ? (
        <div className="packing-checklist__empty"><p>{p("noSearchResults", { query: search.trim() })}</p></div>
      ) : (
        <div className="packing-checklist__categories">
          {visibleCategories.map(({ category, items: categoryItems }) => (
            <div key={category} className="packing-checklist__category">
              <h2 className="packing-checklist__category-title">
                {categoryLabel(category)}
                <span className={`packing-checklist__category-count ${categoryItems.every(i => i.checked) ? "packing-checklist__category-count--complete" : ""}`}>
                  {categoryItems.filter(i => i.checked).length}/{categoryItems.length}
                </span>
              </h2>

              <div className="packing-checklist__items">
                {categoryItems.map((item, index) => {
                  const onShoppingList = isOnShoppingList(shoppingList, item.name);
                  return (
                    <div key={item.id} className={`packing-checklist__item ${item.checked ? "packing-checklist__item--checked" : ""}`}>
                      <label className="packing-checklist__item-label">
                        <input type="checkbox" checked={item.checked} onChange={() => toggleChecked(item)} />
                        <span>{item.name}</span>
                        {item._pending && (
                          <span className={`packing-checklist__item-pending${item._syncFailed ? " packing-checklist__item-pending--failed" : ""}`}>
                            {t(item._syncFailed ? "offline.notSynced" : "offline.pendingSync")}
                          </span>
                        )}
                        {item.quantity > 1 && (
                          <span className="packing-checklist__item-quantity">{p("quantityBadge", { count: item.quantity })}</span>
                        )}
                      </label>
                      {reordering ? (
                        <div className="packing-checklist__item-actions">
                          <button
                            type="button"
                            className="packing-checklist__item-action-btn"
                            onClick={() => moveItem(item, MOVE_UP)}
                            disabled={index === 0}
                            aria-label={p("moveUp", { name: item.name })}
                          >
                            <IoChevronUp />
                          </button>
                          <button
                            type="button"
                            className="packing-checklist__item-action-btn"
                            onClick={() => moveItem(item, MOVE_DOWN)}
                            disabled={index === categoryItems.length - 1}
                            aria-label={p("moveDown", { name: item.name })}
                          >
                            <IoChevronDown />
                          </button>
                        </div>
                      ) : (
                        <div className="packing-checklist__item-actions">
                          {!item.checked && !isVehicleCheck(item.name) && (onShoppingList ? (
                            <span className="packing-checklist__item-on-list" role="img" aria-label={p("onShoppingList")} title={p("onShoppingList")}>
                              <IoCheckmarkCircle aria-hidden="true" />
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="packing-checklist__item-action-btn"
                              onClick={() => addToShoppingList(item)}
                              disabled={addingToShoppingList === item.id}
                              aria-label={p("addToShoppingList")}
                              title={p("addToShoppingList")}
                            >
                              <IoCartOutline />
                            </button>
                          ))}
                          <button
                            type="button"
                            className="packing-checklist__item-action-btn"
                            onClick={() => setEditingItem(item)}
                            aria-label={p("editItem")}
                            title={p("editItem")}
                          >
                            <IoPencilOutline />
                          </button>
                          <button
                            type="button"
                            className="packing-checklist__item-action-btn"
                            onClick={() => removeItem(item)}
                            aria-label={t("common.delete")}
                            title={t("common.delete")}
                          >
                            <IoTrashOutline />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {editingItem && (
        <PackingItemFormModal
          item={editingItem}
          categoryLabel={categoryLabel}
          onClose={() => setEditingItem(null)}
          onSubmit={saveItem}
        />
      )}

      {choosingTrip && (
        <PackingListTripModal
          trips={trips}
          currentTripId={list.itinerary?.id}
          onClose={() => setChoosingTrip(false)}
          onSubmit={linkTrip}
        />
      )}

      {renaming && (
        <PackingListFormModal
          title={p("rename")}
          submitLabel={t("common.save")}
          initialName={list.name}
          onClose={() => setRenaming(false)}
          onSubmit={rename}
        />
      )}

      {capReached && (
        <PackingListFormModal title={p("duplicate")} capReached onClose={() => setCapReached(false)} onSubmit={() => {}} />
      )}

      <Modal
        isOpen={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={removeList}
        title={p("deleteListTitle", { name: list?.name })}
        description={p("deleteListDesc")}
        confirmText={p("deleteList")}
        type="danger"
        loading={deleting}
      />
    </section>
  );
};

export default PackingList;
