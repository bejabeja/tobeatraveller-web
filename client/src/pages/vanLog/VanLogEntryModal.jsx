import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { IoChevronDown, IoLockClosedOutline, IoMapOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import {
  initialVanLogTripId, isVanLogCapReachedError, localCalendarDay, translateValidationMessage, tripsToLinkTo,
  vanLogCategories, vanLogCategoryEmoji, vanLogEntryToFormValues, vanLogFormValuesToPayload, userFacingError,
  decimalPlaceholder, CHANGE_KINDS, COLLECTIONS,
} from "@tobeatraveller/shared";
import { InputForm, TextAreaForm } from "../../components/form/InputForm";
import AutocompleteObjectInput from "../../components/form/AutocompleteObjectInput";
import SelectMenu from "../../components/form/SelectMenu";
import SubmitButton from "../../components/form/SubmitButton";
import { selectMyItineraries } from "../../store/user/userInfoSelectors";
import { removeVanLogReceiptPhoto, uploadVanLogReceiptPhoto } from "../../services/vanLogs";
import { newEntityId, runOrQueue } from "../../offline/outbox";
import { vanLogEntrySchema } from "../../utils/schemasValidation";
import CurrencyField from "./CurrencyField";
import ReceiptPhotoInput from "./ReceiptPhotoInput";
import Dialog from "../../components/dialog/Dialog";
import DiscardChangesModal from "../../components/modal/DiscardChangesModal";
import { useDiscardConfirmation } from "../../hooks/useDiscardConfirmation";
import "./VanLogEntryModal.scss";

const AMOUNT_DECIMALS = 2;

// One modal for creating and editing an expense, so both look and behave the
// same. Without `entry` it starts on the quick path (category + amount, the
// rest behind "more details"); with one it opens with everything filled in
// and the details already showing.
const VanLogEntryModal = ({ entry = null, onClose, onSaved, initialCapReached = false, defaultItineraryId = "" }) => {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const isEditing = Boolean(entry);
  const [expanded, setExpanded] = useState(isEditing);
  const initialReceiptPhotoUrl = entry?.receiptPhotoUrl ?? null;
  const [receiptPhoto, setReceiptPhoto] = useState(initialReceiptPhotoUrl);
  const trips = tripsToLinkTo(useSelector(selectMyItineraries), localCalendarDay());
  const [initialItineraryId] = useState(
    () => initialVanLogTripId({ entry, requestedTripId: defaultItineraryId, trips })
  );
  const [itineraryId, setItineraryId] = useState(initialItineraryId);
  // Starting already at the cap (parent already knows from the stats it just
  // loaded) skips straight to the upsell instead of only discovering it after
  // the user fills out the form and submits. Editing never creates an entry,
  // so it is never blocked by it.
  const [capReached, setCapReached] = useState(!isEditing && initialCapReached);
  const { control, register, handleSubmit, setValue, formState: { errors, isSubmitting, isDirty } } = useForm({
    resolver: zodResolver(vanLogEntrySchema),
    defaultValues: vanLogEntryToFormValues(entry),
  });
  const category = useWatch({ control, name: "category" });
  const hasUnsavedChanges = !capReached
    && (isDirty || receiptPhoto !== initialReceiptPhotoUrl || itineraryId !== initialItineraryId);
  const { requestClose, confirmingDiscard, keepEditing } = useDiscardConfirmation(hasUnsavedChanges, onClose);

  const categoryLabel = (value) => {
    const fallback = vanLogCategories.find(c => c.value === value)?.label ?? value;
    return t(`vanLog.category.${value}`, fallback);
  };

  // The photo is its own request, made after the expense is saved: a new
  // file uploads, and clearing a stored one removes it. Its failure must not
  // undo the save, so it only warns. It cannot wait in the offline queue, which
  // keeps text only, so an expense saved without a connection goes without it.
  const syncReceiptPhoto = async (entryId, entryQueued) => {
    const photoChanged = receiptPhoto instanceof File || (receiptPhoto == null && initialReceiptPhotoUrl);
    if (!photoChanged) return;
    if (entryQueued) {
      toast.error(t("vanLog.receiptPhotoNeedsConnection"));
      return;
    }
    try {
      if (receiptPhoto instanceof File) await uploadVanLogReceiptPhoto(entryId, receiptPhoto);
      else if (receiptPhoto == null && initialReceiptPhotoUrl) await removeVanLogReceiptPhoto(entryId);
    } catch {
      toast.error(t("vanLog.receiptPhotoUploadError"));
    }
  };

  const onSubmit = async (data) => {
    const payload = vanLogFormValuesToPayload(data, itineraryId, { isEditing });
    const entityId = isEditing ? entry.id : newEntityId();
    try {
      const { queued } = await runOrQueue({
        collection: COLLECTIONS.VAN_LOG,
        kind: isEditing ? CHANGE_KINDS.UPDATE : CHANGE_KINDS.CREATE,
        entityId,
        payload: isEditing ? payload : { ...payload, id: entityId },
        label: payload.title || categoryLabel(payload.category),
      });
      await syncReceiptPhoto(entityId, queued);
      toast.success(t(queued ? "offline.savedOffline" : isEditing ? "vanLog.updated" : "vanLog.created"));
      onSaved();
    } catch (error) {
      if (isVanLogCapReachedError(error)) {
        setCapReached(true);
        return;
      }
      toast.error(userFacingError(t, error, t("vanLog.saveError")));
    }
  };

  return (
    <>
    <Dialog onClose={requestClose} labelledBy={titleId} backdropClassName="van-log-form__backdrop" className="van-log-form__panel">
      <div className="van-log-form__header">
        <h2 id={titleId}>{t(isEditing ? "vanLog.editEntry" : "vanLog.quickAdd")}</h2>
        <button type="button" className="van-log-form__close" onClick={requestClose} aria-label={t("common.close")}>✕</button>
      </div>

      {capReached ? (
        <div className="van-log-form__cap-reached">
          <IoLockClosedOutline className="van-log-form__cap-reached-icon" aria-hidden="true" />
          <p className="van-log-form__cap-reached-title">{t("vanLog.capReachedTitle")}</p>
          <p className="van-log-form__cap-reached-desc">{t("vanLog.capReachedDesc")}</p>
          <Link to="/subscription" className="btn btn--primary">{t("premium.requiredCta")}</Link>
        </div>
      ) : (
      <form className="van-log-form__body" onSubmit={handleSubmit(onSubmit)} noValidate>
        <label className="van-log-entry-modal__amount-label" htmlFor="van-log-entry-amount">
          {t("vanLog.amountLabel")}
        </label>
        <div className="van-log-entry-modal__amount-row">
          <input
            id="van-log-entry-amount"
            className="van-log-entry-modal__amount-input"
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            placeholder={decimalPlaceholder(i18n.language, AMOUNT_DECIMALS)}
            {...register("amount")}
            aria-invalid={Boolean(errors.amount)}
            autoFocus={!isEditing}
          />
          <CurrencyField
            label={t("vanLog.currencyLabel")}
            name="currency"
            control={control}
            error={errors.currency}
            compact
          />
        </div>
        {errors.amount && <div className="input__error">{translateValidationMessage(t, errors.amount.message)}</div>}

        <span className="van-log-entry-modal__amount-label">{t("vanLog.categoryLabel")}</span>
        <div className="van-log-entry-modal__grid" role="group" aria-label={t("vanLog.categoryLabel")}>
          {vanLogCategories.map(({ value }) => (
            <button
              key={value}
              type="button"
              className={`van-log-entry-modal__category${category === value ? " van-log-entry-modal__category--active" : ""}`}
              aria-pressed={category === value}
              onClick={() => setValue("category", value, { shouldValidate: true, shouldDirty: true })}
            >
              <span className="van-log-entry-modal__category-emoji">{vanLogCategoryEmoji[value] ?? "📍"}</span>
              <span className="van-log-entry-modal__category-label">{categoryLabel(value)}</span>
            </button>
          ))}
        </div>
        {errors.category && <div className="input__error">{translateValidationMessage(t, errors.category.message)}</div>}

        {trips.length > 0 && (
          <SelectMenu
            Icon={IoMapOutline}
            ariaLabel={t("vanLog.tripLabel")}
            placeholder={t("vanLog.tripLabel")}
            options={[{ value: "", label: t("vanLog.noTrip") }, ...trips.map((trip) => ({ value: trip.id, label: trip.title }))]}
            value={itineraryId}
            onChange={setItineraryId}
          />
        )}

        <ReceiptPhotoInput value={receiptPhoto} onChange={setReceiptPhoto} />

        <button
          type="button"
          className="van-log-entry-modal__expand-toggle"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          {expanded ? t("vanLog.lessDetails") : t("vanLog.moreDetails")}
          <IoChevronDown className={`van-log-entry-modal__expand-icon${expanded ? " van-log-entry-modal__expand-icon--open" : ""}`} />
        </button>

        {expanded && (
          <div className="van-log-entry-modal__expanded">
            <InputForm
              label={t("vanLog.titleLabel")}
              name="title"
              control={control}
              error={errors.title}
              placeholder={t("vanLog.titlePlaceholder")}
            />

            <InputForm
              label={t("vanLog.dateLabel")}
              name="entryDate"
              control={control}
              error={errors.entryDate}
              type="date"
              required
            />

            {category === "fuel" && (
              <>
                <InputForm
                  label={t("vanLog.pricePerLiterLabel")}
                  name="pricePerLiter"
                  control={control}
                  error={errors.pricePerLiter}
                  type="number"
                  inputProps={{ step: "0.001", min: "0" }}
                />
                <div>
                  <InputForm
                    label={t("vanLog.odometerLabel")}
                    name="odometerKm"
                    control={control}
                    error={errors.odometerKm}
                    type="number"
                    inputProps={{ step: "1", min: "0", inputMode: "numeric" }}
                  />
                  <p className="van-log-entry-modal__hint">{t("vanLog.odometerHint")}</p>
                </div>
              </>
            )}

            <AutocompleteObjectInput
              label={t("vanLog.locationLabel")}
              name="location"
              control={control}
              error={errors.location}
              placeholder={t("vanLog.locationPlaceholder")}
            />

            <TextAreaForm
              label={t("vanLog.notesLabel")}
              name="notes"
              control={control}
              error={errors.notes}
              maxLength={1000}
            />
          </div>
        )}

        <div className="van-log-form__actions">
          <button type="button" className="btn btn--ghost" onClick={requestClose}>
            {t("common.cancel")}
          </button>
          <SubmitButton loading={isSubmitting} disabled={!category} label={t(isEditing ? "common.save" : "vanLog.quickAdd")} />
        </div>
      </form>
      )}
    </Dialog>
      <DiscardChangesModal isOpen={confirmingDiscard} onKeepEditing={keepEditing} onDiscard={onClose} />
    </>
  );
};

export default VanLogEntryModal;
