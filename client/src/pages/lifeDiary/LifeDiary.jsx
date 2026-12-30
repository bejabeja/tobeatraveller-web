import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { IoAddOutline } from "react-icons/io5";
import { LuNotebookText } from "react-icons/lu";
import {
  applyPendingChanges, CHANGE_KINDS, COLLECTIONS, formatCalendarDay, isNetworkError, isPremiumRequiredError, LIFE_DIARY_PAGE_SIZE,
  refreshUnreadCountSoon, sortByEntryDateDesc,
  placeName,
} from "@tobeatraveller/shared";
import LoadingButton from "../../components/LoadingButton";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import { getLifeDiaryEntries, getLifeDiaryUsage } from "../../services/lifeDiary";
import OfflineNotice from "../../components/offlineNotice/OfflineNotice";
import PendingChangesNotice from "../../components/pendingChanges/PendingChangesNotice";
import { runOrQueue } from "../../offline/outbox";
import { useOutbox, useRefetchAfterSync } from "../../offline/useOutbox";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { cacheGet, cacheSet, lifeDiaryCacheKey } from "../../utils/offlineCache";
import LifeDiaryEntry from "./LifeDiaryEntry";
import LifeDiaryFormModal from "./LifeDiaryFormModal";
import ToolGroup from "../../components/toolPage/ToolGroup";
import ToolHeader from "../../components/toolPage/ToolHeader";
import EmptyState from "../../components/emptyState/EmptyState";
import { useQuickAdd } from "../../hooks/useQuickAdd";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { putBack, useUndoableDelete } from "../../hooks/useUndoableDelete";
import "./LifeDiary.scss";

const MONTH_FORMAT = { month: "long", year: "numeric" };
const MONTH_KEY_LENGTH = "2026-09".length;
const SKELETON_ENTRIES = 3;

// Entries come newest first, so each month's are already together.
const groupByMonth = (entries) => {
  const months = new Map();
  entries.forEach((entry) => {
    const month = entry.entryDate.slice(0, MONTH_KEY_LENGTH);
    months.set(month, [...(months.get(month) ?? []), entry]);
  });
  return [...months.entries()];
};

