import { IoCheckmark } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { formatAmount, PACKING_TEMPLATES, packingTemplateItems } from "@tobeatraveller/shared";
import { useIsPhone } from "../../hooks/useScreen";

// What the tools look like in use, all of it made up.
const SAMPLE_CURRENCY = "EUR";
const SAMPLE_EXPENSES = [
  { key: "expenseFuel", amount: 55 },
  { key: "expenseFood", amount: 55.2 },
  { key: "expenseOther", amount: 23 },
];
const SAMPLE_TOTAL = SAMPLE_EXPENSES.reduce((sum, { amount }) => sum + amount, 0);
const SAMPLE_LEVELS = [
  { key: "water", level: 75 },
  { key: "gas", level: 50 },
  { key: "battery", level: 100 },
];
const CHECKS_SHOWN = 5;
const CHECKS_DONE = 3;

const LandingTools = () => {
  const { t, i18n } = useTranslation();
  const isPhone = useIsPhone();
  const money = (amount) => formatAmount(amount, SAMPLE_CURRENCY, i18n.language);
  const checks = packingTemplateItems(PACKING_TEMPLATES.DEPARTURE, i18n.language).slice(0, CHECKS_SHOWN);

  return (
    <section className="landing__tools">
      <h2 className="landing__heading">{t("landing.toolsTitle")}</h2>
      <p className="landing__lead">{t("landing.toolsText")}</p>
      {/* On a phone they are slid sideways: with nothing to tap inside, the keyboard needs a stop here. */}
      <ul className="landing__row landing__row--tools" tabIndex={isPhone ? 0 : undefined}>
        <li className="landing__tool landing__tool--expenses">
          <h3 className="landing__tool-title">{t("landing.expensesTitle")}</h3>
          <p>{t("landing.expensesText")}</p>
          <div className="landing__tool-sample">
            <p>{t("landing.expensesPeriod")}</p>
            <p className="landing__total">{money(SAMPLE_TOTAL)}</p>
            {SAMPLE_EXPENSES.map(({ key, amount }) => (
              <div key={key} className="landing__expense">
                <div>
                  <strong>{t(`landing.${key}`)}</strong>
                  <p className="landing__expense-detail">{t(`landing.${key}Detail`)}</p>
                </div>
                <strong className="landing__expense-amount">{money(amount)}</strong>
              </div>
            ))}
          </div>
        </li>
        <li className="landing__tool landing__tool--levels">
          <h3 className="landing__tool-title">{t("landing.levelsTitle")}</h3>
          <p>{t("landing.levelsText")}</p>
          <div className="landing__tool-sample">
            {SAMPLE_LEVELS.map(({ key, level }) => (
              <div key={key} className="landing__level">
                <p className="landing__level-name"><strong>{t(`vanLevels.${key}`)}</strong> {t(`vanLevels.step${level}`)}</p>
                <div className="landing__level-bar" aria-hidden="true"><div style={{ width: `${level}%` }} /></div>
              </div>
            ))}
            <p className="landing__to-buy"><strong>{t("landing.toBuy")}</strong> {t("landing.toBuyItems")}</p>
          </div>
        </li>
        <li className="landing__tool landing__tool--checklist">
          <h3 className="landing__tool-title">{t("landing.checklistTitle")}</h3>
          <p>{t("landing.checklistText")}</p>
          <ul className="landing__tool-sample landing__checks">
            {checks.map(({ name }, index) => (
              <li key={name} className="landing__check">
                <span className={`landing__check-box${index < CHECKS_DONE ? " landing__check-box--done" : ""}`} aria-hidden="true">
                  {index < CHECKS_DONE && <IoCheckmark />}
                </span>
                {name}
              </li>
            ))}
          </ul>
        </li>
      </ul>
      <p className="landing__small landing__sample-note">{t("landing.sample")}</p>
    </section>
  );
};

export default LandingTools;
