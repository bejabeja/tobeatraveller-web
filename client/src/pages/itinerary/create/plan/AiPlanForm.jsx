import { useTranslation } from "react-i18next";
import { IoAddOutline, IoCheckmark, IoChevronBack, IoCloseOutline, IoRemoveOutline } from "react-icons/io5";
import { AI_INTENTION_MAX_LENGTH, aiPaceOptions } from "@tobeatraveller/shared";
import AiGenerationUpsell from "../../../../components/aiGenerationUpsell/AiGenerationUpsell";
import BrandMark from "../../../../components/brandMark/BrandMark";
import AutocompleteObjectInput from "../../../../components/form/AutocompleteObjectInput";
import Notice from "../../../../components/notice/Notice";
import "../../../../components/segments/Segments.scss";
import { AI_PLAN_MAX_DAYS, ROUTE_INTERESTS } from "./aiPlanOptions";

const ROUTE_CONTENTS = ["getStops", "getKm", "getNights", "getEditable"];

// Only what the AI needs to make a route: the title, the travellers and the budget can wait.
const AiPlanForm = ({
  control, errors, tripDays, onTripDaysChange, startDate, onStartDateChange,
  interests, onToggleInterest, intention, onIntentionChange, pace, onPaceChange,
  onClose, onBackToRoute, onSubmit, onPlanByHand, withoutAI, failure,
}) => {
  const { t } = useTranslation();
  const paceDescription = aiPaceOptions.find(({ value }) => value === pace).descKey;

  const topBar = (
    <div className="plan-trip-page__bar">
      <button
        type="button"
        className="plan-trip-page__icon-btn"
        onClick={onBackToRoute ?? onClose}
        aria-label={onBackToRoute ? t("itinerary.backStep") : t("common.close")}
      >
        {onBackToRoute ? <IoChevronBack aria-hidden="true" /> : <IoCloseOutline aria-hidden="true" />}
      </button>
      <h1 className="plan-trip-page__title plan-trip-page__title--bar" tabIndex={-1}>{t("planTrip.formTitle")}</h1>
    </div>
  );

  // Someone known not to have the AI is told before filling anything in, with the other way at hand.
  if (withoutAI) {
    return (
      <div className="ai-plan">
        {topBar}
        <AiGenerationUpsell onDismiss={onPlanByHand} />
        <button type="button" className="btn btn--secondary" onClick={onPlanByHand}>{t("home.planByHand")}</button>
      </div>
    );
  }

  return (
    <form
      className="ai-plan ai-plan--with-aside"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {topBar}

      <div className="ai-plan__fields">
        {failure && <Notice kind="error">{failure} {t("planTrip.nothingLost")}</Notice>}
        <AutocompleteObjectInput
          name="destination"
          label={t("planTrip.where")}
          control={control}
          error={errors.destination}
          placeholder={t("home.whereToPlaceholder")}
          required
        />

        <div className="ai-plan__row">
          <div className="ai-plan__field" role="group" aria-labelledby="ai-plan-days">
            <span id="ai-plan-days" className="ai-plan__label">{t("planTrip.days")}</span>
            <div className="ai-plan__stepper">
              <button type="button" onClick={() => onTripDaysChange(tripDays - 1)} disabled={tripDays <= 1} aria-label={t("planTrip.fewerDays")}>
                <IoRemoveOutline aria-hidden="true" />
              </button>
              <output className="ai-plan__days">{tripDays}</output>
              <button type="button" onClick={() => onTripDaysChange(tripDays + 1)} disabled={tripDays >= AI_PLAN_MAX_DAYS} aria-label={t("planTrip.moreDays")}>
                <IoAddOutline aria-hidden="true" />
              </button>
            </div>
          </div>
          <label className="ai-plan__field">
            <span className="ai-plan__label">{t("planTrip.departure")}</span>
            <input
              type="date"
              className="ai-plan__input"
              value={startDate}
              onChange={(event) => event.target.value && onStartDateChange(event.target.value)}
            />
          </label>
        </div>

        <div className="ai-plan__field" role="group" aria-labelledby="ai-plan-interests">
          <span id="ai-plan-interests" className="ai-plan__label">{t("planTrip.wishes")}</span>
          <div className="ai-plan__chips">
            {ROUTE_INTERESTS.map((interest) => (
              <button
                key={interest}
                type="button"
                className={`ai-plan__chip${interests.includes(interest) ? " ai-plan__chip--selected" : ""}`}
                aria-pressed={interests.includes(interest)}
                onClick={() => onToggleInterest(interest)}
              >
                {t(`planTrip.interest.${interest}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="ai-plan__field" role="group" aria-labelledby="ai-plan-pace">
          <span id="ai-plan-pace" className="ai-plan__label">{t("itineraryForm.paceLabel")}</span>
          <div className="segments">
            {aiPaceOptions.map(({ value, labelKey }) => (
              <button
                key={value}
                type="button"
                className={`segments__option${pace === value ? " segments__option--selected" : ""}`}
                aria-pressed={pace === value}
                onClick={() => onPaceChange(value)}
              >
                {t(`itineraryForm.${labelKey}`)}
              </button>
            ))}
          </div>
          <span className="ai-plan__hint">{t(`itineraryForm.${paceDescription}`)}. {t("planTrip.titleNote")}</span>
        </div>

        <label className="ai-plan__field">
          <span className="ai-plan__label">{t("planTrip.moreWishes")}</span>
          <textarea
            className="ai-plan__input ai-plan__input--text"
            rows={2}
            maxLength={AI_INTENTION_MAX_LENGTH}
            value={intention}
            onChange={(event) => onIntentionChange(event.target.value)}
            placeholder={t("planTrip.moreWishesPlaceholder")}
          />
        </label>

        <div className="plan-trip-page__footer">
          <button type="submit" className="btn btn--primary">{t(failure ? "planTrip.tryAgain" : "planTrip.submit")}</button>
          <button type="button" className="btn btn--ghost" onClick={onPlanByHand}>{t("home.planByHand")}</button>
        </div>
      </div>

      <aside className="ai-plan__aside">
        <BrandMark className="ai-plan__aside-mark" />
        <h2 className="ai-plan__aside-title">{t("planTrip.getTitle")}</h2>
        <ul>
          {ROUTE_CONTENTS.map((key) => <li key={key}><IoCheckmark aria-hidden="true" /> {t(`planTrip.${key}`)}</li>)}
        </ul>
        <p>{t("planTrip.getNote")}</p>
      </aside>
    </form>
  );
};

export default AiPlanForm;
