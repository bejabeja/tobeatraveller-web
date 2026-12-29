import { IoChevronBack } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { STEP_META } from "./tripFormSteps";

// Which step of the form they are on, and the way back.
const StepHeader = ({ step, onBack }) => {
  const { t } = useTranslation();
  const { titleKey, hintKey } = STEP_META[step];

  return (
    <>
      <div className="plan-trip-page__bar">
        <button type="button" className="plan-trip-page__icon-btn" onClick={onBack} aria-label={t("itinerary.backStep")}>
          <IoChevronBack aria-hidden="true" />
        </button>
        <span className="plan-trip-page__step">{t("itinerary.stepOf", { current: step + 1, total: STEP_META.length })}</span>
      </div>
      <div className="plan-trip-page__progress" aria-hidden="true">
        {STEP_META.map((meta, index) => <span key={meta.titleKey} className={index <= step ? "is-done" : undefined} />)}
      </div>
      <div>
        <h1 className="plan-trip-page__title">{t(`planTrip.${titleKey}`)}</h1>
        <p className="plan-trip-page__hint">{t(`planTrip.${hintKey}`)}</p>
      </div>
    </>
  );
};

export default StepHeader;
