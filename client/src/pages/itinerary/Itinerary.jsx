import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { isNotFoundError, isOfficialAccount, ownCoverPhotoUrl, placeName } from "@tobeatraveller/shared";
import GuestIntro from "../../components/guestIntro/GuestIntro";
import TripMap from "../../components/itineraries/map/TripMap";
import PublishedNotice from "../../components/itineraries/PublishedNotice.jsx";
import TripLists from "../../components/itineraries/TripLists.jsx";
import Modal from "../../components/modal/Modal.jsx";
import ReportModal from "../../components/report/ReportModal.jsx";
import JsonLd from "../../components/seo/JsonLd.jsx";
import { useIsScrolledPast } from "../../hooks/useIsScrolledPast";
import { useIsPhone, useIsTablet } from "../../hooks/useScreen";
import { usePageMeta } from "../../hooks/usePageMeta.js";
import { useTripRoads } from "../../hooks/useTripRoads";
import { useTripVisibility } from "../../hooks/useTripVisibility";
import { cloneItinerary, deleteItinerary, getItineraryById } from "../../services/itinerary.js";
import { getUserById } from "../../services/users.js";
import { selectAuthUser, selectIsAuthenticated } from "../../store/auth/authSelectors";
import { setUserInfo, setUserInfoItineraries } from "../../store/user/userInfoActions.js";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS, TRIP_SHARE_SOURCES } from "../../utils/analyticsEvents";
import { countOfficialRoute } from "../../utils/visitCount";
import { optimizedImageUrl } from "../../utils/imageUrl.js";
import { buildItineraryJsonLd } from "../../utils/jsonLd.js";
import { DELETION_TOAST_OPTIONS } from "../../utils/toastOptions";
import { tripEditPath } from "../../utils/tripEditPath";
import Error from "../error/Error.jsx";
import NotFound from "../error/NotFound.jsx";
import { EDIT_PLACES_SECTION_ID } from "./edit/editSections";
import CommentsLink from "./CommentsLink";
import ItinerarySkeleton from "./ItinerarySkeleton.jsx";
import OwnTripActions from "./OwnTripActions";
import ShareTripSheet from "./ShareTripSheet";
import TripDays from "./TripDays";
import TripDescription from "./TripDescription";
import TripHero from "./TripHero";
import TripSpending from "./TripSpending";
import SaveTrip from "./SaveTrip";
import SaveTripBar from "./SaveTripBar";
import TripSummary from "./TripSummary";
import "../../components/toolPage/ToolPage.scss";
import "./Itinerary.scss";

