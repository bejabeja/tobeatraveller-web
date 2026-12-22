import { useCallback, useEffect, useRef, useState } from "react";
import {
  FaBookmark,
  FaCity,
  FaClone,
  FaEdit,
  FaHeart,
  FaRegBookmark,
  FaRegHeart,
  FaTrashAlt,
} from "react-icons/fa";
import { GoPeople } from "react-icons/go";
import { IoFlagOutline } from "react-icons/io5";
import { MdArrowBack, MdOutlineAttachMoney, MdOutlineDirections, MdOutlineCalendarMonth, MdOutlineLocationOn, MdOutlineShare } from "react-icons/md";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { getCategoryIcon } from "../../assets/icons.js";
import Modal from "../../components/modal/Modal.jsx";
import PublishedNotice from "../../components/itineraries/PublishedNotice.jsx";
import { usePublishTrip } from "../../hooks/usePublishTrip";
import { EDIT_PLACES_SECTION_ID } from "./edit/editSections";
import TripActionsMenu from "../../components/itineraries/TripActionsMenu.jsx";
import ReportModal from "../../components/report/ReportModal.jsx";
import TripLists from "../../components/itineraries/TripLists.jsx";
import ItinerarySkeleton from "./ItinerarySkeleton.jsx";
import { useGoBack } from "../../hooks/useGoBack.js";
import { useLike } from "../../hooks/useLike.js";
import {
  addFavorite,
  checkIsFavorite,
  removeFavorite,
} from "../../services/favorites.js";
import { cloneItinerary, deleteItinerary, getItineraryById } from "../../services/itinerary.js";
import { getUserById } from "../../services/users.js";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import {
  setUserInfo,
  setUserInfoItineraries,
} from "../../store/user/userInfoActions.js";

import toast from "react-hot-toast";
import { DELETION_TOAST_OPTIONS } from "../../utils/toastOptions";
import Comments from "../../components/itineraries/comments/Comments.jsx";
import HeroCarousel from "../../components/itineraries/HeroCarousel.jsx";
import Map from "../../components/itineraries/map/Map.jsx";
import JsonLd from "../../components/seo/JsonLd.jsx";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { selectMe } from "../../store/user/userInfoSelectors.js";
import { optimizedImageUrl } from "../../utils/imageUrl.js";
import { heroImage } from "../../utils/constants/constants.js";
import { getCurrencySymbol } from "../../utils/constants/currencies.js";
import { buildItineraryJsonLd } from "../../utils/jsonLd.js";
import { formatBudgetAmount, formatTripDates, isNotFoundError, ownCoverPhotoUrl, placeDirectionsUrl, tripCategoryLabelKey, VEHICLE_TYPE_EMOJI } from "@tobeatraveller/shared";
import { returnToState } from "../../utils/returnTo";
import { shareTrip } from "../../utils/shareTrip";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS, TRIP_SHARE_METHODS, TRIP_SHARE_SOURCES } from "../../utils/analyticsEvents";
import NotFound from "../error/NotFound.jsx";
import Error from "../error/Error.jsx";
import CoverCredit from "../../components/coverCredit/CoverCredit";
import "./Itinerary.scss";

// "Other" says nothing about the trip, so it gets no badge.
const OTHER_CATEGORY_KEY = "tripCategories.other";
const EXPLORE_PATH = "/explore";

