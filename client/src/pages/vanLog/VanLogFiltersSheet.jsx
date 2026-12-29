import { useState } from "react";
import { useTranslation } from "react-i18next";
import { getVanLogDateRangePresets, vanLogCategories } from "@tobeatraveller/shared";
import { getExpenseIcon } from "../../assets/icons";
import FilterGroup from "../../components/filters/FilterGroup";
import FilterPill from "../../components/filters/FilterPill";
import SelectMenu from "../../components/form/SelectMenu";
import "../../components/form/InputForm.scss";
import Sheet from "../../components/sheet/Sheet";

// Each choice applies at once behind the sheet, so its button can say how many expenses are left;
// closing it any other way puts the filters back as they were.
const VanLogFiltersSheet = ({
  filters, onChange, onClear, tripOptions, currencyOptions, countryOptions, categoryLabel, groupBy, onGroupBy, total, onClose,
}) => {
  const { t } = useTranslation();
  const [before] = useState({ filters, groupBy });
  const set = (values) => onChange({ ...filters, ...values });

  const cancel = () => {
    onChange(before.filters);
    onGroupBy(before.groupBy);
    onClose();
  };

  const menus = [
    { key: "itineraryId", label: t("vanLog.tripLabel"), all: t("vanLog.allTrips"), options: tripOptions.map(({ id, title }) => ({ value: id, label: title })) },
    { key: "category", label: t("vanLog.categoryLabel"), all: t("vanLog.allCategories"), options: vanLogCategories.map(({ value }) => ({ value, label: categoryLabel(value), Icon: getExpenseIcon(value) })) },
    { key: "country", label: t("vanLog.countryLabel"), all: t("vanLog.allCountries"), options: countryOptions.map((country) => ({ value: country, label: country })) },
    { key: "currency", label: t("vanLog.currencyLabel"), all: t("vanLog.allCurrencies"), options: currencyOptions.map((currency) => ({ value: currency, label: currency })) },
  ].filter(({ options }) => options.length > 0);

  return (
    <Sheet
      title={t("vanLog.filters")}
      onClose={cancel}
      footer={
        <>
          <button type="button" className="btn btn--secondary sheet__cancel" onClick={cancel}>{t("common.cancel")}</button>
          <button type="button" className="btn btn--primary" onClick={onClose}>{t("vanLog.showEntries", { count: total })}</button>
        </>
      }
    >
      <FilterGroup label={t("vanLog.period")}>
        {getVanLogDateRangePresets().map(({ key, labelKey, dateFrom, dateTo }) => {
          const isOn = filters.dateFrom === dateFrom && filters.dateTo === dateTo;
          return (
            <FilterPill key={key} isOn={isOn} onClick={() => set(isOn ? { dateFrom: "", dateTo: "" } : { dateFrom, dateTo })}>{t(labelKey)}</FilterPill>
          );
        })}
      </FilterGroup>
      <div className="van-log__filter-dates">
        {[["dateFrom", t("vanLog.dateFromLabel")], ["dateTo", t("vanLog.dateToLabel")]].map(([key, label]) => (
          <label key={key}>
            <span className="input__label">{label}</span>
            <input type="date" className="input__field" value={filters[key]} onChange={(event) => set({ [key]: event.target.value })} />
          </label>
        ))}
      </div>
      {menus.map(({ key, label, all, options }) => (
        <div key={key}>
          <span className="input__label" aria-hidden="true">{label}</span>
          <SelectMenu ariaLabel={label} options={[{ value: "", label: all }, ...options]} value={filters[key]} onChange={(value) => set({ [key]: value })} />
        </div>
      ))}
      {tripOptions.length > 0 && (
        <FilterGroup label={t("vanLog.groupByLabel")}>
          <FilterPill isOn={groupBy === "month"} onClick={() => onGroupBy("month")}>{t("vanLog.groupByMonth")}</FilterPill>
          <FilterPill isOn={groupBy === "trip"} onClick={() => onGroupBy("trip")}>{t("vanLog.byTrip")}</FilterPill>
        </FilterGroup>
      )}
      {Object.values(filters).some(Boolean) && (
        <button type="button" className="btn btn--link van-log__filter-clear" onClick={onClear}>{t("explore.clearFiltersLink")}</button>
      )}
    </Sheet>
  );
};

export default VanLogFiltersSheet;
