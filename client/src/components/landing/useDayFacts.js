import { useTranslation } from "react-i18next";
import { formatNumber } from "@tobeatraveller/shared";

// "unos 60 km · 3 paradas": how far a day goes and where it stops.
export const useDayFacts = () => {
  const { t, i18n } = useTranslation();
  return ({ km, stops }) => [
    km !== null && t("itinerary.aboutKm", { km: formatNumber(km, i18n.language) }),
    t("itinerary.stopCount", { count: stops.length }),
  ].filter(Boolean).join(" · ");
};
