import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LoadingButton from "../../components/LoadingButton.jsx";
import SearchInput from "../../components/searchInput/SearchInput.jsx";
import UsersSection from "../../components/users/UsersSection.jsx";
import useDebouncedEffect from "../../hooks/useDebounced.js";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { returnToState } from "../../utils/returnTo.js";
import { selectAuthUser, selectIsAuthenticated } from "../../store/auth/authSelectors.js";
import {
  initAllUsers, loadMoreUsers,
  selectAllUsers,
  selectAllUsersCurrentPage,
  selectAllUsersError,
  selectAllUsersLoading,
  selectAllUsersLoadingMore,
  selectAllUsersTotalPages,
} from "@tobeatraveller/shared";
import LoadError from "../../components/loadError/LoadError.jsx";
import ExploreTabs from "./ExploreTabs.jsx";
import "./ExplorePeople.scss";

const ExplorePeople = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const isAuthenticated = useSelector(selectIsAuthenticated);
  const authUser = useSelector(selectAuthUser);
  const allUsers = useSelector(selectAllUsers);
  const loading = useSelector(selectAllUsersLoading);
  const loadingMore = useSelector(selectAllUsersLoadingMore);
  const error = useSelector(selectAllUsersError);
  const currentPage = useSelector(selectAllUsersCurrentPage);
  const totalPages = useSelector(selectAllUsersTotalPages);

  const users = allUsers?.filter((user) => user.id !== authUser?.id);

  usePageMeta({ title: t("explore.peopleTab"), description: t("community.subtitle") });

  // Fixed sort, no user-facing control: browsing travellers is social
  // discovery, not a sortable directory (Instagram/LinkedIn's people
  // discovery doesn't expose a sort toggle either). "Most trips" first is
  // the closest proxy to relevance without a real recommendation engine.
  const SORT_BY = "itineraries";
  const [searchName, setSearchName] = useState("");
  const loadMoreRef = useRef(null);
  const hasMore = currentPage < totalPages;

  const handleLoadMore = () => {
    if (hasMore) {
      dispatch(loadMoreUsers(currentPage + 1, searchName, SORT_BY)).then(() => {
        loadMoreRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };


  useDebouncedEffect(
    () => {
      if (isAuthenticated) {
        dispatch(initAllUsers({ searchName, sortBy: SORT_BY, page: 1 }));
      }
    },
    [searchName],
    400
  );

  useEffect(() => {
    if (!isAuthenticated) {
      dispatch(initAllUsers({ page: 1, sortBy: "itineraries" }));
    }
  }, [isAuthenticated, dispatch]);

  if (!isAuthenticated) {
    return (
      <div className="people">
        <div className="people__tabs section__container">
          <ExploreTabs />
        </div>
        <div className="people__guest-preview section__container">
          <UsersSection users={users} isLoading={loading} />
          <div className="people__guest-blur" />
        </div>
        <div className="people__guest-cta">
          <h1>{t("community.joinCommunity")}</h1>
          <p>{t("community.joinCommunityDesc")}</p>
          <div className="people__guest-cta-buttons">
            <button className="btn btn--primary" onClick={() => navigate("/register", { state: returnToState(location) })}>
              {t("community.createAccount")}
            </button>
            <button className="btn btn--secondary" onClick={() => navigate("/login", { state: returnToState(location) })}>
              {t("community.logIn")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="people">
      <div className="people__content section__container">
        <header className="people__header">
          <ExploreTabs />
          <h1 className="people__title">{t("explore.peopleTab")}</h1>
          <p className="people__subtitle">{t("community.subtitle")}</p>
        </header>
        <div className="people__search">
          <SearchInput
            name="searchName"
            value={searchName}
            onChange={setSearchName}
            placeholder={t("community.searchPlaceholder")}
            label={t("community.search")}
          />
        </div>

        {error ? (
          <LoadError
            message={t("community.errorMsg")}
            onRetry={() => dispatch(initAllUsers({ searchName, sortBy: SORT_BY, page: 1 }))}
          />
        ) : (
        <div className="people__results">
          {!users?.length && !loading && (
            <div className="people__no-results">
              {/* The search box already says what was searched and clears it:
                  what's left to offer is inviting whoever isn't here yet. */}
              {searchName ? (
                <>
                  <p className="people__no-results-title">{t("community.noTravelersFor", { query: searchName })}</p>
                  <p className="people__no-results-text">{t("community.noTravelersHint")}</p>
                  <Link to="/invite" className="btn btn--primary">{t("community.inviteButton")}</Link>
                </>
              ) : (
                <p>{t("community.noTravellersFound")}</p>
              )}
            </div>
          )}

          {(loading || users?.length > 0) && <UsersSection users={users} isLoading={loading && !users?.length} />}

          {/* The end of the list, however short: a way to bring more people in. */}
          {!hasMore && !loading && !searchName && users?.length > 0 && <InviteCard t={t} />}
          {/* Searching, the person may not be among those found. */}
          {!hasMore && !loading && searchName && users?.length > 0 && (
            <p className="people__search-invite">
              {t("community.searchInvite")} <Link to="/invite">{t("community.inviteButton")}</Link>
            </p>
          )}

          {hasMore && (
            <div ref={loadMoreRef} className="people__results-ctas">
              <LoadingButton onClick={handleLoadMore} isLoading={loadingMore}>
                {t("common.loadMore")}
              </LoadingButton>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};

export default ExplorePeople;

const InviteCard = ({ t }) => (
  <aside className="people__invite">
    <strong className="people__invite-title">{t("community.inviteTitle")}</strong>
    <p className="people__invite-text">{t("community.inviteText")}</p>
    <Link to="/invite" className="btn btn--outline people__invite-button">{t("community.inviteButton")}</Link>
  </aside>
);
