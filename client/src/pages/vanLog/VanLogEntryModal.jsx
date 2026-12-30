import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { IoLockClosedOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import {
  initialVanLogTripId, isVanLogCapReachedError, localCalendarDay, translateValidationMessage, tripsToLinkTo,
  vanLogCategories, vanLogEntryToFormValues, vanLogFormValuesToPayload, userFacingError,
  decimalPlaceholder, CHANGE_KINDS, COLLECTIONS,
} from "@tobeatraveller/shared";
import { InputForm } from "../../components/form/InputForm";
import FilterPill from "../../components/filters/FilterPill";
import AutocompleteObjectInput from "../../components/form/AutocompleteObjectInput";
import SelectMenu from "../../components/form/SelectMenu";
import SubmitButton from "../../components/form/SubmitButton";
import DetailsToggle from "../../components/form/DetailsToggle";
import DeleteLink from "../../components/form/DeleteLink";
import { selectMyItineraries } from "../../store/user/userInfoSelectors";
import { removeVanLogReceiptPhoto, uploadVanLogReceiptPhoto } from "../../services/vanLogs";
import { newEntityId, runOrQueue } from "../../offline/outbox";
import { vanLogEntrySchema } from "../../utils/schemasValidation";
import CurrencyField from "./CurrencyField";
import ReceiptPhotoInput from "./ReceiptPhotoInput";
import Sheet from "../../components/sheet/Sheet";
import EmptyState from "../../components/emptyState/EmptyState";
import DiscardChangesModal from "../../components/modal/DiscardChangesModal";
import { useCurrentLocation } from "../../hooks/useCurrentLocation";
import { useDiscardConfirmation } from "../../hooks/useDiscardConfirmation";
import { useGeocodeSearch } from "../../hooks/useGeocodeSearch";
import "./VanLogEntryModal.scss";

const AMOUNT_DECIMALS = 2;
// A comma or a point takes less than half the room of a digit; the rest is for the cursor.
const amountWidth = (text) => `${text.replace(/[.,]/g, "").length + 0.5}ch`;

const NOTES_MAX_LENGTH = 1000;
const COMMON_CATEGORIES = ["fuel", "overnight_stay", "groceries", "water_fresh", "maintenance", "other"];
const OTHER_CATEGORIES = vanLogCategories.map(({ value }) => value).filter((value) => !COMMON_CATEGORIES.includes(value));
// The fields behind "more details": an error in one of them has to be seen.
const DETAIL_FIELDS = ["title", "pricePerLiter", "odometerKm"];

// One sheet for creating and editing an expense, so both look and behave the same: the amount
// first, what most expenses need in sight, and the rest behind "more details".
const VanLogEntryModal = ({ entry = null, onClose, onSaved, onDelete, initialCapReached = false, defaultItineraryId = "" }) => {
  const { t, i18n } = useTranslation();
  const isEditing = Boolean(entry);
  const [expanded, setExpanded] = useState(Boolean(entry?.receiptPhotoUrl || entry?.pricePerLiter != null || entry?.odometerKm != null));
  const [showsAllCategories, setShowsAllCategories] = useState(false);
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
  const { control, register, handleSubmit, getValues, resetField, setValue, formState: { errors, isSubmitting, isDirty } } = useForm({
    resolver: zodResolver(vanLogEntrySchema),
    defaultValues: vanLogEntryToFormValues(entry, i18n.language),
  });
  const [category, amount] = useWatch({ control, name: ["category", "amount"] });
  const { getLocationIfPermitted } = useCurrentLocation();
  const { reverseGeocode } = useGeocodeSearch();
  const hasUnsavedChanges = !capReached
    && (isDirty || receiptPhoto !== initialReceiptPhotoUrl || itineraryId !== initialItineraryId);
  const { requestClose, confirmingDiscard, keepEditing } = useDiscardConfirmation(hasUnsavedChanges, onClose);

  // Where they are, when they already let the app know: it can be changed, and it is not
  // something written that leaving would lose.
  useEffect(() => {
    if (isEditing || capReached) return undefined;
    let cancelled = false;
    getLocationIfPermitted()
      .then((coords) => (coords ? reverseGeocode(coords) : null))
      .then((place) => {
        if (place && !cancelled && !getValues("location")?.name) resetField("location", { defaultValue: place });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- asked once, on opening

  const chosenOutOfCommon = category && !COMMON_CATEGORIES.includes(category) ? [category] : [];
  const shownCategories = [...COMMON_CATEGORIES, ...(showsAllCategories ? OTHER_CATEGORIES : chosenOutOfCommon)];
  const amountPlaceholder = decimalPlaceholder(i18n.language, AMOUNT_DECIMALS);
  const showsDetails = expanded || DETAIL_FIELDS.some((field) => errors[field]);
  // Already set to a trip, or being edited, the trip is in sight; otherwise it is one more detail.
  const showsTrip = trips.length > 0 && (isEditing || Boolean(initialItineraryId));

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

  const tripField = (
    <div>
      <span className="input__label" aria-hidden="true">{t("vanLog.tripLabel")}</span>
      <SelectMenu
        ariaLabel={t("vanLog.tripLabel")}
        options={[{ value: "", label: t("vanLog.noTrip") }, ...trips.map((trip) => ({ value: trip.id, label: trip.title }))]}
        value={itineraryId}
        onChange={setItineraryId}
      />
    </div>
  );

  return (
    <>
      <Sheet
        as={capReached ? "div" : "form"}
        title={isEditing ? entry.title || categoryLabel(entry.category) : t("vanLog.newEntry")}
        onClose={requestClose}
        onSubmit={capReached ? undefined : handleSubmit(onSubmit)}
        noValidate={!capReached}
        footer={!capReached && (
          <>
            <button type="button" className="btn btn--secondary sheet__cancel" onClick={requestClose}>{t("common.cancel")}</button>
            <SubmitButton loading={isSubmitting} label={t(isEditing ? "common.saveChanges" : "vanLog.saveEntry")} />
          </>
        )}
      >
      {capReached ? (
        <EmptyState Icon={IoLockClosedOutline} title={t("vanLog.capReachedTitle")} text={t("vanLog.capReachedDesc")}>
          <Link to="/subscription" className="btn btn--primary">{t("premium.requiredCta")}</Link>
        </EmptyState>
      ) : (
      <>
        <div className="van-log-entry-modal__amount">
          <label className="van-log-entry-modal__amount-label" htmlFor="van-log-entry-amount">
            {t("vanLog.amountLabel")}
          </label>
          <div className="van-log-entry-modal__amount-row">
            <input
              id="van-log-entry-amount"
              className="van-log-entry-modal__amount-input"
              style={{ width: amountWidth(amount || amountPlaceholder) }}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={amountPlaceholder}
              {...register("amount")}
              aria-invalid={Boolean(errors.amount)}
              autoFocus={!isEditing}
            />
            <CurrencyField label={t("vanLog.currencyLabel")} name="currency" control={control} error={errors.currency} compact />
          </div>
          {errors.amount && <div className="input__error" role="alert">{translateValidationMessage(t, errors.amount.message)}</div>}
        </div>

        <div>
          <span className="input__label" aria-hidden="true">{t("vanLog.categoryLabel")}</span>
          <div className="van-log-entry-modal__categories" role="group" aria-label={t("vanLog.categoryLabel")}>
            {shownCategories.map((value) => (
              <FilterPill key={value} isOn={category === value} onClick={() => setValue("category", value, { shouldValidate: true, shouldDirty: true })}>
                {categoryLabel(value)}
              </FilterPill>
            ))}
            {!showsAllCategories && (
              <button type="button" className="filter-chip van-log-entry-modal__more" onClick={() => setShowsAllCategories(true)}>{t("vanLog.moreCategories")}</button>
            )}
          </div>
          {errors.category && <div className="input__error" role="alert">{translateValidationMessage(t, errors.category.message)}</div>}
        </div>

        <div className="van-log-entry-modal__pair">
          <InputForm label={t("vanLog.dateLabel")} name="entryDate" control={control} error={errors.entryDate} type="date" />
          <AutocompleteObjectInput
            label={t("vanLog.whereLabel")}
            name="location"
            control={control}
            error={errors.location}
            placeholder={t("vanLog.wherePlaceholder")}
          />
        </div>

        <InputForm
          label={t("vanLog.noteLabel")}
          name="notes"
          control={control}
          error={errors.notes}
          placeholder={t("vanLog.notePlaceholder")}
          maxLength={NOTES_MAX_LENGTH}
          counterFrom={0.8}
        />

        {showsTrip && tripField}

        <DetailsToggle isOpen={showsDetails} onToggle={() => setExpanded((prev) => !prev)} />

        {showsDetails && (
          <>
            <InputForm
              label={t("vanLog.titleLabel")}
              name="title"
              control={control}
              error={errors.title}
              placeholder={t("vanLog.titlePlaceholder")}
            />

            {!showsTrip && trips.length > 0 && tripField}

            {category === "fuel" && (
              <div className="van-log-entry-modal__pair">
                <InputForm
                  label={t("vanLog.pricePerLiterLabel")}
                  name="pricePerLiter"
                  control={control}
                  error={errors.pricePerLiter}
                  autoComplete="off"
                  inputProps={{ inputMode: "decimal" }}
                />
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
            )}

            <ReceiptPhotoInput value={receiptPhoto} onChange={setReceiptPhoto} />
          </>
        )}

        {isEditing && <DeleteLink onClick={() => onDelete(entry)}>{t("vanLog.deleteEntry")}</DeleteLink>}
      </>
      )}
      </Sheet>
      <DiscardChangesModal isOpen={confirmingDiscard} onKeepEditing={keepEditing} onDiscard={onClose} />
    </>
  );
};

export default VanLogEntryModal;
