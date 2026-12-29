import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView,
  Platform, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  createItinerary, DEFAULT_TRIP_CURRENCY, DEFAULT_TRIP_VEHICLE_TYPE, hasItineraryDraftProgress, NO_TRIP_CATEGORY, pickableTripCategory, localCalendarDay, NEW_ITINERARY_DEFAULT_VISIBILITY, reverseGeocode, searchDestinations, selectAuthUser, selectMe,
  setUserInfo, setUserInfoItineraries, ANALYTICS_EVENTS, TRIP_KINDS, tripCreatedProperties,
  parseDecimalInput,
  TRIP_DESCRIPTION_MAX_LENGTH, TRIP_TITLE_MAX_LENGTH,
  placeName,
} from '@tobeatraveller/shared';
import { trackEvent } from '../../utils/analytics';
import {
  BudgetSection, Card, CategorySection, DatesSection, VehicleTypeSection,
  Field, GallerySection, TravellersSection, useGalleryPicker, VisibilitySection, s,
} from './ItineraryFormShared';
import { PlacesSection } from './PlacesSection';
import { COLORS, shadow } from '../../utils/styles';
import { GEOAPIFY_KEY } from '../../utils/config';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { useItineraryDraft } from '../../hooks/useItineraryDraft';
import { useProfileVehicle } from '../../hooks/useProfileVehicle';
import { ItineraryDraftPrompt } from '../../components/ItineraryDraftPrompt';
import { UseCurrentLocationButton } from '../../components/UseCurrentLocationButton';

// Long enough not to write on every keystroke, short enough that losing the app loses almost nothing.
const DRAFT_SAVE_DELAY_MS = 600;

const CreateItineraryScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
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
  const [destQuery, setDestQuery] = useState('');
  const [destResults, setDestResults] = useState([]);
  const [destSearching, setDestSearching] = useState(false);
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

  const destTimer = useRef(null);
  const pickGalleryPhotos = useGalleryPicker([], newPhotos, setNewPhotos);
  const { getCurrentLocation, getLocationIfPermitted, loading: locating } = useCurrentLocation();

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

  // Destination search
  const searchDestination = (text) => {
    setDestQuery(text);
    if (destination && text !== placeName(destination)) setDestination(null);
    if (!text || text.length < 2) { setDestResults([]); return; }
    clearTimeout(destTimer.current);
    destTimer.current = setTimeout(async () => {
      if (!GEOAPIFY_KEY) return;
      setDestSearching(true);
      try {
        const bias = await getLocationIfPermitted();
        setDestResults(await searchDestinations(text, { apiKey: GEOAPIFY_KEY, bias }));
      } catch { setDestResults([]); }
      finally { setDestSearching(false); }
    }, 400);
  };

  const selectDestination = (dest) => {
    setDestination(dest);
    setDestQuery(placeName(dest));
    setDestResults([]);
    setErrors(e => ({ ...e, destination: null }));
  };

  const handleUseCurrentLocation = async () => {
    let coords;
    try {
      coords = await getCurrentLocation();
    } catch {
      Alert.alert(t('common.locationPermissionDeniedToast'));
      return;
    }
    try {
      const place = await reverseGeocode({ ...coords, apiKey: GEOAPIFY_KEY });
      if (place) selectDestination(place);
      else Alert.alert(t('common.locationErrorToast'));
    } catch {
      Alert.alert(t('common.locationErrorToast'));
    }
  };

  const validate = () => {
    const e = {};
    if (!title.trim() || title.length < 2) e.title = t('createItinerary.titleMin');
    if (title.length > 50) e.title = t('createItinerary.titleMax');
    if (!destination?.name) e.destination = t('createItinerary.destinationRequired');
    if (description.length > 500) e.description = t('createItinerary.descriptionMax');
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
    setDestQuery(placeName(saved.destination));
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
    <View style={ls.root}>
      {/* Header */}
      <View style={[ls.header, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity
          style={ls.headerBack}
          onPress={handleBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Text style={ls.headerBackText}>←</Text>
        </TouchableOpacity>
        <View style={ls.headerCenter}>
          <Text style={ls.headerTitle}>{t('createItinerary.newItinerary')}</Text>
          {!!destination?.name && (
            <Text style={ls.headerSubtitle} numberOfLines={1}>📍 {placeName(destination)}</Text>
          )}
        </View>
        <TouchableOpacity
          style={[ls.headerSave, saving && ls.btnDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={ls.headerSaveText}>{saving ? t('createItinerary.saving') : t('createItinerary.create')}</Text>
        </TouchableOpacity>
      </View>

      {/* Progress bar */}
      <View style={ls.progressBar}>
        <View style={[ls.progressFill, { width: `${progress}%` }]} />
      </View>
      <Text style={ls.progressLabel}>{t('createItinerary.percentComplete', { percent: progress })}</Text>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[ls.scroll, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* Photo */}
          <TouchableOpacity
            style={[ls.photoCard, isPhotoComplete && ls.photoCardComplete]}
            onPress={pickPhoto}
            activeOpacity={0.85}
          >
            {photoUri
              ? <Image source={{ uri: photoUri }} style={ls.photo} resizeMode="cover" />
              : (
                <View style={ls.photoPlaceholder}>
                  <Text style={ls.photoPlaceholderIcon}>📷</Text>
                  <Text style={ls.photoPlaceholderText}>{t('createItinerary.addCoverPhoto')}</Text>
                </View>
              )
            }
            {photoUri && (
              <View style={ls.photoOverlay}>
                <Text style={ls.photoOverlayText}>{t('createItinerary.changePhoto')}</Text>
              </View>
            )}
          </TouchableOpacity>

          <GallerySection
            existingImages={[]}
            newPhotos={newPhotos}
            onPickPhotos={pickGalleryPhotos}
            onRemoveExisting={() => {}}
            onRemoveNew={uri => setNewPhotos(prev => prev.filter(p => p.uri !== uri))}
          />

          {/* Basic Info */}
          <Card title={t('createItinerary.basicInfo')} badge={isBasicComplete}>
            <Field label={t('itineraryForm.titleLabel')} error={errors.title} hint={`${title.length}/${TRIP_TITLE_MAX_LENGTH}`} hintWarn={title.length > TRIP_TITLE_MAX_LENGTH * 0.9}>
              <TextInput
                style={[s.input, errors.title && s.inputError]}
                value={title}
                onChangeText={v => { setTitle(v); setErrors(e => ({ ...e, title: null })); }}
                placeholder={t('createItinerary.titlePlaceholder')}
                placeholderTextColor="#6b7280"
                maxLength={TRIP_TITLE_MAX_LENGTH}
              />
            </Field>

            <Field label={t('itineraryForm.destinationLabel')} error={errors.destination}>
              <View style={{ gap: 0 }}>
                <View style={ls.destInputRow}>
                  <TextInput
                    style={[s.input, { flex: 1 }, errors.destination && s.inputError, destination && ls.inputConfirmed]}
                    value={destQuery}
                    onChangeText={searchDestination}
                    placeholder={t('createItinerary.destinationPlaceholder')}
                    placeholderTextColor="#6b7280"
                  />
                  {destSearching && (
                    <ActivityIndicator size="small" color="#B5501B" style={ls.destSpinner} />
                  )}
                </View>
                {destResults.length > 0 && (
                  <View style={ls.destResults}>
                    {destResults.map((r, i) => (
                      <TouchableOpacity
                        key={i}
                        style={[ls.destResult, i < destResults.length - 1 && ls.destResultBorder]}
                        onPress={() => selectDestination(r)}
                      >
                        <Text style={ls.destResultName}>{placeName(r)}</Text>
                        <Text style={ls.destResultLabel} numberOfLines={1}>{r.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                <UseCurrentLocationButton onPress={handleUseCurrentLocation} loading={locating} />
              </View>
            </Field>

            <Field label={t('itineraryForm.descriptionLabel')} error={errors.description} hint={`${description.length}/${TRIP_DESCRIPTION_MAX_LENGTH}`} hintWarn={description.length > TRIP_DESCRIPTION_MAX_LENGTH * 0.9}>
              <TextInput
                style={[s.input, s.textarea, errors.description && s.inputError]}
                value={description}
                onChangeText={setDescription}
                placeholder={t('createItinerary.descriptionPlaceholder')}
                placeholderTextColor="#6b7280"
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

          <TouchableOpacity
            style={[ls.createBtn, saving && ls.btnDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={ls.createBtnText}>{saving ? t('createItinerary.creating') : t('createItinerary.createBtn')}</Text>
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const ls = StyleSheet.create({

  root: { flex: 1, backgroundColor: '#f8fafc' },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 10,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
    ...shadow(2, 0.05, 6, 2),
  },
  headerBack: { padding: 8, marginRight: 4 },
  headerBackText: { fontSize: 20, color: '#374151' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  headerSubtitle: { fontSize: 11, color: '#6b7280', marginTop: 1, maxWidth: 160 },
  headerSave: {
    backgroundColor: '#B5501B', borderRadius: 999,
    paddingVertical: 7, paddingHorizontal: 16,
  },
  headerSaveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  btnDisabled: { opacity: 0.5 },

  progressBar: { height: 4, backgroundColor: '#e5e7eb' },
  progressFill: { height: '100%', backgroundColor: '#B5501B' },
  progressLabel: { fontSize: 11, color: '#6b7280', textAlign: 'right', paddingHorizontal: 16, paddingVertical: 4, backgroundColor: '#fff' },

  scroll: { padding: 16, gap: 14 },

  photoCard: {
    height: 180, borderRadius: 14, overflow: 'hidden',
    backgroundColor: '#e5e7eb', borderWidth: 2, borderStyle: 'dashed', borderColor: '#cbd5e1',
  },
  photoCardComplete: { borderStyle: 'solid', borderColor: '#B5501B', borderWidth: 2 },
  photo: { width: '100%', height: '100%' },
  photoPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  photoPlaceholderIcon: { fontSize: 32 },
  photoPlaceholderText: { fontSize: 14, color: '#6b7280', fontWeight: '500' },
  photoOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center',
  },
  photoOverlayText: { color: '#fff', fontWeight: '600', fontSize: 14 },

  inputConfirmed: { borderColor: COLORS.accent },
  destInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  destSpinner: { marginLeft: 4 },
  destResults: {
    backgroundColor: '#fff', borderRadius: 10, marginTop: 4,
    borderWidth: 1, borderColor: '#e5e7eb',
    ...shadow(2, 0.06, 6, 2),
  },
  destResult: { padding: 12 },
  destResultBorder: { borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  destResultName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  destResultLabel: { fontSize: 12, color: '#6b7280', marginTop: 1 },

  missingHint: {
    backgroundColor: '#fffbeb', borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: '#fde68a',
  },
  missingHintText: { fontSize: 13, color: '#92400e' },

  createBtn: {
    backgroundColor: '#B5501B', borderRadius: 999,
    paddingVertical: 16, alignItems: 'center',
    ...shadow(4, 0.2, 10, 4),
  },
  createBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});

export default CreateItineraryScreen;
