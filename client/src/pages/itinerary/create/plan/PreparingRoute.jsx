import { useEffect, useState } from "react";
import { IoCheckmark } from "react-icons/io5";
import { useTranslation } from "react-i18next";

const PREPARING_STEPS = ["preparingPlaces", "preparingDays", "preparingNights"];
const LAST_STEP = PREPARING_STEPS.length - 1;
// The API does not say how far it is: the steps are ticked by the time a route usually takes.
const STEP_MS = 6000;

const ROUTE_DOTS = [[92, 133.9], [111.8, 123.1], [103.6, 104.8], [83.8, 94.3], [95.5, 76.9]];

// The brand's symbol (logo-mark.svg), with its route drawn again and again while it waits.
const RouteSymbol = () => (
  <svg className="preparing-route__symbol" viewBox="0 0 200 200" aria-hidden="true">
    <circle className="preparing-route__symbol-wave" cx="100" cy="100" r="100" />
    <circle className="preparing-route__symbol-ground" cx="100" cy="100" r="100" />
    <circle cx="58" cy="140" r="17" />
    {ROUTE_DOTS.map(([cx, cy], index) => (
      <circle key={cx} className={`preparing-route__symbol-dot preparing-route__symbol-dot--${index + 1}`} cx={cx} cy={cy} r="7.5" />
    ))}
    <circle className="preparing-route__symbol-goal" cx="138" cy="62" r="21" />
  </svg>
);

const PreparingRoute = ({ destinationName, onCancel }) => {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(0);

  // The last one is never ticked: it goes on until the route comes and takes the place of this screen.
  useEffect(() => {
    if (currentStep === LAST_STEP) return undefined;
    const timer = setTimeout(() => setCurrentStep(currentStep + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [currentStep]);

  return (
    <div className="preparing-route">
      <RouteSymbol />
      <h1 className="plan-trip-page__title" tabIndex={-1}>{t("planTrip.preparingTitle", { destination: destinationName })}</h1>
      <ul className="preparing-route__steps">
        {PREPARING_STEPS.map((step, index) => {
          const isDone = index < currentStep;
          const state = isDone ? "done" : index === currentStep ? "current" : "next";
          return (
            <li key={step} className={`preparing-route__step preparing-route__step--${state}`} aria-current={state === "current" ? "step" : undefined}>
              <span className="preparing-route__mark" aria-hidden="true">{isDone && <IoCheckmark />}</span>
              {t(`planTrip.${step}`)}
            </li>
          );
        })}
      </ul>
      <p className="preparing-route__wait" role="status">{t("planTrip.preparingWait")}</p>
      <button type="button" className="btn btn--ghost" onClick={onCancel}>{t("common.cancel")}</button>
    </div>
  );
};

export default PreparingRoute;
