import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { IoLockClosedOutline } from "react-icons/io5";
import { Link } from "react-router-dom";
import {
  CHANGE_KINDS, COLLECTIONS, createRetryEntityId, hasSomethingOnThePage, isLifeDiaryCapReachedError, isNetworkError, localCalendarDay, userFacingError,
  placeName,
} from "@tobeatraveller/shared";
import { InputForm, TextAreaForm } from "../../components/form/InputForm";
import DiscardChangesModal from "../../components/modal/DiscardChangesModal";
import { useDiscardConfirmation } from "../../hooks/useDiscardConfirmation";
import AutocompleteObjectInput from "../../components/form/AutocompleteObjectInput";
import SubmitButton from "../../components/form/SubmitButton";
import DetailsToggle from "../../components/form/DetailsToggle";
import DeleteLink from "../../components/form/DeleteLink";
import GalleryUpload from "../itinerary/sectionsForm/GalleryUpload";
import { createLifeDiaryEntry, updateLifeDiaryEntry } from "../../services/lifeDiary";
import { newEntityId, runOrQueue } from "../../offline/outbox";
import { lifeDiaryEntrySchema } from "../../utils/schemasValidation";
import Sheet from "../../components/sheet/Sheet";
import EmptyState from "../../components/emptyState/EmptyState";
import "./LifeDiaryFormModal.scss";

const MOMENT_MAX_LENGTH = 500;
const MEMORIES_MAX_LENGTH = 3000;
const COUNTER_FROM = 0.8;
// The fields behind "more details": an error in one of them has to be seen.
const DETAIL_FIELDS = ["entryDate", "lessonLearned", "memories", "peopleMet"];

const buildDefaultValues = (entry) => {
  const today = localCalendarDay();
  if (!entry) {
    return {
      entryDate: today,
      location: { name: "", label: "", coordinates: { lat: 0, lon: 0 } },
      bestMoment: "",
      lessonLearned: "",
      memories: "",
      peopleMet: "",
      wouldReturn: null,
    };
  }
  return {
    entryDate: entry.entryDate ? entry.entryDate.slice(0, 10) : today,
    location: entry.location
      ? {
          name: entry.location.name || "",
          country: entry.location.country || "",
          label: entry.location.label || "",
          coordinates: { lat: Number(entry.location.lat) || 0, lon: Number(entry.location.lon) || 0 },
        }
      : { name: "", label: "", coordinates: { lat: 0, lon: 0 } },
    bestMoment: entry.bestMoment || "",
    lessonLearned: entry.lessonLearned || "",
    memories: entry.memories || "",
    peopleMet: entry.peopleMet || "",
    wouldReturn: entry.wouldReturn ?? null,
  };
};

