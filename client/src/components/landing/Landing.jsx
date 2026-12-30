import { IoDocumentTextOutline, IoMoonOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { dayLeg, tripDays, placeName } from "@tobeatraveller/shared";
import { useExampleRoute } from "../../hooks/useExampleRoute";
import { useUnfinishedDraft } from "../../hooks/useUnfinishedDraft";
import { useVanTrips } from "../../hooks/useVanTrips";
import { EXPLORE_PATH } from "../../utils/exploreUrlState";
import Notice from "../notice/Notice";
import LandingDay from "./LandingDay";
import LandingRoutes from "./LandingRoutes";
import LandingTools from "./LandingTools";
import { useDayFacts } from "./useDayFacts";
import "./Landing.scss";

const STEPS = ["step1", "step2", "step3"];

// The first day of a real route, over the photo of the van.
const FirstDay = ({ route }) => {
  const { t } = useTranslation();
  const dayFacts = useDayFacts();
  const [firstDay] = tripDays(route.places);
  if (!firstDay) return null;

  return (
    <div className="landing__first-day">
      <p className="landing__label">{[placeName(route.location), t("itinerary.dayHeader", { n: firstDay.day })].filter(Boolean).join(" · ")}</p>
      <p className="landing__first-day-leg">{dayLeg(firstDay)}</p>
      <p className="landing__small landing__facts">{dayFacts(firstDay)}</p>
      {firstDay.night && (
        <p className="landing__first-day-night"><IoMoonOutline aria-hidden="true" /> {firstDay.night.place.name}</p>
      )}
    </div>
  );
};

// The home page of whoever has no account yet: real routes, one of them inside, and the tools.
const Landing = () => {
  const { t } = useTranslation();
  const vanTrips = useVanTrips();
  const example = useExampleRoute(vanTrips.trips[0]?.id);
  const draft = useUnfinishedDraft();
  const isExampleLoading = example.isLoading || (vanTrips.isLoading && !example.route);

  return (
    <div className="section__container landing" data-readable>
      {draft && (
        <Notice kind="done" Icon={IoDocumentTextOutline}>
          <span data-private>{t("home.draftLabel")}: {draft.name}.</span>{" "}
          <Link to={draft.path} className="btn btn--link">{t("home.draftContinue")}</Link>
        </Notice>
      )}
      <section className="landing__hero">
        <div className="landing__intro">
          <h1 className="landing__title">{t("landing.title")}</h1>
          <p className="landing__text">{t("landing.text")}</p>
        </div>
        <div className="landing__start">
          <div className="landing__actions">
            <Link to="/register" className="btn btn--primary">{t("landing.create")}</Link>
            <Link to={EXPLORE_PATH} className="btn btn--secondary">{t("landing.browse")}</Link>
          </div>
          <p className="landing__note">{t("landing.note")}</p>
        </div>
        <div className="landing__media">
          {/* Preloaded from the page's headers at these same widths (see vercel.json). */}
          <picture>
            <source media="(max-width: 767px)" srcSet="/images/hero-phone.webp" />
            <img className="landing__photo" src="/images/hero.webp" alt={t("landing.heroAlt")} fetchPriority="high" />
          </picture>
          {example.route && <FirstDay route={example.route} />}
        </div>
      </section>

      <LandingRoutes vanTrips={vanTrips} />
      <LandingDay route={example.route} isLoading={isExampleLoading} />
      <LandingTools />

      <section>
        <h2 className="landing__heading">{t("landing.stepsTitle")}</h2>
        <ol className="landing__steps">
          {STEPS.map((step, index) => (
            <li key={step} className="landing__step">
              <span className="landing__step-number" aria-hidden="true">{index + 1}</span>
              <div>
                <h3 className="landing__step-title">{t(`landing.${step}Title`)}</h3>
                <p>{t(`landing.${step}Text`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing__closing">
        <div className="landing__closing-body">
          <h2 className="landing__heading">{t("landing.closingTitle")}</h2>
          <p className="landing__lead">{t("landing.closingText")}</p>
          <Link to="/register" className="btn btn--primary landing__closing-button">{t("landing.create")}</Link>
        </div>
        <img className="landing__closing-photo" src="/images/auth-van.webp" alt="" loading="lazy" />
      </section>
    </div>
  );
};

export default Landing;
