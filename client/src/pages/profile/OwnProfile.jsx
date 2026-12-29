import { IoBusOutline, IoLocationOutline, IoSettingsOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { RECAP_SOURCES, summarizePassport, placeName } from "@tobeatraveller/shared";
import EmptyState from "../../components/emptyState/EmptyState";
import LoadError from "../../components/loadError/LoadError";
import RecapBanner from "../../components/recap/RecapBanner";
import OfficialBadge from "../../components/users/OfficialBadge";
import { useIsPhone } from "../../hooks/useScreen";
import { useUserPassport } from "../../hooks/useUserPassport";
import { generateAvatar } from "../../utils/constants/constants";
import { optimizedImageUrl } from "../../utils/imageUrl";
import RouteRow from "../explore/RouteRow";
import ProfileAbout from "./ProfileAbout";
import ProfilePassportCard from "./ProfilePassportCard";
import { TripRowsSkeleton } from "./ProfileSkeleton";
import "./ProfileView.scss";

const NO_FLAGS = 0;
const AVATAR_WIDTH = 200;
const CARD_PHOTO_WIDTH = 640;
const CREATE_TRIP_PATH = "/create-itinerary";

const TripList = ({ title, trips, showVisibility, photoWidth }) => (
  <section className="profile-view__trips">
    <h2 className="profile-view__trips-title"><span>{title}</span></h2>
    <ul className="profile-view__list">
      {trips.map((trip) => <RouteRow key={trip.id} route={trip} showVisibility={showVisibility} photoWidth={photoWidth} />)}
    </ul>
  </section>
);

// Your own profile: what others see of you, your year, your passport and all your trips.
const OwnProfile = ({ user, trips, tripsLoaded, tripsError, onRetryTrips, savedTrips, onShare }) => {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const photoWidth = isPhone ? undefined : CARD_PHOTO_WIDTH;
  const { passport } = useUserPassport(user.id);
  const summary = summarizePassport(passport, NO_FLAGS);
  const editPath = `/profile/edit/${user.id}`;
  const hasTrips = tripsLoaded && trips.length > 0;
  const hasNoTrips = tripsLoaded && trips.length === 0;
  const hasSomethingToCount = !hasNoTrips || summary?.countryCount > 0 || user.followers > 0;
  // Many write the same in both: it is said once, in the longer one.
  const isBioInAbout = Boolean(user.about && user.bio && user.about.includes(user.bio.trim()));

  return (
    <div className="profile-view">
      <div className="profile-view__bar profile-view__bar--own">
        <span className="profile-view__handle">@{user.username}</span>
        <Link to="/settings" className="profile-view__icon-btn" aria-label={t("nav.settings")}>
          <IoSettingsOutline aria-hidden="true" />
        </Link>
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
            <h1 className="profile-view__name">
              {user.name || `@${user.username}`}
              {user.role === "official" && <OfficialBadge size={18} />}
            </h1>
            {/* On a phone the name is in the bar at the top. */}
            <p className="profile-view__username">
              {[!isPhone && user.name && `@${user.username}`, user.location].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        {user.activeTrip && (
          <Link to={`/itinerary/${user.activeTrip.id}`} className="profile-view__traveling">
            <IoBusOutline aria-hidden="true" /> {t("profile.travelingNow", { destination: placeName(user.activeTrip.location) })}
          </Link>
        )}
        {user.bio && !isBioInAbout && <p>{user.bio}</p>}
        {user.about && <ProfileAbout about={user.about} />}
        {!user.bio && !user.about && <Link to={editPath} className="btn btn--link profile-view__add-bio">{t("profile.addBio")}</Link>}

        {hasSomethingToCount && (
          <ul className="profile-view__stats">
            <li><strong>{tripsLoaded ? trips.length : "–"}</strong> {t("profile.tripsWord", { count: trips.length })}</li>
            {summary && <li><strong>{summary.countryCount}</strong> {t("profile.countriesWord", { count: summary.countryCount })}</li>}
            <li>
              <Link to={`/profile/${user.id}/followers`}>
                <strong>{user.followers ?? 0}</strong> {t("profile.followersWord", { count: user.followers ?? 0 })}
              </Link>
            </li>
          </ul>
        )}

        <div className="profile-view__actions">
          {/* With no trips there is nothing to show yet: the first one is the main thing. */}
          {!hasNoTrips && (
            <button type="button" className="btn btn--primary profile-view__main" onClick={onShare}>{t("profile.shareMine")}</button>
          )}
          <Link to={editPath} className="btn btn--secondary" aria-label={t("profile.editProfile")}>{t("common.edit")}</Link>
          {!isPhone && (
            <Link to="/settings" className="btn btn--secondary profile-view__share" aria-label={t("nav.settings")}>
              <IoSettingsOutline aria-hidden="true" />
            </Link>
          )}
        </div>
      </header>

      <div className="profile-view__ways">
        <RecapBanner source={RECAP_SOURCES.PROFILE} />
        {summary && <ProfilePassportCard userId={user.id} summary={summary} t={t} />}
      </div>

      {tripsError && <LoadError message={t("profile.tripsLoadError")} onRetry={onRetryTrips} />}
      {!tripsError && !tripsLoaded && <TripRowsSkeleton />}
      {!tripsError && hasTrips && <TripList title={t("profile.myTrips")} trips={trips} showVisibility photoWidth={photoWidth} />}
      {!tripsError && hasNoTrips && (
        <EmptyState Icon={IoLocationOutline} title={t("profile.firstTripTitle")} text={t("profile.firstTripText")}>
          <Link to={CREATE_TRIP_PATH} className="btn btn--primary">{t("itinerary.planWithAIGo")}</Link>
          <Link to={CREATE_TRIP_PATH} state={{ withAI: false }} className="btn btn--secondary">{t("profile.byHand")}</Link>
        </EmptyState>
      )}

      {savedTrips.error && <LoadError message={t("favorites.errorMsg")} onRetry={savedTrips.retry} />}
      {savedTrips.trips.length > 0 && <TripList title={t("profile.savedTrips")} trips={savedTrips.trips} photoWidth={photoWidth} />}
    </div>
  );
};

export default OwnProfile;
