import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { ADMIN_ROLES, DEFAULT_AI_PACE, DEFAULT_TRIP_CURRENCY, DEFAULT_TRIP_VEHICLE_TYPE, isNetworkError, ITINERARY_DRAFT_KINDS, localCalendarDay, NO_TRIP_CATEGORY, pickableTripCategory, selectBillingConfirmedOn, translateApiError, tripSaveError } from "@tobeatraveller/shared";
import Modal from "../../../components/modal/Modal";
import AiGenerationUpsell from "../../../components/aiGenerationUpsell/AiGenerationUpsell";
import ItineraryDraftPrompt from "../../../components/itineraryDraft/ItineraryDraftPrompt";
import { useItineraryDraft } from "../../../hooks/useItineraryDraft";
import { useGoBack } from "../../../hooks/useGoBack";
import SubmitButton from "../../../components/form/SubmitButton";
import { createItinerary } from "../../../services/itinerary";
import { clearItineraryDraft } from "../../../utils/itineraryDraftStorage";
import { setUserInfo, setUserInfoItineraries } from "../../../store/user/userInfoActions";
import { selectAuthUser } from "../../../store/auth/authSelectors";
import { selectMe } from "../../../store/user/userInfoSelectors";
import { createItinerarySchema, NEW_ITINERARY_DEFAULT_VISIBILITY } from "../../../utils/schemasValidation";
import BasicInfoForm from "../sectionsForm/BasicInfoForm";
import BudgetForm from "../sectionsForm/BudgetForm";
import DatesForm from "../sectionsForm/DatesForm";
import GalleryUpload from "../sectionsForm/GalleryUpload";
import ImageUpload from "../sectionsForm/ImageUpload";
import PlacesForm from "../sectionsForm/PlacesForm";
import AiIntentionField from "../sectionsForm/AiIntentionField";
import TravellersForm from "../sectionsForm/TravellersForm";
import VisibilityForm from "../sectionsForm/VisibilityForm";
import { trackEvent } from "../../../utils/analytics";
import { ANALYTICS_EVENTS, TRIP_KINDS, tripCreatedProperties } from "../../../utils/analyticsEvents";
import { usePageMeta } from "../../../hooks/usePageMeta.js";
import { useProfileVehicle } from "../../../hooks/useProfileVehicle";
import "./CreateItinerary.scss";

const TOTAL_STEPS = 5;
// Long enough not to write on every keystroke, short enough that closing the tab loses almost nothing.
const DRAFT_SAVE_DELAY_MS = 600;

const STEP_META = [
  { emoji: "📍", titleKey: "step0Title", hintKey: "step0Hint" },
  { emoji: "📅", titleKey: "step1Title", hintKey: "step1Hint" },
  { emoji: "👥", titleKey: "step2Title", hintKey: "step2Hint" },
  { emoji: "🗺️", titleKey: "step3Title", hintKey: "step3Hint" },
  { emoji: "✨", titleKey: "step4Title", hintKey: "step4Hint" },
];

const PLACES_STEP = 3;

const STEP_OF_FIELD = {
  title: 0, destination: 0, description: 0, category: 0,
  startDate: 1, endDate: 1,
  numberOfTravellers: 2, budget: 2, currency: 2,
  places: 3,
};

// A field error can sit deep inside the places; its ref is a DOM node, not part of the error.
const firstErrorMessage = (error) => {
  if (!error || typeof error !== "object") return undefined;
  if (typeof error.message === "string") return error.message;
  for (const [key, value] of Object.entries(error)) {
    if (key === "ref") continue;
    const message = firstErrorMessage(value);
    if (message) return message;
  }
  return undefined;
};

