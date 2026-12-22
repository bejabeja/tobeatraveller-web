import { useEffect, useRef, useState } from "react";
import { IoBookOutline, IoBriefcaseOutline, IoCartOutline, IoMapOutline } from "react-icons/io5";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { followUser, getSuggestedUsers, selectAuthUser, setUserInfo, unfollowUser } from "@tobeatraveller/shared";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS } from "../../utils/analyticsEvents";
import { generateAvatar } from "../../utils/constants/constants";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { goToReturnPage } from "../../utils/returnTo";
import LanguageSwitcher from "../../components/navbar/LanguageSwitcher";
import "./Onboarding.scss";

const STEPS = { START: "start", FOLLOW: "follow" };

// What the day on the road starts with, and where each first step leads on the web.
// Planning a route by hand is free; with AI it can need Premium, so that is not the first step offered.
// The icons are the menu's own, so each tool is recognised there afterwards.
const PRIMARY_START_ACTION = "startTrip";
const START_ACTIONS = {
  startTrip: { Icon: IoMapOutline, path: "/create-itinerary" },
  startExpense: { Icon: IoBookOutline, path: "/van-log", state: { quickAdd: true } },
  startSupplies: { Icon: IoCartOutline, path: "/supplies" },
  startChecklist: { Icon: IoBriefcaseOutline, path: "/packing-checklist" },
};