const LifeDiaryFormModal = ({ entry, onClose, onSaved, onDelete, initialCapReached = false }) => {
  const { t } = useTranslation();
  const d = (key, vars) => t(`lifeDiary.${key}`, vars);
  const isEditing = !!entry;

  const { control, handleSubmit, watch, setValue, formState: { errors, isSubmitting, isDirty } } = useForm({
    resolver: zodResolver(lifeDiaryEntrySchema),
    defaultValues: buildDefaultValues(entry),
  });

  const wouldReturn = watch("wouldReturn");
  const [expanded, setExpanded] = useState(Boolean(entry?.lessonLearned || entry?.memories || entry?.peopleMet));
  const showsDetails = expanded || DETAIL_FIELDS.some((field) => errors[field]);
  const [photos, setPhotos] = useState(entry?.images ?? []);
  const [idForNewEntry] = useState(() => createRetryEntityId(newEntityId));
  // Only meaningful for a new entry: editing an existing one must never be
  // blocked by the cap, since it doesn't add a net-new entry.
  const [capReached, setCapReached] = useState(!isEditing && initialCapReached);

  const initialPhotoIds = (entry?.images ?? []).map((photo) => photo.id).join();
  const photosChanged = photos.map((photo) => (photo instanceof File ? "new" : photo.id)).join() !== initialPhotoIds;
  const hasUnsavedChanges = (isDirty || photosChanged) && !capReached;

  const { requestClose, confirmingDiscard, keepEditing } = useDiscardConfirmation(hasUnsavedChanges, onClose);

  // New photos cannot wait in the offline queue, which keeps text only, so an entry with
  // them goes straight to the server. Not for one still waiting to be sent: it would jump
  // ahead of its own queued changes, or reach a server that does not have it yet.
  const saveWithNewPhotos = async (payload, newPhotos) => {
    const formData = new FormData();
    formData.append("entry", JSON.stringify(payload));
    newPhotos.forEach((file) => formData.append("images", file));
    if (isEditing) await updateLifeDiaryEntry(entry.id, formData);
    else await createLifeDiaryEntry(formData);
  };

  const onSubmit = async (data) => {
    if (!isEditing && !hasSomethingOnThePage(data, photos.length)) {
      toast.error(t("validation.diaryEntryEmpty"));
      return;
    }
    const hasLocation = data.location?.name;
    const payload = {
      entryDate: data.entryDate,
      location: hasLocation
        ? {
            name: data.location.name,
            country: data.location.country || null,
            label: data.location.label || data.location.name,
            lat: data.location.coordinates?.lat ?? null,
            lon: data.location.coordinates?.lon ?? null,
          }
        : null,
      bestMoment: data.bestMoment || null,
      lessonLearned: data.lessonLearned || null,
      memories: data.memories || null,
      peopleMet: data.peopleMet || null,
      wouldReturn: data.wouldReturn,
      keepImageIds: photos.filter((photo) => !(photo instanceof File)).map((photo) => photo.id),
    };

    const newPhotos = photos.filter((photo) => photo instanceof File);
    if (newPhotos.length > 0 && entry?._pending) {
      toast.error(d("photosAfterSync"));
      return;
    }
    const entityId = isEditing ? entry.id : idForNewEntry(payload, newPhotos);

    try {
      if (newPhotos.length > 0) {
        await saveWithNewPhotos(isEditing ? payload : { ...payload, id: entityId }, newPhotos);
        toast.success(d(isEditing ? "updated" : "created"));
        onSaved({ queued: false });
        return;
      }
      const { queued } = await runOrQueue({
        collection: COLLECTIONS.LIFE_DIARY,
        kind: isEditing ? CHANGE_KINDS.UPDATE : CHANGE_KINDS.CREATE,
        entityId,
        payload: isEditing ? payload : { ...payload, id: entityId },
        label: placeName(payload.location) || payload.entryDate,
      });
      toast.success(queued ? t("offline.savedOffline") : d(isEditing ? "updated" : "created"));
      onSaved({ queued });
    } catch (error) {
      if (!isEditing && isLifeDiaryCapReachedError(error)) {
        setCapReached(true);
        return;
      }
      // New photos are the one thing that cannot be kept to send later (see saveWithNewPhotos).
      toast.error(isNetworkError(error) && newPhotos.length > 0 ? d("photosNeedConnection") : userFacingError(t, error, d("saveError")));
    }
  };

  return (
    <>
      <Sheet
        as={capReached ? "div" : "form"}
        title={isEditing ? d("editEntry") : d("newEntry")}
        onClose={requestClose}
        onSubmit={capReached ? undefined : handleSubmit(onSubmit)}
        noValidate={!capReached}
        footer={!capReached && (
          <>
            <button type="button" className="btn btn--secondary sheet__cancel" onClick={requestClose}>{t("common.cancel")}</button>
            <SubmitButton loading={isSubmitting} label={isEditing ? t("common.saveChanges") : d("saveEntry")} />
          </>
        )}
      >
      {capReached ? (
        <EmptyState Icon={IoLockClosedOutline} title={d("capReachedTitle")} text={d("capReachedDesc")}>
          <Link to="/subscription" className="btn btn--primary">{t("premium.requiredCta")}</Link>
        </EmptyState>
      ) : (
      <>
        <AutocompleteObjectInput
          label={d("locationLabel")}
          name="location"
          control={control}
          error={errors.location}
          placeholder={d("locationPlaceholder")}
        />

        <TextAreaForm
          label={d("bestMomentLabel")}
          name="bestMoment"
          control={control}
          error={errors.bestMoment}
          placeholder={d("bestMomentPlaceholder")}
          maxLength={MOMENT_MAX_LENGTH}
          counterFrom={COUNTER_FROM}
        />

        <div>
          <span className="input__label" aria-hidden="true">{d("wouldReturnLabel")}</span>
          <div className="life-diary-form__choices" role="group" aria-label={d("wouldReturnLabel")}>
            {[true, false].map((answer) => (
              <button
                key={String(answer)}
                type="button"
                className={`life-diary-form__choice${wouldReturn === answer ? " life-diary-form__choice--selected" : ""}`}
                aria-pressed={wouldReturn === answer}
                onClick={() => setValue("wouldReturn", wouldReturn === answer ? null : answer, { shouldDirty: true })}
              >
                {d(answer ? "wouldReturnYes" : "wouldReturnNo")}
              </button>
            ))}
          </div>
        </div>

        <div className="life-diary-form__photos">
          <GalleryUpload images={photos} onChange={setPhotos} />
        </div>

        <DetailsToggle isOpen={showsDetails} onToggle={() => setExpanded((prev) => !prev)} />

        {showsDetails && (
          <>
            <InputForm
              label={d("dateLabel")}
              name="entryDate"
              control={control}
              error={errors.entryDate}
              type="date"
              required
            />

            <InputForm
              label={d("lessonLearnedLabel")}
              name="lessonLearned"
              control={control}
              error={errors.lessonLearned}
              placeholder={d("lessonLearnedPlaceholder")}
            />

            <TextAreaForm
              label={d("memoriesLabel")}
              name="memories"
              control={control}
              error={errors.memories}
              placeholder={d("memoriesPlaceholder")}
              maxLength={MEMORIES_MAX_LENGTH}
              counterFrom={COUNTER_FROM}
            />

            <InputForm
              label={d("peopleMetLabel")}
              name="peopleMet"
              control={control}
              error={errors.peopleMet}
              placeholder={d("peopleMetPlaceholder")}
            />
          </>
        )}

        {isEditing && <DeleteLink onClick={() => onDelete(entry)}>{d("deleteEntry")}</DeleteLink>}
      </>
      )}
      </Sheet>

      <DiscardChangesModal isOpen={confirmingDiscard} onKeepEditing={keepEditing} onDiscard={onClose} />
    </>
  );
};

export default LifeDiaryFormModal;
