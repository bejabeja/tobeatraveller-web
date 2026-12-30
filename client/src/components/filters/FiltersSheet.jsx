import { useState } from "react";
import { useTranslation } from "react-i18next";
import { countryName } from "@tobeatraveller/shared";
import { DURATIONS, IDEAL_FOR, isDuration, SEASONS } from "../../utils/routeFilters";
import Sheet from "../sheet/Sheet";
import FilterGroup from "./FilterGroup";
import FilterPill from "./FilterPill";

// Each choice applies at once behind the sheet, so its button can say how many routes are left;
// closing it any other way puts the filters back as they were.
const FiltersSheet = ({ filters, onChange, countries, mostRouted, total, onToggle, onToggleDuration, onClear, onClose }) => {
  const { t, i18n } = useTranslation();
  const [filtersBefore] = useState(filters);
  const [showsAllCountries, setShowsAllCountries] = useState(false);
  const shownCountries = showsAllCountries ? countries.map(({ code }) => code) : mostRouted;

  const cancel = () => {
    onChange(filtersBefore);
    onClose();
  };

  return (
    <Sheet
      title={t("explore.filters")}
      onClose={cancel}
      footer={
        <>
          <button type="button" className="btn btn--secondary sheet__cancel" onClick={cancel}>{t("common.cancel")}</button>
          <button type="button" className="btn btn--primary" onClick={onClose}>{t("explore.seeRoutes", { count: total })}</button>
        </>
      }
    >
      {countries.length > 0 && (
        <FilterGroup label={t("explore.country")}>
          {shownCountries.map((code) => (
            <FilterPill key={code} isOn={filters.country === code} onClick={() => onToggle("country", code)}>{countryName(code, i18n.language)}</FilterPill>
          ))}
          {!showsAllCountries && countries.length > mostRouted.length && (
            <button type="button" className="filter-chip" onClick={() => setShowsAllCountries(true)}>{t("explore.moreCountries")}</button>
          )}
        </FilterGroup>
      )}
      <FilterGroup label={t("explore.duration")}>
        {DURATIONS.map((duration) => (
          <FilterPill key={duration.labelKey} isOn={isDuration(duration, filters)} onClick={() => onToggleDuration(duration)}>{t(duration.labelKey)}</FilterPill>
        ))}
      </FilterGroup>
      <FilterGroup label={t("explore.season")}>
        {SEASONS.map((season) => (
          <FilterPill key={season} isOn={filters.season === season} onClick={() => onToggle("season", season)}>{t(`explore.${season}`)}</FilterPill>
        ))}
      </FilterGroup>
      <FilterGroup label={t("explore.idealFor")}>
        {IDEAL_FOR.map((kind) => (
          <FilterPill key={kind} isOn={filters.idealFor === kind} onClick={() => onToggle("idealFor", kind)}>{t(`explore.${kind}`)}</FilterPill>
        ))}
      </FilterGroup>
      <button type="button" className="btn btn--link filters__clear" onClick={onClear}>{t("explore.clearFiltersLink")}</button>
    </Sheet>
  );
};

export default FiltersSheet;