const Onboarding = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("onboarding.welcomeTitle") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const authUser = useSelector(selectAuthUser);
  const [step, setStep] = useState(STEPS.START);
  const [users, setUsers] = useState([]);
  const [following, setFollowing] = useState(new Set());
  const [loading, setLoading] = useState(true);

  const count = following.size;
  const stepHeadingRef = useRef(null);

  // The button that was pressed is gone with its step: without this, keyboard and
  // screen reader users are left on nothing and do not know the screen changed.
  useEffect(() => {
    stepHeadingRef.current?.focus();
  }, [step]);

  useEffect(() => {
    // A failed request is no suggestions, not a page loading forever.
    getSuggestedUsers()
      .then(data => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, []);

  const toggleFollow = async (userId) => {
    const isFollowing = following.has(userId);
    setFollowing(prev => {
      const next = new Set(prev);
      isFollowing ? next.delete(userId) : next.add(userId);
      return next;
    });
    try {
      if (isFollowing) {
        await unfollowUser(userId);
      } else {
        await followUser(userId);
        trackEvent(ANALYTICS_EVENTS.USER_FOLLOWED);
      }
    } catch {
      setFollowing(prev => {
        const next = new Set(prev);
        isFollowing ? next.add(userId) : next.delete(userId);
        return next;
      });
    }
  };

  const notFollowedYet = users.filter((user) => !following.has(user.id));
  // The button goes once everyone is followed: the focus moves to the count, so it is not lost.
  const followAll = () => {
    notFollowedYet.forEach((user) => toggleFollow(user.id));
    stepHeadingRef.current?.focus();
  };

  // Whoever they followed shows from here on.
  const refreshUser = () => {
    if (authUser?.id) dispatch(setUserInfo(authUser.id));
  };

  const handleFinish = () => {
    refreshUser();
    goToReturnPage(navigate, location.state);
  };

  // After the first steps: someone to follow if there is anyone, the app if not.
  const leaveStart = () => (users.length > 0 ? setStep(STEPS.FOLLOW) : handleFinish());

  // Only how many they follow, with no target: three dots to fill read as three people they had to follow.
  const progressLabel = count === 0
    ? t("onboarding.followPrompt")
    : t("onboarding.followedCount", { count });

  const subtitle = step === STEPS.START ? t("onboarding.subtitleStart") : t("onboarding.subtitle");
  // Someone who signed up to do something (see the plans, like a trip) carries on with it.
  const leaveStartLabel = location.state?.redirectTo ? t("onboarding.continue") : t("onboarding.skip");

  return (
    <div className="onboarding">
      <div className="onboarding__hero">
        <div className="onboarding__lang"><LanguageSwitcher /></div>
        <span className="onboarding__hero-emoji">🌍</span>
        <h1 className="onboarding__title">{t("onboarding.welcomeTitle")}</h1>
        <p className="onboarding__subtitle">{subtitle}</p>
      </div>

      <div className="onboarding__inner">
        {step === STEPS.START && (
          <>
            <section className="onboarding__start" aria-labelledby="onboarding-start">
              <h2 id="onboarding-start" className="onboarding__start-title" ref={stepHeadingRef} tabIndex={-1}>{t("onboarding.startTitle")}</h2>
              <ul className="onboarding__start-list">
                {Object.entries(START_ACTIONS).map(([key, { Icon, path, state }]) => (
                  <li key={key}>
                    <Link
                      to={path}
                      state={state}
                      replace
                      className={`onboarding__start-action${key === PRIMARY_START_ACTION ? " onboarding__start-action--primary" : ""}`}
                      onClick={() => {
                        trackEvent(ANALYTICS_EVENTS.ONBOARDING_START_STEP_CLICKED, { step: key });
                        refreshUser();
                      }}
                    >
                      <Icon className="onboarding__start-icon" aria-hidden="true" />
                      <span className="onboarding__start-text">
                        <strong>{t(`onboarding.${key}`)}</strong>
                        <span>{t(`onboarding.${key}Hint`)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <div className="onboarding__footer">
              <button type="button" className="onboarding__skip" onClick={leaveStart} disabled={loading}>
                {leaveStartLabel}
              </button>
            </div>
          </>
        )}

        {step === STEPS.FOLLOW && (
          <>
            <div className="onboarding__progress">
              <p className="onboarding__progress-label" ref={stepHeadingRef} tabIndex={-1}>{progressLabel}</p>
              {notFollowedYet.length > 1 && (
                <button type="button" className="btn btn--primary onboarding__follow-all" onClick={followAll}>
                  {t("onboarding.followAll")}
                </button>
              )}
            </div>
            <div className="onboarding__grid">
              {users.map((user, i) => (
                <UserCard
                  key={user.id}
                  user={user}
                  index={i}
                  isFollowing={following.has(user.id)}
                  onToggle={() => toggleFollow(user.id)}
                  t={t}
                />
              ))}
            </div>
            <div className="onboarding__footer">
              <button className="onboarding__cta btn btn--primary" onClick={handleFinish}>
                {t("onboarding.continue")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const UserCard = ({ user, index, isFollowing, onToggle, t }) => {
  const photo = user.lastItinerary?.photoUrl;
  const destination = user.lastItinerary?.location?.name || user.lastItinerary?.title;

  return (
    <div
      className={`onboarding__card${isFollowing ? " onboarding__card--following" : ""}`}
      style={{ "--i": index }}
    >
      <div
        className="onboarding__card-photo"
        style={photo ? { backgroundImage: `url(${photo})` } : undefined}
      >
        <div className="onboarding__card-photo-overlay" />
        <img
          className="onboarding__avatar"
          src={user.avatarUrl || generateAvatar(user.username)}
          alt={user.username}
          onError={(e) => { e.currentTarget.src = generateAvatar(user.username); }}
        />
      </div>
      <div className="onboarding__card-body">
        <p className="onboarding__username">@{user.username}</p>
        {destination && <p className="onboarding__destination">🚐 {destination}</p>}
        <p className="onboarding__trips">{t("community.trips", { count: user.totalItineraries ?? 0 })}</p>
        <button
          className={`onboarding__follow-btn${isFollowing ? " onboarding__follow-btn--active" : ""}`}
          onClick={onToggle}
        >
          {isFollowing ? t("onboarding.following") : t("onboarding.follow")}
        </button>
      </div>
    </div>
  );
};

export default Onboarding;
