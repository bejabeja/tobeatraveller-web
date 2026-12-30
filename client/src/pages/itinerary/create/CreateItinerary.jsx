import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { ADMIN_ROLES, DEFAULT_AI_PACE, DEFAULT_TRIP_CURRENCY, DEFAULT_TRIP_VEHICLE_TYPE, isPremiumRequiredError, ITINERARY_DRAFT_KINDS, localCalendarDay, NO_TRIP_CATEGORY, pickableTripCategory, selectBillingConfirmedOn, translateApiError, tripSaveError, TRIP_TITLE_MAX_LENGTH, placeName } from "@tobeatraveller/shared";
import ItineraryDraftPrompt from "../../../components/itineraryDraft/ItineraryDraftPrompt";
import { useItineraryDraft } from "../../../hooks/useItineraryDraft";
import { useGoBack } from "../../../hooks/useGoBack";
import { createItinerary } from "../../../services/itinerary";
import { clearItineraryDraft } from "../../../utils/itineraryDraftStorage";
import { lastDayOf } from "../../../utils/lastDayOf";
import { setUserInfo, setUserInfoItineraries } from "../../../store/user/userInfoActions";
import { selectAuthUser } from "../../../store/auth/authSelectors";
import { selectMe } from "../../../store/user/userInfoSelectors";
import { createItinerarySchema, NEW_ITINERARY_DEFAULT_VISIBILITY } from "../../../utils/schemasValidation";
import PlacesForm from "../sectionsForm/PlacesForm";
import { trackEvent } from "../../../utils/analytics";
import { ANALYTICS_EVENTS, TRIP_KINDS, tripCreatedProperties } from "../../../utils/analyticsEvents";
import { usePageMeta } from "../../../hooks/usePageMeta.js";
import { useIsPhone } from "../../../hooks/useScreen";
import { useTripVehicle } from "../../../hooks/useTripVehicle";
import { aiRouteErrorMessage, ownPlaces, planRouteWithAI } from "../../../utils/aiRoute";
import AiPlanForm from "./plan/AiPlanForm";
import { AI_PLAN_DEFAULT_DAYS, wishesText } from "./plan/aiPlanOptions";
import PreparingRoute from "./plan/PreparingRoute";
import RouteProposal from "./plan/RouteProposal";
import StopsMap from "./plan/StopsMap";
import { firstErrorMessage } from "./firstErrorMessage";
import { newTripBody } from "./newTripBody";
import StepHeader from "./StepHeader";
import TripBasicsForm from "./TripBasicsForm";
import { STEP_META } from "./tripFormSteps";
import "./CreateItinerary.scss";
import "./plan/PlanTrip.scss";

// Long enough not to write on every keystroke, short enough that closing the tab loses almost nothing.
const DRAFT_SAVE_DELAY_MS = 600;

const BASICS_STEP = 0;
const PLACES_STEP = 1;
const MILLISECONDS_PER_DAY = 86400000;

// The screens of a new trip: the AI's three, and the form of who makes it by hand.
const VIEWS = Object.freeze({ AI: "ai", PREPARING: "preparing", ROUTE: "route", FORM: "form" });

const STEP_OF_FIELD = {
  destination: BASICS_STEP, startDate: BASICS_STEP, endDate: BASICS_STEP,
  numberOfTravellers: BASICS_STEP, budget: BASICS_STEP, currency: BASICS_STEP,
  places: PLACES_STEP,
};

