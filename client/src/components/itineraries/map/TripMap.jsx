import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { loadOrReload } from "../../../utils/lazyWithReload";
import "./Map.scss";

const MapNotLoaded = () => {
  const { t } = useTranslation();
  return <p className="map__error">{t("itinerary.noMap")}</p>;
};

// What draws maps weighs more than the rest of the trip: the trip shows without waiting for it,
// and is still worth showing if it never comes.
const Map = lazy(() => loadOrReload(() => import("./Map")).catch(() => ({ default: MapNotLoaded })));

const TripMap = (props) => (
  <Suspense fallback={<div className="map"><div className="map__container skeleton" /></div>}>
    <Map {...props} />
  </Suspense>
);

export default TripMap;