const LifeDiary = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("nav.lifeDiary") });
  const dispatch = useDispatch();
  const d = (key, vars) => t(`lifeDiary.${key}`, vars);

  // The session user, not the full profile: it is there even when the page opens offline,
  // so the entries kept from the last visit can still be found.
  const authUser = useSelector(selectAuthUser);
  const cacheKey = lifeDiaryCacheKey(authUser?.id);
  const [serverEntries, setEntries] = useState([]);
  const [showingCached, setShowingCached] = useState(false);
  const { changes } = useOutbox();
  const entriesWithPending = useMemo(
    () => sortByEntryDateDesc(applyPendingChanges(serverEntries, changes, COLLECTIONS.LIFE_DIARY)),
    [serverEntries, changes]
  );
  const [totalCount, setTotalCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const { scheduleDelete, isPendingDelete, notYetDeletedCount } = useUndoableDelete();
  // What waits out its undo window is hidden here too: one never sent lives only in the queue,
  // so taking it off the loaded list would leave it on screen.
  const entries = entriesWithPending.filter((entry) => !isPendingDelete(entry.id));
  const [freeTierUsage, setFreeTierUsage] = useState(null);

  const loadEntries = () => {
    setLoading(true);
    getLifeDiaryEntries({ limit: LIFE_DIARY_PAGE_SIZE })
      .then((page) => {
        setEntries(page.entries.filter((entry) => !isPendingDelete(entry.id)));
        setTotalCount(page.totalCount - notYetDeletedCount());
        setError(null);
        setShowingCached(false);
        cacheSet(cacheKey, page.entries);
      })
      .catch((err) => {
        const cached = isNetworkError(err) ? cacheGet(cacheKey) : null;
        if (cached) {
          // What was kept is all there is to show: "load more" needs the server.
          const kept = cached.filter((entry) => !isPendingDelete(entry.id));
          setEntries(kept);
          setTotalCount(kept.length);
          setError(null);
          setShowingCached(true);
          return;
        }
        setError(isPremiumRequiredError(err) ? "premium" : "error");
      })
      .finally(() => setLoading(false));
  };

  // From where the list ends, not from a page number: an entry added or deleted meanwhile
  // would otherwise make one skipped or shown twice.
  const loadMore = () => {
    setLoadingMore(true);
    getLifeDiaryEntries({ limit: LIFE_DIARY_PAGE_SIZE, offset: serverEntries.length })
      .then((page) => {
        // An empty page is the end, whatever the total says: asking again would never end.
        if (page.entries.length === 0) {
          setTotalCount(serverEntries.length);
          return;
        }
        setEntries((prev) => {
          const known = new Set(prev.map((entry) => entry.id));
          const merged = [...prev, ...page.entries.filter((entry) => !known.has(entry.id) && !isPendingDelete(entry.id))];
          cacheSet(cacheKey, merged);
          return merged;
        });
        setTotalCount(page.totalCount - notYetDeletedCount());
      })
      .catch(() => toast.error(d("loadMoreError")))
      .finally(() => setLoadingMore(false));
  };

  const loadUsage = () => {
    getLifeDiaryUsage().then(setFreeTierUsage).catch(() => {});
  };

  useEffect(() => { loadEntries(); loadUsage(); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- loaded once on opening the page
  useRefetchAfterSync(loadEntries);

  const atFreeTierCap = !!freeTierUsage?.limited && freeTierUsage.used >= freeTierUsage.limit;

  const openCreate = () => { setEditingEntry(null); setFormOpen(true); };
  const openEdit = (entry) => { setEditingEntry(entry); setFormOpen(true); };
  const closeForm = () => setFormOpen(false);
  useQuickAdd(openCreate);

  const handleSaved = ({ queued } = {}) => {
    closeForm();
    if (queued) return;
    dispatch(refreshUnreadCountSoon());
    loadEntries();
    loadUsage();
  };

  // Undo puts back the loaded copy, not the one with waiting changes on top: those are still
  // in the queue and would show twice.
  const removeEntry = (entry) => {
    closeForm();
    const index = serverEntries.findIndex((item) => item.id === entry.id);
    const loadedEntry = serverEntries[index];
    setEntries((prev) => prev.filter((item) => item.id !== entry.id));
    setTotalCount((count) => Math.max(count - 1, 0));
    scheduleDelete({
      id: entry.id,
      message: d("deleted"),
      errorMessage: d("deleteError"),
      deleteOnServer: () => runOrQueue({
        collection: COLLECTIONS.LIFE_DIARY,
        kind: CHANGE_KINDS.DELETE,
        entityId: entry.id,
        label: placeName(entry.location) || entry.entryDate,
      }),
      restore: () => {
        setEntries((prev) => (loadedEntry ? putBack(prev, loadedEntry, index) : [...prev]));
        setTotalCount((count) => count + 1);
      },
      onDeleted: loadUsage,
    });
  };

  if (error) {
    return (
      <section className="tool-page section__container">
        <FeatureLoadState status={error} feature="lifeDiary" title={d("title")} onRetry={loadEntries} />
      </section>
    );
  }

  const isEmpty = !loading && entries.length === 0;

  return (
    <section className="life-diary tool-page section__container">
      <OfflineNotice showsKeptCopy={showingCached} />
      <ToolHeader
        title={d("title")}
        usage={freeTierUsage}
        usageLabel={freeTierUsage && d("freeTierUsage", { used: freeTierUsage.used, limit: freeTierUsage.limit })}
        actionLabel={d("newEntryShort")}
        actionName={d("newEntry")}
        ActionIcon={IoAddOutline}
        onAction={isEmpty ? undefined : openCreate}
      />
      <PendingChangesNotice />

      {loading ? (
        <div className="life-diary__entries" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ENTRIES }, (_, i) => (
            <div key={i} className="life-diary__entry">
              <span className="skeleton skeleton--text short" />
              <span className="skeleton skeleton--text tagline" />
              <span className="skeleton skeleton--text tagline-short" />
            </div>
          ))}
        </div>
      ) : isEmpty ? (
        <EmptyState Icon={LuNotebookText} title={d("emptyTitle")} text={d("emptyText")}>
          <button type="button" className="btn btn--primary" onClick={openCreate}>{d("newEntry")}</button>
        </EmptyState>
      ) : (
        <div className="life-diary__groups" data-private>
          {groupByMonth(entries).map(([month, monthEntries]) => (
            <ToolGroup key={month} title={formatCalendarDay(`${month}-01`, i18n.language, MONTH_FORMAT)}>
              <div className="life-diary__entries">
                {monthEntries.map((entry) => <LifeDiaryEntry key={entry.id} entry={entry} onEdit={openEdit} />)}
              </div>
            </ToolGroup>
          ))}
          {!showingCached && serverEntries.length < totalCount && (
            <div className="life-diary__more">
              <LoadingButton onClick={loadMore} isLoading={loadingMore}>{t("common.loadMore")}</LoadingButton>
            </div>
          )}
        </div>
      )}

      {formOpen && (
        <LifeDiaryFormModal
          entry={editingEntry}
          onClose={closeForm}
          onSaved={handleSaved}
          onDelete={removeEntry}
          initialCapReached={!editingEntry && atFreeTierCap}
        />
      )}
    </section>
  );
};

export default LifeDiary;
