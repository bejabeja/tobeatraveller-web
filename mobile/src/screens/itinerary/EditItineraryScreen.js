import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  EXISTING_ITINERARY_VISIBILITY_FALLBACK, getItineraryById, pickableTripCategory, selectAuthUser, selectMe,
  setUserInfo, setUserInfoItineraries, updateItinerary,
  parseDecimalInput,
  TRIP_DESCRIPTION_MAX_LENGTH, TRIP_TITLE_MAX_LENGTH,
} from '@tobeatraveller/shared';
import {
  BudgetSection, Card, CategorySection, DatesSection, VehicleTypeSection,
  Field, GallerySection, TravellersSection, useGalleryPicker, VisibilitySection, s,
} from './ItineraryFormShared';
import { PlacesSection } from './PlacesSection';
import { DestinationField } from './DestinationField';
import { CoverPhotoCard, TripFormScreen } from './TripFormScreen';
import { THEME } from '../../utils/styles';
import { FormSkeleton } from '../../components/Skeleton';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';
import { EDIT_FOCUS_PLACES } from './editFocus';

// What the form holds, as one string to compare with what was loaded: edited means different.
const formSnapshot = (form) => JSON.stringify(form);

const destinationOf = (location) => (location?.name ? {
  name: location.name,
  label: location.label ?? location.name,
  coordinates: { lat: Number(location.lat) || 0, lon: Number(location.lon) || 0 },
} : null);

