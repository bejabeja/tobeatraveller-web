import { useCallback, useState } from "react";
import { IoOptionsOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { countryName } from "@tobeatraveller/shared";
import { useTypedValue } from "../../hooks/useTypedValue";
import { DURATIONS, isDuration, SEASON_IN_ROW } from "../../utils/routeFilters";
import SearchInput from "../searchInput/SearchInput";
import FilterPill from "./FilterPill";
import FiltersSheet from "./FiltersSheet";
import "./Filters.scss";

const MAX_COUNTRY_PILLS = 4;
const NO_FILTERS = { country: "", durationMin: "", durationMax: "", season: "", idealFor: "" };

// `onChange` takes a function from the filters there are to the ones there will be, like a state
// setter: what is typed arrives a moment late and must not undo a pill pressed meanwhile.
const Filters = ({ filters, onChange, countries, total, searchOnly = false }) => {
  const { t, i18n } = useTranslation();
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const reportQuery = useCallback((query) => onChange((current) => ({ ...current, query })), [onChange]);
  const [query, setQuery] = useTypedValue(filters.query ?? "", reportQuery);

  const toggle = (key, value) => onChange((current) => ({ ...current, [key]: current[key] === value ? "" : value }));
  const toggleDuration = (duration) => onChange((current) => {
    const isOn = isDuration(duration, current);
    return { ...current, durationMin: isOn ? "" : duration.durationMin, durationMax: isOn ? "" : duration.durationMax };
  });
  const clear = () => onChange((current) => ({ ...current, ...NO_FILTERS }));

  const topCountries = countries.slice(0, MAX_COUNTRY_PILLS).map(({ code }) => code);
  // A country out of the first ones stays in sight, to be able to take it off.
  const mostRouted = filters.country && !topCountries.includes(filters.country) ? [filters.country, ...topCountries] : topCountries;

  const durationsInRow = DURATIONS.filter(({ inRow }) => inRow);
  const isLengthOutOfRow = Boolean(filters.durationMin || filters.durationMax) && !durationsInRow.some((duration) => isDuration(duration, filters));
  const countOutOfRow = [isLengthOutOfRow, filters.season && filters.season !== SEASON_IN_ROW, filters.idealFor].filter(Boolean).length;
  const isUnfiltered = Object.keys(NO_FILTERS).every((key) => !filters[key]);

  return (
    <div className="filters">
      <div className="filters__main">
        <SearchInput name="query" value={query} onChange={setQuery} placeholder={t("explore.whereTo")} />
        {!searchOnly && (
          <button type="button" className="btn btn--secondary filters__toggle" onClick={() => setIsSheetOpen(true)} aria-haspopup="dialog" aria-label={t("explore.filters")}>
            <IoOptionsOutline aria-hidden="true" />
            <span className="filters__toggle-label">{t("explore.filters")}</span>
            {countOutOfRow > 0 && <span className="filters__badge">{countOutOfRow}</span>}
          </button>
        )}
      </div>

      {!searchOnly && (
        <div className="filters__pills">
          <FilterPill isOn={isUnfiltered} onClick={clear}>{t("explore.allRoutes")}</FilterPill>
          {mostRouted.map((code) => (
            <FilterPill key={code} isOn={filters.country === code} onClick={() => toggle("country", code)}>{countryName(code, i18n.language)}</FilterPill>
          ))}
          {durationsInRow.map((duration) => (
            <FilterPill key={duration.labelKey} isOn={isDuration(duration, filters)} onClick={() => toggleDuration(duration)}>{t(duration.labelKey)}</FilterPill>
          ))}
          <FilterPill isOn={filters.season === SEASON_IN_ROW} onClick={() => toggle("season", SEASON_IN_ROW)}>{t("explore.goodInWinter")}</FilterPill>
        </div>
      )}

      {isSheetOpen && (
        <FiltersSheet
          filters={filters}
          onChange={onChange}
          countries={countries}
          mostRouted={mostRouted}
          total={total}
          onToggle={toggle}
          onToggleDuration={toggleDuration}
          onClear={clear}
          onClose={() => setIsSheetOpen(false)}
        />
      )}
    </div>
  );
};

export default Filters;
