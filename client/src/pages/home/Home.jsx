import { useEffect, useState } from "react";
import { IoPersonAddOutline } from "react-icons/io5";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  HOME_TABS, initFeed, initStats,
  selectFeed, selectFeedFailed, selectFeedLoading, selectFeedLoadingMore, selectFeedPage, selectFeedTotalPages, selectStats,
} from "@tobeatraveller/shared";
import EmptyState from "../../components/emptyState/EmptyState.jsx";
import FirstSteps from "../../components/home/FirstSteps.jsx";
import HomeGreeting from "../../components/home/HomeGreeting.jsx";
import HomeSkeleton from "../../components/home/HomeSkeleton.jsx";
import NextTrip from "../../components/home/NextTrip.jsx";
import VanToday from "../../components/home/VanToday.jsx";
import InstallAppCard from "../../components/installApp/InstallAppCard.jsx";
import ItinerariesSection from "../../components/itineraries/ItinerariesSection.jsx";
import Landing from "../../components/landing/Landing.jsx";
import LoadError from "../../components/loadError/LoadError";
import LoadingButton from "../../components/LoadingButton.jsx";
import SectionHeader from "../../components/sectionHeader/SectionHeader.jsx";
import { useHomeStart } from "../../hooks/useHomeStart.js";
import { useSiteMeta } from "../../hooks/usePageMeta.js";
import { useVanTrips } from "../../hooks/useVanTrips.js";
import { selectIsAuthenticated } from "../../store/auth/authSelectors.js";
import { selectMe } from "../../store/user/userInfoSelectors.js";
import { FEATURES } from "../../utils/constants/constants.js";
import { EXPLORE_PEOPLE_PATH } from "../../utils/exploreUrlState.js";
import "./Home.scss";

const TABS = [
  { key: HOME_TABS.DISCOVER, labelKey: "home.tabDiscover" },
  { key: HOME_TABS.FOLLOWING, labelKey: "home.tabFollowing" },
];

const VanRoutes = ({ vanTrips }) => {
  const { t } = useTranslation();
  const { trips, isLoading, hasError, retry } = vanTrips;
  if (hasError) return <LoadError message={t("explore.errorMsg")} onRetry={retry} retryLabel={t("explore.tryAgain")} />;
  return <ItinerariesSection itineraries={trips} isLoading={isLoading && trips.length === 0} />;
};

const FollowingRoutes = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const feed = useSelector(selectFeed);
  const followsSomeone = useSelector(selectMe)?.followingListIds?.length > 0;
  const isLoading = useSelector(selectFeedLoading);
  const isLoadingMore = useSelector(selectFeedLoadingMore);
  const hasFailed = useSelector(selectFeedFailed);
  const page = useSelector(selectFeedPage);
  const totalPages = useSelector(selectFeedTotalPages);

  if (feed.length === 0 && !isLoading && hasFailed) {
    return <LoadError message={t("explore.errorMsg")} onRetry={() => dispatch(initFeed(1))} retryLabel={t("explore.tryAgain")} />;
  }
  if (feed.length === 0 && !isLoading) {
    return (
      <EmptyState Icon={IoPersonAddOutline} title={t(followsSomeone ? "home.noFeedTrips" : "home.notFollowing")} text={t("home.noFeedText")}>
        <Link to={EXPLORE_PEOPLE_PATH} className="btn btn--primary">{t("home.seePeople")}</Link>
      </EmptyState>
    );
  }
  return (
    <>
      <ItinerariesSection itineraries={feed} isLoading={isLoading && feed.length === 0} />
      {page < totalPages && (
        <div className="home__load-more">
          <LoadingButton
            onClick={() => dispatch(initFeed(page + 1)).then((loaded) => {
              if (!loaded) toast.error(t("explore.loadMoreError"));
            })}
            isLoading={isLoadingMore}
          >
            {t("common.loadMore")}
          </LoadingButton>
        </div>
      )}
    </>
  );
};

const SignedInHome = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  // Home opens on discovering: the people they follow are one tab away.
  const [tab, setTab] = useState(HOME_TABS.DISCOVER);
  const start = useHomeStart();
  const vanTrips = useVanTrips();
  const stats = useSelector(selectStats);

  useEffect(() => { dispatch(initStats()); }, [dispatch]);
  useEffect(() => { dispatch(initFeed(1)); }, [dispatch]);

  if (start.isStarting === undefined) {
    return (
      <section className="home section__container">
        <HomeGreeting />
        <HomeSkeleton />
      </section>
    );
  }

  const seeAll = <Link to="/explore" className="section-header__link">{t("home.seeAll")}</Link>;

  return (
    <section className="home section__container">
      <HomeGreeting isStarting={start.isStarting} />
      {FEATURES.SHOW_HOME_STATS && (
        <div className="home__stats">
          <div className="home__stats-inner">
            <div className="home__stats-item">
              <span className="home__stats-number">{stats.trips}</span>
              <span className="home__stats-label">{t("home.tripsShared")}</span>
            </div>
            <div className="home__stats-item">
              <span className="home__stats-number">{stats.travelers}</span>
              <span className="home__stats-label">{t("home.travelers")}</span>
            </div>
            <div className="home__stats-item">
              <span className="home__stats-number">{stats.destinations}</span>
              <span className="home__stats-label">{t("home.destinations")}</span>
            </div>
          </div>
        </div>
      )}


      <NextTrip isStarting={start.isStarting} />
      {!start.isStarting && <VanToday summary={start.summary} vehicleData={start.vehicleData} levels={start.levels} />}
      {!start.isStarting && <InstallAppCard />}

      {start.isStarting ? (
        <div className="home__start">
          <div className="home__start-main">
            <FirstSteps hasTrip={start.hasTrip} hasVan={start.hasVan} />
            <InstallAppCard />
          </div>
          <section className="home__routes home__routes--row">
            <SectionHeader title={t("home.inspiringTrips")}>{seeAll}</SectionHeader>
            <VanRoutes vanTrips={vanTrips} />
          </section>
        </div>
      ) : (
        <section className="home__routes">
          <SectionHeader title={t("home.vanTrips")}>{tab === HOME_TABS.DISCOVER && seeAll}</SectionHeader>
          <div className="home__tabs">
            {TABS.map(({ key, labelKey }) => (
              <button
                key={key}
                type="button"
                aria-pressed={tab === key}
                className={`home__tab${tab === key ? " home__tab--active" : ""}`}
                onClick={() => setTab(key)}
              >
                {t(labelKey)}
              </button>
            ))}
          </div>
          {tab === HOME_TABS.DISCOVER ? <VanRoutes vanTrips={vanTrips} /> : <FollowingRoutes />}
        </section>
      )}
    </section>
  );
};

const Home = () => {
  useSiteMeta();
  return useSelector(selectIsAuthenticated) ? <SignedInHome /> : <Landing />;
};

export default Home;
