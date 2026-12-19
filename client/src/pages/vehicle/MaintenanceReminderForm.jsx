import { useState } from "react";
import { useTranslation } from "react-i18next";
import { kmProblem, MAINTENANCE_DEFAULT_INTERVALS, MAINTENANCE_KIND_EMOJI, MAINTENANCE_KINDS } from "@tobeatraveller/shared";
import Dialog from "../../components/dialog/Dialog";
import SelectMenu from "../../components/form/SelectMenu";
import SubmitButton from "../../components/form/SubmitButton";
import DiscardChangesModal from "../../components/modal/DiscardChangesModal";
import { useDiscardConfirmation } from "../../hooks/useDiscardConfirmation";
import { textOf, wholeNumberOrNull } from "./vehicleFormFields";
import "../../components/form/InputForm.scss";
import "./VehicleForms.scss";

const DEFAULT_KIND = "oil";

const fieldsOf = (reminder) => {
  const kind = reminder?.kind ?? DEFAULT_KIND;
  const intervals = reminder ?? MAINTENANCE_DEFAULT_INTERVALS[kind];
  return {
    kind, label: textOf(reminder?.label), dueOn: textOf(reminder?.dueOn), dueKm: textOf(reminder?.dueKm),
    intervalMonths: textOf(intervals.intervalMonths), intervalKm: textOf(intervals.intervalKm),
  };
};

// A new reminder starts from what most vans need for its kind, until the intervals are changed.
const MaintenanceReminderForm = ({ reminder = null, onClose, onSubmit }) => {
  const { t } = useTranslation();
  const v = (key) => t(`vehicle.${key}`);
  const initial = fieldsOf(reminder);
  const [fields, setFields] = useState(initial);
  const [intervalsTouched, setIntervalsTouched] = useState(Boolean(reminder));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const changed = Object.keys(initial).some((key) => fields[key] !== initial[key]);
  const { requestClose, confirmingDiscard, keepEditing } = useDiscardConfirmation(changed, onClose);

  const set = (key) => (event) => {
    setFields({ ...fields, [key]: event.target.value });
    if (key === "intervalMonths" || key === "intervalKm") setIntervalsTouched(true);
    setError(null);
  };

  const chooseKind = (kind) => {
    const defaults = MAINTENANCE_DEFAULT_INTERVALS[kind];
    setFields({
      ...fields, kind,
      ...(intervalsTouched ? {} : { intervalMonths: textOf(defaults.intervalMonths), intervalKm: textOf(defaults.intervalKm) }),
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    const numbers = {
      dueKm: wholeNumberOrNull(fields.dueKm),
      intervalMonths: wholeNumberOrNull(fields.intervalMonths),
      intervalKm: wholeNumberOrNull(fields.intervalKm),
    };
    const problem = kmProblem(numbers.dueKm) ?? kmProblem(numbers.intervalKm);
    if (problem) return setError(problem);
    if (Number.isNaN(numbers.intervalMonths) || numbers.intervalMonths < 0) return setError("validation.invalid");
    if (!fields.dueOn && numbers.dueKm == null) return setError("validation.maintenanceDueRequired");
    setSaving(true);
    try {
      await onSubmit({ kind: fields.kind, label: fields.label.trim() || null, dueOn: fields.dueOn || null, ...numbers });
    } finally {
      setSaving(false);
    }
  };

  const numberField = (key, labelKey) => (
    <div className="input">
      <label htmlFor={`maintenance-${key}`} className="input__label">{v(labelKey)}</label>
      <input
        id={`maintenance-${key}`}
        type="text"
        inputMode="numeric"
        className="input__field"
        value={fields[key]}
        onChange={set(key)}
      />
    </div>
  );

  return (
    <>
      <Dialog onClose={requestClose} labelledBy="maintenance-form-title" backdropClassName="vehicle-form__backdrop" className="vehicle-form__panel">
        <div className="vehicle-form__header">
          <h2 id="maintenance-form-title">{v(reminder ? "reminderFormTitleEdit" : "reminderFormTitleNew")}</h2>
          <button type="button" className="vehicle-form__close" onClick={requestClose} aria-label={t("common.close")}>✕</button>
        </div>
        <form className="vehicle-form__body" onSubmit={submit} noValidate>
          <div className="input">
            <label htmlFor="maintenance-kind" className="input__label">{v("kindLabel")}</label>
            <SelectMenu
              id="maintenance-kind"
              ariaLabel={v("kindLabel")}
              options={MAINTENANCE_KINDS.map((kind) => ({ value: kind, label: `${MAINTENANCE_KIND_EMOJI[kind]} ${t(`vehicle.kind.${kind}`)}` }))}
              value={fields.kind}
              onChange={chooseKind}
            />
          </div>
          <div className="input">
            <label htmlFor="maintenance-label" className="input__label">{v("labelLabel")}</label>
            <input id="maintenance-label" type="text" className="input__field" value={fields.label} maxLength={80} onChange={set("label")} />
          </div>
          <div className="vehicle-form__row">
            <div className="input">
              <label htmlFor="maintenance-dueOn" className="input__label">{v("dueOnLabel")}</label>
              <input id="maintenance-dueOn" type="date" className="input__field" value={fields.dueOn} onChange={set("dueOn")} />
            </div>
            {numberField("dueKm", "dueKmLabel")}
          </div>
          <p className="vehicle-form__hint">{v("dueHint")}</p>
          <fieldset className="vehicle-form__group">
            <legend className="input__label">{v("repeatTitle")}</legend>
            <div className="vehicle-form__row">
              {numberField("intervalMonths", "intervalMonthsLabel")}
              {numberField("intervalKm", "intervalKmLabel")}
            </div>
            <p className="vehicle-form__hint">{v("repeatHint")}</p>
          </fieldset>
          {error && <p className="error-message" role="alert">{t(error)}</p>}
          <SubmitButton label={t("common.save")} loading={saving} />
        </form>
      </Dialog>
      <DiscardChangesModal isOpen={confirmingDiscard} onKeepEditing={keepEditing} onDiscard={onClose} />
    </>
  );
};

export default MaintenanceReminderForm;
