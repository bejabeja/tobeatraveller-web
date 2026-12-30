import { useState } from "react";
import toast from "react-hot-toast";
import { DELETION_TOAST_OPTIONS } from "../../utils/toastOptions";
import { useTranslation } from "react-i18next";
import {
  IoChevronBackOutline, IoCopyOutline, IoCreateOutline, IoListOutline, IoMapOutline, IoSwapVerticalOutline, IoTrashOutline, IoUnlinkOutline,
} from "react-icons/io5";
import { useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  copyListName, isOnShoppingList, isPackingListCapReachedError, localCalendarDay, normalizeSearchText, packingCategories, tripsToLinkTo, userFacingError,
} from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import SearchInput from "../../components/searchInput/SearchInput";
import TripActionsMenu from "../../components/itineraries/TripActionsMenu";
import Modal from "../../components/modal/Modal";
import EmptyState from "../../components/emptyState/EmptyState";
import ToolGroup from "../../components/toolPage/ToolGroup";
import { deletePackingList, duplicatePackingList, updatePackingList } from "../../services/packingChecklist";
import { selectMyItineraries } from "../../store/user/userInfoSelectors";
import OfflineNotice from "../../components/offlineNotice/OfflineNotice";
import PendingChangesNotice from "../../components/pendingChanges/PendingChangesNotice";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { useIsPhone } from "../../hooks/useScreen";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import PackingItemAdd from "./PackingItemAdd";
import PackingItemFormModal from "./PackingItemFormModal";
import PackingItemRow from "./PackingItemRow";
import PackingListFormModal from "./PackingListFormModal";
import PackingListTripModal from "./PackingListTripModal";
import PackingProgress from "./PackingProgress";
import { usePackingList } from "./usePackingList";
import "../../components/form/InputForm.scss";
import "../../components/form/TickBox.scss";
import "../../components/toolPage/ToolPage.scss";
import "./PackingChecklist.scss";

// A short list is read at a glance; the search box only helps a long one.
const SEARCH_FROM_ITEMS = 15;
const LISTS_PATH = "/packing-checklist";
const SKELETON_ITEMS = 4;

const byPosition = (a, b) => a.position - b.position;
// Ticked things sink to the bottom, except while reordering, where the list
// shows the order it's saved in.
const byCheckedThenPosition = (a, b) => Number(a.checked) - Number(b.checked) || byPosition(a, b);

