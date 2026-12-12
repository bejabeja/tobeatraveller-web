import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  IoAddOutline, IoBagCheckOutline, IoCartOutline, IoCloseOutline, IoCubeOutline, IoPencilOutline, IoRefreshOutline, IoSearchOutline, IoTrashOutline,
} from "react-icons/io5";
import {
  findSupplyByName, formatNumber, groupSuppliesByCategory, isInventoryCapReachedError, isPremiumRequiredError, isShoppingListCapReachedError, normalizeSearchText,
  quickAddCategory, resolveQuickAddSupply, suggestSupplies, supplyCategories, supplyUnits, userFacingError,
  applyPendingSupplyChanges, CHANGE_KINDS, COLLECTIONS, isDerivedItem, isNetworkError,
} from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import TripActionsMenu from "../../components/itineraries/TripActionsMenu";
import { getInventory, getShoppingList, getSuppliesUsage } from "../../services/supplies";
import VanLevels from "../../components/vanLevels/VanLevels";
import PendingChangesNotice from "../../components/pendingChanges/PendingChangesNotice";
import { newEntityId, runOrQueue } from "../../offline/outbox";
import { useOutbox, useRefetchAfterSync } from "../../offline/useOutbox";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { cacheGet, cacheSet, suppliesCacheKey } from "../../utils/offlineCache";
import SupplyFormModal from "./SupplyFormModal";
import ToolHeader from "../../components/toolPage/ToolHeader";
import ToolEmptyState from "../../components/toolPage/ToolEmptyState";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { putBack, useUndoableDelete } from "../../hooks/useUndoableDelete";
import Dialog from "../../components/dialog/Dialog";
import "./Supplies.scss";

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
const SEARCH_FROM_ITEMS = 15;
const PURCHASE_UNDO_TOAST_ID = "purchase-undo";
const SKELETON_ROWS = 4;
const LIST_COLLECTION = { shopping: COLLECTIONS.SHOPPING_LIST, inventory: COLLECTIONS.INVENTORY };

