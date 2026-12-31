import { IoArrowBackOutline, IoCalendarOutline, IoCopyOutline, IoFlagOutline, IoHeart, IoHeartOutline, IoLocationOutline, IoLockClosedOutline, IoShareSocialOutline, IoTrashOutline } from "react-icons/io5";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { formatTripDates, ownCoverPhotoUrl, showsTripDates } from "@tobeatraveller/shared";
import { getVehicleTypeIcon } from "../../assets/icons";
import CoverCredit from "../../components/coverCredit/CoverCredit";
import HeroCarousel from "../../components/itineraries/HeroCarousel";
import GuestMenu from "../../components/navbar/GuestMenu";
import TripActionsMenu from "../../components/itineraries/TripActionsMenu";
import { useGoBack } from "../../hooks/useGoBack";
import { useLike } from "../../hooks/useLike";
import { useIsPhone, useIsTablet } from "../../hooks/useScreen";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import { heroImage } from "../../utils/constants/constants";
import { EXPLORE_PATH } from "../../utils/exploreUrlState";
import { optimizedImageUrl } from "../../utils/imageUrl";
import { tripPlace } from "../../utils/tripPlace";
import SaveTrip from "./SaveTrip";

const COVER_WIDTH = 1600;
const PHONE_COVER_WIDTH = 900;

// `onShare` is left out where the page offers to share it somewhere else.
const TripHero = ({ itinerary, author, isMine, saveRef, onShare, onReport, onDuplicate, onDelete }) => {
  const { t, i18n } = useTranslation();
  const isPhone = useIsPhone();
  const isTablet = useIsTablet();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { isLiked, likesCount, handleToggleLike } = useLike(itinerary.id, itinerary.likesCount);
  const goBack = useGoBack(EXPLORE_PATH);
  const coverWidth = isPhone ? PHONE_COVER_WIDTH : COVER_WIDTH;
  const isPrivate = itinerary.isPublic === false;
  const VehicleIcon = getVehicleTypeIcon(itinerary.vehicleType);

  const actions = (
    <div className="itinerary__hero-actions">
      {!isPrivate && (
        <button
          type="button"
          className={`action-icon-btn itinerary__like-btn ${isLiked ? "active" : ""}`}
          onClick={handleToggleLike}
          title={isLiked ? t("itinerary.unlike") : t("itinerary.like")}
          aria-label={t("itinerary.like")}
          aria-pressed={Boolean(isLiked)}
        >
          {isLiked ? <IoHeart /> : <IoHeartOutline />}
          <span className="itinerary__like-count">{likesCount}</span>
        </button>
      )}
      {onShare && (
        <button type="button" className="action-icon-btn" onClick={onShare} title={t("itinerary.shareTrip")} aria-label={t("itinerary.shareTrip")}>
          <IoShareSocialOutline />
        </button>
      )}
      {isAuthenticated && (
        <TripActionsMenu
          items={isMine
            ? [
              { key: "duplicate", label: t("itinerary.cloneTrip"), Icon: IoCopyOutline, onSelect: onDuplicate },
              { key: "delete", label: t("itinerary.deleteItinerary"), Icon: IoTrashOutline, onSelect: onDelete, danger: true },
            ]
            : [{ key: "report", label: t("report.button"), Icon: IoFlagOutline, onSelect: onReport }]}
        />
      )}
      {isPhone && !isAuthenticated && <GuestMenu className="action-icon-btn" />}
    </div>
  );

  return (
    <div className="itinerary__hero">
      <HeroCarousel
        images={[
          optimizedImageUrl(ownCoverPhotoUrl(itinerary), { width: coverWidth }) || heroImage,
          ...(itinerary.images ?? []).map((image) => optimizedImageUrl(image.photoUrl, { width: coverWidth })),
        ]}
      />
      <div className="itinerary__hero-overlay" />

      <div className="itinerary__hero-back">
        {isPhone && !isAuthenticated ? (
          // From a link there is nothing to go back to: whose page it is, and the way in.
          <Link to="/" className="itinerary__hero-logo">
            <picture>
              {/* Beside the buttons there is no room for it whole on most phones. */}
              <source media="(max-width: 26.5em)" srcSet="/logo-mark.svg" />
              <img src="/logo.svg" alt="ToBeATraveller" height="26" />
            </picture>
          </Link>
        ) : (
          <button type="button" className="action-icon-btn" onClick={goBack} title={t("common.back")} aria-label={t("common.back")}>
            <IoArrowBackOutline />
          </button>
        )}
      </div>

      <div className="itinerary__hero-content">
        <div className="itinerary__badges">
          {isMine ? (
            <span className="itinerary__badge">
              {isPrivate && <IoLockClosedOutline aria-hidden="true" />} {t(isPrivate ? "itinerary.privateBadge" : "itinerary.publicBadge")}
            </span>
          ) : itinerary.vehicleType && (
            <span className="itinerary__badge"><VehicleIcon aria-hidden="true" /> {t(`vehicle.types.${itinerary.vehicleType}`)}</span>
          )}
        </div>
        <h1 className="itinerary__hero-title">{itinerary.title}</h1>
        <div className="itinerary__hero-foot">
          <div className="itinerary__hero-meta">
            {author && !isMine && (
              <Link to={`/profile/${author.id}`} className="itinerary__hero-author" data-private>
                {author.avatarUrl ? (
                  <img src={optimizedImageUrl(author.avatarUrl, { width: 48 })} alt="" className="itinerary__hero-avatar" />
                ) : (
                  <span className="itinerary__hero-avatar itinerary__hero-avatar--fallback" aria-hidden="true">{author.username?.charAt(0).toUpperCase()}</span>
                )}
                <span>@{author.username}</span>
              </Link>
            )}
            {itinerary.location?.name && (
              <span className="itinerary__hero-date">
                <IoLocationOutline aria-hidden="true" />
                {!itinerary.location.countryCode && itinerary.location.label ? itinerary.location.label : tripPlace(itinerary.location, i18n.language)}
              </span>
            )}
            {showsTripDates(itinerary, author, isMine) && (
              <span className="itinerary__hero-date">
                <IoCalendarOutline aria-hidden="true" />
                {formatTripDates(itinerary.startDate, itinerary.endDate, i18n.language)}
              </span>
            )}
          </div>
          <div className="itinerary__hero-do">
            {/* On a tablet it goes beside the figures (Itinerary). */}
            {!isMine && !isTablet && <SaveTrip itinerary={itinerary} author={author} ref={saveRef} />}
            {!isPhone && actions}
          </div>
        </div>
        <CoverCredit credit={itinerary.photoCredit} />
      </div>

      {isPhone && actions}
    </div>
  );
};

export default TripHero;
