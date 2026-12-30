import { Suspense, useEffect, useState } from "react";
import { NavigationType, useLocation, useNavigate, useNavigationType, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { IoListOutline, IoMapOutline } from "react-icons/io5";

import LoadingButton from "../../components/LoadingButton.jsx";
import ItinerariesSection from "../../components/itineraries/ItinerariesSection.jsx";
import Filters from "../../components/filters/Filters.jsx";
import { useRouteCountries } from "../../hooks/useRouteCountries.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { lazyWithReload } from "../../utils/lazyWithReload.js";
import { returnToState } from "../../utils/returnTo.js";
import { DEFAULT_EXPLORE_FILTERS, exploreSearchParamsFromState, exploreStateFromSearchParams, MAP_VIEW, VIEW_PARAM } from "../../utils/exploreUrlState.js";
import { selectIsAuthenticated } from "../../store/auth/authSelectors.js";

import {
  initExploreItineraries,
  loadMoreExploreItineraries,
  setExplorePagination,
  selectExploreItineraries,
  selectExploreItinerariesError,
  selectExploreItinerariesLoading,
  selectExploreItinerariesLoadingMore,
  selectExplorePage,
  selectExploreTotalItems,
  selectExploreTotalPages,
  formatNumber,
} from "@tobeatraveller/shared";

import SelectMenu from "../../components/form/SelectMenu";
import NothingFound from "../../components/nothingFound/NothingFound";
import LoadError from "../../components/loadError/LoadError";
import ActiveFilters from "./ActiveFilters";
import ExploreTabs from "./ExploreTabs";
import "../../components/segments/Segments.scss";
import "./Explore.scss";

const ExploreMap = lazyWithReload(() => import("./ExploreMap"));

// Marks the address changes this page makes itself. The router can show one a moment after the
// filters have moved on (typing fast), and it must not be taken for a destination chosen elsewhere.
const EXPLORE_ADDRESS_SYNC = "exploreAddressSync";

const Explore = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const isAuthenticated = useSelector(selectIsAuthenticated);
  const itineraries = useSelector(selectExploreItineraries);
  const loading = useSelector(selectExploreItinerariesLoading);
  const loadingMore = useSelector(selectExploreItinerariesLoadingMore);
  const error = useSelector(selectExploreItinerariesError);
  const totalPages = useSelector(selectExploreTotalPages);
  const totalItems = useSelector(selectExploreTotalItems);
  const page = useSelector(selectExplorePage);

  usePageMeta({ title: t("explore.routesTitle"), description: t("explore.routesSubtitle") });

  const SORT_OPTIONS = [
    { value: "featured",  label: t("explore.sortFeatured") },
    { value: "recent",    label: t("explore.sortRecent") },
    { value: "liked",     label: t("explore.sortLiked") },
    { value: "commented", label: t("explore.sortDiscussed") },
    { value: "cheapest",  label: t("explore.sortCheapest") },
  ];

  const [searchParams, setSearchParams] = useSearchParams();
  // Read once: from then on the page is the one that writes the address (below).
  const [initialState] = useState(() => exploreStateFromSearchParams(searchParams));

  const [filters, setFilters] = useState(initialState.filters);
  const [sortBy, setSortBy] = useState(initialState.sortBy);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const countries = useRouteCountries();
  const isMapView = searchParams.get(VIEW_PARAM) === MAP_VIEW;

  // A destination chosen on the map (it goes to /explore?location=...) while already
  // here is the same page, so the filters must follow the address themselves.
  const locationParam = searchParams.get("location") ?? "";
  useEffect(() => {
    if (location.state?.[EXPLORE_ADDRESS_SYNC] || !locationParam || locationParam === (filters.query ?? "")) return;
    setFilters(exploreStateFromSearchParams(searchParams).filters);
    // Each visit to the address counts, not only a different one: the same pin chosen again after
    // clearing the filters is the same address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationParam, location.key]);

  // Back and Forward bring an address as it was: the search goes back with it.
  const isBackOrForward = useNavigationType() === NavigationType.Pop;
  useEffect(() => {
    if (!isBackOrForward) return;
    const addressed = exploreStateFromSearchParams(searchParams);
    const addressOf = (state) => exploreSearchParamsFromState(state, searchParams).toString();
    if (addressOf({ filters, sortBy }) === addressOf(addressed)) return;
    setFilters(addressed.filters);
    setSortBy(addressed.sortBy);
    // Only on arriving at an address: a filter changed later is written to it (below).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  // Filters and sort live in the address too, so going back from a trip finds the list as it was left.
  useEffect(() => {
    const nextSearchParams = exploreSearchParamsFromState({ filters, sortBy }, searchParams);
    if (nextSearchParams.toString() !== searchParams.toString()) {
      setSearchParams(nextSearchParams, { replace: true, state: { [EXPLORE_ADDRESS_SYNC]: true } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, sortBy]);

  useEffect(() => {
    setHasLoadedOnce(false);
    dispatch(initExploreItineraries({ page: 1, ...filters, sortBy })).then(() => setHasLoadedOnce(true));
  }, [dispatch, filters, sortBy]);

  const loadMore = () => {
    const nextPage = page + 1;
    dispatch(setExplorePagination(nextPage));
    dispatch(loadMoreExploreItineraries({ page: nextPage, ...filters, sortBy })).then((loaded) => {
      if (!loaded) toast.error(t("explore.loadMoreError"));
    });
  };

  const handleRetry = () => {
    dispatch(initExploreItineraries({ page: 1, ...filters, sortBy }));
  };

  const removeFilters = (keys) =>
    setFilters((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))));

  const clearAllFilters = () => setFilters(DEFAULT_EXPLORE_FILTERS);

  const showMap = (show) => {
    const nextSearchParams = new URLSearchParams(searchParams);
    if (show) nextSearchParams.set(VIEW_PARAM, MAP_VIEW);
    else nextSearchParams.delete(VIEW_PARAM);
    setSearchParams(nextSearchParams, { state: { [EXPLORE_ADDRESS_SYNC]: true } });
  };

  const hasMore = page < totalPages;
  // The van filter is where Explore opens, not a search someone made: it keeps the empty state for the trips by van.
  const hasActiveFilters =
    filters.query || filters.country || filters.durationMin || filters.durationMax || filters.season || filters.idealFor;

  return (
    <div className={`explore${isMapView ? " explore--map" : ""}`}>
      <div className="explore__content section__container">
        <header className="explore__header">
          <ExploreTabs />
          <div className="explore__heading">
            <div className="explore__heading-text">
              <h1 className="explore__title">{t("explore.routesTitle")}</h1>
              <p className="explore__subtitle">{t("explore.routesSubtitle")}</p>
            </div>
            <div className="segments explore__views" role="group" aria-label={t("explore.viewAs")}>
              <button type="button" className={`segments__option${isMapView ? "" : " segments__option--selected"}`} aria-pressed={!isMapView} onClick={() => showMap(false)}>
                {t("explore.list")}
              </button>
              <button type="button" className={`segments__option${isMapView ? " segments__option--selected" : ""}`} aria-pressed={isMapView} onClick={() => showMap(true)}>
                {t("explore.map")}
              </button>
            </div>
          </div>
        </header>

        <div className="explore__filters">
          <Filters filters={filters} onChange={setFilters} countries={countries} total={totalItems} withPills={!isMapView} />
          <ActiveFilters filters={filters} onRemove={removeFilters} onClearAll={clearAllFilters} withPills={isMapView} />
        </div>

        {isMapView ? (
          <Suspense fallback={<div className="skeleton explore__map-placeholder" />}>
            <ExploreMap filters={filters} sortBy={sortBy} hasActiveFilters={hasActiveFilters} onClearFilters={clearAllFilters} />
          </Suspense>
        ) : (
        <div className="explore__results">
        <div className="explore__results-header">
          <p className="explore__results-count" role="status">
            {!loading && totalItems > 0 && <><strong>{formatNumber(totalItems, i18n.language)}</strong> {t("explore.routeWord", { count: totalItems })}</>}
          </p>
          <SelectMenu variant="compact" ariaLabel={t("explore.sortBy")} options={SORT_OPTIONS} value={sortBy} onChange={setSortBy} className="explore__sort" />
        </div>

        {error ? (
          <LoadError message={t("explore.errorMsg")} onRetry={handleRetry} retryLabel={t("explore.tryAgain")} />
        ) : itineraries.length === 0 && !loading ? (
          <NothingFound
            title={t(hasActiveFilters ? "explore.noResultsTitle" : "explore.noItinerariesYetTitle")}
            text={t(hasActiveFilters ? "explore.noResultsSub" : "explore.noItinerariesYetSub")}
          >
            {hasActiveFilters && (
              <button type="button" className="btn btn--secondary" onClick={clearAllFilters}>{t("search.seeAllRoutes")}</button>
            )}
          </NothingFound>
        ) : (
          <>
            <ItinerariesSection
              itineraries={itineraries}
              isLoading={loading && (itineraries.length === 0 || !hasLoadedOnce)}
            />
            {!isAuthenticated && itineraries.length > 0 && (
              <div className="explore__guest-banner">
                <p className="explore__guest-banner-text">
                  <strong>{t("explore.saveLike")}</strong>
                  <span>{t("explore.createFreeAccount")}</span>
                </p>
                <div className="explore__guest-banner-actions">
                  <button className="btn btn--primary" onClick={() => navigate("/register", { state: returnToState(location) })}>
                    {t("explore.createAccount")}
                  </button>
                  <button className="btn btn--secondary" onClick={() => navigate("/login", { state: returnToState(location) })}>
                    {t("explore.logIn")}
                  </button>
                </div>
              </div>
            )}
            <div className="explore__results-ctas">
              {hasMore && (
                <LoadingButton onClick={loadMore} isLoading={loadingMore}>
                  {t("explore.moreRoutes")}
                </LoadingButton>
              )}
            </div>
          </>
        )}
        </div>
        )}
      </div>

      <button type="button" className={`explore__view-switch${isMapView ? " explore__view-switch--on-map" : ""}`} onClick={() => showMap(!isMapView)}>
        {isMapView ? <IoListOutline aria-hidden="true" /> : <IoMapOutline aria-hidden="true" />}
        {t(isMapView ? "explore.seeList" : "explore.map")}
      </button>
    </div>
  );
};

export default Explore;
