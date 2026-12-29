import { useEffect } from "react";
import { Controller, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import AutocompleteObjectInput from "../../../components/form/AutocompleteObjectInput";
import { DropdownForm, InputForm } from "../../../components/form/InputForm";
import VehicleTypePicker from "../../../components/vehicleTypePicker/VehicleTypePicker";
import { currencyOptions } from "../../../utils/constants/currencies";
import TravellersForm from "../sectionsForm/TravellersForm";

// Where, when and with whom: the rest of a trip (its title, photos, description) is added later.
const TripBasicsForm = ({ control, errors, setValue, vehicleTypeFromProfile, onSaveVehicleToProfile }) => {
  const { t } = useTranslation();
  const f = (key) => t(`itineraryForm.${key}`);
  const [startDate, endDate] = useWatch({ control, name: ["startDate", "endDate"] });

  useEffect(() => {
    if (endDate < startDate) setValue("endDate", startDate);
  }, [startDate, endDate, setValue]);

  return (
    <div className="trip-basics">
      <AutocompleteObjectInput
        name="destination"
        label={t("planTrip.where")}
        control={control}
        error={errors.destination}
        placeholder={t("home.whereToPlaceholder")}
        required
      />
      <div className="trip-basics__row">
        <InputForm name="startDate" label={t("planTrip.departure")} type="date" control={control} error={errors.startDate} />
        <InputForm name="endDate" label={t("planTrip.return")} type="date" control={control} error={errors.endDate} inputProps={{ min: startDate }} />
      </div>
      <TravellersForm control={control} titleClassName="input__label" />
      <div className="trip-basics__row">
        <InputForm name="budget" label={t("planTrip.totalBudget")} autoComplete="off" inputProps={{ inputMode: "decimal" }} control={control} error={errors.budget} />
        <DropdownForm name="currency" label={f("currency")} options={currencyOptions} control={control} error={errors.currency} />
      </div>
      <Controller
        name="vehicleType"
        control={control}
        render={({ field }) => (
          <VehicleTypePicker value={field.value} onChange={field.onChange} titleClassName="input__label" fromProfile={vehicleTypeFromProfile} onSaveToProfile={onSaveVehicleToProfile} />
        )}
      />
    </div>
  );
};

export default TripBasicsForm;
