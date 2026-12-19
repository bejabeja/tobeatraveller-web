import { useState } from "react";
import { useTranslation } from "react-i18next";
import { kmProblem, VEHICLE_FUEL_TYPES, VEHICLE_TYPE_EMOJI, VEHICLE_TYPES, VEHICLE_YEAR_RANGE } from "@tobeatraveller/shared";
import Dialog from "../../components/dialog/Dialog";
import SelectMenu from "../../components/form/SelectMenu";
import SubmitButton from "../../components/form/SubmitButton";
import DiscardChangesModal from "../../components/modal/DiscardChangesModal";
import { useDiscardConfirmation } from "../../hooks/useDiscardConfirmation";
import { textOf, wholeNumberOrNull } from "./vehicleFormFields";
import "../../components/form/InputForm.scss";
import "./VehicleForms.scss";

const NO_FUEL = "";
const NO_TYPE = "";

const VehicleProfileForm = ({ vehicle, onClose, onSubmit }) => {
  const { t } = useTranslation();
  const v = (key) => t(`vehicle.${key}`);
  const initial = {
    name: textOf(vehicle?.name), vehicleType: vehicle?.vehicleType ?? NO_TYPE, make: textOf(vehicle?.make), model: textOf(vehicle?.model),
    year: textOf(vehicle?.year), fuelType: vehicle?.fuelType ?? NO_FUEL, odometerKm: textOf(vehicle?.odometerKm),
  };
  const [fields, setFields] = useState(initial);
  const [invalid, setInvalid] = useState(null);
  const [saving, setSaving] = useState(false);
  const changed = Object.keys(initial).some((key) => fields[key] !== initial[key]);
  const { requestClose, confirmingDiscard, keepEditing } = useDiscardConfirmation(changed, onClose);
  const set = (key) => (event) => { setFields({ ...fields, [key]: event.target.value }); setInvalid(null); };

  const submit = async (event) => {
    event.preventDefault();
    const year = wholeNumberOrNull(fields.year);
    const odometerKm = wholeNumberOrNull(fields.odometerKm);
    if (Number.isNaN(year) || (year != null && (year < VEHICLE_YEAR_RANGE.min || year > VEHICLE_YEAR_RANGE.max))) {
      return setInvalid({ key: "year", message: t("validation.yearRange", VEHICLE_YEAR_RANGE) });
    }
    const odometerProblem = kmProblem(odometerKm);
    if (odometerProblem) return setInvalid({ key: "odometerKm", message: t(odometerProblem) });
    setSaving(true);
    try {
      await onSubmit({
        name: fields.name.trim() || null, vehicleType: fields.vehicleType || null, make: fields.make.trim() || null, model: fields.model.trim() || null,
        year, fuelType: fields.fuelType || null, odometerKm,
      });
    } finally {
      setSaving(false);
    }
  };

  const textField = (key, { placeholder, inputMode, type = "text" } = {}) => (
    <div className="input">
      <label htmlFor={`vehicle-${key}`} className="input__label">{v(key === "odometerKm" ? "odometer" : key)}</label>
      <input
        id={`vehicle-${key}`}
        type={type}
        inputMode={inputMode}
        className={`input__field${invalid?.key === key ? " input__field--invalid" : ""}`}
        value={fields[key]}
        placeholder={placeholder}
        onChange={set(key)}
        aria-invalid={invalid?.key === key}
        aria-describedby={invalid?.key === key ? `vehicle-${key}-error` : undefined}
      />
      {invalid?.key === key && <p id={`vehicle-${key}-error`} className="error-message" role="alert">{invalid.message}</p>}
    </div>
  );

  return (
    <>
      <Dialog onClose={requestClose} labelledBy="vehicle-profile-title" backdropClassName="vehicle-form__backdrop" className="vehicle-form__panel">
        <div className="vehicle-form__header">
          <h2 id="vehicle-profile-title">{v("profileTitle")}</h2>
          <button type="button" className="vehicle-form__close" onClick={requestClose} aria-label={t("common.close")}>✕</button>
        </div>
        <form className="vehicle-form__body" onSubmit={submit} noValidate>
          {textField("name", { placeholder: v("namePlaceholder") })}
          <div className="input">
            <label htmlFor="vehicle-type" className="input__label">{v("typeLabel")}</label>
            <SelectMenu
              id="vehicle-type"
              ariaLabel={v("typeLabel")}
              options={[{ value: NO_TYPE, label: v("noType") }, ...VEHICLE_TYPES.map((type) => ({ value: type, label: `${VEHICLE_TYPE_EMOJI[type]} ${t(`vehicle.types.${type}`)}` }))]}
              value={fields.vehicleType}
              onChange={(vehicleType) => setFields({ ...fields, vehicleType })}
            />
          </div>
          <div className="vehicle-form__row">
            {textField("make")}
            {textField("model")}
          </div>
          <div className="vehicle-form__row">
            {textField("year", { inputMode: "numeric" })}
            <div className="input">
              <label htmlFor="vehicle-fuel" className="input__label">{v("fuelType")}</label>
              <SelectMenu
                id="vehicle-fuel"
                ariaLabel={v("fuelType")}
                options={[{ value: NO_FUEL, label: v("noFuel") }, ...VEHICLE_FUEL_TYPES.map((fuel) => ({ value: fuel, label: t(`vehicle.fuel.${fuel}`) }))]}
                value={fields.fuelType}
                onChange={(fuelType) => setFields({ ...fields, fuelType })}
              />
            </div>
          </div>
          {textField("odometerKm", { inputMode: "numeric" })}
          <p className="vehicle-form__hint">{v("currentKmHint")}</p>
          <SubmitButton label={t("common.save")} loading={saving} />
        </form>
      </Dialog>
      <DiscardChangesModal isOpen={confirmingDiscard} onKeepEditing={keepEditing} onDiscard={onClose} />
    </>
  );
};

export default VehicleProfileForm;
