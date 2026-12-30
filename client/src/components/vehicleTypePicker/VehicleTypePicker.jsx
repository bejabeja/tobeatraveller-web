import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { VEHICLE_TYPES } from "@tobeatraveller/shared";
import { getVehicleTypeIcon } from "../../assets/icons";
import "./VehicleTypePicker.scss";

// What a trip was done in. Tapping the chosen one again clears it: a trip not done in a van has none.
// With onSaveToProfile, a person whose "Mi furgo" has no kind yet can save the chosen one there.
const VehicleTypePicker = ({
  value, onChange, fromProfile = false, onSaveToProfile,
  className = "form__trip-type", titleClassName = "input__label", buttonClassName = "form__icon-group-button",
}) => {
  const { t } = useTranslation();
  const f = (key) => t(`itineraryForm.${key}`);
  const titleId = useId();
  const [savingToProfile, setSavingToProfile] = useState(false);

  const saveToProfile = async () => {
    setSavingToProfile(true);
    try {
      await onSaveToProfile(value);
    } finally {
      setSavingToProfile(false);
    }
  };

  return (
    <div className={className} role="group" aria-labelledby={titleId}>
      <h2 id={titleId} className={titleClassName}>{f("vehicleType")}</h2>
      <p className="form__field-note">{fromProfile ? f("vehicleTypeFromProfile") : f("vehicleTypeHint")}</p>
      <div className="form__icon-group vehicle-types">
        {VEHICLE_TYPES.map((type) => {
          const Icon = getVehicleTypeIcon(type);
          return (
          <button
            type="button"
            key={type}
            className={`${buttonClassName} ${value === type ? "selected" : ""}`}
            aria-pressed={value === type}
            onClick={() => onChange(value === type ? null : type)}
          >
            <Icon aria-hidden="true" />
            <span>{t(`vehicle.types.${type}`)}</span>
          </button>
          );
        })}
      </div>
      {onSaveToProfile && value && (
        <p className="form__field-note">
          {f("saveVehicleToProfileHint")}{" "}
          <button type="button" className="form__link-button" onClick={saveToProfile} disabled={savingToProfile}>
            {f("saveVehicleToProfile")}
          </button>
        </p>
      )}
    </div>
  );
};

export default VehicleTypePicker;
