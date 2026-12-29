import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, useMap, useMapEvents } from "react-leaflet";
import { useTranslation } from "react-i18next";
import Basemap from "./Basemap";
import { canDrawVectorMap } from "./canDrawVectorMap";
import { spreadOverlappingPins } from "./spreadOverlappingPins";
import "./RoutesMap.scss";

const FIT_PADDING_PX = 48;
const FIT_MAX_ZOOM = 9;
const SELECTED_PIN_Z_INDEX = 1000;
// Only routes that start at about the same spot are moved apart: with a wider reach, seen from
// afar, every route of a country would join in one ring.
const PIN_SPREAD = { overlapPx: 14, spreadPx: 40 };

const createRoutePin = (text, isSelected) =>
  L.divIcon({
    className: "",
    html: `<div class="route-pin${isSelected ? " route-pin--selected" : ""}">${text}</div>`,
    iconSize: [0, 0],
  });

const FitToRoutes = ({ routes }) => {
  const map = useMap();

  useEffect(() => {
    if (!routes.length) return;
    map.fitBounds(routes.map(({ location }) => [Number(location.lat), Number(location.lon)]), {
      padding: [FIT_PADDING_PX, FIT_PADDING_PX], maxZoom: FIT_MAX_ZOOM,
    });
  }, [map, routes]);

  return null;
};

const RoutePins = ({ routes, selectedId, onSelect }) => {
  const { t } = useTranslation();
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

  const pins = useMemo(
    () => spreadOverlappingPins(
      map,
      routes.map(({ id, title, tripTotalDays, location }) => ({ id, title, days: tripTotalDays, lat: location.lat, lon: location.lon })),
      zoom,
      PIN_SPREAD,
    ),
    [map, routes, zoom],
  );

  return pins.map(({ id, title, days, lat, lon }) => (
    <Marker
      key={id}
      position={[lat, lon]}
      title={title}
      icon={createRoutePin(t("itineraryForm.dayCount", { count: days }), id === selectedId)}
      zIndexOffset={id === selectedId ? SELECTED_PIN_Z_INDEX : 0}
      eventHandlers={{ click: () => onSelect(id) }}
    />
  ));
};

// Where each route is, with how many days it takes.
const RoutesMap = ({ routes, selectedId, onSelect }) => {
  const { t } = useTranslation();
  const [canDrawMap] = useState(canDrawVectorMap);

  if (!canDrawMap) {
    return <div className="routes-map routes-map--unavailable"><p>{t("home.worldMapUnavailable")}</p></div>;
  }

  return (
    <div className="routes-map">
      <MapContainer center={[40, 0]} zoom={5} minZoom={2} maxZoom={16} zoomControl={false} className="routes-map__container">
        <Basemap />
        <FitToRoutes routes={routes} />
        <RoutePins routes={routes} selectedId={selectedId} onSelect={onSelect} />
      </MapContainer>
    </div>
  );
};

export default RoutesMap;
