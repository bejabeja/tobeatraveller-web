import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import {
  EXISTING_ITINERARY_VISIBILITY_FALLBACK, experienceDays, getItineraryById, keptExperienceDescription, pickableTripCategory, placeName,
  selectAuthUser, selectMe, setUserInfo, setUserInfoItineraries, splitStepNote, updateItinerary,
} from '@tobeatraveller/shared';
import { FormSkeleton } from '../../components/Skeleton';
import { useAiRoute } from '../../hooks/useAiRoute';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';
import { useRouteStops } from '../../hooks/useRouteStops';
import { THEME } from '../../utils/styles';
import { isReadyToSave, NEW_BRIEF, routeBody, routeFormData } from './experienceRoute';
import { VehicleTypeSection } from './ItineraryFormShared';
import PreparingRouteScreen from './PreparingRouteScreen';
import RouteBrief from './RouteBrief';
import RouteReview from './RouteReview';
import StopSheet from './StopSheet';
import { TripFormScreen } from './TripFormScreen';

const PHASES = { INPUT: 'input', REVIEW: 'review' };

const byDayAndOrder = (a, b) => (a.dayNumber ?? 1) - (b.dayNumber ?? 1) || (a.orderIndex ?? 0) - (b.orderIndex ?? 0);

const asStop = (place) => ({
  ...splitStepNote(place.description),
  _key: `loaded-${place.id}`,
  _id: place.id,
  name: place.name ?? '',
  category: place.category ?? 'other',
  dayNumber: place.dayNumber ?? 1,
  lat: Number(place.latitude) || 0,
  lon: Number(place.longitude) || 0,
});

const briefOf = (trip) => ({
  ...NEW_BRIEF,
  destination: {
    name: trip.location?.name ?? '',
    label: trip.location?.label ?? trip.location?.name ?? '',
    coordinates: { lat: trip.location?.lat ?? 0, lon: trip.location?.lon ?? 0 },
  },
  days: trip.tripTotalDays ?? NEW_BRIEF.days,
  startDateText: trip.startDate ?? '',
  category: pickableTripCategory(trip.category),
  travelers: trip.numberOfPeople ?? NEW_BRIEF.travelers,
});

// What gets saved, as one string to compare with what was loaded: the pace and the wishes are only for the AI.
const snapshotOf = ({ brief: { pace, intention, ...savedBrief }, ...rest }) => JSON.stringify({ savedBrief, ...rest });

const EditExperienceScreen = ({ navigation, route }) => {
  const { id } = route.params;
  const { t } = useTranslation();
  const ce = (key, vars) => t(`createExperience.${key}`, vars);
  const dispatch = useDispatch();
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;

  const [phase, setPhase] = useState(PHASES.REVIEW);
  const [brief, setBrief] = useState(NEW_BRIEF);
  const [destinationError, setDestinationError] = useState(null);
  const scrollRef = useRef(null);
  const [title, setTitle] = useState('');
  const [photoUri, setPhotoUri] = useState(null);
  const [isPublic, setIsPublic] = useState(EXISTING_ITINERARY_VISIBILITY_FALLBACK);
  const [vehicleType, setVehicleType] = useState(null);
  const [budget, setBudget] = useState({ amount: 0, currency: 'EUR' });
  const [keptDescription, setKeptDescription] = useState(null);
  const [saving, setSaving] = useState(false);
  const { stops, setStops, openStop, setOpenStop, closeStop, addStop, saveStop, removeStop } = useRouteStops();

  const days = experienceDays(brief.days, stops);

  const [loadedSnapshot, setLoadedSnapshot] = useState(null);
  const currentSnapshot = useMemo(
    () => snapshotOf({ title, photoUri, brief, isPublic, vehicleType, stops }),
    [title, photoUri, brief, isPublic, vehicleType, stops],
  );
  const leaveWithoutAsking = useDiscardGuard(navigation, loadedSnapshot !== null && currentSnapshot !== loadedSnapshot);

  const { preparing, prepare, giveUp } = useAiRoute((newRoute) => {
    setStops(newRoute.stops);
    setPhase(PHASES.REVIEW);
  });

  useEffect(() => {
    getItineraryById(id)
      .then((trip) => {
        const loaded = {
          title: trip.title ?? '',
          photoUri: trip.photoUrl || null,
          brief: briefOf(trip),
          isPublic: trip.isPublic ?? EXISTING_ITINERARY_VISIBILITY_FALLBACK,
          vehicleType: trip.vehicleType ?? null,
          stops: [...(trip.places ?? [])].sort(byDayAndOrder).map(asStop),
        };
        setTitle(loaded.title);
        setPhotoUri(loaded.photoUri);
        setBrief(loaded.brief);
        setIsPublic(loaded.isPublic);
        setVehicleType(loaded.vehicleType);
        setStops(loaded.stops);
        // Not edited on this screen, but written back on save: kept as it was.
        setBudget({ amount: Number(trip.budget) || 0, currency: trip.currency || 'EUR' });
        setKeptDescription(keptExperienceDescription(trip.description, { days: trip.tripTotalDays, location: trip.location }, t));
        setLoadedSnapshot(snapshotOf(loaded));
      })
      .catch(() => {
        Alert.alert(t('errors.somethingWrong'), ce('loadError'));
        navigation.goBack();
      });
    // Loaded once per trip: a new language must not throw away what is being edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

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
        description: keptDescription ?? ce('autoDescription', { count: days, destination: placeName(brief.destination) }),
        budget: budget.amount,
        currency: budget.currency,
      };
      await updateItinerary(id, routeFormData(body, photoUri));
      if (me?.id) { dispatch(setUserInfo(me.id)); dispatch(setUserInfoItineraries()); }
      leaveWithoutAsking();
      navigation.goBack();
    } catch (err) {
      Alert.alert(t('errors.somethingWrong'), err?.message || ce('saveError'));
    } finally {
      setSaving(false);
    }
  };

  if (loadedSnapshot === null) return <View style={{ flex: 1, backgroundColor: THEME.page }}><FormSkeleton /></View>;
  if (preparing) return <PreparingRouteScreen destinationName={placeName(brief.destination)} onCancel={giveUp} />;

  if (phase === PHASES.INPUT) {
    return (
      <TripFormScreen
        key={PHASES.INPUT}
        title={ce('heroInput')}
        onBack={() => setPhase(PHASES.REVIEW)}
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
        title={t('editItinerary.title')}
        onBack={() => navigation.goBack()}
        submitLabel={ce(saving ? 'saving' : 'saveExperience')}
        onSubmit={handleSave}
        submitting={saving}
      >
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
          <VehicleTypeSection value={vehicleType} onChange={setVehicleType} />
        </RouteReview>
      </TripFormScreen>
      {openStop && <StopSheet key={openStop._key} stop={openStop} onSave={saveStop} onRemove={removeStop} onClose={closeStop} />}
    </>
  );
};

export default EditExperienceScreen;