const Itinerary = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  // From the session, known from the start: their profile comes later, or not at all.
  const authUser = useSelector(selectAuthUser);
  const isPhone = useIsPhone();
  const isTablet = useIsTablet();
  const isDesktop = !isPhone && !isTablet;
  const isGuest = !useSelector(selectIsAuthenticated);
  const [saveRef, isPastSave] = useIsScrolledPast();

  const [itinerary, setItinerary] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [author, setAuthor] = useState(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  // Where they asked to share it from, while its sheet is open.
  const [shareSource, setShareSource] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      setAuthor(null);
      try {
        const itineraryData = await getItineraryById(id);
        if (cancelled) return;
        setItinerary(itineraryData);
        // The trip shows without waiting for its author, a second trip to the API; the author
        // fills in when they arrive, and the trip is still worth showing if they never do.
        getUserById(itineraryData.userId)
          .then((userData) => {
            if (cancelled) return;
            setAuthor(userData);
            if (isOfficialAccount(userData)) countOfficialRoute(itineraryData.originalTitle);
          })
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

  const roads = useTripRoads(itinerary?.places?.length > 1 ? itinerary.id : null);
  const isMine = Boolean(itinerary) && authUser?.id === itinerary.userId;

  const itineraryDescription = itinerary?.description
    || (itinerary && t("itinerary.metaDescriptionFallback", {
      count: itinerary.tripTotalDays,
      destination: placeName(itinerary.location) || t("itinerary.metaDestinationFallback"),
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
    author,
    description: itineraryDescription,
    image: itineraryImage,
    url: itinerary && window.location.href,
  });

  const { setPublic, isChanging } = useTripVisibility(
    itinerary?.id,
    (isPublic) => setItinerary((current) => ({ ...current, isPublic })),
  );

  if (loading) return <ItinerarySkeleton />;
  if (error) {
    // Asking again cannot bring back a trip that does not exist or is private.
    if (error === "notFound") return <NotFound message={t("errors.itineraryNotFoundOrPrivate")} />;
    return <Error message={t("errors.itineraryLoad")} onRetry={() => setLoadAttempt((count) => count + 1)} />;
  }

  const justPublished = isMine && Boolean(location.state?.justPublished);
  const hasPlaces = Boolean(itinerary.places?.length);
  // The editor of experiences is made of steps, with no places part to jump to.
  const addPlacesPath = itinerary.source === "experience"
    ? tripEditPath(itinerary)
    : `${tripEditPath(itinerary)}#${EDIT_PLACES_SECTION_ID}`;

  // Asked for once: dropped from the history so a reload does not bring it back.
  const dismissPublishedNotice = () => navigate(location.pathname, { replace: true, state: null });

  const removeTrip = async () => {
    setIsDeleting(true);
    try {
      await deleteItinerary(itinerary.id);
      toast.success(t("itinerary.deletedSuccess"), DELETION_TOAST_OPTIONS);
      navigate(`/profile/${authUser?.id}`);
      dispatch(setUserInfo(itinerary.userId));
      dispatch(setUserInfoItineraries());
    } catch {
      toast.error(t("itinerary.deleteFailed"));
      setIsDeleting(false);
    }
  };

  const duplicateTrip = async () => {
    try {
      const copy = await cloneItinerary(itinerary.id);
      trackEvent(ANALYTICS_EVENTS.TRIP_CLONED);
      toast.success(t("itinerary.cloneSuccess"));
      navigate(tripEditPath(copy));
    } catch {
      toast.error(t("itinerary.cloneFailed"));
    }
  };

  const isAsking = justPublished || !hasPlaces;
  const shareTrip = () => setShareSource(TRIP_SHARE_SOURCES.TRIP_PAGE);
  // On a phone the buttons under the cover have no room for it.
  const ownShareOnCover = isPhone && itinerary.isPublic !== false && !isAsking;

  const overview = (
    <div className="itinerary__overview">
      <TripMap location={itinerary.location} places={itinerary.places} roads={roads} />
    </div>
  );
  const placesEmpty = isMine && !hasPlaces && !justPublished && (
    <div className="itinerary__places-empty">
      <h2 className="itinerary__section-title">{t("itinerary.noPlacesYet")}</h2>
      <p>{t("itinerary.noPlacesYetText")}</p>
      <Link to={addPlacesPath} className="btn btn--primary">{t("itinerary.addPlaces")}</Link>
    </div>
  );
  const tripDaysList = <TripDays key={itinerary.id} places={itinerary.places ?? []} roads={roads} editPath={isMine ? addPlacesPath : null} />;

  const hasSaveBar = isGuest && !isPhone && !isMine;

  return (
    <section className={`itinerary break-text ${isMine ? "itinerary--own" : "itinerary--with-bar"}`} data-readable={itinerary.isPublic !== false || undefined}>
      {itineraryJsonLd && <JsonLd data={itineraryJsonLd} />}
      <TripHero
        itinerary={itinerary}
        author={author}
        isMine={isMine}
        saveRef={saveRef}
        onShare={isMine && !ownShareOnCover ? undefined : shareTrip}
        onReport={() => setIsReportOpen(true)}
        onDuplicate={duplicateTrip}
        onDelete={() => setIsConfirmingDelete(true)}
      />

      {/* Only once the button of the page is out of sight: never both at once. */}
      {hasSaveBar && isPastSave && <SaveTripBar itinerary={itinerary} author={author} />}

      <div className="section__container itinerary__content">
        {justPublished && (
          <PublishedNotice
            isPublic={itinerary.isPublic !== false}
            hasPlaces={hasPlaces}
            addPlacesPath={addPlacesPath}
            onPublish={() => setPublic(true)}
            isPublishing={isChanging}
            onShare={() => setShareSource(TRIP_SHARE_SOURCES.PUBLISHED_PROMPT)}
            onDismiss={dismissPublishedNotice}
          />
        )}
        {isMine && (
          <OwnTripActions
            itinerary={itinerary}
            isAsking={isAsking}
            onSetPublic={setPublic}
            isChangingVisibility={isChanging}
            onShare={isPhone ? undefined : shareTrip}
          />
        )}
        {!isMine && (
          <div className="itinerary__figures">
            <TripSummary itinerary={itinerary} />
            {isTablet && <SaveTrip itinerary={itinerary} author={author} ref={saveRef} />}
          </div>
        )}

        {isMine && isDesktop ? (
          <div className="tool-columns itinerary__columns">
            <div className="tool-columns__main">
              {itinerary.description && <TripDescription text={itinerary.description} />}
              {placesEmpty}
              {tripDaysList}
            </div>
            <div className="tool-columns__side">
              <TripSpending itinerary={itinerary} />
              <TripSummary itinerary={itinerary} />
              {!hasPlaces && overview}
              <TripLists itineraryId={itinerary.id} />
            </div>
          </div>
        ) : (
          <>
            {isMine && <TripSummary itinerary={itinerary} />}
            {isGuest && !isPhone && <GuestIntro />}
            <div className="itinerary__top">
              {itinerary.description && <TripDescription text={itinerary.description} />}
              {/* Each day has its own map: without room beside the text, the whole trip's would push the route down. */}
              {(isDesktop || !hasPlaces) && overview}
            </div>
            {isGuest && isPhone && <GuestIntro />}

            {placesEmpty}
            {tripDaysList}

            {isMine && <TripSpending itinerary={itinerary} />}
            {isMine && <TripLists itineraryId={itinerary.id} />}
          </>
        )}
        <CommentsLink itinerary={itinerary} />
      </div>

      <Modal
        isOpen={isConfirmingDelete}
        onClose={() => setIsConfirmingDelete(false)}
        onConfirm={removeTrip}
        loading={isDeleting}
        title={t("itinerary.deleteTitle", { title: itinerary.title })}
        description={t("itinerary.deleteDesc")}
        confirmText={t("itinerary.deleteItinerary")}
        type="danger"
      />
      <ReportModal isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} targetType="itinerary" targetId={itinerary.id} />
      {shareSource && <ShareTripSheet itinerary={itinerary} source={shareSource} onClose={() => setShareSource(null)} />}
    </section>
  );
};

export default Itinerary;
