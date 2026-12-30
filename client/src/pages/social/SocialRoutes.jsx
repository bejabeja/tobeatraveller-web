import { useTranslation } from "react-i18next";
import { IoChevronForward, IoLocationOutline } from "react-icons/io5";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import LoadError from "../../components/loadError/LoadError";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useVanTrips } from "../../hooks/useVanTrips";
import { selectIsAuthenticated } from "../../store/auth/authSelectors";
import { EXPLORE_PATH } from "../../utils/exploreUrlState";
import { OPEN_CALCULATOR_PATH, OPEN_CHECKLIST_PATH } from "../../utils/openToolPaths";
import { optimizedImageUrl } from "../../utils/imageUrl";
import { tripPlace } from "../../utils/tripPlace";
import "./SocialRoutes.scss";

// With the way to all of them, three full rows on a computer.
const ROUTES_SHOWN = 8;
const PHOTO_WIDTH = 640;

// Where the link of the Instagram and TikTok profiles leads: the latest routes of the official account.
const SocialRoutes = () => {
  const { t, i18n } = useTranslation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { trips, isLoading, hasError, retry } = useVanTrips(ROUTES_SHOWN);
  const routes = trips.filter(({ user }) => user?.role === "official");
  usePageMeta({ title: t("social.title"), description: t("social.text") });

  return (
    <div className="social-routes section__container">
      <header className="social-routes__header">
        <div>
          <h1 className="social-routes__title">{t("social.title")}</h1>
          <p className="social-routes__text">{t("social.text")}</p>
        </div>
        {!isAuthenticated && (
          <div className="social-routes__join">
            <Link to="/register" className="btn btn--primary">{t("landing.create")}</Link>
            <p>{t("social.note")}</p>
          </div>
        )}
      </header>

      {hasError && <LoadError message={t("social.loadError")} onRetry={retry} />}

      <ul className="social-routes__list" aria-busy={isLoading}>
        {isLoading && Array.from({ length: 3 }, (_, index) => (
          <li key={index} className="skeleton social-routes__skeleton" />
        ))}
        {!isLoading && routes.map((route) => (
          <li key={route.id}>
            <Link to={`/itinerary/${route.id}`} className="social-routes__card">
              <img className="social-routes__photo" src={optimizedImageUrl(route.photoUrl, { width: PHOTO_WIDTH })} alt="" />
              <span className="social-routes__body">
                <span className="social-routes__kind"><IoLocationOutline aria-hidden="true" /> {t("social.route")}</span>
                <strong className="social-routes__name">{route.title}</strong>
                <span className="social-routes__detail">
                  {[t("itineraryForm.dayCount", { count: route.tripTotalDays }), tripPlace(route.location, i18n.language)].filter(Boolean).join(" · ")}
                </span>
                <span className="social-routes__see" aria-hidden="true">{t("social.seeRoute")}</span>
              </span>
              <IoChevronForward className="social-routes__chevron" aria-hidden="true" />
            </Link>
          </li>
        ))}
        {!isLoading && (
          <li>
            <Link to={EXPLORE_PATH} className="social-routes__all">
              <strong className="social-routes__name">{t("social.allTitle")}</strong>
              <span className="social-routes__detail">{t("social.allText")}</span>
              <span className="social-routes__see" aria-hidden="true">{t("nav.exploreRoutes")}</span>
            </Link>
          </li>
        )}
      </ul>

      <section className="social-routes__tools">
        <h2>{t("social.tools")}</h2>
        <Link to={OPEN_CHECKLIST_PATH}>{t("openTools.checklist.title")} <IoChevronForward aria-hidden="true" /></Link>
        <Link to={OPEN_CALCULATOR_PATH}>{t("openTools.calculator.title")} <IoChevronForward aria-hidden="true" /></Link>
      </section>
    </div>
  );
};

export default SocialRoutes;
