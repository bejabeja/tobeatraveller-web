import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { IoCheckmarkOutline } from "react-icons/io5";
import { getCategoryIcon } from "../../../assets/icons";
import AutocompleteObjectInput from "../../../components/form/AutocompleteObjectInput";
import { InputForm, TextAreaForm } from "../../../components/form/InputForm";
import { NO_TRIP_CATEGORY, itineraryCategories } from "@tobeatraveller/shared";
import VehicleTypePicker from "../../../components/vehicleTypePicker/VehicleTypePicker";

const BasicInfoForm = ({ control, errors, disabled = false, isComplete, vehicleTypeFromProfile = false, onSaveVehicleToProfile }) => {
  const { t } = useTranslation();
  const f = (key, vars) => t(`itineraryForm.${key}`, vars);

  return (
    <div className="form__basic-info">
      <h2 className="form__subtitle">
        {f("basicInfo")}
        {isComplete && <IoCheckmarkOutline className="form__section-check" aria-hidden="true" />}
      </h2>
      <div className="form__row-group">
        <InputForm
          name="title"
          label={f("titleLabel")}
          type="text"
          control={control}
          error={errors.title}
          maxLength={50}
          required
          inputProps={{ placeholder: f("titlePlaceholderForm") }}
        />
        <div>
          <AutocompleteObjectInput
            name="destination"
            label={f("destinationLabel")}
            control={control}
            error={errors.destination}
            disabled={disabled}
            required
            placeholder={f("destinationPlaceholderForm")}
          />
          {disabled && (
            <p className="form__field-note">{f("destinationChangeNote")}</p>
          )}
        </div>
      </div>

      <TextAreaForm
        name="description"
        label={f("descriptionLabel")}
        control={control}
        error={errors.description}
        maxLength={500}
        placeholder={t("createItinerary.descriptionPlaceholder")}
      />
      <TripCategoryForm control={control} />
      <VehicleTypeForm control={control} fromProfile={vehicleTypeFromProfile} onSaveToProfile={onSaveVehicleToProfile} />
    </div>
  );
};

const TripCategoryForm = ({ control }) => {
  const { t } = useTranslation();

  return (
    <div className="form__trip-type">
      <h2 className="form__subtitle">{t("itineraryForm.tripCategory")}</h2>
      <div className="form__icon-group">
        <Controller
          name="category"
          control={control}
          render={({ field }) => (
            <>
              {itineraryCategories.map((type) => {
                const Icon = getCategoryIcon(type.value);
                return (
                  <button
                    type="button"
                    key={type.value}
                    className={`form__icon-group-button ${field.value === type.value ? "selected" : ""}`}
                    aria-pressed={field.value === type.value}
                    onClick={() => field.onChange(field.value === type.value ? NO_TRIP_CATEGORY : type.value)}
                  >
                    <Icon />
                    <span>{t(`tripCategories.${type.value}`)}</span>
                  </button>
                );
              })}
            </>
          )}
        />
      </div>
    </div>
  );
};

// From "Mi furgo" on a new trip.
const VehicleTypeForm = ({ control, fromProfile, onSaveToProfile }) => (
  <Controller
    name="vehicleType"
    control={control}
    render={({ field }) => (
      <VehicleTypePicker value={field.value} onChange={field.onChange} fromProfile={fromProfile} onSaveToProfile={onSaveToProfile} />
    )}
  />
);

export default BasicInfoForm;
