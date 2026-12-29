import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { EXPLORE_PATH } from "../../utils/exploreUrlState";
import { optimizedImageUrl } from "../../utils/imageUrl";
import { tripPlace } from "../../utils/tripPlace";
import LoadError from "../loadError/LoadError";

const PHOTO_WIDTH = 640;
const SKELETONS = 3;

const LandingRoutes = ({ vanTrips: { trips, total, isLoading, hasError, retry } }) => {
  const { t, i18n } = useTranslation();
  const isFirstLoad = isLoading && trips.length === 0;

  return (
    <section className="landing__routes">
      <h2 className="landing__heading">{t("landing.routesTitle")}</h2>
      <p className="landing__lead">{t("landing.routesText")}</p>
      {hasError ? <LoadError message={t("explore.errorMsg")} onRetry={retry} retryLabel={t("explore.tryAgain")} /> : (
        <>
          <ul className="landing__row landing__row--routes" aria-busy={isLoading}>
            {isFirstLoad && Array.from({ length: SKELETONS }, (_, index) => (
              <li key={index} className="skeleton landing__route-skeleton" />
            ))}
            {trips.map((route) => (
              <li key={route.id}>
                <Link to={`/itinerary/${route.id}`} className="landing__route">
                  <span className="landing__route-media">
                    <img className="landing__route-photo" src={optimizedImageUrl(route.photoUrl, { width: PHOTO_WIDTH })} alt="" loading="lazy" />
                    {route.tripTotalDays > 0 && (
                      <span className="landing__route-days">{t("itineraryForm.dayCount", { count: route.tripTotalDays })}</span>
                    )}
                  </span>
                  <span className="landing__small">{tripPlace(route.location, i18n.language)}</span>
                  <strong className="landing__route-title">{route.title}</strong>
                </Link>
              </li>
            ))}
          </ul>
          {total > 0 && <Link to={EXPLORE_PATH} className="landing__all">{t("landing.seeAll", { total })}</Link>}
        </>
      )}
    </section>
  );
};

export default LandingRoutes;
