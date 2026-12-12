import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  IoCloseOutline, IoDownloadOutline, IoEllipsisVertical, IoFlashOutline, IoFunnelOutline,
  IoMapOutline, IoReceiptOutline, IoSearchOutline, IoWalletOutline,
} from "react-icons/io5";
import {
  formatAmount, formatBudgetAmount, formatCalendarDay, formatNumber, getTripBudgetProgress, getVanLogCombinedTotal, getVanLogDateRangePresets,
  getVanLogMainCurrency,
  groupVanLogEntriesByMonth, groupVanLogEntriesByTrip, isPremiumRequiredError, localCalendarDay, normalizeSearchText, vanLogCategories, vanLogCategoryEmoji,
  locationLine, refreshUnreadCountSoon, applyPendingChanges, CHANGE_KINDS, COLLECTIONS, filterVanLogEntries,
  isNetworkError, sortByEntryDateDesc, withLinkedTrip, getVanLogStatsFromEntries,
} from "@tobeatraveller/shared";
import FeatureLoadState from "../../components/featureLoadState/FeatureLoadState";
import SelectMenu from "../../components/form/SelectMenu";
import { selectMyItineraries } from "../../store/user/userInfoSelectors";
import { selectAuthUser } from "../../store/auth/authSelectors";
import { runOrQueue } from "../../offline/outbox";
import { useOutbox, useRefetchAfterSync } from "../../offline/useOutbox";
import PendingChangesNotice from "../../components/pendingChanges/PendingChangesNotice";
import { cacheGet, cacheSet, vanLogEntriesCacheKey } from "../../utils/offlineCache";
import { getVanLogEntries, getVanLogStats } from "../../services/vanLogs";
import VanLogEntryModal from "./VanLogEntryModal";
import VanLogEntryNotes from "./VanLogEntryNotes";
import VanLogStatsView from "./VanLogStatsView";
import ToolHeader from "../../components/toolPage/ToolHeader";
import ToolEmptyState from "../../components/toolPage/ToolEmptyState";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useExchangeRates } from "../../hooks/useExchangeRates";
import { useUndoableDelete } from "../../hooks/useUndoableDelete";
import "./VanLog.scss";

const EMPTY_FILTERS = { category: "", country: "", currency: "", dateFrom: "", dateTo: "", itineraryId: "" };

// "Today" is a period too short for statistics.
const STATS_PERIOD_PRESET_KEYS = ["last7", "last30", "thisMonth"];
const SHORT_DAY = { month: "short", day: "numeric" };
const SKELETON_ENTRIES = 4;

