import { useEffect, useRef } from "react";
import { IoBanOutline, IoBusOutline, IoChevronBackOutline, IoFlagOutline, IoShareOutline } from "react-icons/io5";
import { PiVan } from "react-icons/pi";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { summarizePassport, placeName } from "@tobeatraveller/shared";
import EmptyState from "../../components/emptyState/EmptyState";
import TripActionsMenu from "../../components/itineraries/TripActionsMenu";
import OfficialBadge from "../../components/users/OfficialBadge";
import { useGoBack } from "../../hooks/useGoBack";
import { useIsPhone } from "../../hooks/useScreen";
import { useUserPassport } from "../../hooks/useUserPassport";
import { generateAvatar } from "../../utils/constants/constants";
import { EXPLORE_PATH, EXPLORE_PEOPLE_PATH } from "../../utils/exploreUrlState";
import { optimizedImageUrl } from "../../utils/imageUrl";
import RouteRow from "../explore/RouteRow";
import ProfileAbout from "./ProfileAbout";
import "./ProfileView.scss";

const NO_FLAGS = 0;
const AVATAR_WIDTH = 200;
const CARD_PHOTO_WIDTH = 640;

const Stat = ({ value, label }) => <li><strong>{value}</strong> {label}</li>;

const FollowButton = ({ isFollowing, isLoading, onClick }) => {
  const { t } = useTranslation();
  const buttonRef = useRef(null);
  const wasLoadingRef = useRef(false);

  // Disabled while it is sent, it loses the focus: back to it, or the keyboard starts the page again.
  useEffect(() => {
    if (wasLoadingRef.current && !isLoading) buttonRef.current?.focus();
    wasLoadingRef.current = isLoading;
  }, [isLoading]);

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`btn profile-view__main ${isFollowing ? "btn--secondary" : "btn--primary"}`}
      onClick={onClick}
      disabled={isLoading}
    >
      {t(isFollowing ? "profile.following" : "profile.follow")}
    </button>
  );
};

// Someone else's profile: who they are, what they have travelled and their public trips.
const VisitorProfile = ({
  user, trips, followsYou, isAuthenticated,
  isFollowing, isLoadingFollow, onFollowClick, isBlocked, isLoadingBlock, onBlockClick, onShare, onReport,
}) => {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const goBack = useGoBack(EXPLORE_PEOPLE_PATH);
  const { passport } = useUserPassport(user.id);
  const summary = summarizePassport(passport, NO_FLAGS);
  const hasPassport = Boolean(summary && (summary.earnedCount > 0 || summary.countryCount > 0));
  // Many write the same in both: it is said once, in the longer one.
  const isBioInAbout = Boolean(user.about && user.bio && user.about.includes(user.bio.trim()));

  const moreActions = isAuthenticated && (
    <TripActionsMenu
      toggleClassName={isPhone ? "profile-view__icon-btn" : "btn btn--secondary profile-view__share"}
      items={[
        { key: "report", label: t("report.button"), Icon: IoFlagOutline, onSelect: onReport },
        ...(isBlocked || isLoadingBlock
          ? []
          : [{ key: "block", label: t("block.button"), Icon: IoBanOutline, onSelect: onBlockClick, danger: true }]),
      ]}
    />
  );

  return (
    <div className="profile-view">
      <div className="profile-view__bar">
        <button type="button" className="profile-view__icon-btn" onClick={goBack} aria-label={t("common.back")}>
          <IoChevronBackOutline aria-hidden="true" />
        </button>
        {isPhone && moreActions}
      </div>

      <header className="profile-view__header">
        <div className="profile-view__who">
          <img
            className="profile-view__avatar"
            src={optimizedImageUrl(user.avatarUrl, { width: AVATAR_WIDTH }) || generateAvatar(user.username)}
            alt=""
            onError={(event) => { event.currentTarget.src = generateAvatar(user.username); }}
          />
          <div className="profile-view__names">
            <h1 className="profile-view__name">{user.name || `@${user.username}`}</h1>
            <p className="profile-view__username">
              {[user.name && `@${user.username}`, user.location].filter(Boolean).join(" · ")}
              {user.role === "official" && <OfficialBadge size={16} />}
            </p>
            {followsYou && <p className="profile-view__follows-you">{t("profile.followsYou")}</p>}
          </div>
        </div>

        {user.activeTrip && (
          <Link to={`/itinerary/${user.activeTrip.id}`} className="profile-view__traveling">
            <IoBusOutline aria-hidden="true" /> {t("profile.travelingNow", { destination: placeName(user.activeTrip.location) })}
          </Link>
        )}
        {user.bio && !isBioInAbout && <p>{user.bio}</p>}
        {user.about && <ProfileAbout about={user.about} />}

        <ul className="profile-view__stats">
          <Stat value={trips.length} label={t("profile.tripsWord", { count: trips.length })} />
          {hasPassport && (
            <>
              <Stat value={summary.countryCount} label={t("profile.countriesWord", { count: summary.countryCount })} />
              <Stat value={summary.earnedCount} label={t("profile.stampsWord", { count: summary.earnedCount })} />
            </>
          )}
        </ul>

        <div className="profile-view__actions">
          {isBlocked ? (
            <button type="button" className="btn btn--secondary profile-view__main" onClick={onBlockClick} disabled={isLoadingBlock}>
              {t("block.unblockButton")}
            </button>
          ) : (
            <FollowButton isFollowing={isFollowing} isLoading={isLoadingFollow} onClick={onFollowClick} />
          )}
          {hasPassport && <Link to={`/profile/${user.id}/passport`} className="btn btn--secondary">{t("passport.title")}</Link>}
          <button type="button" className="btn btn--secondary profile-view__share" onClick={onShare} aria-label={t("profile.shareProfile")}>
            <IoShareOutline aria-hidden="true" />
          </button>
          {!isPhone && moreActions}
        </div>
      </header>

      <section className="profile-view__trips">
        <h2 className="profile-view__trips-title"><span>{t("profile.trips")}</span></h2>
        {trips.length === 0 ? (
          <EmptyState Icon={PiVan} title={t("itinerariesSection.noTripsYet")} text={t("itinerariesSection.noTripsUser", { username: user.username })}>
            <Link to={EXPLORE_PATH} className="btn btn--secondary">{t("search.seeAllRoutes")}</Link>
          </EmptyState>
        ) : (
          <ul className="profile-view__list">
            {trips.map((trip) => <RouteRow key={trip.id} route={trip} photoWidth={isPhone ? undefined : CARD_PHOTO_WIDTH} />)}
          </ul>
        )}
      </section>
    </div>
  );
};

export default VisitorProfile;
