import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  DEFAULT_MAINTENANCE_NOTICE_DAYS, describeMaintenanceRepeat, formatCalendarDay, kmProblem, MAINTENANCE_DEFAULT_INTERVALS, MAINTENANCE_KINDS,
  MAINTENANCE_NOTICE_DAYS,
} from "@tobeatraveller/shared";
import Sheet from "../../components/sheet/Sheet";
import FilterPill from "../../components/filters/FilterPill";
import DeleteLink from "../../components/form/DeleteLink";
import DetailsToggle from "../../components/form/DetailsToggle";
import SubmitButton from "../../components/form/SubmitButton";
import DiscardChangesModal from "../../components/modal/DiscardChangesModal";
import { useDiscardConfirmation } from "../../hooks/useDiscardConfirmation";
import { COMMON_KINDS, OTHER_KIND, textOf, wholeNumberOrNull } from "./vehicleFormFields";
import "../../components/form/InputForm.scss";
import "../../components/segments/Segments.scss";
import "./VehicleForms.scss";

const FORM_COMMON_KINDS = [...COMMON_KINDS, OTHER_KIND];
const RARER_KINDS = MAINTENANCE_KINDS.filter((kind) => !FORM_COMMON_KINDS.includes(kind));
const NOTE_MAX_LENGTH = 500;
const LAST_DONE_FORMAT = { day: "numeric", month: "short", year: "numeric" };

const fieldsOf = (reminder, initialKind) => {
  const kind = reminder?.kind ?? initialKind;
  const intervals = reminder ?? MAINTENANCE_DEFAULT_INTERVALS[kind];
  return {
    kind, label: textOf(reminder?.label), dueOn: textOf(reminder?.dueOn), dueKm: textOf(reminder?.dueKm),
    intervalMonths: textOf(intervals.intervalMonths), intervalKm: textOf(intervals.intervalKm),
    notifyDaysBefore: reminder?.notifyDaysBefore ?? DEFAULT_MAINTENANCE_NOTICE_DAYS, note: textOf(reminder?.note),
  };
};

