import { IoChevronBackOutline, IoPeopleOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link, Navigate, NavLink, useLocation, useParams } from "react-router-dom";
import EmptyState from "../../components/emptyState/EmptyState";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useProfileData } from "../../hooks/useProfileData";
import { EXPLORE_PEOPLE_PATH } from "../../utils/exploreUrlState";
import { returnToState } from "../../utils/returnTo";
import Error from "../error/Error";
import FollowRow from "./FollowRow";
import "./Follows.scss";

const FOLLOWERS = "followers";
const FOLLOWING = "following";
const SKELETON_ROWS = 4;

const TEXTS = {
  [FOLLOWERS]: { errorKey: "errors.followersLoad", emptyKey: "followers.noFollowers" },
  [FOLLOWING]: { errorKey: "errors.followingLoad", emptyKey: "followers.notFollowingAnyone" },
};

const tabClassName = ({ isActive }) => `follows__tab${isActive ? " follows__tab--active" : ""}`;

// Who follows a person and who they follow, each with its own address.
const Follows = ({ list }) => {
  const { t } = useTranslation();
  const { id } = useParams();
  const location = useLocation();
  const { user, followers, following, isAuthenticated, loadingFollowers, loadingFollowing, error, retry } = useProfileData(id, { withFollows: true });
  usePageMeta({ title: user && `@${user.username}` });

  if (!isAuthenticated) return <Navigate to="/login" state={returnToState(location)} replace />;

  const { errorKey, emptyKey } = TEXTS[list];
  if (error) return <Error message={t(errorKey)} onRetry={retry} />;

  const people = list === FOLLOWERS ? followers : following;
  const isLoading = loadingFollowers || loadingFollowing || !user;
  const tabText = (labelKey, users) => (isLoading ? t(labelKey) : `${t(labelKey)} · ${users?.length ?? 0}`);

  return (
    <section className="follows section__container">
      <header>
        <Link to={`/profile/${id}`} className="follows__back" aria-label={t("common.back")}>
          <IoChevronBackOutline aria-hidden="true" />
        </Link>
        <h1 className="follows__title">
          {user ? <Link to={`/profile/${id}`}>{user.name || `@${user.username}`}</Link> : t("profile.followers")}
        </h1>
        {user?.name && <p className="follows__username">@{user.username}</p>}
      </header>

      <nav className="follows__tabs">
        <NavLink to={`/profile/${id}/followers`} replace className={tabClassName}>{tabText("profile.followers", followers)}</NavLink>
        <NavLink to={`/profile/${id}/following`} replace className={tabClassName}>{tabText("profile.following", following)}</NavLink>
      </nav>

      {isLoading ? (
        <div className="follows__list" role="status" aria-busy="true" aria-label={t("common.loading")}>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => <div key={index} className="skeleton follows__skeleton" />)}
        </div>
      ) : !people?.length ? (
        <EmptyState Icon={IoPeopleOutline} title={t(emptyKey)}>
          <Link to={EXPLORE_PEOPLE_PATH} className="btn btn--secondary">{t("home.findTravelers")}</Link>
        </EmptyState>
      ) : (
        <ul className="follows__list">
          {people.map((person) => <FollowRow key={person.id} user={person} />)}
        </ul>
      )}
    </section>
  );
};

export default Follows;
