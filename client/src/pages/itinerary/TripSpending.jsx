import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { formatAmount, formatBudgetAmount } from "@tobeatraveller/shared";
import { getVanLogStats } from "../../services/vanLogs";

// What the owner has noted in Expenses for this trip, against what they thought it would cost.
// Nobody else sees it, and without an answer there is nothing to say.
const TripSpending = ({ itinerary }) => {
  const { t, i18n } = useTranslation();
  const [totals, setTotals] = useState(null);
  const budget = parseFloat(itinerary.budget);

  useEffect(() => {
    let cancelled = false;
    getVanLogStats()
      .then(({ byTrip = [] }) => { if (!cancelled) setTotals(byTrip.filter(({ tripId }) => tripId === itinerary.id)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [itinerary.id]);

  if (!totals) return null;

  return (
    <Link to="/van-log" className="trip-spending">
      <span className="trip-spending__label">{t("itinerary.spentOnTrip")}</span>
      <strong className="trip-spending__amount" data-private>
        {totals.length === 0
          ? t("itinerary.nothingSpent")
          : totals.map(({ currency, total }) => formatAmount(total, currency, i18n.language)).join(" · ")}
      </strong>
      {budget > 0 && (
        <span className="trip-spending__label">
          {t("itinerary.ofBudget", { amount: formatBudgetAmount(budget, itinerary.currency, i18n.language) })}
        </span>
      )}
    </Link>
  );
};

export default TripSpending;
