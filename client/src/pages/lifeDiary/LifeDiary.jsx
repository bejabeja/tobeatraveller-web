import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  IoAddOutline, IoJournalOutline, IoLocationOutline, IoPencilOutline, IoTrashOutline,
} from "react-icons/io5";
import {
  applyPendingChanges, CHANGE_KINDS, COLLECTIONS, formatCalendarDay, isNetworkError, isPremiumRequiredError, LIFE_DIARY_PAGE_SIZE,
  locationLine, refreshUnreadCountSoon, sortByEntryDateDesc,
} from "@tobeatraveller/shared";
import LoadingButton from "../../components/LoadingButton";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import { getLifeDiaryEntries, getLifeDiaryUsage } from "../../services/lifeDiary";
import PendingChangesNotice from "../../components/pendingChanges/PendingChangesNotice";
import { runOrQueue } from "../../offline/outbox";
import { useOutbox, useRefetchAfterSync } from "../../offline/useOutbox";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { cacheGet, cacheSet, lifeDiaryCacheKey } from "../../utils/offlineCache";
import LifeDiaryFormModal from "./LifeDiaryFormModal";
import ToolHeader from "../../components/toolPage/ToolHeader";
import ToolEmptyState from "../../components/toolPage/ToolEmptyState";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { putBack, useUndoableDelete } from "../../hooks/useUndoableDelete";
import "./LifeDiary.scss";

const ENTRY_DATE_FORMAT = { day: "numeric", month: "short", year: "numeric" };
const SKELETON_ENTRIES = 3;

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
  const [expandedId, setExpandedId] = useState(null);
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
        label: entry.location?.name || entry.entryDate,
      }),
      restore: () => {
        setEntries((prev) => (loadedEntry ? putBack(prev, loadedEntry, index) : [...prev]));
        setTotalCount((count) => count + 1);
      },
      onDeleted: loadUsage,
    });
  };

  const toggleExpanded = (id) => setExpandedId((prev) => (prev === id ? null : id));

  if (error) {
    return (
      <section className="section__container">
        <FeatureLoadState status={error} feature="lifeDiary" onRetry={loadEntries} />
      </section>
    );
  }

  return (
    <section className="life-diary section__container">
      <ToolHeader
        title={d("title")}
        description={d("purpose")}
        usage={freeTierUsage}
        usageLabel={freeTierUsage && d("freeTierUsage", { used: freeTierUsage.used, limit: freeTierUsage.limit })}
        actionLabel={d("addEntry")}
        ActionIcon={IoAddOutline}
        onAction={openCreate}
      />

      {showingCached && <p className="life-diary__cached" role="status">{t("common.showingCachedData")}</p>}
      <PendingChangesNotice />

      {loading ? (
        <div className="life-diary__entries" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ENTRIES }, (_, i) => (
            <div key={i} className="life-diary__entry">
              <div className="life-diary__entry-place">
                <span className="skeleton skeleton--text short" />
                <span className="skeleton skeleton--text life-diary__entry-date-skeleton" />
              </div>
              <div className="skeleton skeleton--text tagline" />
              <div className="skeleton skeleton--text tagline-short" />
            </div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        <ToolEmptyState Icon={IoJournalOutline} text={d("noEntries")} actionLabel={d("addEntry")} onAction={openCreate} />
      ) : (
        <div className="life-diary__entries">
          {entries.map((entry) => {
            const expanded = expandedId === entry.id;
            const hasMore = entry.lessonLearned || entry.memories || entry.peopleMet;
            return (
              <article key={entry.id} className="life-diary__entry">
                <div className="life-diary__entry-top">
                  <div className="life-diary__entry-place">
                    {entry.location?.name && (
                      <span className="life-diary__entry-location">
                        <IoLocationOutline className="life-diary__entry-location-icon" /> {locationLine(entry.location)}
                      </span>
                    )}
                    <span className="life-diary__entry-date">{formatCalendarDay(entry.entryDate, i18n.language, ENTRY_DATE_FORMAT)}</span>
                    {entry._pending && (
                      <span className={`life-diary__entry-pending${entry._syncFailed ? " life-diary__entry-pending--failed" : ""}`}>
                        {t(entry._syncFailed ? "offline.notSynced" : "offline.pendingSync")}
                      </span>
                    )}
                  </div>
                  <div className="life-diary__entry-actions">
                    <button type="button" onClick={() => openEdit(entry)} aria-label={t("common.edit")}>
                      <IoPencilOutline />
                    </button>
                    <button type="button" onClick={() => removeEntry(entry)} aria-label={t("common.delete")}>
                      <IoTrashOutline />
                    </button>
                  </div>
                </div>

                {entry.images?.length > 0 && (
                  <div className="life-diary__entry-photos">
                    {entry.images.map((image) => (
                      <img key={image.id} src={image.photoUrl} alt="" className="life-diary__entry-photo" />
                    ))}
                  </div>
                )}

                {entry.bestMoment && (
                  <p className="life-diary__entry-excerpt">"{entry.bestMoment}"</p>
                )}

                {entry.wouldReturn !== null && (
                  <span className={`life-diary__badge ${entry.wouldReturn ? "life-diary__badge--yes" : "life-diary__badge--no"}`}>
                    {entry.wouldReturn ? d("wouldReturnBadge") : d("wouldNotReturnBadge")}
                  </span>
                )}

                {expanded && (
                  <div className="life-diary__entry-details">
                    {entry.lessonLearned && (
                      <p><strong>{d("lessonLearnedLabel")}:</strong> {entry.lessonLearned}</p>
                    )}
                    {entry.memories && (
                      <p className="life-diary__entry-memories">{entry.memories}</p>
                    )}
                    {entry.peopleMet && (
                      <p><strong>{d("peopleMetLabel")}:</strong> {entry.peopleMet}</p>
                    )}
                  </div>
                )}

                {hasMore && (
                  <button type="button" className="life-diary__read-more" onClick={() => toggleExpanded(entry.id)}>
                    {expanded ? t("common.close") : d("readMore")}
                  </button>
                )}
              </article>
            );
          })}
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
          initialCapReached={!editingEntry && atFreeTierCap}
        />
      )}
    </section>
  );
};

export default LifeDiary;