const EditItineraryScreen = ({ route, navigation }) => {
  const { id, focus } = route.params;
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;

  const [loading, setLoading] = useState(true);
  const scrollRef = useRef(null);
  const scrolledToFocus = useRef(false);
  const [saving, setSaving] = useState(false);
  const [itinerary, setItinerary] = useState(null);
  const [photoUri, setPhotoUri] = useState(null);
  const [existingImages, setExistingImages] = useState([]);
  const [newPhotos, setNewPhotos] = useState([]);
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState(null);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(null);
  const [vehicleType, setVehicleType] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState('EUR');
  const [travellers, setTravellers] = useState(1);
  const [isPublic, setIsPublic] = useState(EXISTING_ITINERARY_VISIBILITY_FALLBACK);
  const [places, setPlaces] = useState([]);
  const [days, setDays] = useState([1]);
  const [errors, setErrors] = useState({});
  const [loadedSnapshot, setLoadedSnapshot] = useState(null);
  const currentSnapshot = useMemo(() => formSnapshot({
    title, destination, description, category, startDate, endDate, budget, currency, travellers, isPublic, vehicleType, places, days,
    keptImageIds: existingImages.map((image) => image.id),
  }), [title, destination, description, category, startDate, endDate, budget, currency, travellers, isPublic, vehicleType, places, days, existingImages]);
  const hasUnsavedChanges = loadedSnapshot !== null
    && (currentSnapshot !== loadedSnapshot || Boolean(photoUri) || newPhotos.length > 0);
  const leaveWithoutAsking = useDiscardGuard(navigation, hasUnsavedChanges);

  useEffect(() => {
    (async () => {
      try {
        const data = await getItineraryById(id);
        setItinerary(data);
        setTitle(data.title ?? '');
        setDestination(destinationOf(data.location));
        setDescription(data.description ?? '');
        setCategory(pickableTripCategory(data.category));
        setVehicleType(data.vehicleType ?? null);
        setStartDate(data.startDate?.split('T')[0] ?? '');
        setEndDate(data.endDate?.split('T')[0] ?? '');
        setBudget(data.budget?.toString() ?? '');
        setCurrency(data.currency ?? 'EUR');
        setTravellers(data.numberOfPeople ?? 1);
        setIsPublic(data.isPublic ?? EXISTING_ITINERARY_VISIBILITY_FALLBACK);
        setExistingImages(data.images ?? []);
        const loaded = (data.places ?? []).map((p, i) => ({
          _key: String(i), id: p.id,
          name: p.name ?? '', label: p.label ?? p.name ?? '',
          description: p.description ?? '', category: p.category ?? 'other',
          dayNumber: p.dayNumber ?? 1,
          lat: Number(p.latitude) || 0, lon: Number(p.longitude) || 0,
        }));
        setPlaces(loaded);
        const uniqueDays = loaded.length > 0
          ? [...new Set(loaded.map(p => p.dayNumber))].sort((a, b) => a - b)
          : [1];
        setDays(uniqueDays);
        setLoadedSnapshot(formSnapshot({
          title: data.title ?? '', destination: destinationOf(data.location), description: data.description ?? '', category: pickableTripCategory(data.category),
          startDate: data.startDate?.split('T')[0] ?? '', endDate: data.endDate?.split('T')[0] ?? '',
          budget: data.budget?.toString() ?? '', currency: data.currency ?? 'EUR', travellers: data.numberOfPeople ?? 1,
          isPublic: data.isPublic ?? EXISTING_ITINERARY_VISIBILITY_FALLBACK, vehicleType: data.vehicleType ?? null,
          places: loaded, days: uniqueDays, keptImageIds: (data.images ?? []).map((image) => image.id),
        }));
      } catch {
        Alert.alert(t('errors.somethingWrong'), t('editItinerary.loadError'));
        navigation.goBack();
      } finally { setLoading(false); }
    })();
  }, [id]);

  const tripDays = (() => {
    if (!startDate || !endDate) return 1;
    return Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1);
  })();

  const pickGalleryPhotos = useGalleryPicker(existingImages, newPhotos, setNewPhotos);

  const validate = () => {
    const e = {};
    if (!title.trim() || title.length < 2) e.title = t('createItinerary.titleMin');
    if (!destination) e.destination = t('createItinerary.destinationRequired');
    if (!startDate) e.startDate = t('createItinerary.startDateRequired');
    if (!endDate) e.endDate = t('createItinerary.endDateRequired');
    if (startDate && endDate && endDate < startDate) e.endDate = t('createItinerary.endDateAfterStart');
    if (Number.isNaN(parseDecimalInput(budget))) e.budget = t('createItinerary.budgetRequired');
    setErrors(e);
    return Object.keys(e).length === 0;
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
        startDate, endDate,
        budget: parseDecimalInput(budget), currency,
        numberOfPeople: travellers, category, isPublic, vehicleType,
        places: places.map((p, i) => ({
          id: p.id, description: p.description,
          category: p.category || 'other', orderIndex: i, dayNumber: p.dayNumber,
          infoPlace: { name: p.name, label: p.label || p.name, lat: p.lat, lon: p.lon },
        })),
        keepImageIds: existingImages.map(img => img.id),
      };
      const formData = new FormData();
      if (photoUri) {
        const filename = photoUri.split('/').pop();
        const ext = filename.split('.').pop().toLowerCase();
        formData.append('file', { uri: photoUri, name: filename, type: ext === 'png' ? 'image/png' : 'image/jpeg' });
      }
      newPhotos.forEach(photo => formData.append('images', photo));
      formData.append('itinerary', JSON.stringify(body));
      await updateItinerary(id, formData);
      if (me?.id) dispatch(setUserInfo(me.id));
      dispatch(setUserInfoItineraries());
      leaveWithoutAsking();
      // A private trip that just got its first places can be published now: the trip offers it in one tap.
      const gotItsFirstPlaces = !isPublic && (itinerary?.places ?? []).length === 0 && places.length > 0;
      if (gotItsFirstPlaces) navigation.popTo('Itinerary', { id, justPublished: true });
      else navigation.goBack();
    } catch (err) {
      Alert.alert(t('errors.somethingWrong'), err?.message || t('editItinerary.errorSave'));
    } finally { setSaving(false); }
  };

  // Opened from "Add places" on a trip without any: it lands on the places, not on the cover photo.
  const scrollToFocus = (focusName) => (event) => {
    if (focus !== focusName || scrolledToFocus.current) return;
    scrolledToFocus.current = true;
    scrollRef.current?.scrollTo({ y: event.nativeEvent.layout.y, animated: true });
  };

  // The guard asks only when something changed, whichever way they leave; this used to ask every time.
  const handleCancel = () => navigation.goBack();

  const pickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert(t('createItinerary.permissionNeeded'), t('createItinerary.permissionDesc')); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true, aspect: [16, 9], quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]) setPhotoUri(result.assets[0].uri);
  };

  if (loading) return <FormSkeleton />;

  const currentPhoto = photoUri || itinerary?.photoUrl;

  return (
    <TripFormScreen
      title={t('editItinerary.title')}
      onBack={handleCancel}
      submitLabel={t(saving ? 'common.saving' : 'common.saveChanges')}
      onSubmit={handleSave}
      submitting={saving}
      scrollRef={scrollRef}
    >
      {/* Basic Info */}
      <Card title={t('createItinerary.basicInfo')}>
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
      <VehicleTypeSection value={vehicleType} onChange={setVehicleType} />

      <DatesSection
        startDate={startDate} endDate={endDate}
        onStartChange={v => { setStartDate(v); setErrors(e => ({ ...e, startDate: null })); }}
        onEndChange={v => { setEndDate(v); setErrors(e => ({ ...e, endDate: null })); }}
        errors={errors}
      />

      <CoverPhotoCard uri={currentPhoto} onPick={pickPhoto} />
      <GallerySection
        existingImages={existingImages}
        newPhotos={newPhotos}
        onPickPhotos={pickGalleryPhotos}
        onRemoveExisting={imgId => setExistingImages(prev => prev.filter(img => img.id !== imgId))}
        onRemoveNew={uri => setNewPhotos(prev => prev.filter(p => p.uri !== uri))}
      />

      <View onLayout={scrollToFocus(EDIT_FOCUS_PLACES)}>
        <PlacesSection
          places={places} days={days}
          setPlaces={setPlaces} setDays={setDays}
          isPublic={isPublic}
          tripDays={tripDays}
          destination={destination}
          category={category}
          travellers={travellers}
          budget={budget}
          currency={currency}
        />
      </View>

      <BudgetSection
        budget={budget} setBudget={setBudget}
        currency={currency} setCurrency={setCurrency}
        travellers={travellers} tripDays={tripDays}
        errors={errors}
      />

      <TravellersSection value={travellers} onChange={setTravellers} />
      <VisibilitySection value={isPublic} onChange={setIsPublic} />
    </TripFormScreen>
  );
};

export default EditItineraryScreen;
