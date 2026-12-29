import { formatAmount, formatBudgetAmount, formatCalendarDay } from "@tobeatraveller/shared";
import { useTranslation } from "react-i18next";

// `figures`: what is shown side by side, the first one big; each with its totals by currency.
const VanLogSummary = ({ figures, combinedTotal, budgetProgress, tripTitle, language }) => {
  const { t } = useTranslation();

  return (
    <div className="van-log__summary">
      <div className="van-log__summary-figures">
        {figures.map(({ label, totals }) => (
          <div key={label} className="van-log__summary-figure">
            <span className="van-log__summary-label">{label}</span>
            <div className="van-log__summary-value">
              {totals.map(({ currency, total }) => (
                <strong key={currency}>{formatAmount(total, currency, language)}</strong>
              ))}
            </div>
          </div>
        ))}
      </div>
      {combinedTotal && (
        <p className="van-log__summary-combined" title={t("vanLog.combinedTotalNote", { date: formatCalendarDay(combinedTotal.date, language) })}>
          {t("vanLog.combinedTotal", { currency: combinedTotal.currency })} ≈ {formatAmount(combinedTotal.total, combinedTotal.currency, language)}
        </p>
      )}

      {budgetProgress && (
        <div className="van-log__budget">
          <div className="van-log__budget-header">
            <span>{t("vanLog.tripBudgetLabel")}: <strong>{tripTitle}</strong></span>
            <span className="van-log__budget-value">
              {t("vanLog.budgetProgressValue", {
                spent: `${budgetProgress.estimated ? "≈ " : ""}${formatAmount(budgetProgress.spent, budgetProgress.currency, language)}`,
                budget: formatBudgetAmount(budgetProgress.budget, budgetProgress.currency, language),
              })}
            </span>
          </div>
          <div className="van-log__budget-track">
            <div
              className={`van-log__budget-fill${budgetProgress.isOver ? " van-log__budget-fill--over" : ""}`}
              style={{ width: `${budgetProgress.fillPercent}%` }}
            />
          </div>
          <span className={`van-log__budget-note${budgetProgress.isOver ? " van-log__budget-note--over" : ""}`}>
            {budgetProgress.isOver
              ? t("vanLog.budgetOverBy", { amount: formatAmount(budgetProgress.overBy, budgetProgress.currency, language) })
              : t("vanLog.budgetRemaining", { amount: formatAmount(budgetProgress.remaining, budgetProgress.currency, language) })}
          </span>
        </div>
      )}
    </div>
  );
};

export default VanLogSummary;
