import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import LoadError from "../../components/loadError/LoadError";
import RoutesMap from "../../components/map/RoutesMap";
import { useMapRoutes } from "../../hooks/useMapRoutes";
import RouteRow from "./RouteRow";
import "./ExploreMap.scss";

const hasPoint = ({ location }) => Boolean(Number(location?.lat) && Number(location?.lon));

const ExploreMap = ({ filters, sortBy, hasActiveFilters, onClearFilters }) => {
  const { t } = useTranslation();
  const { routes, loading, error, retry } = useMapRoutes({ filters, sortBy });
  const [chosenId, setChosenId] = useState(null);

  const routesOnMap = useMemo(() => routes.filter(hasPoint), [routes]);
  // One is always open, so a phone shows from the start what pressing a pin does.
  const selectedId = (routesOnMap.find(({ id }) => id === chosenId) ?? routesOnMap[0])?.id;

  if (error) return <LoadError message={t("explore.errorMsg")} onRetry={retry} />;

  return (
    <div className="explore-map">
      <div className="explore-map__map">
        <RoutesMap routes={routesOnMap} selectedId={selectedId} onSelect={setChosenId} />
      </div>
      {!loading && routesOnMap.length === 0 ? (
        <div className="explore-map__empty" role="status">
          <p>{t("explore.noRoutesOnMap")}</p>
          {hasActiveFilters && <button type="button" className="btn btn--secondary" onClick={onClearFilters}>{t("explore.clearFiltersLink")}</button>}
        </div>
      ) : (
        <ul className="explore-map__routes" aria-busy={loading}>
          {routesOnMap.map((route) => (
            <RouteRow key={route.id} route={route} isSelected={route.id === selectedId} onSelect={setChosenId} />
          ))}
        </ul>
      )}
    </div>
  );
};

export default ExploreMap;
