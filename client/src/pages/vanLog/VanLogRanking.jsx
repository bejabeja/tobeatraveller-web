import { useTranslation } from "react-i18next";
import { formatAmount } from "@tobeatraveller/shared";
import { percentOfHighest } from "./percentOfHighest";
import "./VanLogStatsView.scss";

// The bar compares each row with the first one, the highest; `fillPercent` gives it another
// meaning, such as how much of a budget is spent.
export const RankedRow = ({ label, amountLabel, fillPercent, isOver, note }) => (
  <li className="van-log-stats__row" data-private>
    <div className="van-log-stats__row-line">
      <span className="van-log-stats__row-label">{label}</span>
      <strong className="van-log-stats__row-amount">{amountLabel}</strong>
    </div>
    <div className="van-log-stats__row-track">
      <div
        className={`van-log-stats__row-fill${isOver ? " van-log-stats__row-fill--over" : ""}`}
        style={{ width: `${fillPercent}%` }}
      />
    </div>
    {note}
  </li>
);

export const CategoryRanking = ({ rows, currency, showsCurrency = false, categoryLabel, language }) => {
  const { t } = useTranslation();
  return (
    <div className="van-log-stats__block">
      <h2 className="van-log-stats__block-title">{t("vanLog.whereItGoes")}{showsCurrency && ` (${currency || "-"})`}</h2>
      <ul className="van-log-stats__rows">
        {rows.map((row) => (
          <RankedRow
            key={row.category}
            label={categoryLabel(row.category)}
            amountLabel={formatAmount(row.total, currency, language)}
            fillPercent={percentOfHighest(row, rows)}
          />
        ))}
      </ul>
    </div>
  );
};
