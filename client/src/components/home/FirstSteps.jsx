import { IoCheckmark } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import "./FirstSteps.scss";

// Where to start, instead of figures at zero. Only the step they are on has the big button.
const FirstSteps = ({ hasTrip, hasVan }) => {
  const { t } = useTranslation();

  const steps = [
    { key: "account", isDone: true },
    { key: "trip", isDone: hasTrip, to: "/create-itinerary", action: t("itinerary.planWithAIGo"), shortAction: t("firstSteps.plan") },
    { key: "van", isDone: hasVan, to: "/vehicle", action: t("firstSteps.addVan"), shortAction: t("firstSteps.add") },
  ];
  const doneCount = steps.filter(({ isDone }) => isDone).length;
  const current = steps.find(({ isDone }) => !isDone);

  return (
    <section className="first-steps" aria-labelledby="first-steps-title">
      <div className="first-steps__header">
        <h2 id="first-steps-title" className="first-steps__title">{t("firstSteps.title")}</h2>
        <span className="first-steps__count">{t("firstSteps.progress", { done: doneCount, total: steps.length })}</span>
      </div>
      <div className="first-steps__bar" aria-hidden="true">
        <span style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ol className="first-steps__list">
        {steps.map((step, index) => {
          const { key, isDone, to, action, shortAction } = step;
          const isCurrent = step === current;
          return (
            <li key={key} className={`first-steps__step${isDone ? " first-steps__step--done" : ""}${isCurrent ? " first-steps__step--current" : ""}`}>
              <span className="first-steps__mark">
                {isDone ? <IoCheckmark role="img" aria-label={t("firstSteps.done")} /> : <span aria-hidden="true">{index + 1}</span>}
              </span>
              <div className="first-steps__text">
                <strong>{t(`firstSteps.${key}`)}</strong>
                {!isDone && <span>{t(`firstSteps.${key}Text`)}</span>}
              </div>
              {!isDone && (
                <Link to={to} className={isCurrent ? "btn btn--primary first-steps__action" : "first-steps__link"}>
                  {isCurrent ? action : shortAction}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export default FirstSteps;
