import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useMap } from "react-leaflet";

// The keyboard stops on the map itself, to move it with the arrows: it has to say what it is.
export const useMapLabel = () => {
  const { t } = useTranslation();
  const map = useMap();
  const label = t("common.mapLabel");

  useEffect(() => {
    const container = map.getContainer();
    container.setAttribute("role", "region");
    container.setAttribute("aria-label", label);
  }, [map, label]);
};
