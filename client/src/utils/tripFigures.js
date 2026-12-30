import { formatBudgetAmount, formatNumber, tripDays, tripTotalKm } from "@tobeatraveller/shared";

const hasValue = (value) => value !== null && value !== undefined && value !== "";

// How far a trip goes and what it costs, as text; null for what is not known.
export const tripDistance = (itinerary, t, language) => {
  const totalKm = tripTotalKm(tripDays(itinerary.places));
  return totalKm ? t("itinerary.kmShort", { km: formatNumber(totalKm, language) }) : null;
};

export const tripBudget = ({ budget, currency }, language) => {
  if (!hasValue(budget)) return null;
  const amount = parseFloat(budget);
  return isNaN(amount) ? budget : formatBudgetAmount(amount, currency, language);
};
