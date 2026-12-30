import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { LuShoppingBasket } from "react-icons/lu";
import {
  CHANGE_KINDS, COLLECTIONS, findSupplyByName, groupSuppliesByCategory, isInventoryCapReachedError, isShoppingListCapReachedError, normalizeSearchText,
  resolveQuickAddSupply, supplyCategories, userFacingError,
} from "@tobeatraveller/shared";
import EmptyState from "../../components/emptyState/EmptyState";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import OfflineNotice from "../../components/offlineNotice/OfflineNotice";
import PageTabs from "../../components/pageTabs/PageTabs";
import PendingChangesNotice from "../../components/pendingChanges/PendingChangesNotice";
import SearchInput from "../../components/searchInput/SearchInput";
import ToolGroup from "../../components/toolPage/ToolGroup";
import ToolHeader from "../../components/toolPage/ToolHeader";
import VanLevels from "../../components/vanLevels/VanLevels";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useQuickAdd } from "../../hooks/useQuickAdd";
import { newEntityId, runOrQueue } from "../../offline/outbox";
import SupplyFormModal from "./SupplyFormModal";
import SupplyQuantitySheet from "./SupplyQuantitySheet";
import SupplyQuickAdd from "./SupplyQuickAdd";
import SupplyRow from "./SupplyRow";
import { LIST_COLLECTION, useSupplies } from "./useSupplies";
import "../../components/form/InputForm.scss";
import "../../components/form/TickBox.scss";
import "./Supplies.scss";

const RESTOCK_TOAST_MS = 5000;
const SEARCH_FROM_ITEMS = 15;
const SKELETON_ROWS = 4;

