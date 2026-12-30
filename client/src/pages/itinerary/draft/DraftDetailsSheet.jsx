import { useTranslation } from "react-i18next";
import { TRIP_TITLE_MAX_LENGTH } from "@tobeatraveller/shared";
import { DropdownForm, InputForm } from "../../../components/form/InputForm";
import Sheet from "../../../components/sheet/Sheet";
import { currencyOptions } from "../../../utils/constants/currencies";

export const DRAFT_DETAILS = Object.freeze({ TITLE: "title", DATES: "startDate", BUDGET: "budget" });

const TITLE_KEYS = {
  [DRAFT_DETAILS.TITLE]: "tripDraft.changeName",
  [DRAFT_DETAILS.DATES]: "tripDraft.chooseDates",
  [DRAFT_DETAILS.BUDGET]: "itineraryForm.budget",
};

// One thing of the trip at a time, over its days.
const DraftDetailsSheet = ({ detail, control, errors, onDone }) => {
  const { t } = useTranslation();

  return (
    <Sheet
      title={t(TITLE_KEYS[detail])}
      onClose={onDone}
      footer={<button type="button" className="btn btn--primary" onClick={onDone}>{t("planTrip.stopDone")}</button>}
    >
      {detail === DRAFT_DETAILS.TITLE && (
        <InputForm name="title" label={t("tripDraft.name")} control={control} error={errors.title} maxLength={TRIP_TITLE_MAX_LENGTH} />
      )}
      {detail === DRAFT_DETAILS.DATES && (
        <InputForm name="startDate" label={t("planTrip.departure")} type="date" control={control} error={errors.startDate} />
      )}
      {detail === DRAFT_DETAILS.BUDGET && (
        <div className="trip-basics__row">
          <InputForm name="budget" label={t("planTrip.totalBudget")} autoComplete="off" inputProps={{ inputMode: "decimal" }} control={control} error={errors.budget} />
          <DropdownForm name="currency" label={t("itineraryForm.currency")} options={currencyOptions} control={control} error={errors.currency} />
        </div>
      )}
    </Sheet>
  );
};

export default DraftDetailsSheet;
