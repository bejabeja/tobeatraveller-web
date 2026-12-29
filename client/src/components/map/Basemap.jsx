import "leaflet/dist/leaflet.css";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { useEffect, useState } from "react";
import { useMap } from "react-leaflet";
import { useTranslation } from "react-i18next";
import { basemapLabelField } from "../../utils/basemapLabelField";

setWorkerUrl(maplibreWorkerUrl);

const BASEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const BASEMAP_ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> ' +
  '&copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

const labelInLanguage = (maplibreMap, language) => {
  const labelField = basemapLabelField(language);
  maplibreMap
    .getStyle()
    .layers.filter(
      (layer) =>
        layer.type === "symbol" &&
        JSON.stringify(layer.layout?.["text-field"] ?? "").includes("name")
    )
    .forEach((layer) => maplibreMap.setLayoutProperty(layer.id, "text-field", labelField));
};

const Basemap = () => {
  const map = useMap();
  const { i18n } = useTranslation();
  const [maplibreMap, setMaplibreMap] = useState(null);

  useEffect(() => {
    const glLayer = maplibreGL({
      style: BASEMAP_STYLE_URL,
      attribution: BASEMAP_ATTRIBUTION,
    }).addTo(map);
    const drawnMap = glLayer.getMaplibreMap();

    if (drawnMap.isStyleLoaded()) setMaplibreMap(drawnMap);
    else drawnMap.once("load", () => setMaplibreMap(drawnMap));

    return () => map.removeLayer(glLayer);
  }, [map]);

  useEffect(() => {
    if (maplibreMap) labelInLanguage(maplibreMap, i18n.language);
  }, [maplibreMap, i18n.language]);

  return null;
};

export default Basemap;
