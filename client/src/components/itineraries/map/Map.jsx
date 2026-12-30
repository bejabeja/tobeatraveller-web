import { placeName } from "@tobeatraveller/shared";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { MdOutlineFilterCenterFocus } from "react-icons/md";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { tripLines } from "./tripLines";
import { spreadOverlappingPins } from "../../map/spreadOverlappingPins";

const MOON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

const createStopIcon = (content, isNight = false) =>
  L.divIcon({
    className: "",
    html: `<div class="map__stop${isNight ? " map__stop--night" : ""}">${content}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });

// Two stops of the same town are moved apart just enough to read both numbers.
const STOP_SPREAD = { overlapPx: 26, spreadPx: 15 };

const STILL_MAP = {
  dragging: false, zoomControl: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false,
};

const LINE = { color: "#1E4E55", interactive: false };
const ROAD_LINE = { ...LINE, weight: 4, opacity: 0.8 };
// Dashed: they go from one to the other, but not that way.
const STRAIGHT_LINE = { ...LINE, weight: 2, opacity: 0.6, dashArray: "4 8" };
const ROADS_ATTRIBUTION = 'Powered by <a href="https://www.geoapify.com/">Geoapify</a>';

const MapController = ({ coords, resetRef, refitsWhen }) => {
  const map = useMap();

  const reset = useCallback(() => {
    if (coords.length === 0) return;
    if (coords.length === 1) {
      map.setView(coords[0], 13);
    } else {
      map.fitBounds(L.latLngBounds(coords), { padding: [36, 36], maxZoom: 14 });
    }
  }, [coords, map]);

  useEffect(() => { resetRef.current = reset; }, [reset, resetRef]);
  // Only then: a map someone has moved is not taken back.
  useEffect(() => { reset(); }, [refitsWhen]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
};

const StopMarkers = ({ stops, isStill, hasSeveralDays }) => {
  const { t } = useTranslation();
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const pins = spreadOverlappingPins(map, stops.map((stop) => ({ ...stop, lat: stop.position[0], lon: stop.position[1] })), zoom, STOP_SPREAD);

  return pins.map(({ key, lat, lon, name, number, isNight }) => (
    <Marker key={key} position={[lat, lon]} icon={createStopIcon(isNight ? MOON : number, isNight)} interactive={!isStill} keyboard={!isStill} alt={name}>
      {!isStill && <Popup><strong>{hasSeveralDays ? `${t("itinerary.dayHeader", { n: number })} · ` : `${number}. `}{name}</strong></Popup>}
    </Marker>
  ));
};

// Where a trip goes, by the road that arrives at each place (`roads`) when it is known. The whole
// one says which day each stop is of; that of a day (`isStill`, a picture that does not catch the
// finger scrolling the page) numbers them as the list beside it.
const Map = ({ location, places = [], roads, nightPlace, isStill = false }) => {
  const { t } = useTranslation();
  const resetRef = useRef(null);
  const hasSeveralDays = new Set(places.map(({ dayNumber }) => dayNumber ?? 1)).size > 1;

  const stops = places
    .map((place, index) => ({
      key: index,
      position: [parseFloat(place.latitude), parseFloat(place.longitude)],
      road: roads?.[index],
      name: place.name,
      number: hasSeveralDays ? place.dayNumber ?? 1 : index + 1,
      isNight: place === nightPlace,
    }))
    .filter(({ position: [lat, lng] }) => lat && lng);

  const center = location?.lat && location?.lon ? [parseFloat(location.lat), parseFloat(location.lon)] : stops[0]?.position;
  if (!center) return <p className="map__error">{t("itinerary.noMap")}</p>;

  const positions = stops.map(({ position }) => position);
  const { roadLines, straightLines } = tripLines(stops);

  return (
    <div className="map">
      <MapContainer center={center} zoom={12} className="map__container" {...(isStill && STILL_MAP)}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {straightLines.length > 0 && <Polyline positions={straightLines} pathOptions={STRAIGHT_LINE} />}
        {roadLines.length > 0 && <Polyline positions={roadLines} pathOptions={ROAD_LINE} attribution={ROADS_ATTRIBUTION} />}

        {stops.length > 0 ? (
          <StopMarkers stops={stops} isStill={isStill} hasSeveralDays={hasSeveralDays} />
        ) : (
          <Marker position={center} icon={createStopIcon("")}>
            <Popup>{placeName(location)}</Popup>
          </Marker>
        )}

        <MapController coords={positions.length > 0 ? [...positions, ...roadLines.flat()] : [center]} resetRef={resetRef} refitsWhen={isStill && roadLines.length > 0} />
      </MapContainer>

      {!isStill && (
        <button
          type="button"
          className="map__reset-btn"
          onClick={() => resetRef.current?.()}
          title={t("itinerary.resetMapView")}
          aria-label={t("itinerary.resetMapView")}
        >
          <MdOutlineFilterCenterFocus />
        </button>
      )}
    </div>
  );
};

export default Map;
