import { IoCheckmark } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { formatAmount, PACKING_TEMPLATES, packingTemplateItems } from "@tobeatraveller/shared";
import { STORIES } from "./stories";

// All of it made up: it is the drawing of a screen, not a screen.
const SAMPLE_DAYS = ["Oviedo → Cudillero", "Cudillero → Luarca"];
const SAMPLE_CURRENCY = "EUR";
const NEW_EXPENSE = 55;
const EARLIER_EXPENSES = [
  { labelKey: "placeCategories.camping", amount: 36 },
  { labelKey: "landing.expenseFood", amount: 12 },
];
const EARLIER_TOTAL = EARLIER_EXPENSES.reduce((sum, { amount }) => sum + amount, 0);
const CHECKS_SHOWN = 5;

const CopyScene = () => {
  const { t } = useTranslation();
  return (
    <>
      <div className="story-scene__photo">
        <img src="/images/auth-van.webp" alt="" loading="lazy" />
        <strong>{t("landing.storyCopyRoute")}</strong>
      </div>
      <div className="story-scene__swap story-scene__copy">
        <span className="story-scene__before">{t("tripDraft.copy")}</span>
        <span className="story-scene__after"><IoCheckmark /> {t("landing.storyCopySaved")}</span>
        <span className="story-scene__touch" />
      </div>
      {SAMPLE_DAYS.map((leg, index) => (
        <div key={leg} className="story-scene__card story-scene__card--late">
          <strong className="story-scene__day">{t("itinerary.dayHeader", { n: index + 1 })}</strong>
          <span>{leg}</span>
        </div>
      ))}
    </>
  );
};

const ExpenseScene = () => {
  const { t, i18n } = useTranslation();
  const money = (amount) => formatAmount(amount, SAMPLE_CURRENCY, i18n.language);
  return (
    <>
      <div className="story-scene__total">
        <span>{t("landing.storyExpenseTrip")}</span>
        <strong className="story-scene__swap">
          <span className="story-scene__before">{money(EARLIER_TOTAL)}</span>
          <span className="story-scene__after">{money(EARLIER_TOTAL + NEW_EXPENSE)}</span>
        </strong>
      </div>
      <div className="story-scene__card story-scene__card--row story-scene__card--new">
        <span>{t("landing.expenseFuel")}</span> <strong>{money(NEW_EXPENSE)}</strong>
      </div>
      {EARLIER_EXPENSES.map(({ labelKey, amount }) => (
        <div key={labelKey} className="story-scene__card story-scene__card--row">
          <span>{t(labelKey)}</span> <strong>{money(amount)}</strong>
        </div>
      ))}
    </>
  );
};

const ChecklistScene = () => {
  const { i18n } = useTranslation();
  return packingTemplateItems(PACKING_TEMPLATES.DEPARTURE, i18n.language).slice(0, CHECKS_SHOWN).map(({ name }) => (
    <div key={name} className="story-scene__card story-scene__check">
      <span className="story-scene__box"><IoCheckmark /></span>
      <span className="story-scene__check-name">{name}</span>
    </div>
  ));
};

const SCENES = {
  [STORIES.COPY]: CopyScene,
  [STORIES.EXPENSE]: ExpenseScene,
  [STORIES.CHECKLIST]: ChecklistScene,
};

// Without playing it shows how the story ends.
const StoryScene = ({ story, isPlaying = false }) => {
  const Scene = SCENES[story];
  return (
    <div className={`story-scene${isPlaying ? " story-scene--playing" : ""}`} aria-hidden="true">
      <Scene />
    </div>
  );
};

export default StoryScene;
