import { useTranslation } from "react-i18next";
import { formatBudgetAmount, formatNumber, tripDays, tripTotalKm } from "@tobeatraveller/shared";

// The key figures of a trip in one strip.
const TripSummary = ({ itinerary }) => {
  const { t, i18n } = useTranslation();
  const hasBudget = itinerary.budget !== null && itinerary.budget !== undefined && itinerary.budget !== "";
  const budget = parseFloat(itinerary.budget);
  const totalKm = tripTotalKm(tripDays(itinerary.places));

  const figures = [
    { key: "summaryDays", value: itinerary.tripTotalDays },
    totalKm && { key: "distance", value: t("itinerary.kmShort", { km: formatNumber(totalKm, i18n.language) }) },
    hasBudget && { key: "summarySpending", value: isNaN(budget) ? itinerary.budget : formatBudgetAmount(budget, itinerary.currency, i18n.language) },
    { key: "travelers", value: itinerary.numberOfPeople },
  ].filter(Boolean);

  return (
    <dl className="trip-summary">
      {figures.map(({ key, value }) => (
        <div key={key} className="trip-summary__figure">
          <dt className="trip-summary__label">{t(`itinerary.${key}`)}</dt>
          <dd className="trip-summary__value">{value}</dd>
        </div>
      ))}
    </dl>
  );
};

export default TripSummary;
