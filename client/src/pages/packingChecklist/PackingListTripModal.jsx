import { useState } from "react";
import { useTranslation } from "react-i18next";
import SelectMenu from "../../components/form/SelectMenu";
import SubmitButton from "../../components/form/SubmitButton";
import Sheet from "../../components/sheet/Sheet";
import "../../components/form/InputForm.scss";

// Which of the user's trips a list is for, or none.
const PackingListTripModal = ({ trips, currentTripId, onClose, onSubmit }) => {
  const { t } = useTranslation();
  const p = (key, vars) => t(`packingChecklist.${key}`, vars);
  const [tripId, setTripId] = useState(currentTripId ?? "");
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit(tripId || null);
    } finally {
      setSaving(false);
    }
  };

  const hasTrips = trips.length > 0;

  return (
    <Sheet
      as={hasTrips ? "form" : "div"}
      title={p("tripLabel")}
      onClose={onClose}
      onSubmit={submit}
      footer={hasTrips && (
        <>
          <button type="button" className="btn btn--secondary sheet__cancel" onClick={onClose}>{t("common.cancel")}</button>
          <SubmitButton label={t("common.save")} loading={saving} />
        </>
      )}
    >
      {hasTrips ? (
        <div className="input">
          <label htmlFor="packing-list-trip-choice" className="input__label">{p("tripLabel")}</label>
          <SelectMenu
            id="packing-list-trip-choice"
            ariaLabel={p("tripLabel")}
            options={[{ value: "", label: p("noTrip") }, ...trips.map((trip) => ({ value: trip.id, label: trip.title }))]}
            value={tripId}
            onChange={setTripId}
          />
        </div>
      ) : (
        <p>{p("noTripsToLink")}</p>
      )}
    </Sheet>
  );
};

export default PackingListTripModal;
