import { placeName } from "@tobeatraveller/shared";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { MdOutlineFilterCenterFocus } from "react-icons/md";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents, ZoomControl } from "react-leaflet";
import { tripLines } from "./tripLines";
import { createPinContent } from "../../map/createPinContent";
import { spreadOverlappingPins } from "../../map/spreadOverlappingPins";
import { useMapLabel } from "../../map/useMapLabel";

const MOON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

const createStopIcon = ({ drawing, name, isNight = false }) =>
  L.divIcon({
    className: "",
    html: createPinContent({ className: `map__stop${isNight ? " map__stop--night" : ""}`, drawing, name }),
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });

// Two stops of the same town are moved apart just enough to read both numbers.
const STOP_SPREAD = { overlapPx: 26, spreadPx: 15 };

const STILL_MAP = {
  dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false,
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

// Leaflet only speaks English.
const MapWords = () => {
  const { t } = useTranslation();
  useMapLabel();
  useMapEvents({
    popupopen: ({ popup }) => popup.getElement()?.querySelector(".leaflet-popup-close-button")?.setAttribute("aria-label", t("common.close")),
  });
  return null;
};

const StopMarkers = ({ stops, isStill, hasSeveralDays }) => {
  const { t } = useTranslation();
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const pins = spreadOverlappingPins(map, stops.map((stop) => ({ ...stop, lat: stop.position[0], lon: stop.position[1] })), zoom, STOP_SPREAD);

  return pins.map(({ key, lat, lon, name, number, isNight }) => {
    const label = `${hasSeveralDays ? `${t("itinerary.dayHeader", { n: number })} · ` : `${number}. `}${name}`;
    return (
      <Marker key={key} position={[lat, lon]} icon={createStopIcon({ drawing: isNight ? MOON : number, name: isStill ? undefined : label, isNight })} interactive={!isStill} keyboard={!isStill}>
        {!isStill && <Popup><strong>{label}</strong></Popup>}
      </Marker>
    );
  });
};

// Where a trip goes, by the road that arrives at each place (`roads`) when it is known. The whole
// one says which day each stop is of; that of a day (`isStill`, a picture that does not catch the
// finger scrolling the page) numbers them as the list beside it.
const Map = ({ location, places = [], roads, nightPlace, isStill = false }) => {
  const { t, i18n } = useTranslation();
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
  // The form of a new trip only gives where it is.
  const destinationName = placeName(location);

  return (
    <div className="map">
      <MapContainer center={center} zoom={12} className="map__container" zoomControl={false} {...(isStill && STILL_MAP)}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {/* The picture of a day has its list below: read aloud, it would only repeat it. */}
        {!isStill && (
          <>
            <MapWords />
            <ZoomControl key={i18n.language} zoomInTitle={t("common.mapZoomIn")} zoomOutTitle={t("common.mapZoomOut")} />
          </>
        )}

        {straightLines.length > 0 && <Polyline positions={straightLines} pathOptions={STRAIGHT_LINE} />}
        {roadLines.length > 0 && <Polyline positions={roadLines} pathOptions={ROAD_LINE} attribution={ROADS_ATTRIBUTION} />}

        {stops.length > 0 ? (
          <StopMarkers stops={stops} isStill={isStill} hasSeveralDays={hasSeveralDays} />
        ) : (
          <Marker position={center} icon={createStopIcon({ drawing: "", name: destinationName })} interactive={Boolean(destinationName)} keyboard={Boolean(destinationName)}>
            {destinationName && <Popup>{destinationName}</Popup>}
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
