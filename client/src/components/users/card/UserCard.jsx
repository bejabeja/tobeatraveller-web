import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import { IoLocationOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { optimizedImageUrl } from "../../../utils/imageUrl";
import { generateAvatar } from "../../../utils/constants/constants";
import { returnToState } from "../../../utils/returnTo";
import OfficialBadge from "../OfficialBadge";

// A long name goes on in a second line, parted where it already is: "@tobeatraveller_" and "montanas".
const breakableUsername = (username) => username?.split("_").map((part, index) => (
  <Fragment key={index}>{index > 0 && <>_<wbr /></>}{part}</Fragment>
));

const AVATAR_WIDTH = 160;
const BANNER_WIDTH = 480;

// A person, not a trip: the face and name lead, their last trip is only a
// thin banner, and following them is a full-width button instead of a chip
// on a photo.
const UserCard = ({
  id,
  username,
  location,
  bio,
  totalItineraries,
  avatarUrl,
  lastItinerary,
  isAuthenticated,
  isMe,
  isFollowing,
  isLoadingFollow,
  onFollowToggle,
  role,
}) => {
  const { t } = useTranslation();
  const currentPage = useLocation();
  const tagline = bio || (lastItinerary?.title ? `${t("community.lastTripPrefix")} ${lastItinerary.title}` : t("community.noTripsYet"));

  return (
    <article className="user-card">
      <div className="user-card__banner" aria-hidden="true">
        {lastItinerary?.photoUrl && (
          <img src={optimizedImageUrl(lastItinerary.photoUrl, { width: BANNER_WIDTH })} alt="" loading="lazy" />
        )}
      </div>

      <Link to={`/friend-profile/${id}`} className="user-card__link">
        <img
          src={optimizedImageUrl(avatarUrl, { width: AVATAR_WIDTH }) || generateAvatar(username)}
          alt=""
          loading="lazy"
          className="user-card__avatar"
        />
        <span className="user-card__username">
          @{breakableUsername(username)}{role === "official" && <OfficialBadge size={13} />}
        </span>
        {location && <span className="user-card__location"><IoLocationOutline aria-hidden="true" /> {location}</span>}
        <p className="user-card__tagline">{tagline}</p>
        <span className="user-card__trips">{t("community.trips", { count: totalItineraries })}</span>
      </Link>

      {!isMe && (
        isAuthenticated ? (
          <button
            type="button"
            className={`btn user-card__follow ${isFollowing ? "btn--secondary btn--sm" : "btn--outline"}`}
            onClick={() => onFollowToggle(id, isFollowing)}
            aria-pressed={isFollowing}
            disabled={isLoadingFollow}
          >
            {isFollowing ? t("community.following") : t("community.follow")}
          </button>
        ) : (
          <Link to="/login" state={returnToState(currentPage)} className="btn btn--outline user-card__follow">{t("community.follow")}</Link>
        )
      )}
    </article>
  );
};

export default UserCard;