const CreateItinerary = () => {
  const { t } = useTranslation();
  usePageMeta({ title: t("nav.createTrip") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const resumeRequested = useLocation().state?.resumeDraft === true;

  const [step, setStep] = useState(0);
  const [planningWithAI, setPlanningWithAI] = useState(false);
  const [autoGenerate, setAutoGenerate] = useState(false);
  const [aiUpsellShown, setAiUpsellShown] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [galleryImages, setGalleryImages] = useState([]);
  const [days, setDays] = useState([1]);
  const [pace, setPace] = useState(DEFAULT_AI_PACE);
  const [intention, setIntention] = useState("");
  // What ImageUpload shows when it opens again: the cover chosen or brought back with the draft.
  const [coverPreviewUrl, setCoverPreviewUrl] = useState("");
  // While the draft's photos are being read, saving would store "no photos" over them.
  const readingDraftPhotos = useRef(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const userMe = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const billingConfirmedOn = useSelector(selectBillingConfirmedOn);
  const sessionUser = userMe ?? authUser;
  // Only a "no" the API already gave: while the plan or the profile is unknown, the shortcut goes on
  // and the places step answers with the same offer if the AI turns out to be out of reach.
  const knownWithoutAI = Boolean(billingConfirmedOn && userMe && !userMe.isPremium && !ADMIN_ROLES.includes(sessionUser?.role));
  // Your trips live in your profile.
  const myTripsPath = `/profile/${authUser?.id}`;
  // Leaving without creating goes back where the person was; their trips only when there is nowhere to go back to.
  const leave = useGoBack(myTripsPath);

  const today = localCalendarDay();
  const { control, handleSubmit, setFocus, formState: { errors }, watch, setValue, reset, getValues, trigger } = useForm({
    resolver: zodResolver(createItinerarySchema),
    defaultValues: {
      imageUrl: "",
      title: "",
      destination: { name: "", label: "", coordinates: { lat: 0, lon: 0 } },
      description: "",
      startDate: today,
      endDate: today,
      places: [],
      budget: "",
      currency: DEFAULT_TRIP_CURRENCY,
      numberOfTravellers: "1",
      category: NO_TRIP_CATEGORY,
      isPublic: NEW_ITINERARY_DEFAULT_VISIBILITY,
      vehicleType: DEFAULT_TRIP_VEHICLE_TYPE,
    },
  });

  // Starts as a van; the van on the profile replaces that, unless the person (or a draft) already chose.
  const { vehicleType: profileVehicleType, canSaveToProfile, saveToProfile } = useProfileVehicle();
  // Not isDirty: picking again the van the form started with would look untouched. A restored draft counts as chosen.
  const vehicleTypeChosen = useRef(false);
  useEffect(() => {
    const subscription = watch((_, { name, type }) => {
      if (name === "vehicleType" && type === "change") vehicleTypeChosen.current = true;
    });
    return () => subscription.unsubscribe();
  }, [watch]);
  useEffect(() => {
    if (profileVehicleType && !vehicleTypeChosen.current) setValue("vehicleType", profileVehicleType);
  }, [profileVehicleType, setValue]);

  const saveVehicleToProfile = async (vehicleType) => {
    try {
      await saveToProfile(vehicleType);
      toast.success(t("itineraryForm.vehicleSavedToProfile"));
    } catch (err) {
      toast.error(t(isNetworkError(err) ? "vehicle.needsConnection" : "vehicle.saveError"));
    }
  };

  const {
    pendingDraft, resolvePending, save: saveDraft, savePhotos: saveDraftPhotos, readPhotos: readDraftPhotos,
    clear: clearDraft, finish: finishDraft,
  } = useItineraryDraft(authUser?.id);

  // Planning with AI was a form of its own, with its own draft: that form is now a step of
  // this one, so a draft of it is never offered again and is not left on the device.
  useEffect(() => {
    if (authUser?.id) clearItineraryDraft(authUser.id, ITINERARY_DRAFT_KINDS.AI_PLAN);
  }, [authUser?.id]);

  useEffect(() => () => { if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl); }, [coverPreviewUrl]);
  const formValues = useWatch({ control });

  const startDate = watch("startDate");
  const endDate = watch("endDate");
  const tripDays = startDate && endDate
    ? Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1)
    : 1;

  const { fields, append, remove, replace, move } = useFieldArray({ control, name: "places" });

  // An empty plan follows the dates, a day for each day of the trip; once it has places,
  // its days are the person's to change ("Set to N days" offers to catch up).
  const hasPlaces = fields.length > 0;
  useEffect(() => {
    if (!hasPlaces) setDays(Array.from({ length: tripDays }, (_, index) => index + 1));
  }, [tripDays, hasPlaces]);

  const titleVal = watch("title");
  const destVal  = watch("destination");
  const budgetVal   = watch("budget");
  const currencyVal = watch("currency");

  const isPublic = watch("isPublic");
  const emptyDays = days.filter((day) => !fields.some((field) => (field.dayNumber ?? 1) === day));

  const isBasicInfoComplete = (titleVal?.length ?? 0) >= 2 && !!destVal?.name;
  const isDatesComplete     = !!(startDate && endDate);
  const isPlacesComplete    = fields.length > 0 && fields.every((f) => !!f.infoPlace?.name);
  const isBudgetComplete    = !!(parseFloat(budgetVal) > 0 && currencyVal);

  // Per-step validation gate for "Next"
  const canAdvance = [
    isBasicInfoComplete,
    isDatesComplete,
    true,
    true,
    true,
  ][step];

  // Saving is pressed on the last step, where the field that failed is not on screen: without
  // going back to its step and saying what is wrong, the button seemed to do nothing.
  const onError = (errs) => {
    const firstKey = Object.keys(errs)[0];
    setStep(STEP_OF_FIELD[firstKey] ?? step);
    toast.error(translateApiError(t, firstErrorMessage(errs[firstKey]), t("itinerary.fixStepBeforeSaving")));
    setTimeout(() => {
      try { setFocus(firstKey); }
      catch { document.querySelector(`[name="${firstKey}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }
    });
  };

  const hasProgress = !!(titleVal || destVal?.name || fields.length > 0);

  useEffect(() => {
    if (pendingDraft) return undefined;
    if (!hasProgress) {
      clearDraft();
      return undefined;
    }
    const timer = setTimeout(() => {
      saveDraft({ values: getValues(), days, step, pace, intention });
      if (!readingDraftPhotos.current) saveDraftPhotos({ cover: imageFile, gallery: galleryImages });
    }, DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pendingDraft, hasProgress, formValues, days, step, pace, intention, imageFile, galleryImages, getValues, saveDraft, saveDraftPhotos, clearDraft]);

  const restoreDraft = () => {
    vehicleTypeChosen.current = true;
    reset({ ...getValues(), ...pendingDraft.values, category: pickableTripCategory(pendingDraft.values.category) });
    setDays(pendingDraft.days);
    if (pendingDraft.pace) setPace(pendingDraft.pace);
    if (pendingDraft.intention) setIntention(pendingDraft.intention);
    setStep(Math.min(pendingDraft.step, TOTAL_STEPS - 1));
    resolvePending();
    readingDraftPhotos.current = true;
    readDraftPhotos().then((photos) => {
      readingDraftPhotos.current = false;
      if (!photos) return;
      if (photos.cover) {
        setImageFile(photos.cover);
        setCoverPreviewUrl(URL.createObjectURL(photos.cover));
      }
      if (photos.gallery?.length) setGalleryImages(photos.gallery);
    });
  };

  const chooseCover = (file) => {
    setImageFile(file);
    setCoverPreviewUrl(file ? URL.createObjectURL(file) : "");
  };

  // The AI says what the route may cost: kept unless the person already wrote a budget.
  const keepEstimatedBudget = (amount) => {
    if (getValues("budget")) return;
    setValue("budget", String(amount), { shouldDirty: true });
    if (!getValues("currency")) setValue("currency", DEFAULT_TRIP_CURRENCY, { shouldDirty: true });
  };

  // Coming from the link that offers to pick it up, they already chose to continue.
  useEffect(() => {
    if (resumeRequested && pendingDraft) restoreDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeRequested, pendingDraft]);

  const discardDraft = () => {
    clearDraft();
    resolvePending();
  };

  const handleCancel = () => {
    if (hasProgress) setShowExitConfirm(true);
    else leave();
  };

  const addItinerary = async (data) => {
    if (data.isPublic) {
      const emptyDays = days.filter((d) => !data.places.some((p) => (p.dayNumber ?? 1) === d));
      if (emptyDays.length > 0) {
        toast.error(t("createItinerary.emptyDaysDesc", { days: emptyDays.join(", "), count: emptyDays.length }));
        return;
      }
    }

    const body = {
      userId: userMe.id,
      title: data.title,
      description: data.description,
      location: {
        name: data.destination.name,
        label: data.destination.label,
        lat: data.destination.coordinates.lat,
        lon: data.destination.coordinates.lon,
      },
      startDate: data.startDate,
      endDate: data.endDate,
      budget: data.budget,
      currency: data.currency,
      numberOfPeople: Number(data.numberOfTravellers),
      places: data.places.map((place, index) => ({
        description: place.description,
        category: place.category || "other",
        orderIndex: index,
        dayNumber: place.dayNumber ?? 1,
        infoPlace: {
          name: place.infoPlace.name,
          label: place.infoPlace.label ?? place.infoPlace.name,
          lat: place.infoPlace.coordinates?.lat ?? 0,
          lon: place.infoPlace.coordinates?.lon ?? 0,
        },
      })),
      category: data.category || NO_TRIP_CATEGORY,
      isPublic: data.isPublic,
      vehicleType: data.vehicleType ?? null,
    };

    const formData = new FormData();
    formData.append("file", imageFile);
    galleryImages.forEach((image) => formData.append("images", image));
    formData.append("itinerary", JSON.stringify(body));

    try {
      const created = await toast.promise(createItinerary(formData), {
        loading: t("itinerary.createItinerary") + "...",
        success: <b>{t("itinerary.createdSuccess")} 🎉</b>,
        error: (error) => <b>{tripSaveError(t, error, t("errors.somethingWrong"))}</b>,
      });
      trackEvent(ANALYTICS_EVENTS.TRIP_CREATED, tripCreatedProperties({
        kind: TRIP_KINDS.ITINERARY, isPublic: data.isPublic, places: body.places.length, days: days.length,
      }));
      finishDraft();
      dispatch(setUserInfo(userMe.id));
      dispatch(setUserInfoItineraries());
      // To the trip itself, with the way to share it at hand; the profile if the answer has no id.
      navigate(created?.id ? `/itinerary/${created.id}` : `/profile/${userMe.id}`, { state: { justPublished: true } });
    } catch {
      // toast.promise has already told them it failed; the form stays as it was so they can try again.
    }
  };

  const meta = STEP_META[step];
  // A step's own fields are checked before going on, so a wrong value (a budget of -50) is shown
  // where it was written instead of only when saving the trip.
  const isStepValid = () => trigger(Object.keys(STEP_OF_FIELD).filter((field) => STEP_OF_FIELD[field] === step));
  const goToNextStep = async () => {
    if (!canAdvance) return;
    if (!(await isStepValid())) return;
    if (step === 0) setPlanningWithAI(false);
    setStep((current) => current + 1);
  };

  // The shortcut for someone who only wants the route made: the dates and what they want, then
  // the AI, leaving the travellers and the budget as they come.
  const startPlanningWithAI = async () => {
    if (knownWithoutAI) {
      setAiUpsellShown(true);
      return;
    }
    if (!isBasicInfoComplete || !(await isStepValid())) return;
    setPlanningWithAI(true);
    setStep(1);
  };
  const planWithAI = async () => {
    if (!canAdvance || !(await isStepValid())) return;
    setAutoGenerate(true);
    setStep(PLACES_STEP);
  };
  const isPlanWithAIStep = planningWithAI && step === 1;

  const incompleteHintKey = !canAdvance ? `itinerary.step${step}Incomplete` : null;

  if (pendingDraft && resumeRequested) return null;

  if (pendingDraft) {
    return (
      <section className="create-itinerary section__container">
        <ItineraryDraftPrompt draft={pendingDraft} onContinue={restoreDraft} onDiscard={discardDraft} />
      </section>
    );
  }

  return (
    <section className="create-itinerary section__container">

      {/* ── Step indicator ───────────────────────────────────────────── */}
      <div className="ci-wizard__indicator">
        {/* A step already done can be gone back to in one tap; the ones ahead still need "Next". */}
        {STEP_META.map((_, i) => (i < step ? (
          <button
            key={i}
            type="button"
            className="ci-wizard__dot ci-wizard__dot--done"
            onClick={() => setStep(i)}
            aria-label={t("itinerary.backToStep", { step: i + 1 })}
          />
        ) : (
          <div key={i} className={`ci-wizard__dot${i === step ? " ci-wizard__dot--active" : ""}`} />
        )))}
        <span className="ci-wizard__step-label">
          {t("itinerary.stepOf", { current: step + 1, total: TOTAL_STEPS })}
        </span>
        {/* The bottom has "Back" past the first step: leaving stays at hand on every step. */}
        {step > 0 && (
          <button type="button" className="ci-wizard__cancel" onClick={handleCancel}>
            {t("common.cancel")}
          </button>
        )}
      </div>

      {/* ── Step header ──────────────────────────────────────────────── */}
      <div className="ci-wizard__header">
        <span className="ci-wizard__emoji">{meta.emoji}</span>
        <div>
          <h1 className="ci-wizard__title">{t(`itinerary.${meta.titleKey}`)}</h1>
          <p className="ci-wizard__hint">{t(`itinerary.${meta.hintKey}`)}</p>
        </div>
      </div>

      {/* ── Form ─────────────────────────────────────────────────────── */}
      <form className="form__container" onSubmit={handleSubmit(addItinerary, onError)} noValidate>

        {step === 0 && (
          <BasicInfoForm
            control={control} errors={errors} isComplete={isBasicInfoComplete}
            vehicleTypeFromProfile={Boolean(profileVehicleType) && watch("vehicleType") === profileVehicleType}
            onSaveVehicleToProfile={canSaveToProfile ? saveVehicleToProfile : undefined}
          />
        )}
        {step === 0 && (
          <div className="ci-wizard__ai-shortcut">
            <p className="ci-wizard__ai-shortcut-text">{t("itinerary.planWithAIText")}</p>
            <button type="button" className="btn btn--secondary" onClick={startPlanningWithAI} disabled={!isBasicInfoComplete}>
              ✨ {t("itinerary.planWithAI")}
            </button>
            {aiUpsellShown && <AiGenerationUpsell onDismiss={() => setAiUpsellShown(false)} />}
          </div>
        )}
        {step === 1 && (
          <DatesForm control={control} errors={errors} watch={watch} setValue={setValue} isComplete={isDatesComplete} />
        )}
        {isPlanWithAIStep && (
          <AiIntentionField intention={intention} setIntention={setIntention} destinationName={destVal?.name} />
        )}
        {step === 2 && (
          <>
            <TravellersForm control={control} errors={errors} />
            <BudgetForm control={control} errors={errors} isComplete={isBudgetComplete} tripDays={tripDays} setValue={setValue} />
          </>
        )}
        {step === PLACES_STEP && (
          <PlacesForm
            control={control} errors={errors}
            fields={fields} append={append} remove={remove} replace={replace} move={move}
            destination={watch("destination")}
            days={days} setDays={setDays}
            isPublic={watch("isPublic")}
            tripDays={tripDays} isComplete={isPlacesComplete}
            category={watch("category")}
            numberOfTravellers={watch("numberOfTravellers")}
            budget={watch("budget")} currency={watch("currency")}
            pace={pace} setPace={setPace}
            intention={intention} setIntention={setIntention}
            onEstimatedBudget={keepEstimatedBudget}
            autoGenerate={autoGenerate} onAutoGenerateStarted={() => setAutoGenerate(false)}
          />
        )}
        {step === 4 && (
          <>
            <ImageUpload onUpload={chooseCover} isComplete={!!imageFile} imageUrl={coverPreviewUrl} />
            <GalleryUpload images={galleryImages} onChange={setGalleryImages} />
            {/* Said right under the choice that causes it, before publishing, not only as a refusal after pressing the button. */}
            <VisibilityForm
              control={control}
              publishNotice={isPublic && emptyDays.length > 0 && (
                <p className="ci-wizard__publish-notice" role="status">
                  {t("createItinerary.emptyDaysDesc", { days: emptyDays.join(", "), count: emptyDays.length })}
                </p>
              )}
            />
          </>
        )}

        {/* ── Navigation ───────────────────────────────────────────── */}
        <div className="ci-wizard__footer">
          <div className="ci-wizard__nav">
            {step > 0 ? (
              <button type="button" className="btn btn--ghost ci-wizard__back" onClick={() => setStep(s => s - 1)}>
                ← {t("itinerary.backStep")}
              </button>
            ) : (
              <button type="button" className="btn btn--ghost" onClick={handleCancel}>
                {t("common.cancel")}
              </button>
            )}

            {isPlanWithAIStep ? (
              <button
                type="button"
                className="btn btn--primary ci-wizard__next"
                onClick={planWithAI}
                disabled={!canAdvance}
              >
                ✨ {t("itinerary.planWithAIGo")}
              </button>
            ) : step < TOTAL_STEPS - 1 ? (
              <button
                type="button"
                className="btn btn--primary ci-wizard__next"
                onClick={goToNextStep}
                disabled={!canAdvance}
              >
                {t("itinerary.nextStep")} →
              </button>
            ) : (
              <SubmitButton label={t("itinerary.createItineraryBtn")} />
            )}
          </div>
          {incompleteHintKey && <p className="ci-wizard__nav-hint" role="status">{t(incompleteHintKey)}</p>}
        </div>

      </form>

      <Modal
        isOpen={showExitConfirm}
        onClose={() => setShowExitConfirm(false)}
        onConfirm={() => { clearDraft(); leave(); }}
        title={t("editProfile.discardChanges")}
        description={t("editProfile.discardChangesDesc")}
        confirmText={t("common.discard")}
        type="danger"
      />
    </section>
  );
};

export default CreateItinerary;
