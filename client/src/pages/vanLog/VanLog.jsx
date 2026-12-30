import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { IoAddOutline, IoCloseOutline, IoDownloadOutline, IoOptionsOutline } from "react-icons/io5";
import { LuDollarSign } from "react-icons/lu";
import {
  currentMonthRange, getTripBudgetProgress, getVanLogBreakdownByCurrency, getVanLogCombinedTotal,
  getVanLogMainCurrency, groupVanLogEntriesByMonth, groupVanLogEntriesByTrip, isPremiumRequiredError,
  normalizeSearchText, vanLogCategories, refreshUnreadCountSoon, applyPendingChanges, CHANGE_KINDS, COLLECTIONS,
  filterVanLogEntries, isNetworkError, sortByEntryDateDesc, withLinkedTrip, getVanLogStatsFromEntries,
  locationLine,
} from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import OfflineNotice from "../../components/offlineNotice/OfflineNotice";
import PageTabs from "../../components/pageTabs/PageTabs";
import SearchInput from "../../components/searchInput/SearchInput";
import { selectMyItineraries } from "../../store/user/userInfoSelectors";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { runOrQueue } from "../../offline/outbox";
import { useOutbox, useRefetchAfterSync } from "../../offline/useOutbox";
import PendingChangesNotice from "../../components/pendingChanges/PendingChangesNotice";
import { cacheGet, cacheSet, vanLogEntriesCacheKey } from "../../utils/offlineCache";
import { getVanLogEntries, getVanLogStats } from "../../services/vanLogs";
import VanLogEntryModal from "./VanLogEntryModal";
import VanLogEntryList from "./VanLogEntryList";
import VanLogFiltersSheet from "./VanLogFiltersSheet";
import VanLogStatsView from "./VanLogStatsView";
import VanLogSummary from "./VanLogSummary";
import { CategoryRanking } from "./VanLogRanking";
import { buildVanLogCsv, downloadVanLogCsv } from "./vanLogCsv";
import { getFilterChips } from "./vanLogFilterChips";
import ToolHeader from "../../components/toolPage/ToolHeader";
import EmptyState from "../../components/emptyState/EmptyState";
import { useIsDesktop, useIsPhone } from "../../hooks/useScreen";
import { useQuickAdd } from "../../hooks/useQuickAdd";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useExchangeRates } from "../../hooks/useExchangeRates";
import { useUndoableDelete } from "../../hooks/useUndoableDelete";
import "../../components/filters/FilterPill.scss";
import "./VanLog.scss";

const EMPTY_FILTERS = { category: "", country: "", currency: "", dateFrom: "", dateTo: "", itineraryId: "" };

const SKELETON_ENTRIES = 4;

