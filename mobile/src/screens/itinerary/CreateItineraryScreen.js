import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  createItinerary, DEFAULT_TRIP_CURRENCY, DEFAULT_TRIP_VEHICLE_TYPE, hasItineraryDraftProgress, NO_TRIP_CATEGORY, pickableTripCategory, localCalendarDay, NEW_ITINERARY_DEFAULT_VISIBILITY, selectAuthUser, selectMe,
  setUserInfo, setUserInfoItineraries, ANALYTICS_EVENTS, TRIP_KINDS, tripCreatedProperties,
  parseDecimalInput,
  TRIP_DESCRIPTION_MAX_LENGTH, TRIP_TITLE_MAX_LENGTH,
} from '@tobeatraveller/shared';
import { trackEvent } from '../../utils/analytics';
import {
  BudgetSection, Card, CategorySection, DatesSection, VehicleTypeSection,
  Field, GallerySection, TravellersSection, useGalleryPicker, VisibilitySection, s,
} from './ItineraryFormShared';
import { PlacesSection } from './PlacesSection';
import { DestinationField } from './DestinationField';
import { CoverPhotoCard, TripFormScreen } from './TripFormScreen';
import { COLORS, PAGE_GUTTER, RADIUS, TEXT, THEME } from '../../utils/styles';
import { useItineraryDraft } from '../../hooks/useItineraryDraft';
import { useProfileVehicle } from '../../hooks/useProfileVehicle';
import { ItineraryDraftPrompt } from '../../components/ItineraryDraftPrompt';

// Long enough not to write on every keystroke, short enough that losing the app loses almost nothing.
const DRAFT_SAVE_DELAY_MS = 600;

const CreateItineraryScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;

  const today = localCalendarDay();
  const [saving, setSaving] = useState(false);

  // Form state
  const [photoUri, setPhotoUri] = useState(null);
  const [newPhotos, setNewPhotos] = useState([]);
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState(null); // { name, label, coordinates: {lat,lon} }
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(NO_TRIP_CATEGORY);
  const [vehicleType, setVehicleType] = useState(DEFAULT_TRIP_VEHICLE_TYPE);
  const { vehicleType: profileVehicleType, canSaveToProfile, saveToProfile } = useProfileVehicle();
  // Once the person or a draft chooses, the profile's van no longer replaces the starting one.
  const vehicleTypeChosen = useRef(false);
  const chooseVehicleType = (type) => { vehicleTypeChosen.current = true; setVehicleType(type); };
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState(DEFAULT_TRIP_CURRENCY);
  const [travellers, setTravellers] = useState(1);
  const [isPublic, setIsPublic] = useState(NEW_ITINERARY_DEFAULT_VISIBILITY);
  // The app is for van life: a trip is by van unless the person says it was not.
  const [places, setPlaces] = useState([]);
  const [days, setDays] = useState([1]);
  const [errors, setErrors] = useState({});

  const { pendingDraft, loaded: draftLoaded, resolvePending, save: saveDraft, clear: clearDraft, finish: finishDraft } = useItineraryDraft(me?.id);

  const pickGalleryPhotos = useGalleryPicker([], newPhotos, setNewPhotos);

  const tripDays = (() => {
    if (!startDate || !endDate) return 1;
    return Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1);
  })();

  // Progress calculation (mirrors web: 5 sections)
  const isBasicComplete = title.length >= 2 && !!destination?.name;
  const isDatesComplete = !!(startDate && endDate);
  const isPhotoComplete = !!photoUri;
  const isPlacesComplete = places.length > 0 && places.every(p => !!p.name.trim());
  const isBudgetComplete = !!currency;
  const sectionsComplete = [isBasicComplete, isDatesComplete, isPhotoComplete, isPlacesComplete, isBudgetComplete].filter(Boolean).length;
  const progress = Math.round((sectionsComplete / 5) * 100);

  const missingItems = [
    !isBasicComplete  && t('itinerary.basicInfo'),
    !isDatesComplete  && t('itinerary.dates'),
    !isPhotoComplete  && t('itinerary.coverPhoto'),
    !isPlacesComplete && t('itinerary.placesLabel'),
    !isBudgetComplete && t('itinerary.budgetLabel'),
  ].filter(Boolean);

  const validate = () => {
    const e = {};
    if (!title.trim() || title.length < 2) e.title = t('createItinerary.titleMin');
    if (!destination?.name) e.destination = t('createItinerary.destinationRequired');
    if (!startDate) e.startDate = t('createItinerary.startDateRequired');
    if (!endDate) e.endDate = t('createItinerary.endDateRequired');
    if (startDate && endDate && endDate < startDate) e.endDate = t('createItinerary.endDateAfterStart');
    if (Number.isNaN(parseDecimalInput(budget))) e.budget = t('createItinerary.budgetRequired');
    if (!currency) e.currency = t('createItinerary.currencyRequired');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  useEffect(() => {
    if (!draftLoaded || pendingDraft) return undefined;
    const values = { title, destination, description, category, startDate, endDate, budget, currency, travellers, isPublic, vehicleType, places };
    if (!hasItineraryDraftProgress(values)) {
      clearDraft();
      return undefined;
    }
    const timer = setTimeout(() => saveDraft({ values, days, step: 0 }), DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draftLoaded, pendingDraft, title, destination, description, category, startDate, endDate, budget, currency, travellers, isPublic, vehicleType, places, days, saveDraft, clearDraft]);

  // Starts as the van on the profile, unless one was already chosen (or a draft brought one).
  useEffect(() => {
    if (profileVehicleType && !vehicleTypeChosen.current) setVehicleType(profileVehicleType);
  }, [profileVehicleType]);

  const restoreDraft = () => {
    const saved = pendingDraft.values;
    setTitle(saved.title ?? '');
    setDestination(saved.destination ?? null);
    setDescription(saved.description ?? '');
    setCategory(pickableTripCategory(saved.category));
    vehicleTypeChosen.current = true;
    setVehicleType(saved.vehicleType ?? null);
    setStartDate(saved.startDate ?? today);
    setEndDate(saved.endDate ?? today);
    setBudget(saved.budget ?? '');
    setCurrency(saved.currency ?? DEFAULT_TRIP_CURRENCY);
    setTravellers(saved.travellers ?? 1);
    setIsPublic(saved.isPublic ?? NEW_ITINERARY_DEFAULT_VISIBILITY);
    setPlaces(saved.places ?? []);
    setDays(pendingDraft.days);
    resolvePending();
  };

  const discardDraft = () => {
    clearDraft();
    resolvePending();
  };

  const handleSave = async () => {
    if (!validate()) return;
    if (isPublic) {
      const emptyDays = days.filter(d => !places.some(p => p.dayNumber === d));
      if (emptyDays.length > 0) {
        Alert.alert(t('createItinerary.emptyDaysTitle'), t('createItinerary.emptyDaysDesc', { days: emptyDays.join(', '), count: emptyDays.length }));
        return;
      }
    }
    setSaving(true);
    try {
      const body = {
        userId: me?.id,
        title: title.trim(),
        description: description.trim(),
        location: {
          name: destination.name,
          label: destination.label ?? destination.name,
          lat: destination.coordinates?.lat ?? 0,
          lon: destination.coordinates?.lon ?? 0,
        },
        startDate,
        endDate,
        budget: parseDecimalInput(budget),
        currency,
        numberOfPeople: travellers,
        category,
        isPublic,
        vehicleType,
        places: places.map((p, i) => ({
          description: p.description,
          category: p.category || 'other',
          orderIndex: i,
          dayNumber: p.dayNumber,
          infoPlace: { name: p.name, label: p.label || p.name, lat: p.lat, lon: p.lon },
        })),
      };
      const formData = new FormData();
      if (photoUri) {
        const filename = photoUri.split('/').pop();
        const ext = filename.split('.').pop().toLowerCase();
        formData.append('file', { uri: photoUri, name: filename, type: ext === 'png' ? 'image/png' : 'image/jpeg' });
      }
      newPhotos.forEach(photo => formData.append('images', photo));
      formData.append('itinerary', JSON.stringify(body));
      const created = await createItinerary(formData);
      trackEvent(ANALYTICS_EVENTS.TRIP_CREATED, tripCreatedProperties({
        kind: TRIP_KINDS.ITINERARY, isPublic, places: body.places.length, days: days.length,
      }));
      finishDraft();
      if (me?.id) {
        dispatch(setUserInfo(me.id));
        dispatch(setUserInfoItineraries());
      }
      // To the trip itself, with the way to share it at hand; the profile if the answer has no id.
      if (created?.id) navigation.replace('Itinerary', { id: created.id, justPublished: true });
      else navigation.navigate('Tabs', { screen: 'Profile' });
    } catch (err) {
      Alert.alert(t('errors.somethingWrong'), err?.message || t('createItinerary.errorCreate'));
    } finally {
      setSaving(false);
    }
  };

  const pickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert(t('createItinerary.permissionNeeded'), t('createItinerary.permissionDesc')); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true, aspect: [16, 9], quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]) setPhotoUri(result.assets[0].uri);
  };

  const handleBack = () => {
    const hasProgress = !!(title.trim() || destination?.name || places.length > 0);
    if (!hasProgress) { navigation.goBack(); return; }
    Alert.alert(t('editProfile.discardChanges'), t('editProfile.discardChangesDesc'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.discard'), style: 'destructive', onPress: () => { clearDraft(); navigation.goBack(); } },
    ]);
  };

  if (pendingDraft) return <ItineraryDraftPrompt draft={pendingDraft} onContinue={restoreDraft} onDiscard={discardDraft} />;

  return (
    <TripFormScreen
      title={t('createItinerary.newItinerary')}
      onBack={handleBack}
      submitLabel={t(saving ? 'createItinerary.creating' : 'createItinerary.createBtn')}
      onSubmit={handleSave}
      submitting={saving}
      under={(
        <View style={ls.progress}>
          <View style={ls.progressBar}><View style={[ls.progressFill, { width: `${progress}%` }]} /></View>
          <Text style={ls.progressLabel}>{t('createItinerary.percentComplete', { percent: progress })}</Text>
        </View>
      )}
    >
      {/* Basic Info */}
      <Card title={t('createItinerary.basicInfo')} badge={isBasicComplete}>
        <Field label={t('itineraryForm.titleLabel')} error={errors.title} hint={`${title.length}/${TRIP_TITLE_MAX_LENGTH}`} hintWarn={title.length > TRIP_TITLE_MAX_LENGTH * 0.9}>
          <TextInput
            style={[s.input, errors.title && s.inputError]}
            value={title}
            onChangeText={v => { setTitle(v); setErrors(e => ({ ...e, title: null })); }}
            placeholder={t('createItinerary.titlePlaceholder')}
            placeholderTextColor={THEME.secondary}
            maxLength={TRIP_TITLE_MAX_LENGTH}
          />
        </Field>

        <DestinationField
          value={destination}
          onChange={v => { setDestination(v); setErrors(e => ({ ...e, destination: null })); }}
          error={errors.destination}
        />

        <Field label={t('itineraryForm.descriptionLabel')} error={errors.description} hint={`${description.length}/${TRIP_DESCRIPTION_MAX_LENGTH}`} hintWarn={description.length > TRIP_DESCRIPTION_MAX_LENGTH * 0.9}>
          <TextInput
            style={[s.input, s.textarea, errors.description && s.inputError]}
            value={description}
            onChangeText={setDescription}
            placeholder={t('createItinerary.descriptionPlaceholder')}
            placeholderTextColor={THEME.secondary}
            multiline
            maxLength={TRIP_DESCRIPTION_MAX_LENGTH}
          />
        </Field>
      </Card>

      <CategorySection value={category} onChange={setCategory} />
      <VehicleTypeSection
        value={vehicleType}
        onChange={chooseVehicleType}
        fromProfile={Boolean(profileVehicleType) && vehicleType === profileVehicleType}
        onSaveToProfile={canSaveToProfile ? saveToProfile : undefined}
      />

      <DatesSection
        startDate={startDate}
        endDate={endDate}
        onStartChange={setStartDate}
        onEndChange={setEndDate}
        errors={errors}
        complete={isDatesComplete}
      />

      <CoverPhotoCard uri={photoUri} onPick={pickPhoto} />
      <GallerySection
        existingImages={[]}
        newPhotos={newPhotos}
        onPickPhotos={pickGalleryPhotos}
        onRemoveExisting={() => {}}
        onRemoveNew={uri => setNewPhotos(prev => prev.filter(p => p.uri !== uri))}
      />

      <PlacesSection
        places={places}
        days={days}
        setPlaces={setPlaces}
        setDays={setDays}
        isPublic={isPublic}
        complete={isPlacesComplete}
        tripDays={tripDays}
        destination={destination}
        category={category}
        travellers={travellers}
        budget={budget}
        currency={currency}
      />

      <BudgetSection
        budget={budget}
        setBudget={setBudget}
        currency={currency}
        setCurrency={setCurrency}
        travellers={travellers}
        tripDays={tripDays}
        errors={errors}
        complete={isBudgetComplete}
      />

      <TravellersSection value={travellers} onChange={setTravellers} />

      <VisibilitySection value={isPublic} onChange={setIsPublic} />

      {/* Submit hint */}
      {missingItems.length > 0 && (
        <View style={ls.missingHint}>
          <Text style={ls.missingHintText}>{t('createItinerary.stillNeeded', { items: missingItems.join(', ') })}</Text>
        </View>
      )}
    </TripFormScreen>
  );
};

const ls = StyleSheet.create({
  progress: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: PAGE_GUTTER, paddingBottom: 8 },
  progressBar: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: THEME.surfaceMuted },
  progressFill: { height: '100%', backgroundColor: COLORS.accent },
  progressLabel: { fontSize: TEXT.label, color: THEME.secondary },
  missingHint: { padding: 14, borderRadius: RADIUS.control, backgroundColor: THEME.warningLight },
  missingHintText: { fontSize: TEXT.small, lineHeight: 20, color: THEME.warningText },
});

export default CreateItineraryScreen;