const PackingList = () => {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const { listId } = useParams();
  const navigate = useNavigate();

  const {
    list, setList, items, shoppingList, loading, error, showingCached, restarting, addingToShoppingList,
    loadList, restart, toggleChecked, removeItem, addToShoppingList, editItem, moveItem, addItem,
  } = usePackingList(listId);
  const [search, setSearch] = useState("");
  const [renaming, setRenaming] = useState(false);
  usePageMeta({ title: list?.name });
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [capReached, setCapReached] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [reordering, setReordering] = useState(false);
  const [choosingTrip, setChoosingTrip] = useState(false);
  const trips = tripsToLinkTo(useSelector(selectMyItineraries), localCalendarDay());

  const categoryLabel = (value) => {
    const fallback = packingCategories.find(c => c.value === value)?.label ?? value;
    return p(`category.${value}`, fallback);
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

  const saveItem = async (edits) => {
    if (await editItem(editingItem, edits)) setEditingItem(null);
  };

  const backToLists = (
    <Link to={LISTS_PATH} className="packing-checklist__back" aria-label={p("allLists")}>
      <IoChevronBackOutline aria-hidden="true" />
    </Link>
  );

  // Deleted elsewhere (on the phone, say): trying again wouldn't help.
  if (error === "notFound" || (!loading && !error && !list)) {
    return (
      <section className="packing-checklist section__container">
        <EmptyState Icon={IoListOutline} text={p("listNotFound")}>
          <button type="button" className="btn btn--primary" onClick={() => navigate(LISTS_PATH)}>{p("allLists")}</button>
        </EmptyState>
      </section>
    );
  }

  if (error) {
    return (
      <section className="packing-checklist tool-page section__container">
        <div className="packing-checklist__top">{backToLists}</div>
        <FeatureLoadState status="error" title={p("title")} onRetry={loadList} />
      </section>
    );
  }

  const totalCount = items.length;
  const checkedCount = items.filter(i => i.checked).length;
  const query = normalizeSearchText(search.trim());
  const matchesQuery = (item) => !query || normalizeSearchText(item.name).includes(query);
  const visibleCategories = packingCategories
    .map(({ value }) => ({
      category: value,
      items: items.filter(i => i.category === value && matchesQuery(i)).sort(reordering ? byPosition : byCheckedThenPosition),
    }))
    .filter(({ items: categoryItems }) => categoryItems.length > 0);

  return (
    <section className="packing-checklist tool-page section__container">
      <OfflineNotice showsKeptCopy={showingCached} />

      <div className="packing-checklist__top">
        {backToLists}
        {reordering ? (
          <button type="button" className="btn btn--link" onClick={() => setReordering(false)}>{p("reorderDone")}</button>
        ) : isPhone && checkedCount > 0 && (
          <button type="button" className="btn btn--link" onClick={restart} disabled={restarting}>
            {restarting ? t("common.loading") : p("restart")}
          </button>
        )}
        {list && (
          <TripActionsMenu
            toggleClassName="packing-checklist__menu-toggle"
            items={[
              { key: "rename", label: p("rename"), Icon: IoCreateOutline, onSelect: () => setRenaming(true) },
              ...(totalCount > 1 && !reordering ? [{ key: "reorder", label: p("reorder"), Icon: IoSwapVerticalOutline, onSelect: () => setReordering(true) }] : []),
              { key: "trip", label: list.itinerary ? p("changeTrip") : p("linkToTrip"), Icon: IoMapOutline, onSelect: () => setChoosingTrip(true) },
              ...(list.itinerary ? [{ key: "unlink", label: p("unlinkTrip"), Icon: IoUnlinkOutline, onSelect: () => linkTrip(null) }] : []),
              { key: "duplicate", label: p("duplicate"), Icon: IoCopyOutline, onSelect: duplicate },
              { key: "delete", label: p("deleteList"), Icon: IoTrashOutline, onSelect: () => setConfirmingDelete(true), danger: true },
            ]}
          />
        )}
      </div>

      <div className="packing-checklist__heading">
        {/* The list's own name, not the page's, once it arrives: "Packing lists" was a name that went away. */}
        <h1 className="packing-checklist__title">
          {list ? list.name : <span className="skeleton skeleton--text packing-checklist__title-skeleton" />}
        </h1>
        {list?.itinerary && (
          <Link to={`/itinerary/${list.itinerary.id}`} className="packing-checklist__trip">
            <IoMapOutline aria-hidden="true" /> {p("forTrip", { title: list.itinerary.title })}
          </Link>
        )}
        {isPhone && totalCount > 0 && (
          <div className="packing-checklist__progress">
            <PackingProgress checked={checkedCount} total={totalCount} />
            {p("count", { checked: checkedCount, total: totalCount })}
          </div>
        )}
      </div>

      <PendingChangesNotice />

      <div className="tool-columns">
        <div className="tool-columns__main">
          <PackingItemAdd categoryLabel={categoryLabel} onAdd={addItem} />

          {(totalCount >= SEARCH_FROM_ITEMS || search) && (
            <SearchInput value={search} onChange={setSearch} placeholder={p("searchPlaceholder")} />
          )}

          {loading ? (
            <div className="packing-checklist__rows" role="status" aria-busy="true" aria-label={t("common.loading")}>
              {Array.from({ length: SKELETON_ITEMS }, (_, i) => (
                <div key={i} className="packing-checklist__item">
                  <span className="skeleton skeleton--text packing-checklist__item-name-skeleton" />
                </div>
              ))}
            </div>
          ) : totalCount === 0 ? (
            <EmptyState Icon={IoListOutline} text={p("noItems")} />
          ) : visibleCategories.length === 0 ? (
            <EmptyState Icon={IoListOutline} text={p("noSearchResults", { query: search.trim() })}>
              <button type="button" className="btn btn--secondary" onClick={() => setSearch("")}>{t("explore.clearSearch")}</button>
            </EmptyState>
          ) : (
            <div data-private className="packing-checklist__groups">
              {visibleCategories.map(({ category, items: categoryItems }) => (
                <ToolGroup
                  key={category}
                  title={categoryLabel(category)}
                  detail={p("count", { checked: categoryItems.filter(i => i.checked).length, total: categoryItems.length })}
                >
                  <div className="packing-checklist__rows">
                    {categoryItems.map((item, index) => (
                      <PackingItemRow
                        key={item.id}
                        item={item}
                        isOnList={isOnShoppingList(shoppingList, item.name)}
                        isAddingToList={addingToShoppingList === item.id}
                        reordering={reordering}
                        isFirst={index === 0}
                        isLast={index === categoryItems.length - 1}
                        onToggle={toggleChecked}
                        onMove={moveItem}
                        onEdit={setEditingItem}
                        onBuy={addToShoppingList}
                        onRemove={removeItem}
                      />
                    ))}
                  </div>
                </ToolGroup>
              ))}
              {isPhone && !reordering && <p className="packing-checklist__note">{p("checkedSink")}</p>}
            </div>
          )}
        </div>
        {!isPhone && totalCount > 0 && (
          <aside className="tool-columns__side">
            <section className="packing-checklist__summary" aria-labelledby="packing-progress-title">
              <div className="packing-checklist__summary-top">
                <h2 id="packing-progress-title" className="packing-checklist__summary-title">{p("progressTitle")}</h2>
                <span>{p("count", { checked: checkedCount, total: totalCount })}</span>
              </div>
              <PackingProgress checked={checkedCount} total={totalCount} />
              <p className="packing-checklist__note">{p("checkedSink")}</p>
              {checkedCount > 0 && (
                <button type="button" className="btn btn--secondary" onClick={restart} disabled={restarting}>
                  {restarting ? t("common.loading") : p("restart")}
                </button>
              )}
            </section>
          </aside>
        )}
      </div>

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