const VanLog = () => {
  const { t, i18n } = useTranslation();
  const isPhone = useIsPhone();
  const isDesktop = useIsDesktop();
  const dispatch = useDispatch();
  usePageMeta({ title: t("nav.vanLog") });
  const language = i18n.language;
  const myItineraries = useSelector(selectMyItineraries);
  // The session user, not the full profile: it is there even when the page opens offline,
  // so what was kept from the last visit can still be found.
  const authUser = useSelector(selectAuthUser);
  const cacheKey = vanLogEntriesCacheKey(authUser?.id);
  const [serverEntries, setServerEntries] = useState([]);
  const [showingCached, setShowingCached] = useState(false);
  const [serverStats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [search, setSearch] = useState("");
  const { scheduleDelete, isPendingDelete } = useUndoableDelete();
  // null = closed; `entry` null = adding (optionally for a given trip), set = editing it.
  const [entryModal, setEntryModal] = useState(null);
  const [activeTab, setActiveTab] = useState("entries");
  const [groupBy, setGroupBy] = useState("month");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { changes } = useOutbox();
  const hasActiveFilters = Boolean(
    filters.category || filters.country || filters.currency || filters.dateFrom || filters.dateTo || filters.itineraryId
  );

  // The cache holds the unfiltered list, so offline the filters (and what is still waiting
  // to be sent) are applied here the same way the server would.
  const allEntriesWithPending = useMemo(() => {
    const tripTitleById = new Map((myItineraries ?? []).map((trip) => [trip.id, trip.title]));
    return applyPendingChanges(serverEntries, changes, COLLECTIONS.VAN_LOG)
      .map((entry) => withLinkedTrip(entry, tripTitleById));
  }, [serverEntries, changes, myItineraries]);
  const entriesWithPending = useMemo(
    () => sortByEntryDateDesc(filterVanLogEntries(allEntriesWithPending, filters)),
    [allEntriesWithPending, filters]
  );
  // Offline the server cannot add anything up: the kept list (all of it, since the cache is
  // the unfiltered one) does, with what waits to be sent on top.
  const stats = useMemo(
    () => (showingCached ? getVanLogStatsFromEntries(allEntriesWithPending, filters) : serverStats),
    [showingCached, allEntriesWithPending, filters, serverStats]
  );
  // What waits out its undo window is hidden here too: one never sent lives only in the queue,
  // so taking it off the loaded list would leave it on screen.
  const entries = entriesWithPending.filter((entry) => !isPendingDelete(entry.id));

  // Guards against out-of-order responses: rapidly changing filters (or a
  // save/delete racing an in-flight filter fetch) can make an older request
  // resolve after a newer one, silently reverting the charts to stale data.
  const requestIdRef = useRef(0);

  const loadStats = (requestId, entriesLoading) => {
    getVanLogStats(filters)
      .then((res) => { if (requestId === requestIdRef.current) setStats(res); })
      .catch(async (err) => {
        // Without a connection the list below already says it shows what was kept, and with no
        // list at all the page itself says it could not load.
        const isListShown = !isNetworkError(err) && await entriesLoading;
        if (isListShown && requestId === requestIdRef.current) toast.error(t("vanLog.statsLoadError"));
      });
  };

  const loadEntries = (requestId) => {
    setLoading(true);
    return getVanLogEntries(filters)
      .then((res) => {
        if (requestId !== requestIdRef.current) return false;
        setServerEntries(res.filter((entry) => !isPendingDelete(entry.id)));
        setError(null);
        setShowingCached(false);
        if (!hasActiveFilters) cacheSet(cacheKey, res);
        return true;
      })
      .catch((err) => {
        if (requestId !== requestIdRef.current) return false;
        const cached = isNetworkError(err) ? cacheGet(cacheKey) : null;
        if (cached) {
          setServerEntries(cached.filter((entry) => !isPendingDelete(entry.id)));
          setError(null);
          setShowingCached(true);
          return true;
        }
        setError(isPremiumRequiredError(err) ? "premium" : "error");
        return false;
      })
      .finally(() => { if (requestId === requestIdRef.current) setLoading(false); });
  };

  const refresh = () => {
    const requestId = ++requestIdRef.current;
    loadStats(requestId, loadEntries(requestId));
  };
  // A delete ends up to UNDO_DELETE_WINDOW_MS later, maybe with other filters chosen meanwhile:
  // it asks again with the filters on screen then, not the ones of when it was deleted.
  const latestRefresh = useRef(refresh);
  latestRefresh.current = refresh;

  useEffect(() => { refresh(); }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps -- asked again only when the filters change
  useRefetchAfterSync(refresh);

  const openEdit = (entry) => setEntryModal({ entry, tripId: "" });
  const openQuickAdd = (tripId = "") => setEntryModal({ entry: null, tripId });
  const closeEntryModal = () => setEntryModal(null);

  useQuickAdd(() => openQuickAdd());

  const handleEntrySaved = () => {
    dispatch(refreshUnreadCountSoon());
    closeEntryModal();
    refresh();
  };

  // The totals come from the server: asked again once the expense is really gone, or back.
  const removeEntry = (entry) => {
    closeEntryModal();
    setServerEntries((prev) => prev.filter((item) => item.id !== entry.id));
    scheduleDelete({
      id: entry.id,
      message: t("vanLog.deleted"),
      errorMessage: t("vanLog.deleteError"),
      deleteOnServer: () => runOrQueue({
        collection: COLLECTIONS.VAN_LOG,
        kind: CHANGE_KINDS.DELETE,
        entityId: entry.id,
        label: entry.title || categoryLabel(entry.category),
      }),
      restore: () => latestRefresh.current(),
      onDeleted: () => latestRefresh.current(),
    });
  };

  const updateFilter = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }));
  const clearFilters = () => setFilters(EMPTY_FILTERS);
  const clearDates = () => setFilters((prev) => ({ ...prev, dateFrom: "", dateTo: "" }));

  const handleExportCsv = () => downloadVanLogCsv(buildVanLogCsv(searchedEntries, t, categoryLabel));

  const categoryLabel = (value) => {
    const fallback = vanLogCategories.find(c => c.value === value)?.label ?? value;
    return t(`vanLog.category.${value}`, fallback);
  };

  const totalsByCurrency = stats?.totalsByCurrency ?? [];
  const activeTripFilter = filters.itineraryId
    ? (myItineraries ?? []).find((trip) => trip.id === filters.itineraryId)
    : null;
  // Spend in several currencies is added up in the one most expenses are in, and against a
  // trip's budget in the trip's own: an estimate at today's rate (see useExchangeRates).
  const combinedRates = useExchangeRates(totalsByCurrency.length > 1 ? getVanLogMainCurrency(stats?.byCategory) : null);
  const tripMixesCurrencies = Boolean(activeTripFilter) && totalsByCurrency.some((total) => total.currency !== activeTripFilter.currency);
  const budgetRates = useExchangeRates(tripMixesCurrencies ? activeTripFilter.currency : null);

  if (error) {
    return (
      <section className="tool-page section__container">
        <FeatureLoadState status={error} feature="vanLog" title={t("vanLog.title")} onRetry={refresh} />
      </section>
    );
  }

  const categoryGroups = getVanLogBreakdownByCurrency(stats?.byCategory ?? []);
  const freeTierUsage = stats?.freeTierUsage;
  const atFreeTierCap = !!freeTierUsage?.limited && freeTierUsage.used >= freeTierUsage.limit;
  const countryTotals = stats?.byCountry ?? [];
  // byCountry ignores the country filter on purpose (see vanLogService.getStats)
  // so this dropdown keeps listing every country the user has ever logged.
  const countryOptions = [...new Set(countryTotals.map(({ country }) => country))];
  const currencyOptions = stats?.availableCurrencies ?? [];
  const tripTotals = stats?.byTrip ?? [];
  // Same reasoning as countryOptions: byTrip ignores the trip filter, and a
  // trip can appear as more than one row here (one per currency it was spent
  // in), so the picker is deduped down to one entry per trip.
  const tripOptions = [...new Map(tripTotals.map((t) => [t.tripId, t.tripTitle])).entries()]
    .map(([id, title]) => ({ id, title }));
  const tripBudgetProgress = getTripBudgetProgress(activeTripFilter, totalsByCurrency, budgetRates);
  const combinedTotal = getVanLogCombinedTotal(totalsByCurrency, combinedRates);
  const monthTotals = getVanLogStatsFromEntries(entries, currentMonthRange()).totalsByCurrency;
  const mainCurrency = getVanLogMainCurrency(stats?.byCategory) ?? totalsByCurrency[0]?.currency;
  // With a filter on, the figure is what was asked for instead of the month.
  const summaryFigures = hasActiveFilters
    ? [{ label: t("vanLog.filteredTotal"), totals: totalsByCurrency }]
    : [
      { label: t("vanToday.monthTitle"), totals: monthTotals.length > 0 ? monthTotals : [{ currency: mainCurrency, total: 0 }] },
      { label: t("vanLog.sinceStart"), totals: totalsByCurrency },
    ];
  // Client-side only: entries aren't paginated, so everything matching the
  // structured filters is already in `entries` and free-text search just
  // narrows that in place, no extra request needed.
  const searchQuery = normalizeSearchText(search.trim());
  const searchedEntries = searchQuery
    ? entries.filter((entry) => {
        const haystack = normalizeSearchText(
          [entry.title, entry.notes, entry.location?.name, entry.location?.country, locationLine(entry.location)].filter(Boolean).join(" ")
        );
        return haystack.includes(searchQuery);
      })
    : entries;
  const hasEntriesWithTrip = searchedEntries.some((entry) => entry.itinerary);
  const isGroupedByTrip = groupBy === "trip" && hasEntriesWithTrip;
  const groupedEntries = isGroupedByTrip
    ? groupVanLogEntriesByTrip(searchedEntries).map((group) => ({ ...group, label: group.title ?? t("vanLog.noTripGroup") }))
    : groupVanLogEntriesByMonth(searchedEntries, language);

  const filterChips = getFilterChips({
    filters, updateFilter, clearDates, tripOptions, myItineraries, categoryLabel, language, t,
  });

  const isEmpty = !loading && entries.length === 0 && !hasActiveFilters;

  const filterButton = (
    <button
      type="button"
      className="btn btn--secondary btn--sm van-log__filter-button"
      onClick={() => setFiltersOpen(true)}
      aria-haspopup="dialog"
      aria-label={t("vanLog.filters")}
    >
      {isPhone ? <IoOptionsOutline aria-hidden="true" /> : t("vanLog.filters")}
      {filterChips.length > 0 && <span className="van-log__filter-count">{filterChips.length}</span>}
    </button>
  );

  const exportButton = (
    <button type="button" className={`btn ${isPhone ? "btn--link" : "btn--secondary btn--sm"} van-log__export`} onClick={handleExportCsv}>
      <IoDownloadOutline aria-hidden="true" /> {t("vanLog.exportCsv")}
    </button>
  );

  const entriesList = () => {
    if (loading) {
      return (
        <div className="van-log__group" role="status" aria-busy="true" aria-label={t("common.loading")}>
          <span className="skeleton skeleton--text van-log__group-label-skeleton" />
          <div className="van-log__group-rows">
            {Array.from({ length: SKELETON_ENTRIES }, (_, i) => (
              <div key={i} className="van-log__entry">
                <span className="skeleton van-log__entry-icon" />
                <div className="van-log__entry-body">
                  <div className="skeleton skeleton--text shorter" />
                  <div className="skeleton skeleton--text short" />
                </div>
                <span className="skeleton skeleton--text van-log__entry-amount-skeleton" />
              </div>
            ))}
          </div>
        </div>
      );
    }
    if (entries.length === 0) {
      return (
        <EmptyState Icon={LuDollarSign} text={t("vanLog.noEntriesFiltered")}>
          <button type="button" className="btn btn--secondary" onClick={clearFilters}>{t("explore.clearFiltersLink")}</button>
          {filters.itineraryId && !atFreeTierCap && (
            <button type="button" className="btn btn--secondary" onClick={() => openQuickAdd(filters.itineraryId)}>{t("vanLog.addToThisTrip")}</button>
          )}
        </EmptyState>
      );
    }
    if (searchedEntries.length === 0) {
      return (
        <EmptyState Icon={LuDollarSign} text={t("vanLog.noSearchResults", { query: search.trim() })}>
          <button type="button" className="btn btn--secondary" onClick={() => setSearch("")}>{t("explore.clearSearch")}</button>
        </EmptyState>
      );
    }
    return (
      <>
        <VanLogEntryList groups={groupedEntries} onEdit={openEdit} categoryLabel={categoryLabel} language={language} />
        {isPhone && exportButton}
      </>
    );
  };

  return (
    <section className="van-log tool-page section__container">
      <OfflineNotice showsKeptCopy={showingCached} />
      <ToolHeader
        title={t("vanLog.title")}
        usage={freeTierUsage}
        usageLabel={freeTierUsage && t("vanLog.freeTierUsage", { used: freeTierUsage.used, limit: freeTierUsage.limit })}
        actionLabel={t("vanToday.expense")}
        actionName={t("vanLog.quickAdd")}
        ActionIcon={IoAddOutline}
        onAction={isEmpty ? undefined : () => openQuickAdd()}
      />
      <PendingChangesNotice />

      {isEmpty ? (
        <EmptyState Icon={LuDollarSign} title={t("vanLog.emptyTitle")} text={t("vanLog.emptyText")}>
          <button type="button" className="btn btn--primary" onClick={() => openQuickAdd()}>{t("vanLog.quickAdd")}</button>
        </EmptyState>
      ) : (
        <div className={activeTab === "entries" ? "tool-columns" : undefined}>
          {activeTab === "entries" && totalsByCurrency.length > 0 && (
            <div className="tool-columns__side">
              <VanLogSummary
                figures={summaryFigures}
                combinedTotal={combinedTotal}
                budgetProgress={tripBudgetProgress}
                tripTitle={activeTripFilter?.title}
                language={language}
              />
              {isDesktop && categoryGroups.map(({ currency, rows }) => (
                <CategoryRanking
                  key={currency || "none"}
                  rows={rows}
                  currency={currency}
                  showsCurrency={categoryGroups.length > 1}
                  categoryLabel={categoryLabel}
                  language={language}
                />
              ))}
            </div>
          )}

          <div className={activeTab === "entries" ? "tool-columns__main" : "tool-page"}>
            <PageTabs
              tabs={[{ value: "entries", label: t("vanLog.entriesTab") }, { value: "stats", label: t("vanLog.statsTab") }]}
              value={activeTab}
              onChange={setActiveTab}
            >
              {activeTab === "stats" && filterButton}
            </PageTabs>

            {activeTab === "entries" && (
              <div className="van-log__search">
                <SearchInput value={search} onChange={setSearch} placeholder={t("vanLog.searchPlaceholder")} />
                {filterButton}
                {!isPhone && searchedEntries.length > 0 && exportButton}
              </div>
            )}

            {filterChips.length > 0 && (
              <div className="van-log__filter-chips" data-private>
                {filterChips.map((chip) => (
                  <button key={chip.key} type="button" className="filter-chip" onClick={chip.onRemove} title={t("vanLog.removeFilter")}>
                    {chip.label} <IoCloseOutline aria-label={t("vanLog.removeFilter")} />
                  </button>
                ))}
              </div>
            )}

            {activeTab === "entries" && entriesList()}
            {activeTab === "stats" && (loading && entries.length === 0 ? (
              <div className="skeleton van-log__stats-skeleton" />
            ) : (
              <VanLogStatsView
                entries={entries}
                stats={stats}
                filters={filters}
                myItineraries={myItineraries}
                language={language}
                categoryLabel={categoryLabel}
              />
            ))}
          </div>
        </div>
      )}

      {filtersOpen && (
        <VanLogFiltersSheet
          filters={filters}
          onChange={setFilters}
          onClear={clearFilters}
          tripOptions={tripOptions}
          currencyOptions={currencyOptions}
          countryOptions={countryOptions}
          categoryLabel={categoryLabel}
          groupBy={groupBy}
          onGroupBy={setGroupBy}
          total={entries.length}
          onClose={() => setFiltersOpen(false)}
        />
      )}

      {entryModal && (
        <VanLogEntryModal
          entry={entryModal.entry}
          onClose={closeEntryModal}
          onSaved={handleEntrySaved}
          onDelete={removeEntry}
          initialCapReached={atFreeTierCap}
          defaultItineraryId={entryModal.tripId}
        />
      )}
    </section>
  );
};

export default VanLog;