const Itinerary = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const userMe = useSelector(selectMe);
  const isAuthenticated = useSelector(selectIsAuthenticated);

  const [itinerary, setItinerary] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [userItinerary, setUserItinerary] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [hoveredPlaceIndex, setHoveredPlaceIndex] = useState(null);
  const [selectedPlaceIndex, setSelectedPlaceIndex] = useState(null);
  const mapPanToRef = useRef(null);

  const handlePlaceClick = useCallback((index) => {
    setSelectedPlaceIndex((prev) => (prev === index ? null : index));
    mapPanToRef.current?.(index);
    if (window.innerWidth < 768) {
      document.querySelector(".map")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      setIsFavorite(false);
      setUserItinerary(null);
      try {
        const itineraryData = await getItineraryById(id);
        if (cancelled) return;
        setItinerary(itineraryData);
        // The trip shows without waiting for its author, a second trip to the API; the author
        // fills in when they arrive, and the trip is still worth showing if they never do.
        getUserById(itineraryData.userId)
          .then((userData) => { if (!cancelled) setUserItinerary(userData); })
          .catch(() => {});
      } catch (err) {
        if (!cancelled) setError(isNotFoundError(err) ? "notFound" : "loadFailed");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchData();
    return () => { cancelled = true; };
  }, [id, loadAttempt]);

  useEffect(() => {
    if (!isAuthenticated || !itinerary?.id) return;
    let cancelled = false;
    const fetchIsFavorite = async () => {
      try {
        const response = await checkIsFavorite(itinerary.id);
        if (!cancelled) setIsFavorite(response);
      } catch (error) {
        console.error("Error checking favorite:", error);
      }
    };
    fetchIsFavorite();
    return () => { cancelled = true; };
  }, [itinerary, isAuthenticated]);

  const itineraryDescription = itinerary?.description
    || (itinerary && t("itinerary.metaDescriptionFallback", {
      count: itinerary.tripTotalDays,
      destination: itinerary.location?.name || t("itinerary.metaDestinationFallback"),
    }));

  const itineraryImage = optimizedImageUrl(ownCoverPhotoUrl(itinerary), { width: 1200 });

  usePageMeta({
    title: itinerary?.title,
    description: itineraryDescription,
    image: itineraryImage,
    type: "article",
  });

  const itineraryJsonLd = buildItineraryJsonLd({
    itinerary,
    author: userItinerary,
    description: itineraryDescription,
    image: itineraryImage,
    url: itinerary && window.location.href,
  });

  const { publish: publishTrip, isPublishing } = usePublishTrip(
    itinerary?.id,
    () => setItinerary((current) => ({ ...current, isPublic: true })),
  );

  if (loading) return <ItinerarySkeleton />;
  if (error) {
    // Asking again cannot bring back a trip that does not exist or is private.
    if (error === "notFound") return <NotFound message={t("errors.itineraryNotFoundOrPrivate")} />;
    return <Error message={t("errors.itineraryLoad")} onRetry={() => setLoadAttempt((count) => count + 1)} />;
  }

  const isMyItinerary = userMe?.id === itinerary?.userId;
  const justPublished = isMyItinerary && Boolean(location.state?.justPublished);
  const hasPlaces = Boolean(itinerary.places?.length);
  // An experience has its own editor, made of steps, with no places part to jump to.
  const addPlacesPath = itinerary.source === "experience"
    ? `/experience/edit/${itinerary.id}`
    : `/itinerary/edit/${itinerary.id}#${EDIT_PLACES_SECTION_ID}`;

  const handleShare = async (source) => {
    try {
      const method = await shareTrip({ title: itinerary.title, url: window.location.href });
      if (method === TRIP_SHARE_METHODS.COPY) toast.success(t("itinerary.linkCopied"));
      if (method) trackEvent(ANALYTICS_EVENTS.TRIP_SHARED, { source, method });
    } catch {
      toast.error(t("itinerary.couldntCopyLink"));
    }
  };

  // Asked for once: dropped from the history so a reload does not bring it back.
  const dismissPublishedNotice = () => navigate(location.pathname, { replace: true, state: null });

  return (
    <section className="itinerary break-text">
      {itineraryJsonLd && <JsonLd data={itineraryJsonLd} />}
      <Hero
        itinerary={itinerary}
        userItinerary={userItinerary}
        isFavorite={isFavorite}
        setIsFavorite={setIsFavorite}
        isAuthenticated={isAuthenticated}
        navigate={navigate}
        isMyItinerary={isMyItinerary}
        setIsModalOpen={setIsModalOpen}
        onReport={() => setIsReportOpen(true)}
        onShare={() => handleShare(TRIP_SHARE_SOURCES.TRIP_PAGE)}
        t={t}
      />

      <div className="section__container">
        {justPublished && (
          <PublishedNotice
            isPublic={itinerary.isPublic !== false}
            hasPlaces={hasPlaces}
            addPlacesPath={addPlacesPath}
            onPublish={publishTrip}
            isPublishing={isPublishing}
            onShare={() => handleShare(TRIP_SHARE_SOURCES.PUBLISHED_PROMPT)}
            onDismiss={dismissPublishedNotice}
          />
        )}
        <div className="itinerary__body">
          <div className="itinerary__main">
            {itinerary.description && (
              <div className="itinerary__section">
                <h2 className="itinerary__section-title">{t("itinerary.aboutTrip")}</h2>
                <p className="itinerary__description">{itinerary.description}</p>
              </div>
            )}

            <Stats itinerary={itinerary} hasDescription={!!itinerary.description} t={t} />
            {isMyItinerary && <TripLists itineraryId={itinerary.id} />}
            {isMyItinerary && !hasPlaces && !justPublished && (
              <div className="itinerary__places-empty">
                <h2 className="itinerary__section-title">{t("itinerary.noPlacesYet")}</h2>
                <p>{t("itinerary.noPlacesYetText")}</p>
                <Link to={addPlacesPath} className="btn btn--primary">{t("itinerary.addPlaces")}</Link>
              </div>
            )}
            <Places itinerary={itinerary} onHoverPlace={setHoveredPlaceIndex} onPlaceClick={handlePlaceClick} selectedPlaceIndex={selectedPlaceIndex} t={t} />
          </div>

          <aside className="itinerary__sidebar">
            <div className="itinerary__sidebar-sticky">
              <h2 className="itinerary__section-title">{t("itinerary.tripArea")}</h2>
              <Map location={itinerary?.location} places={itinerary?.places} hoveredPlaceIndex={hoveredPlaceIndex ?? selectedPlaceIndex} panToRef={mapPanToRef} />
            </div>
          </aside>
        </div>

        <div className="itinerary__comments" id="comments">
          <Comments itineraryId={itinerary.id} itineraryOwnerId={itinerary.userId} isAuthenticated={isAuthenticated} />
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={handleRemove}
        loading={isDeleting}
        title={t("itinerary.confirmDeletion")}
        description={t("itinerary.deleteDesc")}
        confirmText={t("itinerary.delete")}
        type="danger"
      />
      <ReportModal isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} targetType="itinerary" targetId={itinerary.id} />
    </section>
  );

  async function handleRemove() {
    setIsDeleting(true);
    try {
      await deleteItinerary(itinerary.id);
      toast.success(t("itinerary.deletedSuccess"), DELETION_TOAST_OPTIONS);
      navigate(`/profile/${userMe?.id}`);
      dispatch(setUserInfo(itinerary?.userId));
      dispatch(setUserInfoItineraries());
    } catch {
      toast.error(t("itinerary.deleteFailed"));
      setIsDeleting(false);
    }
  }
};

