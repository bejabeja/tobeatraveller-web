import { useTranslation } from "react-i18next";
import "./ItinerarySkeleton.scss";

const DESCRIPTION_LINES = 3;

// A trip's page before it arrives, with the page's own frame: the cover as tall as the real
// one, then its key figures and the description above its days.
const ItinerarySkeleton = () => {
  const { t } = useTranslation();

  return (
    <section className="itinerary" role="status" aria-busy="true" aria-label={t("common.loading")}>
      <div className="skeleton itinerary__hero itinerary-skeleton__cover" />
      <div className="section__container itinerary__content">
        <div className="skeleton itinerary-skeleton__summary" />
        <div className="itinerary__section">
          <div className="skeleton itinerary-skeleton__heading" />
          {Array.from({ length: DESCRIPTION_LINES }, (_, index) => (
            <div key={index} className="skeleton skeleton--text itinerary-skeleton__line" />
          ))}
        </div>
        <div className="skeleton itinerary-skeleton__places" />
      </div>
    </section>
  );
};

export default ItinerarySkeleton;
