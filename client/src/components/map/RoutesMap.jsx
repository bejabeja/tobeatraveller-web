import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, useMap, useMapEvents } from "react-leaflet";
import { useTranslation } from "react-i18next";
import Basemap from "./Basemap";
import { canDrawVectorMap } from "./canDrawVectorMap";
import { createPinContent } from "./createPinContent";
import { groupOverlappingPins } from "./groupOverlappingPins";
import { spreadOverlappingPins } from "./spreadOverlappingPins";
import { useMapLabel } from "./useMapLabel";
import "./RoutesMap.scss";

const FIT_PADDING_PX = 48;
const FIT_MAX_ZOOM = 9;
const SELECTED_PIN_Z_INDEX = 1000;
const MAX_ZOOM = 16;
// From this close, routes still together start at about the same spot: they are moved apart instead of joined.
const SEPARATE_ZOOM = 11;
const PIN_SPREAD = { overlapPx: 14, spreadPx: 40 };

const createRoutePin = ({ drawing, name, isSelected, isGroup }) =>
  L.divIcon({
    className: "",
    html: createPinContent({ className: `route-pin${isGroup ? " route-pin--group" : ""}${isSelected ? " route-pin--selected" : ""}`, drawing, name }),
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

const MapLabel = () => {
  useMapLabel();
  return null;
};

const RoutePins = ({ routes, selectedId, onSelect }) => {
  const { t } = useTranslation();
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

  const groups = useMemo(() => {
    const pins = routes.map(({ id, title, tripTotalDays, location }) => ({ id, title, days: tripTotalDays, lat: location.lat, lon: location.lon }));
    return zoom < SEPARATE_ZOOM
      ? groupOverlappingPins(map, pins, zoom)
      : spreadOverlappingPins(map, pins, zoom, PIN_SPREAD).map((pin) => ({ pins: [pin], lat: pin.lat, lon: pin.lon }));
  }, [map, routes, zoom]);

  // Always at least one step closer, so pressing a group never does nothing.
  const openGroup = (pins) => {
    const bounds = L.latLngBounds(pins.map(({ lat, lon }) => [Number(lat), Number(lon)]));
    const fittingZoom = map.getBoundsZoom(bounds, false, L.point(2 * FIT_PADDING_PX, 2 * FIT_PADDING_PX));
    map.setView(bounds.getCenter(), Math.max(Math.min(fittingZoom, SEPARATE_ZOOM), zoom + 1));
  };

  return groups.map(({ pins, lat, lon }) => {
    const isSelected = pins.some(({ id }) => id === selectedId);
    const [{ id, title, days }] = pins;
    const isGroup = pins.length > 1;
    const daysText = t("itineraryForm.dayCount", { count: days });
    const icon = isGroup
      ? createRoutePin({ drawing: t("explore.routeCount", { count: pins.length }), name: t("explore.seeRoutes", { count: pins.length }), isSelected, isGroup })
      : createRoutePin({ drawing: daysText, name: `${title}, ${daysText}`, isSelected, isGroup });
    return (
      <Marker
        key={pins.map((pin) => pin.id).join()}
        position={[lat, lon]}
        title={isGroup ? t("explore.seeRoutes", { count: pins.length }) : title}
        icon={icon}
        zIndexOffset={isSelected ? SELECTED_PIN_Z_INDEX : 0}
        eventHandlers={{ click: () => (isGroup ? openGroup(pins) : onSelect(id)) }}
      />
    );
  });
};

// Where each route is, with how many days it takes; those too close to be read, joined in one that opens closer.
const RoutesMap = ({ routes, selectedId, onSelect }) => {
  const { t } = useTranslation();
  const [canDrawMap] = useState(canDrawVectorMap);

  if (!canDrawMap) {
    return <div className="routes-map routes-map--unavailable"><p>{t("home.worldMapUnavailable")}</p></div>;
  }

  return (
    <div className="routes-map">
      <MapContainer center={[40, 0]} zoom={5} minZoom={2} maxZoom={MAX_ZOOM} zoomControl={false} className="routes-map__container">
        <Basemap />
        <MapLabel />
        <FitToRoutes routes={routes} />
        <RoutePins routes={routes} selectedId={selectedId} onSelect={onSelect} />
      </MapContainer>
    </div>
  );
};

export default RoutesMap;
