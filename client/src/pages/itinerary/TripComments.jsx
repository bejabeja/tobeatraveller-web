import { useEffect, useState } from "react";
import { IoChevronBackOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import { isNotFoundError } from "@tobeatraveller/shared";
import GuestMenu from "../../components/navbar/GuestMenu";
import Comments from "../../components/itineraries/comments/Comments";
import { useGoBack } from "../../hooks/useGoBack";
import { useIsPhone } from "../../hooks/useScreen";
import { usePageMeta } from "../../hooks/usePageMeta";
import { getItineraryById } from "../../services/itinerary";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import Error from "../error/Error";
import NotFound from "../error/NotFound";
import ItinerarySkeleton from "./ItinerarySkeleton";
import "./TripComments.scss";

// The comments of a trip on a page of their own, with the field always at hand.
const TripComments = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isPhone = useIsPhone();
  const goBack = useGoBack(`/itinerary/${id}`);
  const [itinerary, setItinerary] = useState(null);
  const [error, setError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  usePageMeta({ title: itinerary && `${t("comments.title")} · ${itinerary.title}` });

  useEffect(() => {
    let cancelled = false;
    setItinerary(null);
    setError(null);
    getItineraryById(id)
      .then((trip) => { if (!cancelled) setItinerary(trip); })
      .catch((loadError) => { if (!cancelled) setError(loadError); });
    return () => { cancelled = true; };
  }, [id, loadAttempt]);

  if (isNotFoundError(error)) return <NotFound message={t("errors.itineraryNotFoundOrPrivate")} />;
  if (error) return <Error message={t("errors.itineraryLoad")} onRetry={() => setLoadAttempt((count) => count + 1)} />;
  if (!itinerary) return <ItinerarySkeleton />;

  return (
    <section className="trip-comments section__container">
      <Comments
        itineraryId={itinerary.id}
        itineraryOwnerId={itinerary.userId}
        isAuthenticated={isAuthenticated}
        header={(count) => (
          <header>
            <div className="trip-comments__heading">
              <button type="button" className="trip-comments__back" onClick={goBack} aria-label={t("common.back")}>
                <IoChevronBackOutline aria-hidden="true" />
              </button>
              <h1 className="trip-comments__title">{t("comments.title")} · {count}</h1>
              {isPhone && !isAuthenticated && <GuestMenu />}
            </div>
            <Link to={`/itinerary/${itinerary.id}`} className="trip-comments__trip">{itinerary.title}</Link>
          </header>
        )}
      />
    </section>
  );
};

export default TripComments;
