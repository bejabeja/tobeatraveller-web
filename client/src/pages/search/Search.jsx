import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { useIsPhone } from "../../hooks/useScreen";
import { useGoBack } from "../../hooks/useGoBack";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useSearchResults } from "../../hooks/useSearchResults";
import { useTypedValue } from "../../hooks/useTypedValue";
import { exploreDestinationPath, EXPLORE_PATH, EXPLORE_PEOPLE_PATH } from "../../utils/exploreUrlState";
import { clearRecentSearches, getRecentSearches, rememberSearch } from "../../utils/recentSearches";
import { SEARCH_QUERY_PARAM } from "../../utils/searchPath";
import { IoSearchOutline } from "react-icons/io5";
import EmptyState from "../../components/emptyState/EmptyState";
import ItinerariesSection from "../../components/itineraries/ItinerariesSection";
import LoadError from "../../components/loadError/LoadError";
import NothingFound from "../../components/nothingFound/NothingFound";
import SearchInput from "../../components/searchInput/SearchInput";
import SectionHeader from "../../components/sectionHeader/SectionHeader";
import UsersSection from "../../components/users/UsersSection";
import RouteRow from "../explore/RouteRow";
import PlaceRow from "./PlaceRow";
import "./Search.scss";

const TABS = { ALL: "all", ROUTES: "routes", PEOPLE: "people", PLACES: "places" };
const TAB_PARAM = "type";
// In "All", a few of each: the rest is in its own tab.
const FIRST_RESULTS = 3;