const Supplies = () => {
  const { t, i18n } = useTranslation();
  const quantityPromptTitleId = useId();
  usePageMeta({ title: t("nav.supplies") });
  const s = (key, vars) => t(`supplies.${key}`, vars);
  // Agrees with the amount: "1 unidad", "2 unidades".
  const unitLabel = (value, amount) => s(`unit.${value}`, { count: amount, defaultValue: value });

  const [tab, setTab] = useState("shopping");
  const [search, setSearch] = useState("");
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
  const [formTarget, setFormTarget] = useState(null); // { mode: 'add-shopping' | 'add-inventory' | 'edit-shopping' | 'edit-inventory', item?, capReached? }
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
  const [quantityPrompt, setQuantityPrompt] = useState(null); // { type: 'purchase' | 'consume', item }
  const [quantityValue, setQuantityValue] = useState("");
  const [confirmingQuantity, setConfirmingQuantity] = useState(false);
  const [freeTierUsage, setFreeTierUsage] = useState(null);
  const [newItemName, setNewItemName] = useState("");
  // null until the person picks one: the name then says where it goes (quickAddCategory).
  const [pickedCategory, setPickedCategory] = useState(null);
  const newItemCategory = quickAddCategory(newItemName, pickedCategory);
  const [addingItem, setAddingItem] = useState(false);
  const pendingPurchases = useRef({});
  const addInputRef = useRef(null);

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

  const loadData = ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    return Promise.all([getShoppingList(), getInventory()])
      .then(([shoppingRes, inventoryRes]) => {
        showSupplies({ shoppingList: shoppingRes, inventory: inventoryRes });
        setShowingCached(false);
        cacheSet(cacheKey, { shoppingList: shoppingRes, inventory: inventoryRes });
      })
      .catch((err) => {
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

  const openAddItem = () => setFormTarget({ mode: tab === "shopping" ? "add-shopping" : "add-inventory" });

  // The active tab's own usage, since each list has its own independent cap.
  const currentListUsage = tab === "shopping" ? freeTierUsage?.shoppingList : freeTierUsage?.inventory;
  const atCurrentListCap = !!currentListUsage?.limited && currentListUsage.used >= currentListUsage.limit;

  const categoryLabel = (value) => {
    const fallback = supplyCategories.find(c => c.value === value)?.label ?? value;
    return s(`category.${value}`, fallback);
  };

  const closeForm = () => setFormTarget(null);

  const handleSave = async (data) => {
    const isEditing = formTarget.mode.startsWith("edit");
    const entityId = isEditing ? formTarget.item.id : newEntityId();
    const { queued } = await runOrQueue({
      collection: LIST_COLLECTION[formTarget.mode.includes("shopping") ? "shopping" : "inventory"],
      kind: isEditing ? CHANGE_KINDS.UPDATE : CHANGE_KINDS.CREATE,
      entityId,
      payload: isEditing ? data : { ...data, id: entityId },
      label: data.name,
    });
    toast.success(queued ? t("offline.savedOffline") : s(isEditing ? "updated" : "added"));
    closeForm();
    if (queued) return;
    loadData();
    loadUsage();
  };

  // The item is back on the shopping list, which is another tab: say so and
  // offer to go there instead of leaving it to be found.
  const showRestockedToast = (item) => {
    const toastId = `restock-${item.id}`;
    toast.custom(
      () => (
        <div className="supplies__undo-toast">
          <span>{s("movedToShoppingList", { name: item.name })}</span>
          <button
            type="button"
            className="supplies__undo-btn"
            onClick={() => { setTab("shopping"); toast.dismiss(toastId); }}
          >
            {s("viewList")}
          </button>
        </div>
      ),
      { id: toastId, duration: UNDO_PURCHASE_WINDOW_MS }
    );
  };

  const openQuantityPrompt = (type, item) => {
    setQuantityPrompt({ type, item });
    setQuantityValue(String(item.amount));
  };

  const confirmQuantityPrompt = async () => {
    const amount = parseFloat(quantityValue);
    if (isNaN(amount) || amount <= 0) {
      toast.error(s("invalidAmount"));
      return;
    }
    const { type, item } = quantityPrompt;
    setConfirmingQuantity(true);
    try {
      const { queued } = type === "purchase"
        ? await purchaseItem(item, amount)
        : await runOrQueue({
          collection: COLLECTIONS.INVENTORY, kind: CHANGE_KINDS.USE_UP, entityId: item.id, payload: { amount }, label: item.name,
        });
      if (type === "purchase") toast.success(s("movedToInventory", { name: item.name }));
      else if (amount < item.amount) toast.success(s("amountUpdated", { name: item.name }));
      else showRestockedToast(item);
      setQuantityPrompt(null);
      if (queued) return;
      loadData();
      loadUsage();
    } catch (err) {
      toast.error(userFacingError(t, err, s("saveError")));
    } finally {
      setConfirmingQuantity(false);
    }
  };

  const quantityUnitAllowsDecimals = quantityPrompt
    ? supplyUnits.find(u => u.value === quantityPrompt.item.unit)?.allowsDecimals ?? true
    : true;
  const quantityStep = quantityUnitAllowsDecimals ? "0.01" : "1";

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

  const knownItems = Object.values(
    [...inventory, ...shoppingList].reduce((byKey, current) => {
      const key = `${current.name.toLowerCase()}|${current.unit}`;
      if (!byKey[key]) byKey[key] = { name: current.name, unit: current.unit, category: current.category };
      return byKey;
    }, {})
  );

  const addQuickItem = async (text) => {
    const name = text.trim();
    if (!name) {
      toast.error(s("quickAddEmpty"));
      addInputRef.current?.focus();
      return;
    }
    if (atCurrentListCap) {
      openAddItem();
      return;
    }
    const isShopping = tab === "shopping";
    if (findSupplyByName(isShopping ? shoppingList : inventory, name)) {
      toast.error(s(isShopping ? "alreadyOnList" : "alreadyInInventory"));
      return;
    }
    setAddingItem(true);
    const entityId = newEntityId();
    try {
      const { queued, result } = await runOrQueue({
        collection: LIST_COLLECTION[tab],
        kind: CHANGE_KINDS.CREATE,
        entityId,
        payload: { ...resolveQuickAddSupply(name, pickedCategory, knownItems), id: entityId },
        label: name,
      });
      setNewItemName("");
      if (queued) return;
      (isShopping ? setShoppingList : setInventory)((prev) => [...prev, result]);
      loadUsage();
    } catch (err) {
      const isCapReached = isShopping ? isShoppingListCapReachedError(err) : isInventoryCapReachedError(err);
      if (isCapReached) setFormTarget({ mode: isShopping ? "add-shopping" : "add-inventory", capReached: true });
      else toast.error(userFacingError(t, err, s("saveError")));
    } finally {
      setAddingItem(false);
    }
  };

  if (error) {
    return (
      <section className="section__container">
        <FeatureLoadState status={error} feature="supplies" onRetry={loadData} />
      </section>
    );
  }

  const tabItems = tab === "shopping" ? shoppingList : inventory;
  const suggestions = suggestSupplies(knownItems, newItemName, tabItems);
  const quickAddPlaceholder = s(tab === "shopping" ? "quickAddPlaceholder" : "quickAddInventoryPlaceholder");
  const query = normalizeSearchText(search.trim());
  const items = query ? tabItems.filter(item => normalizeSearchText(item.name).includes(query)) : tabItems;
  // What is already ticked drops to the bottom of its category.
  const groups = groupSuppliesByCategory(items, supplyCategories).map((group) => ({
    ...group,
    items: [...group.items].sort((a, b) => Number(purchasesShown.has(a.id)) - Number(purchasesShown.has(b.id))),
  }));

  const renderMenu = (item) => (
    <TripActionsMenu
      toggleClassName="supplies__row-menu-btn"
      items={[
        { key: "edit", label: t("common.edit"), Icon: IoPencilOutline, onSelect: () => setFormTarget({ mode: tab === "shopping" ? "edit-shopping" : "edit-inventory", item }) },
        ...(tab === "shopping"
          ? [{ key: "amount", label: s("differentAmount"), Icon: IoBagCheckOutline, onSelect: () => openQuantityPrompt("purchase", item) }]
          : []),
        { key: "delete", label: t("common.delete"), Icon: IoTrashOutline, onSelect: () => removeItem(tab, item), danger: true },
      ]}
    />
  );

  return (
    <section className="supplies section__container">
      <ToolHeader
        title={s("title")}
        description={s("purpose")}
        usage={currentListUsage}
        usageLabel={currentListUsage && s("freeTierUsage", { used: currentListUsage.used, limit: currentListUsage.limit })}
        actionLabel={s("addItem")}
        ActionIcon={IoAddOutline}
        onAction={openAddItem}
      />

      {showingCached && <p className="supplies__cached" role="status">{t("common.showingCachedData")}</p>}
      <PendingChangesNotice />
      <VanLevels />

      <div className="supplies__tabs">
        <button
          type="button"
          className={`supplies__tab ${tab === "shopping" ? "supplies__tab--active" : ""}`}
          onClick={() => setTab("shopping")}
        >
          <IoCartOutline /> {s("shoppingListTab")}
          {shoppingList.length > 0 && <span className="supplies__tab-count">{shoppingList.length}</span>}
        </button>
        <button
          type="button"
          className={`supplies__tab ${tab === "inventory" ? "supplies__tab--active" : ""}`}
          onClick={() => setTab("inventory")}
        >
          <IoBagCheckOutline /> {s("inventoryTab")}
          {inventory.length > 0 && <span className="supplies__tab-count">{inventory.length}</span>}
        </button>
      </div>

      <div className="supplies__add">
        <form className="supplies__add-row" onSubmit={(event) => { event.preventDefault(); addQuickItem(newItemName); }}>
          <input
            ref={addInputRef}
            type="text"
            className="supplies__add-input"
            placeholder={quickAddPlaceholder}
            aria-label={quickAddPlaceholder}
            value={newItemName}
            onChange={(event) => setNewItemName(event.target.value)}
            maxLength={255}
          />
          <button type="submit" className="supplies__add-btn" aria-label={s("add")} disabled={addingItem}>
            <IoAddOutline />
          </button>
        </form>

        {newItemName.trim() && (
          <div className="supplies__cat-chips" role="group" aria-label={s("categoryLabel")}>
            {supplyCategories.map(({ value }) => (
              <button
                key={value}
                type="button"
                className={`supplies__cat-chip${newItemCategory === value ? " supplies__cat-chip--active" : ""}`}
                aria-pressed={newItemCategory === value}
                // Back to the field, so Enter still adds the product after choosing.
                onClick={() => { setPickedCategory(value); addInputRef.current?.focus(); }}
              >
                {categoryLabel(value)}
              </button>
            ))}
          </div>
        )}

        {suggestions.length > 0 && (
          <ul className="supplies__suggestions" aria-label={quickAddPlaceholder}>
            {suggestions.map((suggestion) => (
              <li key={`${suggestion.name}-${suggestion.unit}`}>
                <button
                  type="button"
                  className="supplies__suggestion"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => addQuickItem(suggestion.name)}
                >
                  <strong>{suggestion.name}</strong>
                  <small>{categoryLabel(suggestion.category)} · {unitLabel(suggestion.unit, 1)}</small>
                  <IoAddOutline aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {tabItems.length >= SEARCH_FROM_ITEMS && (
        <div className="supplies__search">
          <IoSearchOutline className="supplies__search-icon" />
          <input
            type="text"
            className="supplies__search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={s("searchPlaceholder")}
            aria-label={s("searchPlaceholder")}
          />
          {search && (
            <button type="button" className="supplies__search-clear" onClick={() => setSearch("")} aria-label={t("common.close")}>
              <IoCloseOutline />
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="supplies__groups" role="status" aria-busy="true" aria-label={t("common.loading")}>
          <div className="supplies__group">
            <span className="skeleton skeleton--text supplies__group-title-skeleton" />
            <div className="supplies__rows">
              {Array.from({ length: SKELETON_ROWS }, (_, i) => (
                <div key={i} className="supplies__row">
                  {tab === "shopping" && <span className="skeleton supplies__checkbox-skeleton" />}
                  <span className="skeleton skeleton--text shorter supplies__row-name-skeleton" />
                  <span className="skeleton skeleton--text supplies__row-amount-skeleton" />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : items.length === 0 && query ? (
        <div className="supplies__empty">
          <p>{s("noSearchResults", { query: search.trim() })}</p>
        </div>
      ) : items.length === 0 ? (
        tab === "shopping" ? (
          <div className="supplies__empty"><p>{s("noShoppingItems")}</p></div>
        ) : (
          <ToolEmptyState Icon={IoCubeOutline} text={s("noInventoryItems")} actionLabel={s("addItem")} onAction={openAddItem} />
        )
      ) : (
        <div className="supplies__groups">
          {groups.map(({ category, items: groupItems }) => (
            <div key={category} className="supplies__group">
              <h2 className="supplies__group-title">
                {categoryLabel(category)}
                <span className="supplies__group-count">{groupItems.length}</span>
              </h2>
              <div className="supplies__rows">
                {groupItems.map((item) => {
                  const isPending = tab === "shopping" && purchasesShown.has(item.id);
                  // What a purchase or use still waiting to be sent will create has no id
                  // on the server to act on until that change is sent.
                  const canAct = !isDerivedItem(item);
                  const amountLabel = `${formatNumber(item.amount, i18n.language)} ${unitLabel(item.unit, item.amount)}`;
                  const text = (
                    <span className="supplies__row-text">
                      <span className="supplies__row-name">{item.name}</span>
                      {item.notes && <small className="supplies__row-notes">{item.notes}</small>}
                      {item._pending && (
                        <small className={`supplies__row-pending${item._syncFailed ? " supplies__row-pending--failed" : ""}`}>
                          {t(item._syncFailed ? "offline.notSynced" : "offline.pendingSync")}
                        </small>
                      )}
                    </span>
                  );
                  return (
                    <div key={item.id} className={`supplies__row${isPending ? " supplies__row--checked" : ""}`}>
                      {tab === "shopping" ? (
                        <label className="supplies__row-label">
                          <input
                            type="checkbox"
                            checked={isPending}
                            disabled={!canAct}
                            onChange={() => (isPending ? undoPurchase(item) : startPurchase(item))}
                            aria-label={s("markPurchased")}
                          />
                          {text}
                        </label>
                      ) : (
                        <div className="supplies__row-label">{text}</div>
                      )}
                      <span className="supplies__row-amount">{amountLabel}</span>
                      {tab === "inventory" && canAct && (
                        <button
                          type="button"
                          className="supplies__use-btn"
                          onClick={() => openQuantityPrompt("consume", item)}
                          title={s("markUsedUp")}
                        >
                          <IoRefreshOutline aria-hidden="true" /> {s("useItem")}
                        </button>
                      )}
                      {!isPending && canAct && renderMenu(item)}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {formTarget && (
        <SupplyFormModal
          item={formTarget.item}
          title={formTarget.mode.startsWith("add") ? s("addItem") : s("editItem")}
          saveLabel={formTarget.mode.startsWith("add") ? s("addItem") : t("common.save")}
          existingItems={knownItems}
          listType={formTarget.mode.includes("shopping") ? "shopping" : "inventory"}
          initialCapReached={formTarget.mode.startsWith("add") && (atCurrentListCap || Boolean(formTarget.capReached))}
          onClose={closeForm}
          onSave={handleSave}
        />
      )}

      {quantityPrompt && (
        <Dialog onClose={() => setQuantityPrompt(null)} labelledBy={quantityPromptTitleId} backdropClassName="supplies__purchase-backdrop" className="supplies__purchase-panel">
          <h2 id={quantityPromptTitleId}>
            {s(quantityPrompt.type === "purchase" ? "purchaseTitle" : "consumeTitle", { name: quantityPrompt.item.name })}
          </h2>
          <p className="supplies__purchase-hint">
            {s(quantityPrompt.type === "purchase" ? "purchaseHint" : "consumeHint", {
              amount: formatNumber(quantityPrompt.item.amount, i18n.language), unit: unitLabel(quantityPrompt.item.unit, quantityPrompt.item.amount),
            })}
          </p>
          <label htmlFor="quantity-prompt-amount" className="input__label">{s("amountLabel")}</label>
          <input
            id="quantity-prompt-amount"
            type="number"
            className="input__field"
            value={quantityValue}
            onChange={(e) => setQuantityValue(e.target.value)}
            step={quantityStep}
            min={quantityStep}
            autoFocus
          />
          <div className="supplies__purchase-actions">
            <button type="button" className="btn btn--ghost" onClick={() => setQuantityPrompt(null)}>
              {t("common.cancel")}
            </button>
            <button type="button" className="btn btn--primary" onClick={confirmQuantityPrompt} disabled={confirmingQuantity}>
              {confirmingQuantity ? t("common.loading") : s(quantityPrompt.type === "purchase" ? "confirmPurchase" : "confirmConsume")}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
};

export default Supplies;
