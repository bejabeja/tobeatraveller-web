import { useTranslation } from "react-i18next";
import { IoCloseOutline } from "react-icons/io5";
import { countryName } from "@tobeatraveller/shared";
import { DURATIONS, isDuration, SEASON_IN_ROW } from "../../utils/routeFilters";

const rangeText = (min, max) => {
  if (min && max) return `${min}–${max}`;
  return min ? `${min}+` : `≤${max}`;
};

// The filters that are on but out of sight: the ones of the sheet, and on the map, which has no
// pills, all of them. Each can be dropped on its own.
const ActiveFilters = ({ filters, onRemove, onClearAll, withPills = false }) => {
  const { t, i18n } = useTranslation();
  const { country, durationMin, durationMax, season, idealFor } = filters;
  const duration = DURATIONS.find((option) => isDuration(option, filters));

  const tags = [
    withPills && country && { keys: ["country"], text: countryName(country, i18n.language) },
    (durationMin || durationMax) && (withPills || !duration?.inRow) && {
      keys: ["durationMin", "durationMax"],
      text: duration ? t(duration.labelKey) : `${rangeText(durationMin, durationMax)} ${t("itinerary.days")}`,
    },
    season && (withPills || season !== SEASON_IN_ROW) && { keys: ["season"], text: t(`explore.${season}`) },
    idealFor && { keys: ["idealFor"], text: t(`explore.${idealFor}`) },
  ].filter(Boolean);

  if (!tags.length) return null;

  return (
    <div className="active-filters">
      {tags.map(({ keys, text }) => (
        <button key={keys[0]} type="button" className="active-filters__tag" onClick={() => onRemove(keys)} aria-label={`${t("explore.removeFilter")}: ${text}`}>
          {text} <IoCloseOutline aria-hidden="true" />
        </button>
      ))}
      <button type="button" className="btn btn--link" onClick={onClearAll}>{t("explore.clearAll")}</button>
    </div>
  );
};

export default ActiveFilters;