const escapeCsvField = (value) => {
  const str = value == null ? "" : String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

const buildVanLogCsv = (entriesToExport, t, categoryLabel) => {
  const headers = [
    t("vanLog.dateLabel"), t("vanLog.categoryLabel"), t("vanLog.titleLabel"), t("vanLog.amountLabel"),
    t("vanLog.currencyLabel"), t("vanLog.pricePerLiterLabel"), t("vanLog.locationLabel"),
    t("vanLog.countryLabel"), t("vanLog.notesLabel"), t("vanLog.tripLabel"),
  ];
  const rows = entriesToExport.map((entry) => [
    entry.entryDate ?? "",
    categoryLabel(entry.category),
    entry.title ?? "",
    entry.amount ?? "",
    entry.currency ?? "",
    entry.pricePerLiter ?? "",
    entry.location?.name ?? "",
    entry.location?.country ?? "",
    entry.notes ?? "",
    entry.itinerary?.title ?? "",
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCsvField).join(",")).join("\n");
};

const VanLog = () => {
  const { t, i18n } = useTranslation();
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
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("entries");
  const [groupBy, setGroupBy] = useState("month");
  const [openMenuId, setOpenMenuId] = useState(null);
  const [expandedEntryId, setExpandedEntryId] = useState(null);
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
  const menuRef = useRef(null);
  const filtersRef = useRef(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpenMenuId(null);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [openMenuId]);

  useEffect(() => {
    if (!filtersOpen) return;
    const onClickOutside = (e) => {
      // A menu inside the panel draws its list on the page body, outside it.
      if (e.target.closest?.("[data-select-menu-list]")) return;
      if (filtersRef.current && !filtersRef.current.contains(e.target)) setFiltersOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [filtersOpen]);

  // Guards against out-of-order responses: rapidly changing filters (or a
  // save/delete racing an in-flight filter fetch) can make an older request
  // resolve after a newer one, silently reverting the charts to stale data.
  const requestIdRef = useRef(0);

  const loadStats = (requestId) => {
    getVanLogStats(filters)
      .then((res) => { if (requestId === requestIdRef.current) setStats(res); })
      .catch((err) => {
        // Without a connection the list below already says it shows what was kept.
        if (requestId === requestIdRef.current && !isNetworkError(err)) toast.error(t("vanLog.statsLoadError"));
      });
  };

  const loadEntries = (requestId) => {
    setLoading(true);
    getVanLogEntries(filters)
      .then((res) => {
        if (requestId !== requestIdRef.current) return;
        setServerEntries(res.filter((entry) => !isPendingDelete(entry.id)));
        setError(null);
        setShowingCached(false);
        if (!hasActiveFilters) cacheSet(cacheKey, res);
      })
      .catch((err) => {
        if (requestId !== requestIdRef.current) return;
        const cached = isNetworkError(err) ? cacheGet(cacheKey) : null;
        if (cached) {
          setServerEntries(cached.filter((entry) => !isPendingDelete(entry.id)));
          setError(null);
          setShowingCached(true);
          return;
        }
        setError(isPremiumRequiredError(err) ? "premium" : "error");
      })
      .finally(() => { if (requestId === requestIdRef.current) setLoading(false); });
  };

  const refresh = () => {
    const requestId = ++requestIdRef.current;
    loadStats(requestId);
    loadEntries(requestId);
  };
  // A delete ends up to UNDO_DELETE_WINDOW_MS later, maybe with other filters chosen meanwhile:
  // it asks again with the filters on screen then, not the ones of when it was deleted.
  const latestRefresh = useRef(refresh);
  latestRefresh.current = refresh;

  useEffect(() => { refresh(); }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps -- asked again only when the filters change
  useRefetchAfterSync(refresh);

  const toggleExpanded = (entryId) => setExpandedEntryId((prev) => (prev === entryId ? null : entryId));
  // The row itself toggles too, but not when the press was on the menu, the
  // receipt or the trip link.
  const handleEntryRowClick = (event, entry) => {
    if (entry.notes && !event.target.closest("a, button")) toggleExpanded(entry.id);
  };

  const openEdit = (entry) => setEntryModal({ entry, tripId: "" });
  const openQuickAdd = (tripId = "") => setEntryModal({ entry: null, tripId });
  const closeEntryModal = () => setEntryModal(null);

  // The Home of someone in a van sends them straight to adding an expense. Asked for
  // once: the request is dropped from the history so going back does not reopen it.
  useEffect(() => {
    if (!location.state?.quickAdd) return;
    setEntryModal({ entry: null, tripId: "" });
    navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);
  const handleEntrySaved = () => {
    dispatch(refreshUnreadCountSoon());
    closeEntryModal();
    refresh();
  };

  // The totals come from the server: asked again once the expense is really gone, or back.
  const removeEntry = (entry) => {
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

  const dateRangePresets = getVanLogDateRangePresets();
  const applyDateRangePreset = (preset) => setFilters((prev) => ({ ...prev, dateFrom: preset.dateFrom, dateTo: preset.dateTo }));
  const activePresetKey = dateRangePresets.find(
    (preset) => preset.dateFrom === filters.dateFrom && preset.dateTo === filters.dateTo
  )?.key ?? null;

  const statsPeriodPresets = dateRangePresets.filter((preset) => STATS_PERIOD_PRESET_KEYS.includes(preset.key));

  const handleExportCsv = () => {
    const csv = "﻿" + buildVanLogCsv(searchedEntries, t, categoryLabel);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `van-log-${localCalendarDay()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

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
      <section className="section__container">
        <FeatureLoadState status={error} feature="vanLog" onRetry={refresh} />
      </section>
    );
  }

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
  // On the Stats tab the total is one of its own figures, so it is not shown twice.
  const showSummaryTotal = activeTab === "entries" && totalsByCurrency.length > 0;
  // Client-side only: entries aren't paginated, so everything matching the
  // structured filters is already in `entries` and free-text search just
  // narrows that in place, no extra request needed.
  const searchQuery = normalizeSearchText(search.trim());
  const searchedEntries = searchQuery
    ? entries.filter((entry) => {
        const haystack = normalizeSearchText(
          [entry.title, entry.notes, entry.location?.name, entry.location?.country].filter(Boolean).join(" ")
        );
        return haystack.includes(searchQuery);
      })
    : entries;
  const hasEntriesWithTrip = searchedEntries.some((entry) => entry.itinerary);
  const isGroupedByTrip = groupBy === "trip" && hasEntriesWithTrip;
  const groupedEntries = isGroupedByTrip
    ? groupVanLogEntriesByTrip(searchedEntries).map((group) => ({ ...group, label: group.title ?? t("vanLog.noTripGroup") }))
    : groupVanLogEntriesByMonth(searchedEntries, language);

  // Chips summarize the active filters next to the toggle so the "you're
  // filtered" state stays visible without keeping every field expanded.
  // Currency is included here (unlike hasActiveFilters above) since seeing a
  // non-default currency is exactly the kind of state a chip should surface.
  const filterChips = [];
  if (filters.category) {
    filterChips.push({
      key: "category",
      label: `${vanLogCategoryEmoji[filters.category] ?? "📍"} ${categoryLabel(filters.category)}`,
      onRemove: () => updateFilter("category", ""),
    });
  }
  if (filters.country) {
    filterChips.push({ key: "country", label: filters.country, onRemove: () => updateFilter("country", "") });
  }
  if (filters.itineraryId) {
    filterChips.push({
      key: "trip",
      label: tripOptions.find((trip) => trip.id === filters.itineraryId)?.title
        ?? (myItineraries ?? []).find((trip) => trip.id === filters.itineraryId)?.title
        ?? filters.itineraryId,
      onRemove: () => updateFilter("itineraryId", ""),
    });
  }
  if (filters.currency) {
    filterChips.push({ key: "currency", label: filters.currency, onRemove: () => updateFilter("currency", "") });
  }
  if (filters.dateFrom && filters.dateTo) {
    filterChips.push({
      key: "dateRange",
      label: t("vanLog.dateRangeChip", { from: formatCalendarDay(filters.dateFrom, language, SHORT_DAY), to: formatCalendarDay(filters.dateTo, language, SHORT_DAY) }),
      onRemove: () => setFilters((prev) => ({ ...prev, dateFrom: "", dateTo: "" })),
    });
  } else if (filters.dateFrom) {
    filterChips.push({
      key: "dateFrom",
      label: t("vanLog.dateFromChip", { date: formatCalendarDay(filters.dateFrom, language, SHORT_DAY) }),
      onRemove: () => updateFilter("dateFrom", ""),
    });
  } else if (filters.dateTo) {
    filterChips.push({
      key: "dateTo",
      label: t("vanLog.dateToChip", { date: formatCalendarDay(filters.dateTo, language, SHORT_DAY) }),
      onRemove: () => updateFilter("dateTo", ""),
    });
  }

  return (
    <section className="van-log section__container">
      <ToolHeader
        title={t("vanLog.title")}
        description={t("vanLog.purpose")}
        usage={freeTierUsage}
        usageLabel={freeTierUsage && t("vanLog.freeTierUsage", { used: freeTierUsage.used, limit: freeTierUsage.limit })}
        actionLabel={t("vanLog.quickAdd")}
        ActionIcon={IoFlashOutline}
        onAction={() => openQuickAdd()}
      />

      {showingCached && <p className="van-log__cached" role="status">{t("common.showingCachedData")}</p>}
      <PendingChangesNotice />

      {stats && (showSummaryTotal || tripBudgetProgress) && (
        <div className="van-log__summary">
          {showSummaryTotal && (
            <div className="van-log__summary-total">
              <span className="van-log__summary-label">{t("vanLog.totalSpent")}</span>
              <div className="van-log__summary-value">
                {totalsByCurrency.map((ct) => (
                  <strong key={ct.currency}>{formatAmount(ct.total, ct.currency, language)}</strong>
                ))}
              </div>
              {combinedTotal && (
                <span
                  className="van-log__summary-combined"
                  title={t("vanLog.combinedTotalNote", { date: formatCalendarDay(combinedTotal.date, language) })}
                >
                  {t("vanLog.combinedTotal", { currency: combinedTotal.currency })} ≈ {formatAmount(combinedTotal.total, combinedTotal.currency, language)}
                </span>
              )}
            </div>
          )}

          {tripBudgetProgress && (
            <div className="van-log__budget-progress">
              <div className="van-log__budget-progress-header">
                <span className="van-log__budget-progress-label">
                  {t("vanLog.tripBudgetLabel")}
                  <strong className="van-log__budget-progress-trip">{activeTripFilter.title}</strong>
                </span>
                <span className="van-log__budget-progress-value">
                  {t("vanLog.budgetProgressValue", {
                    spent: `${tripBudgetProgress.estimated ? "≈ " : ""}${formatAmount(tripBudgetProgress.spent, tripBudgetProgress.currency, language)}`,
                    budget: formatBudgetAmount(tripBudgetProgress.budget, tripBudgetProgress.currency, language),
                  })}
                </span>
              </div>
              <div className="van-log__budget-progress-track">
                <div
                  className={`van-log__budget-progress-fill${tripBudgetProgress.isOver ? " van-log__budget-progress-fill--over" : ""}`}
                  style={{ width: `${tripBudgetProgress.fillPercent}%` }}
                />
              </div>
              <span className={`van-log__budget-progress-note${tripBudgetProgress.isOver ? " van-log__budget-progress-note--over" : ""}`}>
                {tripBudgetProgress.isOver
                  ? t("vanLog.budgetOverBy", { amount: formatAmount(tripBudgetProgress.overBy, tripBudgetProgress.currency, language) })
                  : t("vanLog.budgetRemaining", { amount: formatAmount(tripBudgetProgress.remaining, tripBudgetProgress.currency, language) })}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="van-log__tabs">
        <button
          type="button"
          className={`van-log__tab${activeTab === "entries" ? " van-log__tab--active" : ""}`}
          onClick={() => setActiveTab("entries")}
        >
          {t("vanLog.entriesTab")}
        </button>
        <button
          type="button"
          className={`van-log__tab${activeTab === "stats" ? " van-log__tab--active" : ""}`}
          onClick={() => setActiveTab("stats")}
        >
          {t("vanLog.statsTab")}
        </button>
      </div>

      <div className="van-log__filter-bar">
        {activeTab === "entries" && (
          <div className="van-log__search">
            <IoSearchOutline className="van-log__search-icon" />
            <input
              type="text"
              className="van-log__search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("vanLog.searchPlaceholder")}
              aria-label={t("vanLog.searchPlaceholder")}
            />
            {search && (
              <button type="button" className="van-log__search-clear" onClick={() => setSearch("")} aria-label={t("common.close")}>
                <IoCloseOutline />
              </button>
            )}
          </div>
        )}

        {tripOptions.length > 0 && (
          <SelectMenu
            variant="pill"
            className="van-log__trip-menu"
            ariaLabel={t("vanLog.tripLabel")}
            options={[{ value: "", label: t("vanLog.allTrips") }, ...tripOptions.map((trip) => ({ value: trip.id, label: trip.title }))]}
            value={filters.itineraryId}
            onChange={(value) => updateFilter("itineraryId", value)}
          />
        )}

        <div className="van-log__filter-toggle-wrap" ref={filtersRef}>
          <button
            type="button"
            className={`van-log__filter-toggle${hasActiveFilters ? " van-log__filter-toggle--active" : ""}`}
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
          >
            <IoFunnelOutline /> {t("vanLog.filters")}
            {filterChips.length > 0 && <span className="van-log__filter-count">{filterChips.length}</span>}
          </button>

          {filtersOpen && (
            <div className="van-log__filter-panel">
              <div className="van-log__filter-presets">
                {dateRangePresets.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    className={`van-log__filter-preset${activePresetKey === preset.key ? " van-log__filter-preset--active" : ""}`}
                    onClick={() => applyDateRangePreset(preset)}
                  >
                    {t(preset.labelKey)}
                  </button>
                ))}
              </div>

              <span className="van-log__filter-field-label">{t("vanLog.customRange")}</span>
              <div className="van-log__filter-panel-row">
                <label className="van-log__filter-field">
                  <span className="van-log__filter-field-label">{t("vanLog.dateFromLabel")}</span>
                  <input
                    type="date"
                    className="van-log__filter-date"
                    value={filters.dateFrom}
                    onChange={(e) => updateFilter("dateFrom", e.target.value)}
                  />
                </label>
                <label className="van-log__filter-field">
                  <span className="van-log__filter-field-label">{t("vanLog.dateToLabel")}</span>
                  <input
                    type="date"
                    className="van-log__filter-date"
                    value={filters.dateTo}
                    onChange={(e) => updateFilter("dateTo", e.target.value)}
                  />
                </label>
              </div>

              <div className="van-log__filter-divider" />

              <div className="van-log__filter-field">
                <span className="van-log__filter-field-label">{t("vanLog.categoryLabel")}</span>
                <SelectMenu
                  ariaLabel={t("vanLog.categoryLabel")}
                  options={[
                    { value: "", label: t("vanLog.allCategories") },
                    ...vanLogCategories.map(({ value, label }) => ({
                      value,
                      label: `${vanLogCategoryEmoji[value] ?? "📍"} ${t(`vanLog.category.${value}`, label)}`,
                    })),
                  ]}
                  value={filters.category}
                  onChange={(value) => updateFilter("category", value)}
                />
              </div>

              <div className="van-log__filter-panel-row">
                <div className="van-log__filter-field">
                  <span className="van-log__filter-field-label">{t("vanLog.currencyLabel")}</span>
                  <SelectMenu
                    ariaLabel={t("vanLog.currencyLabel")}
                    options={[{ value: "", label: t("vanLog.allCurrencies") }, ...currencyOptions.map((currency) => ({ value: currency, label: currency }))]}
                    value={filters.currency}
                    onChange={(value) => updateFilter("currency", value)}
                  />
                </div>

                <div className="van-log__filter-field">
                  <span className="van-log__filter-field-label">{t("vanLog.countryLabel")}</span>
                  <SelectMenu
                    ariaLabel={t("vanLog.countryLabel")}
                    options={[{ value: "", label: t("vanLog.allCountries") }, ...countryOptions.map((country) => ({ value: country, label: country }))]}
                    value={filters.country}
                    onChange={(value) => updateFilter("country", value)}
                  />
                </div>
              </div>

              {hasActiveFilters && (
                <button type="button" className="van-log__filter-clear" onClick={clearFilters}>
                  {t("common.reset")}
                </button>
              )}
            </div>
          )}
        </div>

        {filterChips.map((chip) => (
          <span key={chip.key} className="van-log__filter-chip">
            {chip.label}
            <button type="button" onClick={chip.onRemove} aria-label={t("vanLog.removeFilter")}>✕</button>
          </span>
        ))}
        <div className="van-log__toolbar-end">
          {activeTab === "entries" && !loading && hasEntriesWithTrip && (
            <div className="van-log__group-toggle" role="group" aria-label={t("vanLog.groupByLabel")}>
              {[["month", t("vanLog.groupByMonth")], ["trip", t("vanLog.byTrip")]].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`van-log__group-toggle-btn${(isGroupedByTrip ? "trip" : "month") === value ? " van-log__group-toggle-btn--active" : ""}`}
                  aria-pressed={(isGroupedByTrip ? "trip" : "month") === value}
                  onClick={() => setGroupBy(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {activeTab === "entries" && searchedEntries.length > 0 && (
            <button
              type="button"
              className="van-log__export-btn"
              onClick={handleExportCsv}
              aria-label={t("vanLog.exportCsv")}
              title={t("vanLog.exportCsv")}
            >
              <IoDownloadOutline />
            </button>
          )}
        </div>
      </div>

      {activeTab === "entries" && (
        <>
          {loading ? (
            <div className="van-log__list" role="status" aria-busy="true" aria-label={t("common.loading")}>
              <div className="van-log__group">
                <div className="van-log__group-header">
                  <span className="skeleton skeleton--text van-log__group-label-skeleton" />
                </div>
                <div className="van-log__group-rows">
                  {Array.from({ length: SKELETON_ENTRIES }, (_, i) => (
                    <div key={i} className="van-log__entry">
                      <span className="skeleton van-log__entry-icon-skeleton" />
                      <div className="van-log__entry-body">
                        <div className="skeleton skeleton--text shorter" />
                        <div className="skeleton skeleton--text short" />
                      </div>
                      <span className="skeleton skeleton--text van-log__entry-amount-skeleton" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : entries.length === 0 && hasActiveFilters ? (
            <div className="van-log__empty">
              <p>{t("vanLog.noEntriesFiltered")}</p>
              {filters.itineraryId && !atFreeTierCap && (
                <button type="button" className="btn btn--primary van-log__empty-action" onClick={() => openQuickAdd(filters.itineraryId)}>
                  <IoFlashOutline aria-hidden="true" /> {t("vanLog.addToThisTrip")}
                </button>
              )}
            </div>
          ) : entries.length === 0 ? (
            <ToolEmptyState Icon={IoWalletOutline} text={t("vanLog.noEntries")} actionLabel={t("vanLog.quickAdd")} onAction={() => openQuickAdd()} />
          ) : searchedEntries.length === 0 ? (
            <div className="van-log__empty">
              <p>{t("vanLog.noSearchResults", { query: search.trim() })}</p>
            </div>
          ) : (
            <div className="van-log__list">
              {groupedEntries.map((group) => (
                <div key={group.key} className="van-log__group">
                  <div className="van-log__group-header">
                    <span className="van-log__group-label">{group.label}</span>
                    {group.total != null && (
                      <span className="van-log__group-total">
                        {formatAmount(group.total, group.currency, language)}
                      </span>
                    )}
                  </div>
                  <div className="van-log__group-rows">
                    {group.entries.map((entry) => {
                      const priceLine = entry.category === "fuel" && entry.pricePerLiter != null
                        ? `${formatNumber(entry.pricePerLiter, language, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} ${entry.currency || ""}/L`
                        : null;
                      const entryLocation = locationLine(entry.location);
                      const detailParts = [
                        entry.title ? categoryLabel(entry.category) : null,
                        entry.entryDate ? formatCalendarDay(entry.entryDate, language, SHORT_DAY) : null,
                        entryLocation,
                        priceLine,
                      ].filter(Boolean);
                      return (
                        <div
                          key={entry.id}
                          className={`van-log__entry${openMenuId === entry.id ? " van-log__entry--menu-open" : ""}${entry.notes ? " van-log__entry--expandable" : ""}`}
                          onClick={(event) => handleEntryRowClick(event, entry)}
                        >
                          <span className="van-log__entry-icon" aria-hidden="true">
                            {vanLogCategoryEmoji[entry.category] ?? "📍"}
                          </span>
                          <div className="van-log__entry-body">
                            <p className="van-log__entry-title">{entry.title || categoryLabel(entry.category)}</p>
                            {entry._pending && (
                              <span className={`van-log__entry-pending${entry._syncFailed ? " van-log__entry-pending--failed" : ""}`}>
                                {t(entry._syncFailed ? "offline.notSynced" : "offline.pendingSync")}
                              </span>
                            )}
                            <p className="van-log__entry-details">{detailParts.join(" · ")}</p>
                            {entry.notes && (
                              <VanLogEntryNotes
                                notes={entry.notes}
                                expanded={expandedEntryId === entry.id}
                                onToggle={() => toggleExpanded(entry.id)}
                              />
                            )}
                            {entry.itinerary && !isGroupedByTrip && (
                              <Link to={`/itinerary/${entry.itinerary.id}`} className="van-log__entry-trip">
                                <IoMapOutline aria-hidden="true" /> <span>{entry.itinerary.title}</span>
                              </Link>
                            )}
                          </div>
                          {entry.amount != null && (
                            <strong className="van-log__entry-amount">
                              {formatAmount(entry.amount, entry.currency, language)}
                            </strong>
                          )}
                          <div className="van-log__entry-actions">
                            {entry.receiptPhotoUrl && (
                              <a
                                href={entry.receiptPhotoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="van-log__entry-receipt"
                                aria-label={t("vanLog.viewReceipt")}
                                title={t("vanLog.viewReceipt")}
                              >
                                <IoReceiptOutline aria-hidden="true" />
                              </a>
                            )}
                            <div className="van-log__entry-menu" ref={openMenuId === entry.id ? menuRef : null}>
                              <button
                                type="button"
                                className="van-log__entry-menu-btn"
                                onClick={() => setOpenMenuId((prev) => (prev === entry.id ? null : entry.id))}
                                aria-label={t("common.moreOptions")}
                              >
                                <IoEllipsisVertical />
                              </button>
                              {openMenuId === entry.id && (
                                <div className="van-log__entry-menu-dropdown">
                                  <button type="button" onClick={() => { setOpenMenuId(null); openEdit(entry); }}>
                                    {t("common.edit")}
                                  </button>
                                  <button
                                    type="button"
                                    className="van-log__entry-menu-danger"
                                    onClick={() => { setOpenMenuId(null); removeEntry(entry); }}
                                  >
                                    {t("common.delete")}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === "stats" && (
        <>
          <div className="van-log__period">
            <button
              type="button"
              className={`van-log__filter-preset${!filters.dateFrom && !filters.dateTo ? " van-log__filter-preset--active" : ""}`}
              onClick={() => setFilters((prev) => ({ ...prev, dateFrom: "", dateTo: "" }))}
            >
              {t("vanLog.statsPeriodAll")}
            </button>
            {statsPeriodPresets.map((preset) => (
              <button
                key={preset.key}
                type="button"
                className={`van-log__filter-preset${activePresetKey === preset.key ? " van-log__filter-preset--active" : ""}`}
                onClick={() => applyDateRangePreset(preset)}
              >
                {t(preset.labelKey)}
              </button>
            ))}
          </div>
          {loading && entries.length === 0 ? (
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
          )}
        </>
      )}

      {entryModal && (
        <VanLogEntryModal
          entry={entryModal.entry}
          onClose={closeEntryModal}
          onSaved={handleEntrySaved}
          initialCapReached={atFreeTierCap}
          defaultItineraryId={entryModal.tripId}
        />
      )}
    </section>
  );
};

export default VanLog;
