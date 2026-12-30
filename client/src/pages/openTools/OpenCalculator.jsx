import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { DEFAULT_TRIP_CURRENCY, formatBudgetAmount, tripCost } from "@tobeatraveller/shared";
import DecimalInput from "../../components/form/DecimalInput";
import JoinSheet from "../../components/joinSheet/JoinSheet";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useSaveWithAccount } from "../../hooks/useSaveWithAccount";
import { readCalculatorValues, saveCalculatorValues } from "../../utils/calculatorStorage";
import { OPEN_CHECKLIST_PATH } from "../../utils/openToolPaths";
import { countCalculatorSaved } from "../../utils/visitCount";
import OpenTool from "./OpenTool";
import "../../components/form/InputForm.scss";

const PENDING_SAVE = "calculator";

// A week in a van, so the page starts with a trip to change instead of six empty boxes.
const EXAMPLE = { kilometres: 1200, consumption: 9, fuelPrice: 1.55, nights: 7, sleepPrice: 18, foodPrice: 30 };
const FIELDS = [
  { name: "kilometres", max: 50000, grouped: true },
  { name: "consumption", max: 50 },
  { name: "fuelPrice", max: 10 },
  { name: "nights", max: 365 },
  { name: "sleepPrice", max: 1000 },
  { name: "foodPrice", max: 1000 },
];
// The rest say what they are measured in; the nights are just nights.
const FIELD_WITHOUT_UNIT = "nights";
const PARTS = ["fuel", "sleep", "food"];

const OpenCalculator = () => {
  const { t, i18n } = useTranslation();
  const c = (key, vars) => t(`openTools.calculator.${key}`, vars);
  const navigate = useNavigate();
  const [values, setValues] = useState(() => ({ ...EXAMPLE, ...readCalculatorValues() }));
  usePageMeta({ title: c("title"), description: c("description") });

  useEffect(() => saveCalculatorValues(values), [values]);

  const cost = tripCost(values);
  const amount = (value) => formatBudgetAmount(value, DEFAULT_TRIP_CURRENCY, i18n.language);

  const startTrip = () => {
    countCalculatorSaved();
    navigate("/create-itinerary", { state: { withAI: false, budget: cost.total, nights: Math.floor(values.nights ?? 0) } });
  };
  const { isAuthenticated, isJoining, save, stopJoining } = useSaveWithAccount(PENDING_SAVE, startTrip);

  return (
    <OpenTool
      kicker={c("kicker")}
      title={c("title")}
      side={(
        <div className="open-tool__cost" aria-live="polite">
          <div className="open-tool__cost-top">
            <span>{c("result")}</span>
            <span>{c("aDay", { amount: amount(cost.perDay) })}</span>
          </div>
          <strong className="open-tool__cost-total">{amount(cost.total)}</strong>
          <dl className="open-tool__cost-parts">
            {PARTS.map((part) => (
              <div key={part}>
                <dt>{c(part)}</dt>
                <dd>{amount(cost[part])}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      save={(
        <>
          <button type="button" className="btn btn--primary" onClick={save}>{c("save")}</button>
          <p className="open-tool__save-note">{c(isAuthenticated ? "saveNoteSignedIn" : "saveNote")}</p>
        </>
      )}
      more={<Link to={OPEN_CHECKLIST_PATH} className="btn btn--link">{c("toChecklist")}</Link>}
    >
      <div className="open-tool__fields">
        {FIELDS.map(({ name, max, grouped }) => (
          <div key={name}>
            <label className="input__label" htmlFor={`cost-${name}`}>{c(`fields.${name}`)}</label>
            <div className="open-tool__field">
              <DecimalInput
                id={`cost-${name}`} className="input__field" language={i18n.language}
                value={values[name]} max={max} grouped={grouped} aria-describedby={name === FIELD_WITHOUT_UNIT ? undefined : `cost-${name}-unit`}
                onChange={(value) => setValues((current) => ({ ...current, [name]: value }))}
              />
              {name !== FIELD_WITHOUT_UNIT && <span id={`cost-${name}-unit`} className="open-tool__unit">{c(`units.${name}`)}</span>}
            </div>
          </div>
        ))}
      </div>

      {isJoining && <JoinSheet title={c("joinTitle")} text={c("joinText", { amount: amount(cost.total) })} note={c("joinNote")} onClose={stopJoining} />}
    </OpenTool>
  );
};

export default OpenCalculator;