const Hero = ({
  itinerary,
  userItinerary,
  isFavorite,
  setIsFavorite,
  isAuthenticated,
  navigate,
  isMyItinerary,
  setIsModalOpen,
  onReport,
  onShare,
  t,
}) => {
  const { i18n } = useTranslation();
  const location = useLocation();
  const loginState = returnToState(location);
  const { isLiked, likesCount, handleToggleLike } = useLike(itinerary.id, itinerary.likesCount);
  const goBack = useGoBack(EXPLORE_PATH);
  const isSavingRef = useRef(false);
  const [confirmingClone, setConfirmingClone] = useState(false);
  const [cloning, setCloning] = useState(false);

  // Said before it happens: a copy appears in their trips and they are taken to edit it.
  const requestClone = () => {
    if (!isAuthenticated) { navigate("/login", { state: loginState }); return; }
    setConfirmingClone(true);
  };

  const handleClone = async () => {
    setCloning(true);
    try {
      const cloned = await cloneItinerary(itinerary.id);
      trackEvent(ANALYTICS_EVENTS.TRIP_CLONED);
      toast.success(t("itinerary.cloneSuccess"));
      navigate(cloned.source === "experience" ? `/experience/edit/${cloned.id}` : `/itinerary/edit/${cloned.id}`);
    } catch {
      toast.error(t("itinerary.cloneFailed"));
      setConfirmingClone(false);
    } finally {
      setCloning(false);
    }
  };

  const handleSave = async () => {
    if (!isAuthenticated) { navigate("/login", { state: loginState }); return; }
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    const wasFavorite = isFavorite;
    setIsFavorite(!wasFavorite);
    try {
      if (!wasFavorite) {
        await addFavorite(itinerary.id);
        trackEvent(ANALYTICS_EVENTS.TRIP_SAVED);
        toast.success(t("itinerary.addedToFavorites"));
      } else {
        await removeFavorite(itinerary.id);
        toast.success(t("itinerary.removedFromFavorites"));
      }
    } catch {
      setIsFavorite(wasFavorite);
      toast.error(t("itinerary.errorFavorites"));
    } finally {
      isSavingRef.current = false;
    }
  };

  const categoryKey = tripCategoryLabelKey(itinerary?.category);

  return (
    <div className="itinerary__hero">
      <HeroCarousel
        images={[
          optimizedImageUrl(ownCoverPhotoUrl(itinerary), { width: 1600 }) || heroImage,
          ...(itinerary?.images ?? []).map((image) => optimizedImageUrl(image.photoUrl, { width: 1600 })),
        ]}
      />
      <div className="itinerary__hero-overlay" />

      <div className="itinerary__hero-back">
        <button type="button" className="action-icon-btn" onClick={goBack} title={t("common.back")} aria-label={t("common.back")}>
          <MdArrowBack />
        </button>
      </div>

      <div className="itinerary__hero-content">
        {categoryKey && categoryKey !== OTHER_CATEGORY_KEY && (
          <span className="itinerary__badge">{t(categoryKey)}</span>
        )}
        {itinerary.vehicleType && (
          <span className="itinerary__badge">{VEHICLE_TYPE_EMOJI[itinerary.vehicleType]} {t(`vehicle.types.${itinerary.vehicleType}`)}</span>
        )}
        {isMyItinerary && itinerary.isPublic === false && (
          <span className="itinerary__badge itinerary__badge--private">🔒 {t("itinerary.privateOwnerBadge")}</span>
        )}
        <h1 className="itinerary__hero-title">{itinerary.title}</h1>
        <div className="itinerary__hero-meta">
          {userItinerary && (
          <Link to={`/profile/${userItinerary.id}`} className="itinerary__hero-author">
            {userItinerary.avatarUrl ? (
              <img src={optimizedImageUrl(userItinerary.avatarUrl, { width: 48 })} alt={userItinerary.username} className="itinerary__hero-avatar" />
            ) : (
              <span className="itinerary__hero-avatar itinerary__hero-avatar--fallback">
                {userItinerary?.username?.charAt(0).toUpperCase()}
              </span>
            )}
            <span>@{userItinerary.username}</span>
          </Link>
          )}
          {itinerary.startDate && itinerary.endDate && (
            <span className="itinerary__hero-date">
              <MdOutlineCalendarMonth />
              {formatTripDates(itinerary.startDate, itinerary.endDate, i18n.language)}
            </span>
          )}
        </div>
        {!isMyItinerary && (
          <button type="button" className="itinerary__clone-btn" onClick={requestClone}>
            <FaClone aria-hidden="true" />
            {t("itinerary.cloneToMyTrips")}
          </button>
        )}
        <CoverCredit credit={itinerary.photoCredit} />
      </div>

      <div className="itinerary__hero-actions">
        <button
          type="button"
          className={`action-icon-btn itinerary__like-btn ${isLiked ? "active" : ""}`}
          onClick={handleToggleLike}
          title={isLiked ? t("itinerary.unlike") : t("itinerary.like")}
          aria-label={t("itinerary.like")}
          aria-pressed={Boolean(isLiked)}
        >
          {isLiked ? <FaHeart /> : <FaRegHeart />}
          <span className="itinerary__like-count">{likesCount}</span>
        </button>
        <button type="button" className="action-icon-btn" onClick={onShare} title={t("itinerary.shareTrip")} aria-label={t("itinerary.shareTrip")}>
          <MdOutlineShare />
        </button>
        {isMyItinerary ? (
          <TripActionsMenu
            items={[
              {
                key: "edit",
                label: t("common.edit"),
                Icon: FaEdit,
                to: itinerary.source === 'experience' ? `/experience/edit/${itinerary.id}` : `/itinerary/edit/${itinerary.id}`,
              },
              { key: "clone", label: t("itinerary.cloneTrip"), Icon: FaClone, onSelect: requestClone },
              { key: "delete", label: t("common.delete"), Icon: FaTrashAlt, onSelect: () => setIsModalOpen(true), danger: true },
            ]}
          />
        ) : (
          <>
            <button
              type="button"
              className={`action-icon-btn ${isFavorite ? "saved" : ""}`}
              onClick={handleSave}
              title={isFavorite ? t("itinerary.unsaveTrip") : t("itinerary.saveTrip")}
              aria-label={t("itinerary.saveTrip")}
              aria-pressed={Boolean(isFavorite)}
            >
              {isFavorite ? <FaBookmark /> : <FaRegBookmark />}
            </button>
            {isAuthenticated && (
              <TripActionsMenu items={[{ key: "report", label: t("report.button"), Icon: IoFlagOutline, onSelect: onReport }]} />
            )}
          </>
        )}
      </div>
      <Modal
        isOpen={confirmingClone}
        onClose={() => setConfirmingClone(false)}
        onConfirm={handleClone}
        title={t("itinerary.cloneConfirmTitle")}
        description={t("itinerary.cloneConfirmDesc")}
        confirmText={t("itinerary.cloneToMyTrips")}
        loading={cloning}
      />
    </div>
  );
};