const CreateItinerary = () => {
  const { t, i18n } = useTranslation();
  usePageMeta({ title: t("nav.createTrip") });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { state: arrival } = useLocation();
  const resumeRequested = arrival?.resumeDraft === true;
  const [days, setDays] = useState([1]);
  const [pace, setPace] = useState(DEFAULT_AI_PACE);
  const [intention, setIntention] = useState("");
  const userMe = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const billingConfirmedOn = useSelector(selectBillingConfirmedOn);
  const sessionUser = userMe ?? authUser;
  // Only a "no" the API already gave: while the plan or the profile is unknown, the form is shown
  // and the API answers with the same offer if the AI turns out to be out of reach.
  const knownWithoutAI = Boolean(billingConfirmedOn && userMe && !userMe.isPremium && !ADMIN_ROLES.includes(sessionUser?.role));
  const [view, setView] = useState(arrival?.withAI === false ? VIEWS.FORM : VIEWS.AI);
  const [step, setStep] = useState(0);
  const [interests, setInterests] = useState([]);
  const [openPlaceIndex, setOpenPlaceIndex] = useState(null);
  const [aiUpsellShown, setAiUpsellShown] = useState(false);
  const [aiFailure, setAiFailure] = useState(null);
  // The answer of a route given up on is not shown when it arrives.
  const routeRequest = useRef(0);
  // Your trips live in your profile.
  const myTripsPath = `/profile/${authUser?.id}`;
  // Leaving without creating goes back where the person was; their trips only when there is nowhere to go back to.
  const leave = useGoBack(myTripsPath);

  const today = localCalendarDay();
  // The cost calculator brings the nights and the budget it worked out.
  const startingDays = (arrival?.nights ?? (view === VIEWS.AI ? AI_PLAN_DEFAULT_DAYS - 1 : 0)) + 1;
  const { control, handleSubmit, setFocus, formState: { errors, isSubmitting }, watch, setValue, reset, getValues, trigger, getFieldState } = useForm({
    resolver: zodResolver(createItinerarySchema),
    defaultValues: {
      imageUrl: "",
      title: "",
      destination: { name: "", label: "", coordinates: { lat: 0, lon: 0 } },
      description: "",
      startDate: today,
      endDate: lastDayOf(today, startingDays),
      places: [],
      budget: arrival?.budget ? String(arrival.budget) : "",
      currency: DEFAULT_TRIP_CURRENCY,
      numberOfTravellers: "1",
      category: NO_TRIP_CATEGORY,
      isPublic: NEW_ITINERARY_DEFAULT_VISIBILITY,
      vehicleType: DEFAULT_TRIP_VEHICLE_TYPE,
    },
  });

  // The steps are checked without sending the form, and then a field is not checked again by itself:
  // its error stayed there once it was put right.
  useEffect(() => {
    const { unsubscribe } = watch((_values, { name }) => {
      const field = name?.split(".")[0];
      if (field && getFieldState(field).invalid) trigger(field);
    });
    return unsubscribe;
  }, [watch, getFieldState, trigger]);

  const {
    vehicleTypeFromProfile, saveVehicleToProfile, keepVehicleType,
  } = useTripVehicle({ watch, setValue });

  const {
    pendingDraft, resolvePending, save: saveDraft, clear: clearDraft, finish: finishDraft,
  } = useItineraryDraft(authUser?.id);

  // Planning with AI was a form of its own, with its own draft: that form is now a step of
  // this one, so a draft of it is never offered again and is not left on the device.
  useEffect(() => {
    if (authUser?.id) clearItineraryDraft(authUser.id, ITINERARY_DRAFT_KINDS.AI_PLAN);
  }, [authUser?.id]);

  const isPhone = useIsPhone();
  const formValues = useWatch({ control });

  const startDate = watch("startDate");
  const endDate = watch("endDate");
  const tripDays = startDate && endDate
    ? Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / MILLISECONDS_PER_DAY) + 1)
    : 1;

  const { fields, append, remove, replace, move } = useFieldArray({ control, name: "places" });

  // An empty plan follows the dates, a day for each day of the trip; once it has places,
  // its days are the person's to change ("Set to N days" offers to catch up).
  const hasPlaces = fields.length > 0;
  useEffect(() => {
    if (!hasPlaces) setDays(Array.from({ length: tripDays }, (_, index) => index + 1));
  }, [tripDays, hasPlaces]);

  const destinationName = placeName(watch("destination"));
  const canAdvance = Boolean(destinationName);

  // Saving is pressed on the last step, where the field that failed is not on screen: without
  // going back to its step and saying what is wrong, the button seemed to do nothing.
  const onError = (errs) => {
    const firstKey = Object.keys(errs)[0];
    setView(VIEWS.FORM);
    setStep(STEP_OF_FIELD[firstKey] ?? step);
    toast.error(translateApiError(t, firstErrorMessage(errs[firstKey]), t("itinerary.fixStepBeforeSaving")));
    setTimeout(() => {
      try { setFocus(firstKey); }
      catch { document.querySelector(`[name="${firstKey}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }
    });
  };

  const hasProgress = Boolean(destinationName || hasPlaces);

  const currentDraft = useCallback(() => ({
    values: getValues(), days, step, pace, intention, interests, view: view === VIEWS.PREPARING ? VIEWS.AI : view,
  }), [getValues, days, step, pace, intention, interests, view]);

  useEffect(() => {
    if (pendingDraft) return undefined;
    if (!hasProgress) {
      clearDraft();
      return undefined;
    }
    const timer = setTimeout(() => saveDraft(currentDraft()), DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pendingDraft, hasProgress, formValues, currentDraft, saveDraft, clearDraft]);

  const restoreDraft = () => {
    keepVehicleType();
    // One without a budget takes the calculator's, with the currency it was worked out in.
    const { budget, currency } = getValues();
    const calculated = budget && !pendingDraft.values.budget ? { budget, currency } : {};
    reset({ ...getValues(), ...pendingDraft.values, ...calculated, category: pickableTripCategory(pendingDraft.values.category) });
    setDays(pendingDraft.days);
    if (pendingDraft.pace) setPace(pendingDraft.pace);
    if (pendingDraft.intention) setIntention(pendingDraft.intention);
    if (pendingDraft.interests) setInterests(pendingDraft.interests);
    setStep(Math.min(pendingDraft.step, STEP_META.length - 1));
    setView([VIEWS.AI, VIEWS.ROUTE].includes(pendingDraft.view) ? pendingDraft.view : VIEWS.FORM);
    resolvePending();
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

  // What is written is always kept on this device: this only leaves without waiting for the autosave.
  const saveDraftAndLeave = () => {
    if (hasProgress) saveDraft(currentDraft());
    leave();
  };

  const addItinerary = async (data) => {
    const body = newTripBody(data, sessionUser.id);
    const formData = new FormData();
    formData.append("itinerary", JSON.stringify(body));

    try {
      const created = await toast.promise(createItinerary(formData), {
        loading: t("itinerary.createItinerary") + "...",
        success: <b>{t("itinerary.createdSuccess")}</b>,
        error: (error) => <b>{tripSaveError(t, error, t("errors.somethingWrong"))}</b>,
      });
      trackEvent(ANALYTICS_EVENTS.TRIP_CREATED, tripCreatedProperties({
        kind: TRIP_KINDS.ITINERARY, isPublic: data.isPublic, places: body.places.length, days: days.length,
      }));
      finishDraft();
      dispatch(setUserInfo(sessionUser.id));
      dispatch(setUserInfoItineraries());
      // To the trip itself, with the way to share it at hand; the profile if the answer has no id.
      navigate(created?.id ? `/itinerary/${created.id}` : myTripsPath, { state: { justPublished: true } });
    } catch {
      // toast.promise has already told them it failed; the form stays as it was so they can try again.
    }
  };

  // A step's own fields are checked before going on, so a wrong value (a budget of -50) is shown
  // where it was written instead of only when saving the trip.
  const isStepValid = () => trigger(Object.keys(STEP_OF_FIELD).filter((field) => STEP_OF_FIELD[field] === step));
  // The page names the trip; the person changes it from the trip itself.
  const nameTrip = (count) => setValue(
    "title",
    t("planTrip.routeTitle", { count, destination: placeName(getValues("destination")) }).slice(0, TRIP_TITLE_MAX_LENGTH),
  );
  const goToNextStep = async () => {
    if (!(await isStepValid())) return;
    nameTrip(tripDays);
    setStep(PLACES_STEP);
    window.scrollTo(0, 0);
  };

  const setTripDays = (count) => setValue("endDate", lastDayOf(startDate, count));
  const changeStartDate = (date) => {
    setValue("startDate", date);
    setValue("endDate", lastDayOf(date, tripDays));
  };

  const makeRoute = async () => {
    if (!(await trigger(["destination", "startDate", "endDate"]))) {
      setFocus("destination");
      return;
    }
    const request = ++routeRequest.current;
    const isGivenUp = () => request !== routeRequest.current;
    const { destination, category, numberOfTravellers, budget, currency, places } = getValues();
    setAiUpsellShown(false);
    setAiFailure(null);
    setView(VIEWS.PREPARING);
    try {
      const route = await planRouteWithAI({
        destination, days: tripDays, category, numberOfTravellers, budget, currency, pace,
        language: i18n.language, intention: wishesText(t, interests, intention), keptPlaces: ownPlaces(places),
      });
      if (isGivenUp()) return;
      nameTrip(route.days.length);
      replace(route.places);
      setDays(route.days);
      if (route.estimatedBudget) keepEstimatedBudget(route.estimatedBudget);
      setView(VIEWS.ROUTE);
    } catch (error) {
      if (isGivenUp()) return;
      if (isPremiumRequiredError(error)) setAiUpsellShown(true);
      else setAiFailure(aiRouteErrorMessage(t, error));
      setView(VIEWS.AI);
    }
  };
  const giveUpRoute = () => {
    routeRequest.current += 1;
    setView(VIEWS.AI);
  };

  const planByHand = () => {
    setStep(BASICS_STEP);
    setView(VIEWS.FORM);
    window.scrollTo(0, 0);
  };

  // With a route already made, going back returns to it, with the days it has.
  const backToRoute = () => {
    setTripDays(days.length);
    setView(VIEWS.ROUTE);
  };

  const goBack = () => {
    if (step === PLACES_STEP && openPlaceIndex !== null && hasPlaces) {
      setOpenPlaceIndex(null);
      setView(VIEWS.ROUTE);
      return;
    }
    if (step === BASICS_STEP) setView(VIEWS.AI);
    else setStep(BASICS_STEP);
  };

  // Changing a stop is done where every stop is edited, opened on that one.
  const changePlace = (index) => {
    setIntention(wishesText(t, interests, intention));
    setInterests([]);
    setOpenPlaceIndex(index);
    setStep(PLACES_STEP);
    setView(VIEWS.FORM);
  };
  const toggleInterest = (interest) => setInterests((current) => (
    current.includes(interest) ? current.filter((item) => item !== interest) : [...current, interest]
  ));

  const pageRef = useRef(null);
  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    // A stop opened to be changed takes the focus itself.
    if (view !== VIEWS.FORM) pageRef.current?.querySelector("h1")?.focus();
  }, [view]);

  if (pendingDraft && resumeRequested) return null;

  if (pendingDraft) {
    return (
      <section className="create-itinerary section__container">
        <ItineraryDraftPrompt draft={pendingDraft} onContinue={restoreDraft} onDiscard={discardDraft} />
      </section>
    );
  }

  if (view !== VIEWS.FORM) {
    return (
      <section className="create-itinerary plan-trip-page section__container" ref={pageRef}>
        {view === VIEWS.AI && (
          <AiPlanForm
            control={control} errors={errors}
            tripDays={tripDays} onTripDaysChange={setTripDays}
            startDate={startDate} onStartDateChange={changeStartDate}
            interests={interests} onToggleInterest={toggleInterest}
            intention={intention} onIntentionChange={setIntention}
            pace={pace} onPaceChange={setPace}
            onClose={saveDraftAndLeave} onBackToRoute={hasPlaces ? backToRoute : undefined}
            onSubmit={makeRoute} onPlanByHand={planByHand}
            failure={aiFailure}
            withoutAI={knownWithoutAI || aiUpsellShown}
          />
        )}
        {view === VIEWS.PREPARING && <PreparingRoute destinationName={destinationName} onCancel={giveUpRoute} />}
        {view === VIEWS.ROUTE && (
          <RouteProposal
            title={getValues("title")}
            places={getValues("places")}
            onChangePlace={changePlace}
            onMakeAnother={() => setView(VIEWS.AI)}
            onSave={handleSubmit(addItinerary, onError)}
            isSaving={isSubmitting}
          />
        )}
      </section>
    );
  }

  return (
    <section className="create-itinerary plan-trip-page section__container">
      <StepHeader step={step} onBack={goBack} />

      <form className={`form__container${step === PLACES_STEP ? " form__container--with-side" : ""}`} onSubmit={handleSubmit(addItinerary, onError)} noValidate>
        {step === BASICS_STEP && (
          <TripBasicsForm
            control={control} errors={errors} setValue={setValue}
            vehicleTypeFromProfile={vehicleTypeFromProfile}
            onSaveVehicleToProfile={saveVehicleToProfile}
          />
        )}
        {step === PLACES_STEP && (
          <div className="plan-trip-page__days">
            <PlacesForm
              control={control} errors={errors}
              fields={fields} append={append} remove={remove} replace={replace} move={move}
              destination={watch("destination")}
              days={days} setDays={setDays}
              isPublic={false}
              tripDays={tripDays}
              category={watch("category")}
              numberOfTravellers={watch("numberOfTravellers")}
              budget={watch("budget")} currency={watch("currency")}
              pace={pace} setPace={setPace}
              intention={intention} setIntention={setIntention}
              onEstimatedBudget={keepEstimatedBudget}
              openPlaceIndex={openPlaceIndex}
            />
          </div>
        )}

        {step === PLACES_STEP && !isPhone && <StopsMap control={control} />}

        <div className="plan-trip-page__footer plan-trip-page__footer--row">
          <button type="button" className="btn btn--secondary" onClick={saveDraftAndLeave}>{t("planTrip.saveDraft")}</button>
          {step === BASICS_STEP ? (
            // The key keeps React from turning this button into the one that saves under the same tap.
            <button key="next" type="button" className="btn btn--primary" onClick={goToNextStep} disabled={!canAdvance}>
              {t("itinerary.nextStep")}
            </button>
          ) : (
            <button key="save" type="submit" className="btn btn--primary" disabled={isSubmitting} aria-busy={isSubmitting}>
              {t("planTrip.saveTrip")}
            </button>
          )}
        </div>
      </form>
    </section>
  );
};

export default CreateItinerary;
