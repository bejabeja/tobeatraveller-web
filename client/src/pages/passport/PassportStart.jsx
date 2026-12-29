import { IoChevronForward } from "react-icons/io5";
import { Link } from "react-router-dom";
import { trackEvent } from "../../utils/analytics";
import { ANALYTICS_EVENTS, PASSPORT_START_STEPS } from "../../utils/analyticsEvents";

const track = (step) => trackEvent(ANALYTICS_EVENTS.PASSPORT_START_STEP_CLICKED, { step });

const StepText = ({ title, hint }) => (
  <>
    <span className="passport__step-text">
      <strong>{title}</strong>
      <span>{hint}</span>
    </span>
    <IoChevronForward aria-hidden="true" />
  </>
);

// Shown to the owner until their first stamp: how to get it, and honest about which way earns
// one (marked countries show but don't).
const PassportStart = ({ onDeclare, t }) => (
  <section className="passport__section" aria-labelledby="passport-start">
    <h2 id="passport-start" className="passport__section-title">{t("passport.startTitle")}</h2>
    <p className="passport__hint">{t("passport.startIntro")}</p>
    <ul className="passport__steps">
      <li>
        <Link to="/create-itinerary" className="passport__step" onClick={() => track(PASSPORT_START_STEPS.TRIP)}>
          <StepText title={t("passport.startTrip")} hint={t("passport.startTripHint")} />
        </Link>
      </li>
      <li>
        <Link to="/van-log" className="passport__step" onClick={() => track(PASSPORT_START_STEPS.VAN_LOG)}>
          <StepText title={t("passport.startExpense")} hint={t("passport.startLogHint")} />
        </Link>
      </li>
      <li>
        <Link to="/life-diary" className="passport__step" onClick={() => track(PASSPORT_START_STEPS.DIARY)}>
          <StepText title={t("passport.startDiary")} hint={t("passport.startLogHint")} />
        </Link>
      </li>
      <li>
        <button type="button" className="passport__step" onClick={() => { track(PASSPORT_START_STEPS.DECLARE); onDeclare(); }}>
          <StepText title={t("passport.startDeclare")} hint={t("passport.startDeclareHint")} />
        </button>
      </li>
    </ul>
  </section>
);

export default PassportStart;