const Supplies = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("nav.supplies") });
  const s = (key, vars) => t(`supplies.${key}`, vars);
  // Agrees with the amount: "1 unidad", "2 unidades".
  const unitLabel = (value, amount) => s(`unit.${value}`, { count: amount, defaultValue: value });

  const [tab, setTab] = useState("shopping");
  const [search, setSearch] = useState("");
  const {
    shoppingList, inventory, setShoppingList, setInventory, loading, error, showingCached, freeTierUsage,
    isBought, loadData, loadUsage, purchaseItem, startPurchase, undoPurchase, removeItem,
  } = useSupplies();
  const [formTarget, setFormTarget] = useState(null); // { mode: 'add-shopping' | 'add-inventory' | 'edit-shopping' | 'edit-inventory', item?, capReached? }
  const [quantityPrompt, setQuantityPrompt] = useState(null); // { type: 'purchase' | 'consume', item }
  const addInputRef = useRef(null);

  useQuickAdd(() => {
    setTab("shopping");
    addInputRef.current?.focus();
  }, !loading);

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
      { id: toastId, duration: RESTOCK_TOAST_MS }
    );
  };

  const confirmQuantity = async (amount) => {
    const { type, item } = quantityPrompt;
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
    }
  };

  const knownItems = Object.values(
    [...inventory, ...shoppingList].reduce((byKey, current) => {
      const key = `${current.name.toLowerCase()}|${current.unit}`;
      if (!byKey[key]) byKey[key] = { name: current.name, unit: current.unit, category: current.category };
      return byKey;
    }, {})
  );

  const addQuickItem = async (text, pickedCategory) => {
    const name = text.trim();
    if (!name) {
      toast.error(s("quickAddEmpty"));
      addInputRef.current?.focus();
      return false;
    }
    if (atCurrentListCap) {
      openAddItem();
      return false;
    }
    const isShopping = tab === "shopping";
    if (findSupplyByName(isShopping ? shoppingList : inventory, name)) {
      toast.error(s(isShopping ? "alreadyOnList" : "alreadyInInventory"));
      return false;
    }
    const entityId = newEntityId();
    try {
      const { queued, result } = await runOrQueue({
        collection: LIST_COLLECTION[tab],
        kind: CHANGE_KINDS.CREATE,
        entityId,
        payload: { ...resolveQuickAddSupply(name, pickedCategory, knownItems), id: entityId },
        label: name,
      });
      if (queued) return true;
      (isShopping ? setShoppingList : setInventory)((prev) => [...prev, result]);
      loadUsage();
      return true;
    } catch (err) {
      const isCapReached = isShopping ? isShoppingListCapReachedError(err) : isInventoryCapReachedError(err);
      if (isCapReached) setFormTarget({ mode: isShopping ? "add-shopping" : "add-inventory", capReached: true });
      else toast.error(userFacingError(t, err, s("saveError")));
      return false;
    }
  };

  if (error) {
    return (
      <section className="tool-page section__container">
        <FeatureLoadState status={error} feature="supplies" title={s("title")} onRetry={loadData} />
      </section>
    );
  }

  const tabItems = tab === "shopping" ? shoppingList : inventory;
  const isShoppingTab = tab === "shopping";
  const query = normalizeSearchText(search.trim());
  const items = query ? tabItems.filter(item => normalizeSearchText(item.name).includes(query)) : tabItems;
  // What is already ticked drops to the bottom of its category.
  const groups = groupSuppliesByCategory(items, supplyCategories).map((group) => ({
    ...group,
    items: [...group.items].sort((a, b) => Number(isBought(a)) - Number(isBought(b))),
  }));

  const tabLabel = (label, list) => (loading ? label : `${label} · ${list.length}`);

  return (
    <section className="supplies tool-page section__container">
      <OfflineNotice showsKeptCopy={showingCached} />
      <ToolHeader
        title={s("title")}
        usage={currentListUsage}
        usageLabel={currentListUsage && s("freeTierUsage", { used: currentListUsage.used, limit: currentListUsage.limit })}
      />
      <PendingChangesNotice />

      <div className="tool-columns">
        <div className="tool-columns__side">
          <VanLevels />
        </div>
        <div className="tool-columns__main">
          <PageTabs
            tabs={[
              { value: "shopping", label: tabLabel(s("shoppingListTab"), shoppingList) },
              { value: "inventory", label: tabLabel(s("inventoryTab"), inventory) },
            ]}
            value={tab}
            onChange={setTab}
          />

          <SupplyQuickAdd
            inputRef={addInputRef}
            placeholder={s(isShoppingTab ? "quickAddPlaceholder" : "quickAddInventoryPlaceholder")}
            knownItems={knownItems}
            listedItems={tabItems}
            categoryLabel={categoryLabel}
            unitLabel={unitLabel}
            onAdd={addQuickItem}
          />

          {(tabItems.length >= SEARCH_FROM_ITEMS || search) && (
            <SearchInput value={search} onChange={setSearch} placeholder={s("searchPlaceholder")} />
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
            <EmptyState Icon={LuShoppingBasket} text={s("noSearchResults", { query: search.trim() })}>
              <button type="button" className="btn btn--secondary" onClick={() => setSearch("")}>{t("explore.clearSearch")}</button>
            </EmptyState>
          ) : items.length === 0 ? (
            <EmptyState
              Icon={LuShoppingBasket}
              title={s(tab === "shopping" ? "shoppingEmptyTitle" : "inventoryEmptyTitle")}
              text={s(tab === "shopping" ? "noShoppingItems" : "noInventoryItems")}
            />
          ) : (
            <div className="supplies__groups" data-private>
              {groups.map(({ category, items: groupItems }) => (
                <ToolGroup key={category} title={categoryLabel(category)}>
                  <div className="supplies__rows">
                    {groupItems.map((item) => (
                      <SupplyRow
                        key={item.id}
                        item={item}
                        isShopping={isShoppingTab}
                        isBought={isShoppingTab && isBought(item)}
                        unitLabel={unitLabel}
                        onToggleBought={(product) => (isBought(product) ? undoPurchase(product) : startPurchase(product))}
                        onUse={(product) => setQuantityPrompt({ type: "consume", item: product })}
                        onEdit={(product) => setFormTarget({ mode: isShoppingTab ? "edit-shopping" : "edit-inventory", item: product })}
                        onBuyAmount={(product) => setQuantityPrompt({ type: "purchase", item: product })}
                        onRemove={(product) => removeItem(tab, product)}
                      />
                    ))}
                  </div>
                </ToolGroup>
              ))}
            </div>
          )}

        </div>
      </div>

      {formTarget && (
        <SupplyFormModal
          item={formTarget.item}
          title={formTarget.mode.startsWith("add") ? s("addItem") : s("editItem")}
          saveLabel={formTarget.mode.startsWith("add") ? s("addItem") : t("common.saveChanges")}
          existingItems={knownItems}
          listType={formTarget.mode.includes("shopping") ? "shopping" : "inventory"}
          initialCapReached={formTarget.mode.startsWith("add") && (atCurrentListCap || Boolean(formTarget.capReached))}
          onClose={closeForm}
          onSave={handleSave}
        />
      )}

      {quantityPrompt && (
        <SupplyQuantitySheet
          item={quantityPrompt.item}
          isPurchase={quantityPrompt.type === "purchase"}
          unitLabel={unitLabel}
          onClose={() => setQuantityPrompt(null)}
          onConfirm={confirmQuantity}
        />
      )}
    </section>
  );
};

export default Supplies;