// A new reminder starts from what most vans need for its kind, until the intervals are changed.
// What each kind is usually due by is in sight; the rest waits behind "more details".
const MaintenanceReminderForm = ({ reminder = null, initialKind = COMMON_KINDS[0], onClose, onSubmit, onDone, onDelete }) => {
  const { t, i18n } = useTranslation();
  const v = (key, vars) => t(`vehicle.${key}`, vars);
  const language = i18n.resolvedLanguage;
  const [initial] = useState(() => fieldsOf(reminder, initialKind));
  const [fields, setFields] = useState(initial);
  const [intervalsTouched, setIntervalsTouched] = useState(Boolean(reminder));
  const [showsAllKinds, setShowsAllKinds] = useState(RARER_KINDS.includes(initial.kind));
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const changed = Object.keys(initial).some((key) => fields[key] !== initial[key]);
  const { requestClose, confirmingDiscard, keepEditing } = useDiscardConfirmation(changed, onClose);

  const showsKmFirst = MAINTENANCE_DEFAULT_INTERVALS[fields.kind].intervalKm != null || Boolean(initial.dueKm);
  const showsLabelFirst = fields.kind === OTHER_KIND || Boolean(initial.label);
  // Something written for another kind is sent too, so it is never left out of sight.
  const hidesSomethingWritten = (!showsKmFirst && Boolean(fields.dueKm)) || (!showsLabelFirst && Boolean(fields.label));
  const showsDetails = expanded || hidesSomethingWritten;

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

  const numbers = {
    dueKm: wholeNumberOrNull(fields.dueKm),
    intervalMonths: wholeNumberOrNull(fields.intervalMonths),
    intervalKm: wholeNumberOrNull(fields.intervalKm),
  };
  const repeat = describeMaintenanceRepeat(numbers, t, language);

  const submit = async (event) => {
    event.preventDefault();
    const problem = kmProblem(numbers.dueKm) ?? kmProblem(numbers.intervalKm);
    if (problem) return setError(problem);
    if (Number.isNaN(numbers.intervalMonths) || numbers.intervalMonths < 0) return setError("validation.invalid");
    if (!fields.dueOn && numbers.dueKm == null) return setError("validation.maintenanceDueRequired");
    setSaving(true);
    try {
      await onSubmit({
        kind: fields.kind, label: fields.label.trim() || null, dueOn: fields.dueOn || null, ...numbers,
        notifyDaysBefore: fields.notifyDaysBefore, note: fields.note.trim() || null,
      });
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

  const labelField = (
    <div className="input">
      <label htmlFor="maintenance-label" className="input__label">{v("labelLabel")}</label>
      <input id="maintenance-label" type="text" className="input__field" value={fields.label} maxLength={80} onChange={set("label")} />
    </div>
  );

  return (
    <>
      <Sheet
        as="form"
        title={v(reminder ? "reminderFormTitleEdit" : "reminderFormTitleNew")}
        onClose={requestClose}
        onSubmit={submit}
        noValidate
        footer={(
          <>
            <button type="button" className="btn btn--secondary sheet__cancel" onClick={requestClose}>{t("common.cancel")}</button>
            <SubmitButton label={reminder ? t("common.saveChanges") : v("saveReminder")} loading={saving} />
          </>
        )}
      >
        {reminder && (
          <div className="vehicle-form__done">
            <button type="button" className="btn btn--secondary" onClick={onDone} disabled={changed}>{v("markDoneToday")}</button>
            {reminder.lastDoneOn && (
              <p className="vehicle-form__hint">{v("lastDone", { date: formatCalendarDay(reminder.lastDoneOn, language, LAST_DONE_FORMAT) })}</p>
            )}
          </div>
        )}

        <div>
          <span className="input__label" aria-hidden="true">{v("kindLabel")}</span>
          <div className="vehicle-form__kinds" role="group" aria-label={v("kindLabel")}>
            {[...FORM_COMMON_KINDS, ...(showsAllKinds ? RARER_KINDS : [])].map((kind) => (
              <FilterPill key={kind} isOn={fields.kind === kind} onClick={() => chooseKind(kind)}>{t(`vehicle.kind.${kind}`)}</FilterPill>
            ))}
            {!showsAllKinds && (
              <button type="button" className="filter-chip vehicle-form__more-kinds" onClick={() => setShowsAllKinds(true)}>{t("vanLog.moreCategories")}</button>
            )}
          </div>
        </div>

        {showsLabelFirst && labelField}

        <div className="input">
          <label htmlFor="maintenance-dueOn" className="input__label">{v("dueOnLabel")}</label>
          <input id="maintenance-dueOn" type="date" className="input__field" value={fields.dueOn} onChange={set("dueOn")} />
        </div>
        {showsKmFirst && numberField("dueKm", "dueKmLabel")}
        <div>
          <span className="input__label" aria-hidden="true">{v("noticeLabel")}</span>
          <div className="segments vehicle-form__notice" role="group" aria-label={v("noticeLabel")}>
            {MAINTENANCE_NOTICE_DAYS.map((days) => (
              <button
                key={days}
                type="button"
                className={`segments__option${fields.notifyDaysBefore === days ? " segments__option--selected" : ""}`}
                aria-pressed={fields.notifyDaysBefore === days}
                onClick={() => setFields({ ...fields, notifyDaysBefore: days })}
              >
                {v(`notice${days}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="vehicle-form__hint">
          {(showsKmFirst || showsDetails) && <p>{v("noticeHintKm")}</p>}
          {repeat && !showsDetails && <p>{v("repeatTitle")}: {repeat.charAt(0).toLowerCase() + repeat.slice(1)}</p>}
        </div>

        <div className="input">
          <label htmlFor="maintenance-note" className="input__label">{v("noteLabel")}</label>
          <input id="maintenance-note" type="text" className="input__field" value={fields.note} maxLength={NOTE_MAX_LENGTH} placeholder={v("notePlaceholder")} onChange={set("note")} />
        </div>

        {error && <p className="error-message" role="alert">{t(error)}</p>}

        <DetailsToggle isOpen={showsDetails} onToggle={() => setExpanded((prev) => !prev)} />

        {showsDetails && (
          <>
            {!showsKmFirst && numberField("dueKm", "dueKmLabel")}
            {!showsLabelFirst && labelField}
            <fieldset className="vehicle-form__group">
              <legend className="input__label">{v("repeatTitle")}</legend>
              <div className="vehicle-form__row">
                {numberField("intervalMonths", "intervalMonthsLabel")}
                {numberField("intervalKm", "intervalKmLabel")}
              </div>
              <p className="vehicle-form__hint">{v("repeatHint")}</p>
            </fieldset>
          </>
        )}

        {reminder && <DeleteLink onClick={onDelete}>{v("deleteReminder")}</DeleteLink>}
      </Sheet>
      <DiscardChangesModal isOpen={confirmingDiscard} onKeepEditing={keepEditing} onDiscard={onClose} />
    </>
  );
};

export default MaintenanceReminderForm;
