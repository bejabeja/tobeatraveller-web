import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { IoCheckmarkOutline } from "react-icons/io5";
import { localCalendarDay, TRIP_QUICK_DURATIONS } from "@tobeatraveller/shared";
import Notice from "../../../components/notice/Notice";
import { InputForm } from "../../../components/form/InputForm";
import { lastDayOf } from "../../../utils/lastDayOf";

const DatesForm = ({ control, errors, watch, setValue, isComplete, lastDayWithStops = 0 }) => {
  const { t } = useTranslation();
  const f = (key, vars) => t(`itineraryForm.${key}`, vars);

  const startDateWatch = watch("startDate");
  const endDateWatch   = watch("endDate");

  useEffect(() => {
    if (endDateWatch < startDateWatch) {
      setValue("endDate", startDateWatch);
    }
  }, [startDateWatch, endDateWatch, setValue]);

  const tripDays = useMemo(() => {
    if (!startDateWatch || !endDateWatch) return 1;
    const diff = Math.round((new Date(endDateWatch) - new Date(startDateWatch)) / 86400000);
    return Math.max(1, diff + 1);
  }, [startDateWatch, endDateWatch]);

  const handleDurationPreset = (days) => {
    const start = startDateWatch || localCalendarDay();
    if (!startDateWatch) setValue("startDate", start, { shouldValidate: true });
    setValue("endDate", lastDayOf(start, days), { shouldValidate: true });
  };

  return (
    <div className="form__dates">
      <h2 className="form__subtitle">
        {f("dates")}
        {isComplete && <IoCheckmarkOutline className="form__section-check" aria-hidden="true" />}
      </h2>
      <div className="form__date-presets">
        {TRIP_QUICK_DURATIONS.map(({ key, days }) => (
          <button
            key={key}
            type="button"
            className="form__budget-preset-chip"
            onClick={() => handleDurationPreset(days)}
          >
            {f(key)}
          </button>
        ))}
      </div>
      <div className="form__row-group form__row-group--pair">
        <InputForm
          name="startDate"
          label={f("startDate")}
          type="date"
          control={control}
          error={errors.startDate}
          required
        />
        <InputForm
          name="endDate"
          label={f("endDate")}
          type="date"
          control={control}
          error={errors.endDate}
          inputProps={{ min: startDateWatch }}
          required
        />
      </div>
      <span className="form__trip-duration">
        {f("dayCount", { count: tripDays })}
      </span>
      {lastDayWithStops > tripDays && (
        <Notice kind="warning">
          {f("stopsAfterEnd", { day: lastDayWithStops })}{" "}
          <button type="button" className="btn btn--link" onClick={() => handleDurationPreset(lastDayWithStops)}>
            {f("extendTrip", { days: lastDayWithStops })}
          </button>
        </Notice>
      )}
    </div>
  );
};

export default DatesForm;
