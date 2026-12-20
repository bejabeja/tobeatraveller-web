import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal,
  Platform, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
  aiPaceOptions, DEFAULT_AI_PACE, EXISTING_ITINERARY_VISIBILITY_FALLBACK,
  GENERATE_TIMEOUT_MESSAGE, generateSmartItinerary, getItineraryById, isPremiumRequiredError, updateItinerary,
  NO_TRIP_CATEGORY, pickableTripCategory, placeCategoriesToPick, itineraryCategories,
  reverseGeocode, searchDestinations, selectAuthUser, selectMe,
  setUserInfo, setUserInfoItineraries,
  stepNameHintKey, ANALYTICS_EVENTS, TRIP_KINDS, experienceDates, isCalendarDay, joinStepNote, keptExperienceDescription, splitStepNote, userFacingError,
} from '@tobeatraveller/shared';
import { VehicleTypeSection } from './ItineraryFormShared';
import { trackEvent } from '../../utils/analytics';
import { COLORS, shadow } from '../../utils/styles';
import { getStepConfig } from '../../utils/stepConfig';
import { GEOAPIFY_KEY } from '../../utils/config';
import ExperienceStartDate from '../../components/ExperienceStartDate';
import { PhotoPickerCard } from '../../components/PhotoPickerCard';
import { useCurrentLocation } from '../../hooks/useCurrentLocation';
import { UseCurrentLocationButton } from '../../components/UseCurrentLocationButton';
import { FormSkeleton } from '../../components/Skeleton';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';

const CATEGORY_EMOJI = {
  adventure:'🧗', relax:'🧘', culture:'🏛', romantic:'💕',
  family:'👨‍👩‍👧', backpacking:'🎒', wellness:'🌿',
  gastronomic:'🍽', party:'🎉', sport:'⚽', other:'📍',
};

const MOODS = [
  { key: 'peaceful',  emoji: '🌅' },
  { key: 'thrilling', emoji: '⚡' },
  { key: 'social',    emoji: '🤝' },
  { key: 'curious',   emoji: '🔍' },
  { key: 'grounding', emoji: '🌿' },
  { key: 'indulgent', emoji: '🍷' },
];

