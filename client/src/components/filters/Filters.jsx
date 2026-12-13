import { useEffect, useState } from "react";
import { IoChevronDown, IoChevronUp, IoFilterOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { exploreTripCategories, VEHICLE_TYPE_EMOJI, VEHICLE_TYPES } from "@tobeatraveller/shared";
import { WITH_VEHICLE_ON } from "../../utils/exploreUrlState";
import SearchInput from "../searchInput/SearchInput";
import "./Filters.scss";

const categoryEmojis = {
  adventure: "⛰️", relax: "🏖️", culture: "🏛️",
  family: "👨‍👩‍👧", backpacking: "🎒", wellness: "🧘",
  gastronomic: "🍽️", sport: "⚽", other: "🗺️",
};

const TRAVELERS_OPTIONS = ["solo", "couple", "group", "large"];

const initialState = {
  query: "", category: "", withVehicle: "",
  budgetMin: "", budgetMax: "", durationMin: "", durationMax: "", travelersCount: "", vehicleType: "",
};

const ADVANCED_FILTERS = ["budgetMin", "budgetMax", "durationMin", "durationMax", "travelersCount", "vehicleType"];

const Filters = ({ onChange, defaultValues = {} }) => {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({ ...initialState, ...defaultValues });
  const [debounced, setDebounced] = useState(filters);
  // The values it opens with are the parent's own: handing them back as a new object made
  // Explore run the same search a second time on every visit.
  const [openedWith] = useState(filters);
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(filters), 300);
    return () => clearTimeout(id);
  }, [filters]);

  useEffect(() => {
    if (debounced !== openedWith) onChange(debounced);
  }, [debounced, openedWith, onChange]);

  const setField = (key) => (v) => setFilters((p) => ({ ...p, [key]: v }));
  const setQuery = setField("query");
  const toggleCategory = (v) =>
    setFilters((p) => ({ ...p, category: p.category === v ? "" : v }));
  // "All" is every trip: lit only when neither the vehicle filter nor a category narrows the list.
  const showEveryTrip = () => setFilters((p) => ({ ...p, category: "", withVehicle: "" }));
  const isShowingEveryTrip = !filters.withVehicle && !filters.category;
  const toggleWithVehicle = () =>
    setFilters((p) => ({ ...p, withVehicle: p.withVehicle ? "" : WITH_VEHICLE_ON }));
  const toggleTravelers = (v) =>
    setFilters((p) => ({ ...p, travelersCount: p.travelersCount === v ? "" : v }));
  const toggleVehicleType = (v) =>
    setFilters((p) => ({ ...p, vehicleType: p.vehicleType === v ? "" : v }));

  const advancedCount = ADVANCED_FILTERS.filter((key) => filters[key]).length;

  const clearAdvanced = () => setFilters((p) => ({
    ...p, ...Object.fromEntries(ADVANCED_FILTERS.map((key) => [key, ""])),
  }));

  return (
    <div className="filters">
      <div className="filters__main">
        <SearchInput
          name="query"
          value={filters.query}
          onChange={setQuery}
          placeholder={t("explore.searchPlaceholder")}
        />

        <button
          type="button"
          className={`btn-toggle-filters${showMore ? " btn-toggle-filters--open" : ""}`}
          onClick={() => setShowMore((s) => !s)}
          aria-expanded={showMore}
          aria-label={t("explore.filters")}
        >
          <IoFilterOutline className="btn-toggle-filters__icon" />
          <span className="btn-toggle-filters__label">{t("explore.filters")}</span>
          {advancedCount > 0 && <span className="filters__badge">{advancedCount}</span>}
          {showMore ? (
            <IoChevronUp className="btn-toggle-filters__chevron" />
          ) : (
            <IoChevronDown className="btn-toggle-filters__chevron" />
          )}
        </button>
      </div>

      <div className="filters__categories">
        <button
          type="button"
          className={`filter-chip filter-chip--van${filters.withVehicle ? " filter-chip--active" : ""}`}
          onClick={toggleWithVehicle}
          aria-pressed={Boolean(filters.withVehicle)}
          title={t("explore.withVehicleHint")}
        >
          🚐 {t("explore.withVehicle")}
        </button>
        <button
          type="button"
          className={`filter-chip${isShowingEveryTrip ? " filter-chip--active" : ""}`}
          onClick={showEveryTrip}
          aria-pressed={isShowingEveryTrip}
        >
          {t("explore.all")}
        </button>
        {exploreTripCategories.map((cat) => (
          <button
            type="button"
            key={cat.value}
            className={`filter-chip${filters.category === cat.value ? " filter-chip--active" : ""}`}
            onClick={() => toggleCategory(cat.value)}
            title={t(`createExperience.catDetails.${cat.value}`)}
          >
            {categoryEmojis[cat.value]} {t(`tripCategories.${cat.value}`)}
          </button>
        ))}
      </div>

      {showMore && (
        <div className="filters__more">
          <div className="filter-group">
            <label>{t("explore.budget")}</label>
            <div className="filter-pair">
              <input
                type="number"
                min="0"
                placeholder={t("common.min")}
                value={filters.budgetMin}
                onChange={(e) => setField("budgetMin")(e.target.value)}
              />
              <span className="filter-pair__sep">–</span>
              <input
                type="number"
                min="0"
                placeholder={t("common.max")}
                value={filters.budgetMax}
                onChange={(e) => setField("budgetMax")(e.target.value)}
              />
            </div>
          </div>

          <div className="filter-group">
            <label>{t("explore.duration")}</label>
            <div className="filter-pair">
              <input
                type="number"
                min="1"
                placeholder={t("common.min")}
                value={filters.durationMin}
                onChange={(e) => setField("durationMin")(e.target.value)}
              />
              <span className="filter-pair__sep">–</span>
              <input
                type="number"
                min="1"
                placeholder={t("common.max")}
                value={filters.durationMax}
                onChange={(e) => setField("durationMax")(e.target.value)}
              />
            </div>
          </div>

          <div className="filter-group filter-group--full">
            <label>{t("explore.travelers")}</label>
            <div className="filter-chips-row">
              {TRAVELERS_OPTIONS.map((opt) => (
                <button
                  type="button"
                  key={opt}
                  className={`filter-chip${filters.travelersCount === opt ? " filter-chip--active" : ""}`}
                  onClick={() => toggleTravelers(opt)}
                >
                  {t(`explore.${opt}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group filter-group--full">
            <label>{t("explore.vehicleTypeFilter")}</label>
            <div className="filter-chips-row">
              {VEHICLE_TYPES.map((type) => (
                <button
                  type="button"
                  key={type}
                  className={`filter-chip${filters.vehicleType === type ? " filter-chip--active" : ""}`}
                  onClick={() => toggleVehicleType(type)}
                  aria-pressed={filters.vehicleType === type}
                >
                  {VEHICLE_TYPE_EMOJI[type]} {t(`vehicle.types.${type}`)}
                </button>
              ))}
            </div>
          </div>

          {advancedCount > 0 && (
            <button type="button" className="btn-toggle-filters" onClick={clearAdvanced}>
              {t("explore.clearAdvanced")}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default Filters;