const Stats = ({ itinerary, hasDescription, t }) => {
  const { i18n } = useTranslation();
  const currencySymbol = getCurrencySymbol(itinerary.currency);
  const hasBudget = itinerary.budget !== null && itinerary.budget !== undefined && itinerary.budget !== "";
  const budget = parseFloat(itinerary.budget);
  // Both with the currency, as the language writes it: "500 € · 250 € por persona".
  const money = (amount) => formatBudgetAmount(amount, itinerary.currency, i18n.language);
  const perPerson =
    hasBudget && itinerary.numberOfPeople > 1 && !isNaN(budget)
      ? money(budget / itinerary.numberOfPeople)
      : null;
  return (
    <div className={`itinerary__stats${hasDescription ? " itinerary__stats--separated" : ""}`}>
      {itinerary.location?.name && (
        <div className="itinerary__stat">
          <div className="itinerary__stat-icon"><MdOutlineLocationOn /></div>
          <span className="itinerary__stat-label">{t("itinerary.destination")}</span>
          <span className="itinerary__stat-value">{itinerary.location.label || itinerary.location.name}</span>
        </div>
      )}
      <div className="itinerary__stat">
        <div className="itinerary__stat-icon"><MdOutlineCalendarMonth /></div>
        <span className="itinerary__stat-label">{t("itinerary.duration")}</span>
        <span className="itinerary__stat-value">{itinerary.tripTotalDays} {itinerary.tripTotalDays === 1 ? t("itinerary.day") : t("itinerary.days")}</span>
      </div>
      <div className="itinerary__stat">
        <div className="itinerary__stat-icon">
          {currencySymbol ? <span style={{ fontWeight: 700, lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>{currencySymbol}</span> : <MdOutlineAttachMoney />}
        </div>
        <span className="itinerary__stat-label">{t("itinerary.budget")}</span>
        <span className="itinerary__stat-value">
          {hasBudget ? (
            <>
              {isNaN(budget) ? itinerary.budget : money(budget)}
              {perPerson && (
                <span className="itinerary__stat-subvalue">
                  {` · ${t("itinerary.perPersonAmount", { amount: perPerson })}`}
                </span>
              )}
            </>
          ) : t("itinerary.budgetNotSpecified")}
        </span>
      </div>
      <div className="itinerary__stat">
        <div className="itinerary__stat-icon"><GoPeople /></div>
        <span className="itinerary__stat-label">{t("itinerary.travelers")}</span>
        <span className="itinerary__stat-value">{itinerary.numberOfPeople} {itinerary.numberOfPeople === 1 ? t("itinerary.person") : t("itinerary.people")}</span>
      </div>
    </div>
  );
};

const Places = ({ itinerary, onHoverPlace, onPlaceClick, selectedPlaceIndex, t }) => {
  if (!itinerary.places?.length) return null;

  // Build day groups preserving global index for map interaction
  const dayMap = {};
  itinerary.places.forEach((place, globalIndex) => {
    const day = place.dayNumber ?? 1;
    if (!dayMap[day]) dayMap[day] = [];
    dayMap[day].push({ place, globalIndex });
  });
  const dayNumbers = Object.keys(dayMap).map(Number).sort((a, b) => a - b);
  const isMultiDay = dayNumbers.length > 1;

  return (
    <div className="itinerary__places">
      <h2 className="itinerary__section-title">
        {t("itinerary.places")} ({itinerary.places.length})
      </h2>
      {isMultiDay ? (
        dayNumbers.map(day => (
          <div key={day} className="itinerary__day-group">
            <div className="itinerary__day-header">
              <span className="itinerary__day-label">
                {t("itinerary.dayHeader", { n: day })}
              </span>
            </div>
            <div className="itinerary__places-list">
              {dayMap[day].map(({ place, globalIndex }, position) => (
                <Place
                  key={globalIndex}
                  place={place}
                  number={position + 1}
                  isSelected={selectedPlaceIndex === globalIndex}
                  onMouseEnter={() => onHoverPlace(globalIndex)}
                  onMouseLeave={() => onHoverPlace(null)}
                  onClick={() => onPlaceClick(globalIndex)}
                />
              ))}
            </div>
          </div>
        ))
      ) : (
        <div className="itinerary__places-list">
          {itinerary.places.map((place, index) => (
            <Place
              key={index}
              place={place}
              number={index + 1}
              isSelected={selectedPlaceIndex === index}
              onMouseEnter={() => onHoverPlace(index)}
              onMouseLeave={() => onHoverPlace(null)}
              onClick={() => onPlaceClick(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const Place = ({ place, number, onMouseEnter, onMouseLeave, onClick, isSelected }) => {
  const { t } = useTranslation();
  const directionsUrl = placeDirectionsUrl(place);
  const Icon = getCategoryIcon(place.category) || FaCity;
  const hasBody = place.description || place.address;
  // The link sits beside the button that selects the place, not inside it: a button has no links within.
  return (
    <div
      className={`place${hasBody ? "" : " place--compact"}${isSelected ? " place--selected" : ""}${directionsUrl ? " place--with-directions" : ""}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      <div
        className="place__content"
        role="button"
        tabIndex={0}
        aria-pressed={isSelected}
        onFocus={onMouseEnter}
        onBlur={onMouseLeave}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
          event.preventDefault();
          onClick();
        }}
      >
        <div className="place__header">
          <span className="place__number">{number}</span>
          <Icon className="place__icon" />
          <h3 className="place__name">{place.name}</h3>
        </div>
        {place.description && (
          <p className="place__description">{place.description}</p>
        )}
        {place.address && (
          <p className="place__address">{place.address}</p>
        )}
      </div>
      {directionsUrl && (
        <a
          className="place__directions"
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={t("itinerary.directions")}
          aria-label={t("itinerary.directions")}
          onClick={(event) => event.stopPropagation()}
        >
          <MdOutlineDirections aria-hidden="true" />
        </a>
      )}
    </div>
  );
};

export default Itinerary;
