import { useTranslation } from "react-i18next";
import { tripBudget, tripDistance } from "../../utils/tripFigures";

// The key figures of a trip in one strip.
const TripSummary = ({ itinerary }) => {
  const { t, i18n } = useTranslation();
  const distance = tripDistance(itinerary, t, i18n.language);
  const budget = tripBudget(itinerary, i18n.language);

  const figures = [
    { key: "summaryDays", value: itinerary.tripTotalDays },
    distance && { key: "distance", value: distance },
    budget !== null && { key: "summarySpending", value: budget },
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
