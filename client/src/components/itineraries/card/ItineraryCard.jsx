import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { IoChatbubbleOutline, IoHeart, IoHeartOutline, IoLockClosedOutline } from "react-icons/io5";
import { useLike } from "../../../hooks/useLike";
import { useScrollReveal } from "../../../hooks/useScrollReveal";
import { optimizedImageUrl } from "../../../utils/imageUrl";
import { tripPlace } from "../../../utils/tripPlace";
import OfficialBadge from "../../users/OfficialBadge";

const ItineraryCard = ({ itinerary, user: userProp }) => {
  const { t, i18n } = useTranslation();
  const {
    id,
    title,
    photoUrl,
    location,
    tripTotalDays,
    commentsCount,
    likesCount: initialLikesCount,
    isPublic,
    user: userFromItinerary,
  } = itinerary;

  const user = userFromItinerary || userProp || {};
  const { username, role } = user;

  const { isLiked, likesCount, handleToggleLike } = useLike(id, initialLikesCount);
  const cardRef = useScrollReveal("itinerary-card");

  return (
    <div className="itinerary-card" ref={cardRef} data-readable={isPublic !== false || undefined}>
      <Link to={`/itinerary/${id}`} className="itinerary-card__link">
        <div className="itinerary-card__image-wrapper">
          {isPublic === false && (
            <span className="itinerary-card__visibility"><IoLockClosedOutline aria-hidden="true" /> {t("myItineraries.privateBadge")}</span>
          )}
          {/* The title below says what the card is: the photo needs no text of its own. */}
          {photoUrl ? (
            <img
              src={optimizedImageUrl(photoUrl, { width: 640 })}
              alt=""
              loading="lazy"
              className="itinerary-card__image"
            />
          ) : (
            <div className="itinerary-card__image-placeholder" aria-hidden="true">
              <img src="/logo-white.svg" alt="" className="itinerary-card__image-placeholder-logo" />
            </div>
          )}
          {tripTotalDays > 0 && <span className="itinerary-card__days">{t("itineraryForm.dayCount", { count: tripTotalDays })}</span>}
        </div>
        <div className="itinerary-card__info">
          <p className="itinerary-card__location">{tripPlace(location, i18n.language)}</p>
          {title && <h3 className="itinerary-card__title">{title}</h3>}
          <p className="itinerary-card__meta">
            {username && (
              <span className="itinerary-card__author" data-private>
                <span className="itinerary-card__username">@{username}</span>
                {role === "official" && <OfficialBadge size={14} />}
              </span>
            )}
            {commentsCount > 0 && (
              <span className="itinerary-card__comments">
                <IoChatbubbleOutline role="img" aria-label={t("comments.title")} /> {commentsCount}
              </span>
            )}
          </p>
        </div>
      </Link>

      <button
        type="button"
        className={`itinerary-card__like${isLiked ? " itinerary-card__like--on" : ""}`}
        onClick={handleToggleLike}
        aria-label={t(isLiked ? "itinerary.unlike" : "itinerary.like")}
        aria-pressed={isLiked}
      >
        {isLiked ? <IoHeart aria-hidden="true" /> : <IoHeartOutline aria-hidden="true" />}
        {likesCount > 0 && <span>{likesCount}</span>}
      </button>
    </div>
  );
};

export default ItineraryCard;
