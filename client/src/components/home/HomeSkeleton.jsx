import { useTranslation } from "react-i18next";
import ItinerariesSection from "../itineraries/ItinerariesSection";
import "./HomeSkeleton.scss";

const FIGURES = 4;

// The shape of Home while it is not known yet whether they are starting out.
const HomeSkeleton = () => {
  const { t } = useTranslation();
  return (
    <div className="home-skeleton" role="status" aria-busy="true" aria-label={t("common.loading")}>
      <div className="skeleton home-skeleton__trip" />
      <div className="home-skeleton__figures">
        {Array.from({ length: FIGURES }, (_, index) => (
          <div key={index} className="home-skeleton__figure">
            <span className="skeleton home-skeleton__line" />
            <span className="skeleton home-skeleton__value" />
          </div>
        ))}
      </div>
      <div className="skeleton home-skeleton__title" />
      <ItinerariesSection isLoading />
    </div>
  );
};

export default HomeSkeleton;
