import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import {
  ANALYTICS_EVENTS, createItinerary, DEFAULT_TRIP_VEHICLE_TYPE, experienceDays, ITINERARY_DRAFT_KINDS, NEW_ITINERARY_DEFAULT_VISIBILITY,
  pickableTripCategory, placeName, selectAuthUser, selectMe, setUserInfo, setUserInfoItineraries, TRIP_KINDS, tripCreatedProperties,
} from '@tobeatraveller/shared';
import { ItineraryDraftPrompt } from '../../components/ItineraryDraftPrompt';
import { useAiRoute } from '../../hooks/useAiRoute';
import { useItineraryDraft } from '../../hooks/useItineraryDraft';
import { useProfileVehicle } from '../../hooks/useProfileVehicle';
import { useRouteStops } from '../../hooks/useRouteStops';
import { trackEvent } from '../../utils/analytics';
import { isReadyToSave, NEW_BRIEF, routeBody, routeFormData } from './experienceRoute';
import { VehicleTypeSection } from './ItineraryFormShared';
import PreparingRouteScreen from './PreparingRouteScreen';
import RouteBrief from './RouteBrief';
import RouteReview from './RouteReview';
import StopSheet from './StopSheet';
import { ReviewNote, TripFormScreen } from './TripFormScreen';

// Long enough not to write on every keystroke, short enough that losing the app loses almost nothing.
const DRAFT_SAVE_DELAY_MS = 600;
const PHASES = { INPUT: 'input', REVIEW: 'review' };
const REVIEW_STEP = 1;

const PlanExperienceScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const ce = (key, vars) => t(`createExperience.${key}`, vars);
  const dispatch = useDispatch();
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;

  const [phase, setPhase] = useState(PHASES.INPUT);
  const [brief, setBrief] = useState(NEW_BRIEF);
  const [destinationError, setDestinationError] = useState(null);
  const scrollRef = useRef(null);
  const [title, setTitle] = useState('');
  const [photoUri, setPhotoUri] = useState(null);
  const [isPublic, setIsPublic] = useState(NEW_ITINERARY_DEFAULT_VISIBILITY);
  const [estimatedBudget, setEstimatedBudget] = useState(null);
  const [saving, setSaving] = useState(false);
  const { stops, setStops, openStop, setOpenStop, closeStop, addStop, saveStop, removeStop } = useRouteStops();

  // The app is for van life: a trip is by van unless the person says it was not.
  const [vehicleType, setVehicleType] = useState(DEFAULT_TRIP_VEHICLE_TYPE);
  const { vehicleType: profileVehicleType, canSaveToProfile, saveToProfile } = useProfileVehicle();
  // Once the person or a draft chooses, the profile's van no longer replaces the starting one.
  const vehicleTypeChosen = useRef(false);
  const chooseVehicleType = (type) => { vehicleTypeChosen.current = true; setVehicleType(type); };

  const days = experienceDays(brief.days, stops);

  const { preparing, prepare, giveUp } = useAiRoute((route) => {
    setStops(route.stops);
    setEstimatedBudget(route.estimatedBudget);
    setTitle(ce('defaultTitle', { destination: placeName(brief.destination) }));
    setPhase(PHASES.REVIEW);
  });

  const { pendingDraft, loaded: draftLoaded, resolvePending, save: saveDraft, clear: clearDraft, finish: finishDraft } = useItineraryDraft(me?.id, ITINERARY_DRAFT_KINDS.AI_PLAN);
  // The plan the AI wrote is what is worth keeping: it cost a generation to get.
  const hasProgress = stops.length > 0 || Boolean(brief.destination?.name);

  useEffect(() => {
    if (!draftLoaded || pendingDraft) return undefined;
    if (!hasProgress) {
      clearDraft();
      return undefined;
    }
    const { pace, ...answers } = brief;
    const values = { ...answers, title, isPublic, vehicleType, places: stops, estimatedBudget };
    const timer = setTimeout(
      () => saveDraft({ values, step: phase === PHASES.REVIEW ? REVIEW_STEP : 0, pace }),
      DRAFT_SAVE_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [draftLoaded, pendingDraft, hasProgress, brief, title, isPublic, vehicleType, stops, estimatedBudget, phase, saveDraft, clearDraft]);

  // Starts as the van on the profile, unless one was already chosen (or a draft brought one).
  useEffect(() => {
    if (profileVehicleType && !vehicleTypeChosen.current) setVehicleType(profileVehicleType);
  }, [profileVehicleType]);

  const restoreDraft = () => {
    const saved = pendingDraft.values;
    setBrief({
      destination: saved.destination ?? null,
      days: saved.days ?? NEW_BRIEF.days,
      startDateText: saved.startDateText ?? '',
      category: pickableTripCategory(saved.category),
      travelers: saved.travelers ?? NEW_BRIEF.travelers,
      pace: pendingDraft.pace || NEW_BRIEF.pace,
      intention: saved.intention ?? '',
    });
    setTitle(saved.title ?? '');
    chooseVehicleType(saved.vehicleType ?? null);
    setIsPublic(saved.isPublic ?? NEW_ITINERARY_DEFAULT_VISIBILITY);
    setStops(saved.places ?? []);
    setEstimatedBudget(saved.estimatedBudget ?? null);
    setPhase(pendingDraft.step === REVIEW_STEP && saved.places?.length > 0 ? PHASES.REVIEW : PHASES.INPUT);
    resolvePending();
  };

  const discardDraft = () => {
    clearDraft();
    resolvePending();
  };

  const changeBrief = (patch) => {
    if (patch.destination) setDestinationError(null);
    setBrief((current) => ({ ...current, ...patch }));
  };

  const handlePrepare = () => {
    if (!brief.destination?.name) {
      setDestinationError(ce('enterDest'));
      // The field is the first one, maybe out of sight by now.
      scrollRef.current?.scrollTo({ y: 0 });
      return;
    }
    if (stops.length === 0) { prepare(brief); return; }
    Alert.alert(ce('confirmRegenerateTitle'), ce('confirmRegenerateDesc'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: ce('regenerate'), style: 'destructive', onPress: () => prepare(brief) },
    ]);
  };

  const handleSave = async () => {
    const isReady = isReadyToSave({ t, title, brief, stops, isPublic, onKeepPrivate: () => setIsPublic(false), onAddStop: addStop });
    if (!isReady) return;
    setSaving(true);
    try {
      const body = {
        ...routeBody({ title, brief, stops, isPublic, vehicleType }),
        userId: me?.id,
        description: ce('autoDescription', { count: days, destination: placeName(brief.destination) }),
        budget: estimatedBudget ?? 0,
        currency: 'EUR',
        source: 'experience',
      };
      const created = await createItinerary(routeFormData(body, photoUri));
      trackEvent(ANALYTICS_EVENTS.TRIP_CREATED, tripCreatedProperties({
        kind: TRIP_KINDS.EXPERIENCE, isPublic, places: body.places.length, days, hasDate: Boolean(body.startDate),
      }));
      finishDraft();
      if (me?.id) { dispatch(setUserInfo(me.id)); dispatch(setUserInfoItineraries()); }
      // To the trip itself, with the way to share it at hand; the profile if the answer has no id.
      if (created?.id) navigation.replace('Itinerary', { id: created.id, justPublished: true });
      else navigation.navigate('Tabs', { screen: 'Profile' });
    } catch (err) {
      Alert.alert(t('errors.somethingWrong'), err?.message || ce('saveError'));
    } finally {
      setSaving(false);
    }
  };

  if (pendingDraft) return <ItineraryDraftPrompt draft={pendingDraft} onContinue={restoreDraft} onDiscard={discardDraft} />;
  if (preparing) return <PreparingRouteScreen destinationName={placeName(brief.destination)} onCancel={giveUp} />;

  if (phase === PHASES.INPUT) {
    return (
      <TripFormScreen
        key={PHASES.INPUT}
        title={ce('heroInput')}
        onBack={() => (stops.length > 0 ? setPhase(PHASES.REVIEW) : navigation.goBack())}
        submitLabel={ce('buildExperience')}
        onSubmit={handlePrepare}
        scrollRef={scrollRef}
      >
        <RouteBrief brief={brief} onChange={changeBrief} destinationError={destinationError} />
      </TripFormScreen>
    );
  }

  return (
    <>
      <TripFormScreen
        key={PHASES.REVIEW}
        title={ce('heroReview')}
        onBack={() => navigation.goBack()}
        submitLabel={ce(saving ? 'saving' : 'saveExperience')}
        onSubmit={handleSave}
        submitting={saving}
      >
        <ReviewNote>{t('planTrip.review')}</ReviewNote>
        <RouteReview
          title={title}
          onTitleChange={setTitle}
          photoUri={photoUri}
          onPhotoChange={setPhotoUri}
          days={days}
          stops={stops}
          onOpenStop={setOpenStop}
          onAddStop={addStop}
          onMakeAnother={() => setPhase(PHASES.INPUT)}
          isPublic={isPublic}
          onPublicChange={setIsPublic}
        >
          <VehicleTypeSection
            value={vehicleType}
            onChange={chooseVehicleType}
            fromProfile={Boolean(profileVehicleType) && vehicleType === profileVehicleType}
            onSaveToProfile={canSaveToProfile ? saveToProfile : undefined}
          />
        </RouteReview>
      </TripFormScreen>
      {openStop && <StopSheet key={openStop._key} stop={openStop} onSave={saveStop} onRemove={removeStop} onClose={closeStop} />}
    </>
  );
};

export default PlanExperienceScreen;