const EditExperienceScreen = ({ navigation, route }) => {
  const { id } = route.params;
  const { t, i18n } = useTranslation();
  const ce = (key, vars) => t(`createExperience.${key}`, vars);
  const insets  = useSafeAreaInsets();
  const dispatch = useDispatch();
  const meDetail = useSelector(selectMe);
  const authUser = useSelector(selectAuthUser);
  const me = meDetail ?? authUser;

  const [loading, setLoading]           = useState(true);
  const [phase, setPhase]               = useState('review');
  const [destQuery, setDestQuery]       = useState('');
  const [destination, setDestination]   = useState(null);
  const [destResults, setDestResults]   = useState([]);
  const [destSearching, setDestSearching] = useState(false);
  const [days, setDays]                 = useState(7);
  const [startDateText, setStartDateText] = useState('');
  const [category, setCategory]         = useState(NO_TRIP_CATEGORY);
  const [vehicleType, setVehicleType]   = useState(null);
  const [travelers, setTravelers]       = useState(1);
  const [pace, setPace]                 = useState(DEFAULT_AI_PACE);
  const [intention, setIntention]       = useState('');
  const [generating, setGenerating]     = useState(false);
  const [isPublic, setIsPublic]         = useState(EXISTING_ITINERARY_VISIBILITY_FALLBACK);
  const [budget, setBudget]             = useState({ amount: 0, currency: 'EUR' });
  const [keptDescription, setKeptDescription] = useState(null);
  const [title, setTitle]               = useState('');
  const [photoUri, setPhotoUri]         = useState(null);
  const [steps, setSteps]               = useState([]);
  const [editingKey, setEditingKey]     = useState(null);
  const [editDraft, setEditDraft]       = useState(null);
  const [saving, setSaving]             = useState(false);
  // What gets saved, as one string to compare with what was loaded: edited (or generated again) means different.
  const [loadedSnapshot, setLoadedSnapshot] = useState(null);
  const currentSnapshot = useMemo(
    () => JSON.stringify({ title, photoUri, days, startDateText, category, travelers, isPublic, vehicleType, destination, steps }),
    [title, photoUri, days, startDateText, category, travelers, isPublic, vehicleType, destination, steps],
  );
  const leaveWithoutAsking = useDiscardGuard(navigation, loadedSnapshot !== null && currentSnapshot !== loadedSnapshot);

  const destTimer = useRef(null);
  const { getCurrentLocation, getLocationIfPermitted, loading: locating } = useCurrentLocation();

  // ─── Load existing itinerary ─────────────────────────────────────────────
  useEffect(() => {
    getItineraryById(id)
      .then((data) => {
        setTitle(data.title ?? '');
        setPhotoUri(data.photoUrl || null);
        setDays(data.tripTotalDays ?? 7);
        setStartDateText(data.startDate ?? '');
        setCategory(pickableTripCategory(data.category));
        setVehicleType(data.vehicleType ?? null);
        setTravelers(data.numberOfPeople ?? 1);
        setIsPublic(data.isPublic ?? EXISTING_ITINERARY_VISIBILITY_FALLBACK);
        // Not edited on this screen, but written back on save: kept as it was.
        setBudget({ amount: Number(data.budget) || 0, currency: data.currency || 'EUR' });
        setKeptDescription(keptExperienceDescription(data.description, { days: data.tripTotalDays, destination: data.location?.name }, t));

        const dest = {
          name: data.location?.name ?? '',
          label: data.location?.label ?? data.location?.name ?? '',
          coordinates: { lat: data.location?.lat ?? 0, lon: data.location?.lon ?? 0 },
        };
        setDestination(dest);
        setDestQuery(dest.name);

        const loadedSteps = (data.places ?? [])
          .sort((a, b) => (a.dayNumber ?? 1) - (b.dayNumber ?? 1) || (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
          .map((p) => {
            const { description, personalNote } = splitStepNote(p.description);
            return {
              _key: `loaded-${p.id}`,
              _id: p.id,
              name: p.name ?? '',
              description,
              personalNote,
              category: p.category ?? 'other',
              dayNumber: p.dayNumber ?? 1,
              lat: p.latitude ?? 0,
              lon: p.longitude ?? 0,
              mood: null,
            };
          });
        setSteps(loadedSteps);
        setLoadedSnapshot(JSON.stringify({
          title: data.title ?? '', photoUri: data.photoUrl || null, days: data.tripTotalDays ?? 7,
          startDateText: data.startDate ?? '', category: pickableTripCategory(data.category),
          travelers: data.numberOfPeople ?? 1, isPublic: data.isPublic ?? EXISTING_ITINERARY_VISIBILITY_FALLBACK,
          vehicleType: data.vehicleType ?? null, destination: dest, steps: loadedSteps,
        }));
        setLoading(false);
      })
      .catch(() => {
        Alert.alert(t('errors.somethingWrong'), ce('loadError'));
        navigation.goBack();
      });
  }, [id]);

  // ─── Destination search ──────────────────────────────────────────────────
  const searchDestination = (text) => {
    setDestQuery(text);
    if (destination && text !== destination.name) setDestination(null);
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

  const selectDestination = (dest) => { setDestination(dest); setDestQuery(dest.name); setDestResults([]); };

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

  // ─── Regenerate ─────────────────────────────────────────────────────────
  const handleGenerate = () => {
    if (!destination?.name) return;
    if (steps.length > 0) {
      Alert.alert(ce('confirmRegenerateTitle'), ce('confirmRegenerateDesc'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: ce('regenerate'), style: 'destructive', onPress: runGenerate },
      ]);
      return;
    }
    runGenerate();
  };

  const runGenerate = async () => {
    setGenerating(true);
    try {
      const data = await generateSmartItinerary({
        destination: destination.name, destinationCoordinates: destination.coordinates, days, category,
        numberOfTravellers: travelers, budget: null, currency: 'EUR',
        intention: intention.trim() || undefined,
        language: i18n.language,
        pace,
      });
      const generated = (data.places ?? []).map((p, i) => ({
        _key: `ai-${i}`, name: p.title ?? '', description: p.description ?? '',
        category: p.category ?? 'other', dayNumber: p.dayNumber ?? 1,
        lat: parseFloat(p.latitude ?? p.lat ?? 0), lon: parseFloat(p.longitude ?? p.lng ?? 0),
        mood: null, personalNote: '',
      }));
      trackEvent(ANALYTICS_EVENTS.AI_ITINERARY_GENERATED, { kind: TRIP_KINDS.EXPERIENCE, pace, days });
      setSteps(generated);
      setPhase('review');
    } catch (error) {
      if (isPremiumRequiredError(error)) {
        Alert.alert(t('premium.requiredTitle'), t('premium.requiredDesc'));
      } else {
        Alert.alert(t('errors.somethingWrong'), error.message === GENERATE_TIMEOUT_MESSAGE ? ce('generateTimeout') : (userFacingError(t, error, ce('generateError'))));
      }
    } finally {
      setGenerating(false);
    }
  };

  // ─── Step editing ────────────────────────────────────────────────────────
  const openEdit  = (step) => { setEditDraft({ ...step }); setEditingKey(step._key); };
  const saveEdit  = () => {
    setSteps(prev => prev.map(s => s._key === editingKey ? { ...editDraft } : s));
    setEditingKey(null); setEditDraft(null);
  };
  const removeStep = (key) => {
    setSteps(prev => prev.filter(s => s._key !== key));
    setEditingKey(null); setEditDraft(null);
  };
  const addStep = () => {
    const lastDay = steps.length > 0 ? Math.max(...steps.map(s => s.dayNumber)) : 1;
    const fresh = { _key: `new-${Date.now()}`, name: '', description: '', category: 'other', dayNumber: lastDay, lat: 0, lon: 0, mood: null, personalNote: '' };
    setSteps(prev => [...prev, fresh]);
    openEdit(fresh);
  };

  // ─── Save ────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!title.trim()) { Alert.alert(ce('addTitleError'), ce('namePlaceholder')); return; }
    if (startDateText && !isCalendarDay(startDateText)) { Alert.alert(ce('invalidDate')); return; }
    // A public experience without moments would show empty in Explore, and the API turns it down: two ways on.
    if (isPublic && !steps.some(s => s.name.trim())) {
      Alert.alert(ce('publishNeedsMoment'), undefined, [
        { text: ce('keepPrivate'), onPress: () => setIsPublic(false) },
        { text: ce('addMoment'), onPress: addStep },
      ]);
      return;
    }
    setSaving(true);
    try {
      const body = {
        title: title.trim(),
        description: keptDescription ?? ce('autoDescription', { count: days, destination: destination.name }),
        location: { name: destination.name, label: destination.label ?? destination.name, lat: destination.coordinates?.lat ?? 0, lon: destination.coordinates?.lon ?? 0 },
        ...experienceDates(startDateText || null, days),
        budget: budget.amount, currency: budget.currency, numberOfPeople: travelers, category, isPublic, vehicleType,
        places: steps.filter(s => s.name.trim()).map((s, i) => ({
          id: s._id,
          description: joinStepNote(s.description, s.personalNote),
          category: s.category || 'other', orderIndex: i, dayNumber: s.dayNumber,
          infoPlace: { name: s.name, label: s.name, lat: s.lat || 0, lon: s.lon || 0 },
        })),
      };
      const formData = new FormData();
      if (photoUri && !photoUri.startsWith('http')) {
        const filename = photoUri.split('/').pop();
        const ext = filename.split('.').pop().toLowerCase();
        formData.append('file', { uri: photoUri, name: filename, type: ext === 'png' ? 'image/png' : 'image/jpeg' });
      }
      formData.append('itinerary', JSON.stringify(body));
      await updateItinerary(id, formData);
      if (me?.id) { dispatch(setUserInfo(me.id)); dispatch(setUserInfoItineraries()); }
      leaveWithoutAsking();
      navigation.navigate('Itinerary', { id });
    } catch (err) {
      Alert.alert(t('errors.somethingWrong'), err?.message || ce('saveError'));
    } finally {
      setSaving(false);
    }
  };

  // ─── Group steps by day ──────────────────────────────────────────────────
  const dayMap = {};
  steps.forEach(s => { const d = s.dayNumber ?? 1; if (!dayMap[d]) dayMap[d] = []; dayMap[d].push(s); });
  const dayNumbers = Object.keys(dayMap).map(Number).sort((a, b) => a - b);
  const isMultiDay = dayNumbers.length > 1;

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
        <FormSkeleton />
      </View>
    );
  }

  return (
    <View style={ls.root}>
      {/* Header */}
      <LinearGradient
        colors={[COLORS.accentDark, COLORS.accent]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[ls.header, { paddingTop: insets.top + 12 }]}
      >
        <TouchableOpacity
          style={ls.backBtn}
          onPress={() => phase === 'review' ? setPhase('input') : navigation.goBack()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={t('common.back')}
        >
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={ls.headerCenter}>
          <Text style={ls.headerTitle}>{phase === 'input' ? ce('heroInput') : ce('heroReview')}</Text>
          {phase === 'review' && destination?.name && (
            <Text style={ls.headerSub}>{destination.name}</Text>
          )}
        </View>
        {phase === 'review' ? (
          <TouchableOpacity style={[ls.saveBtn, saving && ls.disabled]} onPress={handleSave} disabled={saving}>
            {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={ls.saveBtnText}>{ce('done')}</Text>}
          </TouchableOpacity>
        ) : (
          <View style={{ width: 64 }} />
        )}
      </LinearGradient>

      {phase === 'input' ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={[ls.scroll, { paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

            {/* Destination */}
            <View style={ls.section}>
              <Text style={ls.sectionLabel}>{ce('whereGoing')}</Text>
              <View style={ls.destBox}>
                <Ionicons name="location-outline" size={20} color={COLORS.accent} />
                <TextInput style={ls.destInput} value={destQuery} onChangeText={searchDestination} placeholder={ce('destPlaceholder')} placeholderTextColor="#6b7280" autoFocus />
                {destSearching && <ActivityIndicator size="small" color={COLORS.accent} />}
              </View>
              {destResults.length > 0 && (
                <View style={ls.destResults}>
                  {destResults.map((r, i) => (
                    <TouchableOpacity key={i} style={[ls.destResult, i < destResults.length - 1 && ls.destResultBorder]} onPress={() => selectDestination(r)}>
                      <Text style={ls.destResultName}>{r.name}</Text>
                      <Text style={ls.destResultLabel} numberOfLines={1}>{r.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {destination && (
                <View style={ls.destConfirmed}>
                  <Ionicons name="checkmark-circle" size={15} color="#16a34a" />
                  <Text style={ls.destConfirmedText} numberOfLines={1}>{destination.label ?? destination.name}</Text>
                </View>
              )}
              <UseCurrentLocationButton onPress={handleUseCurrentLocation} loading={locating} />
            </View>

            {/* Days + Travelers */}
            <View style={ls.countersRow}>
              <View style={[ls.section, { flex: 1 }]}>
                <Text style={ls.sectionLabel}>{ce('howManyDays')}</Text>
                <View style={ls.stepperBox}>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.decrease')} style={[ls.stepperBtn, days <= 1 && ls.stepperBtnOff]} onPress={() => setDays(d => Math.max(1, d - 1))} disabled={days <= 1}>
                    <Ionicons name="remove" size={22} color={days <= 1 ? '#D1D5DB' : COLORS.accent} />
                  </TouchableOpacity>
                  <View style={ls.stepperMid}><Text style={ls.stepperNum}>{days}</Text><Text style={ls.stepperUnit}>{days === 1 ? ce('day') : ce('days')}</Text></View>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.increase')} style={[ls.stepperBtn, days >= 30 && ls.stepperBtnOff]} onPress={() => setDays(d => Math.min(30, d + 1))} disabled={days >= 30}>
                    <Ionicons name="add" size={22} color={days >= 30 ? '#D1D5DB' : COLORS.accent} />
                  </TouchableOpacity>
                </View>
              </View>
              <View style={[ls.section, { flex: 1 }]}>
                <Text style={ls.sectionLabel}>{ce('travelers')}</Text>
                <View style={ls.stepperBox}>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.decrease')} style={[ls.stepperBtn, travelers <= 1 && ls.stepperBtnOff]} onPress={() => setTravelers(t => Math.max(1, t - 1))} disabled={travelers <= 1}>
                    <Ionicons name="remove" size={22} color={travelers <= 1 ? '#D1D5DB' : COLORS.accent} />
                  </TouchableOpacity>
                  <View style={ls.stepperMid}><Text style={ls.stepperNum}>{travelers}</Text><Text style={ls.stepperUnit}>{travelers === 1 ? ce('person') : ce('people')}</Text></View>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.increase')} style={[ls.stepperBtn, travelers >= 20 && ls.stepperBtnOff]} onPress={() => setTravelers(t => Math.min(20, t + 1))} disabled={travelers >= 20}>
                    <Ionicons name="add" size={22} color={travelers >= 20 ? '#D1D5DB' : COLORS.accent} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <ExperienceStartDate value={startDateText} days={days} onChange={setStartDateText} />

            {/* Category */}
            <View style={ls.section}>
              <Text style={ls.sectionLabel}>{ce('soulOfTrip')}</Text>
              <View style={ls.catGrid}>
                {itineraryCategories.filter(c => c.value !== 'other').map(cat => (
                  <TouchableOpacity
                    key={cat.value}
                    style={[ls.catCard, category === cat.value && ls.catCardOn]}
                    onPress={() => setCategory(category === cat.value ? NO_TRIP_CATEGORY : cat.value)}
                    accessibilityState={{ selected: category === cat.value }}
                    activeOpacity={0.75}
                  >
                    <Text style={ls.catCardEmoji}>{CATEGORY_EMOJI[cat.value]}</Text>
                    <Text style={[ls.catCardName, category === cat.value && ls.catCardNameOn]}>{t(`tripCategories.${cat.value}`)}</Text>
                    <Text style={ls.catCardDesc} numberOfLines={2}>{ce(`catDetails.${cat.value}`)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Pace */}
            <View style={ls.section}>
              <Text style={ls.sectionLabel}>{ce('paceLabel')}</Text>
              <View style={ls.visibilityRow}>
                {aiPaceOptions.map(({ value, labelKey, descKey }) => (
                  <TouchableOpacity
                    key={value}
                    style={[ls.visibilityOpt, pace === value && ls.visibilityOptOn]}
                    onPress={() => setPace(value)}
                  >
                    <Text style={ls.visibilityOptName}>{ce(labelKey)}</Text>
                    <Text style={ls.visibilityOptDesc}>{ce(descKey)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Intention */}
            <View style={ls.section}>
              <Text style={ls.sectionLabel}>💡 {ce('lookingFor')}</Text>
              <TextInput style={ls.intentionInput} value={intention} onChangeText={setIntention} placeholder={`e.g. ${destination?.name ?? '…'}`} placeholderTextColor="#6b7280" multiline numberOfLines={3} maxLength={400} textAlignVertical="top" />
              <Text style={ls.intentionHint}>{ce('intentionHint')}</Text>
            </View>

            {/* Generate CTA */}
            <TouchableOpacity style={[ls.genBtn, (!destination || generating) && ls.disabled]} onPress={handleGenerate} disabled={!destination || generating} activeOpacity={0.85}>
              {generating ? (
                <><ActivityIndicator size="small" color="#fff" /><Text style={ls.genBtnText}>{ce('building', { destination: destination?.name ?? '' })}</Text></>
              ) : (
                <><Ionicons name="flash-outline" size={22} color="#fff" /><Text style={ls.genBtnText}>{ce('buildExperience')}</Text></>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <ScrollView contentContainerStyle={[ls.scroll, { paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false}>

          {/* Title */}
          <View style={ls.card}>
            <Text style={ls.cardLabel}>{ce('experienceName')}</Text>
            <TextInput style={ls.titleInput} value={title} onChangeText={setTitle} placeholder={ce('namePlaceholder')} placeholderTextColor="#6b7280" maxLength={50} />
          </View>

          {/* Cover photo */}
          <View style={ls.card}>
            <Text style={ls.cardLabel}>{t('createItinerary.addCoverPhoto')}</Text>
            <PhotoPickerCard photoUri={photoUri} onChange={setPhotoUri} />
          </View>

          {/* Timeline */}
          <View style={ls.card}>
            <View style={ls.timelineTop}>
              <Text style={ls.timelineCount}>{steps.length} {ce('moments')} · {days} {days === 1 ? ce('day') : ce('days')}</Text>
              <TouchableOpacity style={ls.regenBtn} onPress={() => setPhase('input')}>
                <Ionicons name="refresh-outline" size={13} color={COLORS.primary} />
                <Text style={ls.regenBtnText}>{ce('regenerate')}</Text>
              </TouchableOpacity>
            </View>

            {(isMultiDay ? dayNumbers : [null]).map(day => (
              <View key={day ?? 'all'}>
                {isMultiDay && (
                  <View style={ls.dayHeader}>
                    <View style={ls.dayDot} />
                    <Text style={ls.dayLabel}>Day {day}</Text>
                    <View style={ls.dayLine} />
                  </View>
                )}
                {(day !== null ? dayMap[day] : steps).map((step, idx) => {
                  const list = day !== null ? dayMap[day] : steps;
                  return <EditableStep key={step._key} step={step} isLast={idx === list.length - 1} onEdit={() => openEdit(step)} />;
                })}
              </View>
            ))}

            <TouchableOpacity style={ls.addStepBtn} onPress={addStep}>
              <Ionicons name="add-circle-outline" size={17} color={COLORS.primary} />
              <Text style={ls.addStepText}>{ce('addMoment')}</Text>
            </TouchableOpacity>
          </View>

          {/* Visibility */}
          <View style={ls.section}>
            <Text style={ls.sectionLabel}>{ce('visibilityLabel')}</Text>
            <View style={ls.visibilityRow}>
              <TouchableOpacity style={[ls.visibilityOpt, isPublic && ls.visibilityOptOn]} onPress={() => setIsPublic(true)}>
                <Text style={ls.visibilityOptIcon}>🌍</Text>
                <Text style={ls.visibilityOptName}>{ce('visibilityPublic')}</Text>
                <Text style={ls.visibilityOptDesc}>{ce('visibilityPublicDesc')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[ls.visibilityOpt, !isPublic && ls.visibilityOptOn]} onPress={() => setIsPublic(false)}>
                <Text style={ls.visibilityOptIcon}>🔒</Text>
                <Text style={ls.visibilityOptName}>{ce('visibilityPrivate')}</Text>
                <Text style={ls.visibilityOptDesc}>{ce('visibilityPrivateDesc')}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <VehicleTypeSection value={vehicleType} onChange={setVehicleType} />

          <TouchableOpacity style={[ls.saveFullBtn, saving && ls.disabled]} onPress={handleSave} disabled={saving}>
            <Text style={ls.saveFullBtnText}>{saving ? ce('saving') : ce('saveExperience')}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Edit step modal */}
      <Modal visible={editingKey !== null} animationType="slide" transparent onRequestClose={() => { setEditingKey(null); setEditDraft(null); }}>
        <View style={ls.modalBackdrop}>
          <View style={ls.modalSheet}>
            <View style={ls.modalHandle} />
            <Text style={ls.modalTitle}>{ce('editMoment')}</Text>

            <Text style={ls.modalSectionLabel}>{ce('typeLabel')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ls.editTypeRow}>
              {placeCategoriesToPick(editDraft?.category).map(cat => {
                const cfg = getStepConfig(cat.value);
                const on = editDraft?.category === cat.value;
                return (
                  <TouchableOpacity key={cat.value} style={[ls.typeChip, on && { backgroundColor: cfg.color, borderColor: cfg.color }]} onPress={() => setEditDraft(d => ({ ...d, category: cat.value }))}>
                    <Ionicons name={cfg.icon} size={13} color={on ? '#fff' : cfg.color} />
                    <Text style={[ls.typeChipLabel, on && { color: '#fff', fontWeight: '600' }]}>{t(`placeCategories.${cat.value}`)}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TextInput style={ls.editInput} value={editDraft?.name ?? ''} onChangeText={v => setEditDraft(d => ({ ...d, name: v }))} placeholder={t(stepNameHintKey(editDraft?.category) ?? 'createExperience.nameMomentHint')} placeholderTextColor="#6b7280" maxLength={100} />
            <TextInput style={[ls.editInput, ls.editTextarea]} value={editDraft?.description ?? ''} onChangeText={v => setEditDraft(d => ({ ...d, description: v }))} placeholder={ce('detailsHint')} placeholderTextColor="#6b7280" multiline maxLength={500} />

            <Text style={ls.modalSectionLabel}>{ce('theFeeling')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ls.moodRow}>
              {MOODS.map(m => {
                const on = editDraft?.mood === m.key;
                return (
                  <TouchableOpacity key={m.key} style={[ls.moodChip, on && ls.moodChipOn]} onPress={() => setEditDraft(d => ({ ...d, mood: d.mood === m.key ? null : m.key }))}>
                    <Text style={ls.moodEmoji}>{m.emoji}</Text>
                    <Text style={[ls.moodChipLabel, on && ls.moodChipLabelOn]}>{ce(`moods.${m.key}`)}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={ls.modalSectionLabel}>{ce('yourStory')}</Text>
            <TextInput style={[ls.editInput, ls.editTextarea, ls.noteInput]} value={editDraft?.personalNote ?? ''} onChangeText={v => setEditDraft(d => ({ ...d, personalNote: v }))} placeholder={ce('whyPlaceHint')} placeholderTextColor="#6b7280" multiline maxLength={300} />

            <View style={ls.modalActions}>
              <TouchableOpacity style={ls.deleteBtn} onPress={() => removeStep(editingKey)}>
                <Text style={ls.deleteBtnText}>{ce('remove')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={ls.doneBtn} onPress={saveEdit}>
                <Text style={ls.doneBtnText}>{ce('done')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

// ─── Editable step ────────────────────────────────────────────────────────────
const EditableStep = ({ step, isLast, onEdit }) => {
  const { t } = useTranslation();
  const cfg  = getStepConfig(step.category);
  const mood = MOODS.find(m => m.key === step.mood);
  return (
    <TouchableOpacity style={etl.row} onPress={onEdit} activeOpacity={0.72}>
      <View style={etl.col}>
        <View style={[etl.dot, { backgroundColor: cfg.color }]}>
          <Ionicons name={cfg.icon} size={13} color="#fff" />
        </View>
        {!isLast && <View style={etl.connector} />}
      </View>
      <View style={[etl.content, isLast && etl.contentLast]}>
        <View style={etl.metaRow}>
          <View style={[etl.badge, { backgroundColor: cfg.color + '22' }]}>
            <Text style={[etl.badgeText, { color: cfg.color }]}>{t(`placeCategories.${cfg.key}`).toUpperCase()}</Text>
          </View>
          {mood && (
            <View style={etl.moodTag}>
              <Text style={etl.moodEmoji}>{mood.emoji}</Text>
              <Text style={etl.moodLabel}>{t(`createExperience.moods.${mood.key}`)}</Text>
            </View>
          )}
        </View>
        <Text style={etl.name} numberOfLines={1}>{step.name || 'Tap to add name…'}</Text>
        {step.description ? <Text style={etl.desc} numberOfLines={2}>{step.description}</Text> : null}
        {step.personalNote ? <Text style={etl.personalNote} numberOfLines={2}>✍️ {step.personalNote}</Text> : null}
        <View style={etl.editHint}>
          <Ionicons name="pencil-outline" size={11} color="#9CA3AF" />
          <Text style={etl.editHintText}>{t('common.edit')}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const etl = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  col: { width: 28, alignItems: 'center' },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  connector: { width: 2, flex: 1, minHeight: 12, backgroundColor: '#E5E7EB', marginVertical: 3 },
  content: { flex: 1, paddingBottom: 18, paddingTop: 1 },
  contentLast: { paddingBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' },
  badge: { alignSelf: 'flex-start', borderRadius: 6, paddingVertical: 2, paddingHorizontal: 7 },
  badgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  moodTag: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#E8F4F2', borderRadius: 999, paddingVertical: 2, paddingHorizontal: 7 },
  moodEmoji: { fontSize: 11 },
  moodLabel: { fontSize: 10, fontWeight: '600', color: '#1A535C' },
  name: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 3, lineHeight: 20 },
  desc: { fontSize: 13, color: '#6b7280', lineHeight: 18, marginBottom: 2 },
  personalNote: { fontSize: 12, color: '#92613a', fontStyle: 'italic', lineHeight: 17, marginBottom: 2 },
  editHint: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  editHintText: { fontSize: 11, color: '#6b7280' },
});

const ls = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  backBtn: { padding: 4 },
  headerCenter: { flex: 1 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 12, color: '#A8D5C7', marginTop: 1 },
  saveBtn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  disabled: { opacity: 0.5 },
  scroll: { padding: 16, gap: 16 },
  section: { gap: 8 },
  sectionLabel: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  countersRow: { flexDirection: 'row', gap: 12 },
  destBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1.5, borderColor: '#E5E7EB', ...shadow(2, 0.06, 6, 2) },
  destInput: { flex: 1, fontSize: 15, color: '#111827' },
  destResults: { backgroundColor: '#fff', borderRadius: 12, marginTop: 4, borderWidth: 1, borderColor: '#E5E7EB', ...shadow(2, 0.06, 6, 2) },
  destResult: { padding: 13 },
  destResultBorder: { borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  destResultName: { fontSize: 14, fontWeight: '600', color: '#111827' },
  destResultLabel: { fontSize: 12, color: '#6b7280', marginTop: 1 },
  destConfirmed: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 4, paddingTop: 3 },
  destConfirmedText: { fontSize: 12, color: '#15803d', fontWeight: '500', flex: 1 },
  stepperBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 14, padding: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  stepperBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  stepperBtnOff: { opacity: 0.35 },
  stepperMid: { flex: 1, alignItems: 'center' },
  stepperNum: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  stepperUnit: { fontSize: 11, color: '#6b7280', marginTop: -2 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catCard: { width: '30.5%', paddingVertical: 10, paddingHorizontal: 6, borderRadius: 12, borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#fff', alignItems: 'center', gap: 3 },
  catCardOn: { borderColor: COLORS.accent, backgroundColor: '#E8F4F2' },
  catCardEmoji: { fontSize: 20 },
  catCardName: { fontSize: 11, fontWeight: '700', color: '#111827', textAlign: 'center' },
  catCardNameOn: { color: COLORS.accent },
  catCardDesc: { fontSize: 11, color: '#6b7280', textAlign: 'center', lineHeight: 15 },
  intentionInput: { backgroundColor: '#fff', borderRadius: 14, padding: 13, borderWidth: 1.5, borderColor: '#E5E7EB', fontSize: 14, color: '#111827', lineHeight: 21, minHeight: 80, fontStyle: 'italic' },
  intentionHint: { fontSize: 11, color: '#6b7280' },
  genBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: COLORS.primary, borderRadius: 16, paddingVertical: 18, marginTop: 8, ...shadow(4, 0.2, 12, 4) },
  genBtnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E5E7EB', ...shadow(1, 0.04, 4, 1) },
  cardLabel: { fontSize: 11, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  titleInput: { fontSize: 19, fontWeight: '700', color: COLORS.text },
  timelineTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  timelineCount: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
  regenBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: COLORS.primary + '50', backgroundColor: COLORS.bgLight },
  regenBtnText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  dayHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 8 },
  dayDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  dayLabel: { fontSize: 11, fontWeight: '800', color: COLORS.primary, textTransform: 'uppercase', letterSpacing: 1 },
  dayLine: { flex: 1, height: 1, backgroundColor: '#E5E7EB' },
  addStepBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingVertical: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: COLORS.primary + '60', borderRadius: 10, justifyContent: 'center', backgroundColor: COLORS.bgLight },
  addStepText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
  saveFullBtn: { backgroundColor: COLORS.accent, borderRadius: 16, paddingVertical: 18, alignItems: 'center', ...shadow(4, 0.18, 12, 4) },
  saveFullBtnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  visibilityRow: { flexDirection: 'row', gap: 10 },
  visibilityOpt: { flex: 1, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#fff', alignItems: 'center', gap: 3 },
  visibilityOptOn: { borderColor: COLORS.accent, backgroundColor: '#E8F4F2' },
  visibilityOptIcon: { fontSize: 18 },
  visibilityOptName: { fontSize: 12, fontWeight: '700', color: '#111827' },
  visibilityOptDesc: { fontSize: 10, color: '#6b7280', textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32, ...shadow(-4, 0.15, 20, 16), maxHeight: '90%' },
  modalHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB', alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  modalSectionLabel: { fontSize: 10, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 4 },
  editTypeRow: { gap: 6, paddingBottom: 12 },
  typeChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB' },
  typeChipLabel: { fontSize: 12, color: '#6b7280', fontWeight: '500' },
  editInput: { borderWidth: 1.5, borderColor: '#DDE3EC', borderRadius: 10, backgroundColor: '#F7F9FC', paddingVertical: 11, paddingHorizontal: 13, fontSize: 15, color: '#111827', marginBottom: 10 },
  editTextarea: { minHeight: 72, textAlignVertical: 'top' },
  moodRow: { gap: 6, paddingBottom: 10 },
  moodChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB' },
  moodChipOn: { borderColor: COLORS.accent, backgroundColor: '#E8F4F2' },
  moodEmoji: { fontSize: 14 },
  moodChipLabel: { fontSize: 12, color: '#6b7280', fontWeight: '500' },
  moodChipLabelOn: { color: COLORS.accent, fontWeight: '700' },
  noteInput: { backgroundColor: '#FDFCF9', borderColor: '#E9E4D8', fontStyle: 'italic' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  deleteBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, alignItems: 'center', backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  deleteBtnText: { color: '#DC2626', fontWeight: '600', fontSize: 14 },
  doneBtn: { flex: 2, paddingVertical: 13, borderRadius: 12, alignItems: 'center', backgroundColor: COLORS.accent },
  doneBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});

export default EditExperienceScreen;