const Search = () => {
  const { t, i18n } = useTranslation();
  const isPhone = useIsPhone();
  const goBack = useGoBack("/");
  const [searchParams, setSearchParams] = useSearchParams();
  const [recentSearches, setRecentSearches] = useState(getRecentSearches);

  const query = searchParams.get(SEARCH_QUERY_PARAM) ?? "";
  const tab = Object.values(TABS).find((value) => value === searchParams.get(TAB_PARAM)) ?? TABS.ALL;
  const { routes, totalRoutes, people, places, isSearch, loading, failed, retry } = useSearchResults(query, i18n.language);

  usePageMeta({ title: t("globalSearch.trigger") });

  // In the address, so coming back from a result finds the search as it was; replaced, so "Cancel"
  // leaves the search instead of undoing it letter by letter.
  const setParam = useCallback((param, value) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(param, value);
      else next.delete(param);
      return next;
    }, { replace: true });
  }, [setSearchParams]);
  const searchFor = useCallback((text) => setParam(SEARCH_QUERY_PARAM, text), [setParam]);
  const showTab = (next) => setParam(TAB_PARAM, next === TABS.ALL ? "" : next);
  const [typed, setTyped] = useTypedValue(query, searchFor);

  // Remembered once it led somewhere, not at every pause while typing.
  const remember = () => { if (isSearch) rememberSearch(query); };
  const forgetSearches = () => {
    clearRecentSearches();
    setRecentSearches([]);
  };

  const isShown = (kind) => !isSearch || tab === TABS.ALL || tab === kind;
  const few = (results, kind) => (isSearch && tab === kind ? results : results.slice(0, FIRST_RESULTS));
  const seeAll = (results, kind) => isSearch && tab === TABS.ALL && results.length > FIRST_RESULTS && (
    <button type="button" className="section-header__link" onClick={() => showTab(kind)}>{t("search.seeMore")}</button>
  );

  const shownRoutes = isShown(TABS.ROUTES) ? few(routes, TABS.ROUTES) : [];
  const shownPeople = isShown(TABS.PEOPLE) ? few(people, TABS.PEOPLE) : [];
  const shownPlaces = isShown(TABS.PLACES) ? few(places, TABS.PLACES) : [];
  const isEmpty = !shownRoutes.length && !shownPeople.length && !shownPlaces.length;

  const recent = recentSearches.length > 0 && (
    <section aria-labelledby="search-recent">
      <SectionHeader title={t("search.recent")} titleId="search-recent">
        <button type="button" className="section-header__link" onClick={forgetSearches}>{t("search.clearRecent")}</button>
      </SectionHeader>
      <div className="search-page__recent" data-private>
        {recentSearches.map((text) => (
          <button key={text} type="button" className="btn btn--secondary btn--sm" onClick={() => searchFor(text)}>{text}</button>
        ))}
      </div>
    </section>
  );

  return (
    <div className="search-page section__container">
      <h1 className="search-page__title">{t("globalSearch.trigger")}</h1>
      <form className="search-page__form" role="search" onSubmit={(event) => { event.preventDefault(); searchFor(typed); rememberSearch(typed); }}>
        <SearchInput name="q" value={typed} onChange={setTyped} placeholder={t("search.whatFor")} label={t("globalSearch.placeholder")} autoFocus />
        <button type="button" className="btn btn--ghost search-page__cancel" onClick={goBack}>{t("common.cancel")}</button>
      </form>

      {isSearch && (
        <div className="search-page__tabs" role="group" aria-label={t("search.show")}>
          {Object.values(TABS).map((value) => (
            <button key={value} type="button" className={`search-page__tab${tab === value ? " search-page__tab--on" : ""}`} aria-pressed={tab === value} onClick={() => showTab(value)}>
              {t(`search.tab.${value}`)}
            </button>
          ))}
        </div>
      )}

      {!isSearch && recent}

      {loading && <p className="search-page__loading" role="status">{t("common.loading")}</p>}

      {!loading && failed && (
        <LoadError message={t(isSearch ? "globalSearch.searchFailed" : "globalSearch.suggestionsFailed")} onRetry={retry} />
      )}

      {!loading && !failed && isSearch && isEmpty && (
        tab === TABS.PEOPLE ? (
          <EmptyState role="status" Icon={IoSearchOutline} title={t("globalSearch.noResults", { query: query.trim() })}>
            <Link to={EXPLORE_PEOPLE_PATH} className="btn btn--secondary">{t("search.seeAllPeople")}</Link>
          </EmptyState>
        ) : (
          <NothingFound title={t("search.noRoutesFor", { query: query.trim() })} text={t("search.noRoutesHint")}>
            <Link to={EXPLORE_PATH} className="btn btn--secondary">{t("search.seeAllRoutes")}</Link>
          </NothingFound>
        )
      )}

      {!loading && !failed && (
        <div className={`search-page__results${isSearch && tab === TABS.ALL && shownRoutes.length > 0 ? " search-page__results--aside" : ""}`} onClickCapture={(event) => { if (event.target.closest("a")) remember(); }}>
          {shownRoutes.length > 0 && (
            <section aria-labelledby="search-routes">
              <SectionHeader title={t(isSearch ? "search.tab.routes" : "globalSearch.featuredTrips")} titleId="search-routes">
                {seeAll(routes, TABS.ROUTES)}
              </SectionHeader>
              {isPhone ? (
                <ul className="search-page__rows">
                  {shownRoutes.map((route) => <RouteRow key={route.id} route={route} highlight={isSearch ? query : ""} />)}
                </ul>
              ) : <ItinerariesSection itineraries={shownRoutes} />}
              {tab === TABS.ROUTES && isSearch && totalRoutes > shownRoutes.length && (
                <Link to={exploreDestinationPath(query.trim())} className="btn btn--secondary search-page__more">
                  {t("explore.seeRoutes", { count: totalRoutes })}
                </Link>
              )}
            </section>
          )}

          {shownPlaces.length > 0 && (
            <section aria-labelledby="search-places">
              <SectionHeader title={t("search.tab.places")} titleId="search-places">{seeAll(places, TABS.PLACES)}</SectionHeader>
              <ul className="search-page__places">
                {shownPlaces.map((place) => <PlaceRow key={place.name} place={place} query={query} />)}
              </ul>
            </section>
          )}

          {shownPeople.length > 0 && (
            <section aria-labelledby="search-people">
              <SectionHeader title={t(isSearch ? "search.tab.people" : "globalSearch.suggestedPeople")} titleId="search-people">
                {seeAll(people, TABS.PEOPLE)}
              </SectionHeader>
              <UsersSection users={shownPeople} compact />
            </section>
          )}

          {isSearch && !isEmpty && recent}
        </div>
      )}
    </div>
  );
};

export default Search;
