import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import {
  Alert, ActivityIndicator, FlatList, Image, Modal, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import {
  aiPaceOptions, currencyOptions, dayPlacesPreview, daysToFold, DEFAULT_AI_PACE, GENERATE_TIMEOUT_MESSAGE, generateSmartItinerary,
  getCurrencySymbol, isNetworkError, isPremiumRequiredError, NO_TRIP_CATEGORY, placeCategoriesToPick, formatBudgetAmount,
  TRIP_BUDGET_PRESETS, TRIP_QUICK_DURATIONS, itineraryCategories, VEHICLE_TYPE_EMOJI, VEHICLE_TYPES,
  localCalendarDay, stepNameHintKey, ANALYTICS_EVENTS, TRIP_KINDS, tripEndDate, userFacingError,
  parseDecimalInput,
} from '@tobeatraveller/shared';
import DateField from '../../components/DateField';
import { trackEvent } from '../../utils/analytics';
import { COLORS, shadow } from '../../utils/styles';
import { getStepConfig } from '../../utils/stepConfig';

export const CATEGORY_EMOJI = {
  adventure:'🧗', relax:'🧘', culture:'🏛', romantic:'💕',
  family:'👨‍👩‍👧', backpacking:'🎒', wellness:'🌿',
  gastronomic:'🍽', party:'🎉', sport:'⚽', other:'📍',
};

// ─── Card ────────────────────────────────────────────────────────────────────
export const Card = ({ title, badge, children }) => (
  <View style={s.card}>
    <View style={s.cardTitleRow}>
      <Text style={s.cardTitle}>{title}</Text>
      {badge && <View style={s.cardBadge}><Text style={s.cardBadgeText}>✓</Text></View>}
    </View>
    {children}
  </View>
);

// ─── Field ───────────────────────────────────────────────────────────────────
export const Field = ({ label, error, hint, hintWarn, children, style }) => (
  <View style={[s.field, style]}>
    <View style={s.fieldLabelRow}>
      <Text style={s.fieldLabel}>{label}</Text>
      {hint && <Text style={[s.fieldHint, hintWarn && s.fieldHintWarn]}>{hint}</Text>}
    </View>
    {children}
    {error && <Text style={s.fieldError}>{error}</Text>}
  </View>
);

// ─── GallerySection ──────────────────────────────────────────────────────────
export const MAX_GALLERY_IMAGES = 6;

export const useGalleryPicker = (existingImages, newPhotos, setNewPhotos, onDirty) => {
  const { t } = useTranslation();

  const pickPhotos = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(t('editProfile.permissionNeeded'), t('editProfile.permissionNeededDesc'));
      return;
    }
    const remaining = MAX_GALLERY_IMAGES - (existingImages.length + newPhotos.length);
    if (remaining <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;
    const picked = result.assets.slice(0, remaining).map(asset => {
      const filename = asset.uri.split('/').pop();
      const ext = filename.split('.').pop().toLowerCase();
      return { uri: asset.uri, name: filename, type: ext === 'png' ? 'image/png' : 'image/jpeg' };
    });
    setNewPhotos(prev => [...prev, ...picked]);
    onDirty?.();
  };

  return pickPhotos;
};

export const GallerySection = ({ existingImages, newPhotos, onPickPhotos, onRemoveExisting, onRemoveNew, complete }) => {
  const { t } = useTranslation();
  const total = existingImages.length + newPhotos.length;
  return (
    <Card title={t('itineraryForm.galleryTitle')} badge={complete}>
      <View style={s.gallery}>
        {existingImages.map(img => (
          <View key={img.id} style={s.photoWrapper}>
            <Image source={{ uri: img.photoUrl }} style={s.photo} resizeMode="cover" />
            <TouchableOpacity style={s.photoRemove} accessibilityRole="button" accessibilityLabel={t('common.delete')} onPress={() => onRemoveExisting(img.id)}>
              <Ionicons name="close" size={13} color="#fff" />
            </TouchableOpacity>
          </View>
        ))}
        {newPhotos.map(photo => (
          <View key={photo.uri} style={s.photoWrapper}>
            <Image source={{ uri: photo.uri }} style={s.photo} resizeMode="cover" />
            <TouchableOpacity style={s.photoRemove} accessibilityRole="button" accessibilityLabel={t('common.delete')} onPress={() => onRemoveNew(photo.uri)}>
              <Ionicons name="close" size={13} color="#fff" />
            </TouchableOpacity>
          </View>
        ))}
        {total < MAX_GALLERY_IMAGES && (
          <TouchableOpacity style={s.photoAdd} onPress={onPickPhotos}>
            <Ionicons name="add" size={22} color="#9ca3af" />
            <Text style={s.photoAddText}>{t('itineraryForm.addMorePhotos')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </Card>
  );
};

// ─── PlaceCard ───────────────────────────────────────────────────────────────
export const PlaceCard = ({
  place, onUpdate, onRemove,
  days = [], currentDay, onMoveToDay,
  onMoveUp, onMoveDown, isFirst, isLast,
}) => {
  const { t } = useTranslation();
  const [showDesc, setShowDesc] = useState(!!place.description);
  const otherDays = days.filter(d => d !== currentDay);
  return (
    <View style={s.placeCard}>
      {/* Header: reorder + name + delete */}
      <View style={s.placeCardHeader}>
        <View style={s.placeOrderBtns}>
          <TouchableOpacity
            style={[s.orderBtn, isFirst && s.orderBtnDisabled]}
            onPress={onMoveUp} disabled={isFirst}
          >
            <Text style={s.orderBtnText}>↑</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.orderBtn, isLast && s.orderBtnDisabled]}
            onPress={onMoveDown} disabled={isLast}
          >
            <Text style={s.orderBtnText}>↓</Text>
          </TouchableOpacity>
        </View>
        <TextInput
          style={s.placeNameInput}
          value={place.name}
          onChangeText={v => onUpdate('name', v)}
          placeholder={t('itineraryForm.placeName')}
          placeholderTextColor="#6b7280"
        />
        <TouchableOpacity onPress={onRemove} style={s.placeRemoveBtn}>
          <Text style={s.placeRemoveText}>✕</Text>
        </TouchableOpacity>
      </View>

      {/* Step type selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.placeCatRow} contentContainerStyle={s.placeCatContent}>
        {placeCategoriesToPick(place.category).map(cat => {
          const cfg = getStepConfig(cat.value);
          const selected = place.category === cat.value;
          return (
            <TouchableOpacity
              key={cat.value}
              style={[s.typeChip, selected && { backgroundColor: cfg.color, borderColor: cfg.color }]}
              onPress={() => onUpdate('category', cat.value)}
            >
              <Ionicons name={cfg.icon} size={13} color={selected ? '#fff' : cfg.color} />
              <Text style={[s.typeChipLabel, selected && s.typeChipLabelSelected]}>{t(`placeCategories.${cat.value}`)}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Description */}
      {showDesc ? (
        <TextInput
          style={[s.input, s.placeDescInput]}
          value={place.description}
          onChangeText={v => onUpdate('description', v)}
          placeholder={t(stepNameHintKey(place.category) ?? 'itineraryForm.descriptionOptional')}
          placeholderTextColor="#6b7280"
          multiline maxLength={500}
        />
      ) : (
        <TouchableOpacity onPress={() => setShowDesc(true)}>
          <Text style={s.addDescLink}>{t('itineraryForm.addDescription')}</Text>
        </TouchableOpacity>
      )}

      {/* Move to another day */}
      {otherDays.length > 0 && (
        <View style={s.moveDayRow}>
          <Text style={s.moveDayLabel}>{t('itineraryForm.moveTo')}</Text>
          {otherDays.map(d => (
            <TouchableOpacity
              key={d}
              style={s.moveDayBtn}
              onPress={() => onMoveToDay?.(d)}
            >
              <Text style={s.moveDayBtnText}>{t('itineraryForm.moveToDay', { day: d })}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

// ─── CategorySection ─────────────────────────────────────────────────────────
export const CategorySection = ({ value, onChange, complete }) => {
  const { t } = useTranslation();
  return (
    <Card title={t('itineraryForm.tripCategory')} badge={complete}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {itineraryCategories.map(cat => (
          <TouchableOpacity
            key={cat.value}
            style={[s.chip, value === cat.value && s.chipSelected]}
            onPress={() => onChange(value === cat.value ? NO_TRIP_CATEGORY : cat.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: value === cat.value }}
          >
            <Text style={s.chipEmoji}>{CATEGORY_EMOJI[cat.value] || '📍'}</Text>
            <Text style={[s.chipLabel, value === cat.value && s.chipLabelSelected]}>{t(`tripCategories.${cat.value}`)}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </Card>
  );
};

// ─── DatesSection ────────────────────────────────────────────────────────────
export const DatesSection = ({ startDate, endDate, onStartChange, onEndChange, errors, complete }) => {
  const { t } = useTranslation();
  const tripDays = (() => {
    if (!startDate || !endDate) return 1;
    return Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1);
  })();

  const applyPreset = (numDays) => {
    const start = startDate || localCalendarDay();
    if (!startDate) onStartChange(start);
    onEndChange(tripEndDate(start, numDays));
  };

  return (
    <Card title={t('itineraryForm.dates')} badge={complete}>
      <View style={s.presetsRow}>
        {TRIP_QUICK_DURATIONS.map(({ key, days }) => (
          <TouchableOpacity key={key} style={s.presetChip} onPress={() => applyPreset(days)} accessibilityRole="button">
            <Text style={s.presetChipText}>{t(`itineraryForm.${key}`)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={s.row}>
        <Field label={t('itineraryForm.startDate')} error={errors?.startDate} style={{ flex: 1 }}>
          <DateField
            style={[s.input, errors?.startDate && s.inputError]}
            value={startDate}
            onChange={onStartChange}
            accessibilityLabel={t('itineraryForm.startDate')}
          />
        </Field>
        <View style={{ width: 12 }} />
        <Field label={t('itineraryForm.endDate')} error={errors?.endDate} style={{ flex: 1 }}>
          <DateField
            style={[s.input, errors?.endDate && s.inputError]}
            value={endDate}
            onChange={onEndChange}
            accessibilityLabel={t('itineraryForm.endDate')}
          />
        </Field>
      </View>
      <View style={s.durationBadge}>
        <Text style={s.durationText}>{`${tripDays} ${tripDays === 1 ? t('itinerary.day') : t('itinerary.days')}`}</Text>
      </View>
    </Card>
  );
};

// ─── BudgetSection ───────────────────────────────────────────────────────────
export const BudgetSection = ({ budget, setBudget, currency, setCurrency, travellers, tripDays, errors, complete }) => {
  const { t, i18n } = useTranslation();
  const [showPicker, setShowPicker] = useState(false);
  const symbol = getCurrencySymbol(currency);
  const perPerson = (() => {
    const b = parseDecimalInput(budget);
    if (!b || travellers <= 1) return null;
    return formatBudgetAmount(b / travellers, currency, i18n.language);
  })();

  return (
    <Card title={t('itineraryForm.budget')} badge={complete}>
      <Text style={s.presetsHint}>{t('itineraryForm.budgetPresetsHint')}</Text>
      <View style={s.presetsRow}>
        {TRIP_BUDGET_PRESETS.map(({ key, dailyRate }) => (
          <TouchableOpacity
            key={key}
            style={s.presetChip}
            onPress={() => { setBudget(String(dailyRate * (tripDays || 1))); if (!currency) setCurrency('EUR'); }}
            accessibilityRole="button"
          >
            <Text style={s.presetChipText}>{t(`itineraryForm.${key}`)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={s.row}>
        <Field label={t('itineraryForm.amount')} error={errors?.budget} style={{ flex: 1 }}>
          <TextInput
            style={[s.input, errors?.budget && s.inputError]}
            value={budget}
            onChangeText={setBudget}
            placeholder="0"
            placeholderTextColor="#6b7280"
            keyboardType="decimal-pad"
          />
        </Field>
        <View style={{ width: 12 }} />
        <Field label={t('itineraryForm.currency')} style={{ flex: 1 }}>
          <TouchableOpacity style={[s.input, s.currencyBtn]} onPress={() => setShowPicker(true)}>
            <Text style={s.currencyBtnText}>{currency || t('itineraryForm.currencySelect')} {symbol ? `(${symbol})` : ''}</Text>
            <Text style={s.currencyChevron}>▾</Text>
          </TouchableOpacity>
        </Field>
      </View>
      {perPerson && <Text style={s.perPerson}>{t('itineraryForm.perPerson', { amount: perPerson })}</Text>}

      <Modal visible={showPicker} animationType="slide" transparent onRequestClose={() => setShowPicker(false)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <View style={s.modalHandle} />
            <Text style={s.modalTitle}>{t('itineraryForm.selectCurrency')}</Text>
            <FlatList
              data={currencyOptions}
              keyExtractor={i => i.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[s.currencyItem, currency === item.value && s.currencyItemSelected]}
                  onPress={() => { setCurrency(item.value); setShowPicker(false); }}
                >
                  <Text style={[s.currencyItemText, currency === item.value && s.currencyItemTextSelected]}>
                    {item.label}
                  </Text>
                  {currency === item.value && <Text style={s.currencyCheck}>✓</Text>}
                </TouchableOpacity>
              )}
              style={{ maxHeight: 380 }}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </Modal>
    </Card>
  );
};

// ─── TravellersSection ───────────────────────────────────────────────────────
export const TravellersSection = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
    <Card title={t('itineraryForm.travellers')}>
      <View style={s.stepperRow}>
        <TouchableOpacity
          style={[s.stepperBtn, value <= 1 && s.stepperBtnDisabled]}
          onPress={() => onChange(Math.max(1, value - 1))}
          disabled={value <= 1}
        >
          <Text style={s.stepperBtnText}>−</Text>
        </TouchableOpacity>
        <Text style={s.stepperValue}>{value}</Text>
        <TouchableOpacity
          style={[s.stepperBtn, value >= 20 && s.stepperBtnDisabled]}
          onPress={() => onChange(Math.min(20, value + 1))}
          disabled={value >= 20}
        >
          <Text style={s.stepperBtnText}>+</Text>
        </TouchableOpacity>
        <Text style={s.stepperLabel}>{value === 1 ? t('itineraryForm.travellingSolo') : t('itineraryForm.groupOf', { count: value })}</Text>
      </View>
    </Card>
  );
};

// ─── VisibilitySection ───────────────────────────────────────────────────────
export const VisibilitySection = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
    <Card title={t('itineraryForm.visibility')}>
      <View style={s.visibilityRow}>
        {[
          { val: true,  icon: '🌍', labelKey: 'itineraryForm.visibilityPublic',  descKey: 'itineraryForm.visibilityPublicDesc' },
          { val: false, icon: '🔒', labelKey: 'itineraryForm.visibilityPrivate', descKey: 'itineraryForm.visibilityPrivateDesc' },
        ].map(opt => (
          <TouchableOpacity
            key={String(opt.val)}
            style={[s.visibilityOption, value === opt.val && s.visibilitySelected]}
            onPress={() => onChange(opt.val)}
          >
            <Text style={s.visibilityIcon}>{opt.icon}</Text>
            <Text style={s.visibilityLabel}>{t(opt.labelKey)}</Text>
            <Text style={s.visibilityDesc}>{t(opt.descKey)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </Card>
  );
};

// ─── VehicleTypeSection ──────────────────────────────────────────────────────
// What the trip was done in, from "Mi furgo" on a new trip; tapping the chosen one again clears it.
// With onSaveToProfile, a person whose "Mi furgo" has no kind yet can save the chosen one there.
export const VehicleTypeSection = ({ value, onChange, fromProfile = false, onSaveToProfile }) => {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  // The kind saved, so "saved" is said only while that one is still the trip's.
  const [savedType, setSavedType] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const saveToProfile = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await onSaveToProfile(value);
      setSavedType(value);
    } catch (err) {
      setSaveError(isNetworkError(err) ? 'vehicle.needsConnection' : 'vehicle.saveError');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card title={t('itineraryForm.vehicleType')}>
      <Text style={s.presetsHint}>{t(fromProfile ? 'itineraryForm.vehicleTypeFromProfile' : 'itineraryForm.vehicleTypeHint')}</Text>
      <View style={s.presetsRow}>
        {VEHICLE_TYPES.map(type => (
          <TouchableOpacity
            key={type}
            style={[s.chip, s.chipInWrappedRow, value === type && s.chipSelected]}
            onPress={() => onChange(value === type ? null : type)}
            accessibilityRole="button"
            accessibilityState={{ selected: value === type }}
          >
            <Text style={s.chipEmoji}>{VEHICLE_TYPE_EMOJI[type]}</Text>
            <Text style={[s.chipLabel, value === type && s.chipLabelSelected]}>{t(`vehicle.types.${type}`)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {onSaveToProfile && value && (
        <View style={s.saveToProfile}>
          <Text style={s.presetsHint}>{t('itineraryForm.saveVehicleToProfileHint')}</Text>
          <TouchableOpacity onPress={saveToProfile} disabled={saving} accessibilityRole="button" accessibilityState={{ disabled: saving }}>
            <Text style={s.inlineLink}>{t('itineraryForm.saveVehicleToProfile')}</Text>
          </TouchableOpacity>
        </View>
      )}
      {savedType && savedType === value && <Text style={s.presetsHint}>{t('itineraryForm.vehicleSavedToProfile')}</Text>}
      {saveError && <Text style={s.fieldError}>{t(saveError)}</Text>}
    </Card>
  );
};

// ─── PlacesSection ───────────────────────────────────────────────────────────
export const PlacesSection = ({
  places, days, setPlaces, setDays, isPublic, complete,
  // AI + sync props (optional, only on Create)
  tripDays, destination, category, travellers, budget, currency,
}) => {
  const { t, i18n } = useTranslation();
  const [generating, setGenerating] = useState(false);
  const [pace, setPace] = useState(DEFAULT_AI_PACE);
  const [foldedDays, setFoldedDays] = useState(() => new Set());
  // From 0, so places already there when the section appears (the edit
  // screen shows it once the trip has loaded) count as arriving at once too.
  const previousPlaceCount = useRef(0);
  const foldOnceDaysArrive = useRef(false);

  // Places and days can arrive in separate renders: the folding waits until
  // both are there.
  useEffect(() => {
    if (previousPlaceCount.current === 0 && places.length > 0) foldOnceDaysArrive.current = true;
    previousPlaceCount.current = places.length;
    if (!foldOnceDaysArrive.current) return;
    if (!places.every(place => days.includes(place.dayNumber))) return;
    foldOnceDaysArrive.current = false;
    setFoldedDays(new Set(daysToFold(days, places.length)));
  }, [places, days]);

  const toggleDay = (day) => setFoldedDays(prev => {
    const next = new Set(prev);
    if (next.has(day)) next.delete(day); else next.add(day);
    return next;
  });

  const daysWithPlaces = days.filter(day => places.some(p => p.dayNumber === day));
  const allFolded = daysWithPlaces.length > 0 && daysWithPlaces.every(day => foldedDays.has(day));
  const toggleAllDays = () => setFoldedDays(allFolded ? new Set() : new Set(daysWithPlaces));

  const addPlace = (dayNumber) =>
    setPlaces(prev => [...prev, {
      _key: Date.now().toString(), id: undefined,
      name: '', label: '', description: '', category: 'other',
      dayNumber, lat: 0, lon: 0,
    }]);

  const updatePlace = (key, field, value) =>
    setPlaces(prev => prev.map(p => p._key === key ? { ...p, [field]: value } : p));

  const removePlace = (key) =>
    setPlaces(prev => prev.filter(p => p._key !== key));

  const moveUp = (key, dayPlaces) => {
    const idx = dayPlaces.findIndex(p => p._key === key);
    if (idx <= 0) return;
    setPlaces(prev => {
      const arr = [...prev];
      const gi = arr.findIndex(p => p._key === dayPlaces[idx]._key);
      const prevGi = arr.findIndex(p => p._key === dayPlaces[idx - 1]._key);
      [arr[gi], arr[prevGi]] = [arr[prevGi], arr[gi]];
      return arr;
    });
  };

  const moveDown = (key, dayPlaces) => {
    const idx = dayPlaces.findIndex(p => p._key === key);
    if (idx >= dayPlaces.length - 1) return;
    setPlaces(prev => {
      const arr = [...prev];
      const gi = arr.findIndex(p => p._key === dayPlaces[idx]._key);
      const nextGi = arr.findIndex(p => p._key === dayPlaces[idx + 1]._key);
      [arr[gi], arr[nextGi]] = [arr[nextGi], arr[gi]];
      return arr;
    });
  };

  const moveToDay = (key, newDay) =>
    setPlaces(prev => prev.map(p => p._key === key ? { ...p, dayNumber: newDay } : p));

  const addDay = () => {
    const max = days.length > 0 ? Math.max(...days) : 0;
    setDays(prev => [...prev, max + 1]);
  };

  const syncDays = () => {
    const newDays = Array.from({ length: tripDays }, (_, i) => i + 1);
    setDays(newDays);
  };

  const removeDay = (day) => {
    const count = places.filter(p => p.dayNumber === day).length;
    Alert.alert(
      t('itineraryForm.removeDayTitle'),
      count > 0
        ? t('itineraryForm.removeDayWithPlaces', { day, count })
        : t('itineraryForm.removeDayEmpty', { day }),
      [
        { text: t('itineraryForm.removeDayCancel'), style: 'cancel' },
        {
          text: t('itineraryForm.removeDayConfirm'), style: 'destructive',
          onPress: () => {
            setPlaces(prev => prev
              .filter(p => p.dayNumber !== day)
              .map(p => ({ ...p, dayNumber: p.dayNumber > day ? p.dayNumber - 1 : p.dayNumber }))
            );
            const shiftDays = dayNumbers => [...dayNumbers].filter(d => d !== day).map(d => d > day ? d - 1 : d);
            setDays(shiftDays);
            setFoldedDays(prev => new Set(shiftDays(prev)));
          },
        },
      ]
    );
  };

  const handleGenerateAI = () => {
    if (!destination?.name && !destination) return;
    if (places.length > 0) {
      Alert.alert(
        t('itineraryForm.confirmRegenerateTitle'),
        t('itineraryForm.confirmRegenerateDesc'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('itineraryForm.generateWithAI'), style: 'destructive', onPress: runGenerateAI },
        ]
      );
      return;
    }
    runGenerateAI();
  };

  const runGenerateAI = async () => {
    const destName = destination?.name ?? destination;
    setGenerating(true);
    try {
      const data = await generateSmartItinerary({
        destination: destName,
        days: tripDays || days.length || 1,
        category,
        numberOfTravellers: travellers,
        budget,
        currency,
        pace,
        language: i18n.language,
      });
      const generated = (data.places ?? []).map((p, i) => ({
        _key: `ai-${i}-${Date.now()}`,
        id: undefined,
        name: p.title ?? '',
        label: p.label ?? p.title ?? '',
        description: p.description ?? '',
        category: p.category ?? 'other',
        dayNumber: p.dayNumber ?? 1,
        lat: parseFloat(p.latitude ?? p.lat ?? 0),
        lon: parseFloat(p.longitude ?? p.lng ?? 0),
      }));
      trackEvent(ANALYTICS_EVENTS.AI_ITINERARY_GENERATED, { kind: TRIP_KINDS.ITINERARY, pace, days: tripDays || days.length || 1 });
      setPlaces(generated);
      const uniqueDays = [...new Set(generated.map(p => p.dayNumber))].sort((a, b) => a - b);
      setDays(uniqueDays.length > 0 ? uniqueDays : [1]);
      setFoldedDays(new Set(daysToFold(uniqueDays, generated.length)));
    } catch (error) {
      if (isPremiumRequiredError(error)) {
        Alert.alert(t('premium.requiredTitle'), t('premium.requiredDesc'));
      } else {
        Alert.alert(
          t('errors.somethingWrong'),
          error.message === GENERATE_TIMEOUT_MESSAGE ? t('itineraryForm.generateTimeout') : (userFacingError(t, error, t('itineraryForm.errorGenerate')))
        );
      }
    } finally {
      setGenerating(false);
    }
  };

  const canGenerate = !!(destination?.name ?? destination);
  const showSyncHint = tripDays && tripDays > days.length;

  return (
    <Card title={t('itineraryForm.placesCount', { count: places.length })} badge={complete}>
      {/* Pace selector */}
      <View style={s.paceRow}>
        {aiPaceOptions.map(({ value, labelKey, descKey }) => (
          <TouchableOpacity
            key={value}
            style={[s.paceChip, pace === value && s.paceChipOn]}
            onPress={() => setPace(value)}
          >
            <Text style={[s.paceChipText, pace === value && s.paceChipTextOn]}>
              {t(`itineraryForm.${labelKey}`)}
            </Text>
            <Text style={[s.paceChipDesc, pace === value && s.paceChipTextOn]}>
              {t(`itineraryForm.${descKey}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* AI generation button */}
      <View style={s.aiRow}>
        <TouchableOpacity
          style={[s.aiBtn, (!canGenerate || generating) && s.aiBtnDisabled]}
          onPress={handleGenerateAI}
          disabled={!canGenerate || generating}
        >
          {generating
            ? <ActivityIndicator size="small" color="#fff" />
            : <Text style={s.aiBtnText}>{t('itineraryForm.generateWithAI')}</Text>
          }
        </TouchableOpacity>
        {!canGenerate && (
          <Text style={s.aiHint}>{t('itineraryForm.setDestinationFirst')}</Text>
        )}
      </View>
      {canGenerate && !generating && places.length === 0 && (
        <Text style={s.aiHint}>{t('itineraryForm.generateWithAIHint')}</Text>
      )}

      {/* Days/dates sync nudge */}
      {showSyncHint && (
        <View style={s.syncHint}>
          <Text style={s.syncHintText}>
            {t('itineraryForm.tripIsDays', { tripDays, configuredDays: days.length })}
          </Text>
          <TouchableOpacity style={s.syncBtn} onPress={syncDays}>
            <Text style={s.syncBtnText}>{t('itineraryForm.setToDays', { count: tripDays })}</Text>
          </TouchableOpacity>
        </View>
      )}

      {daysWithPlaces.length > 1 && (
        <TouchableOpacity style={s.foldAllBtn} onPress={toggleAllDays}>
          <Text style={s.foldAllText}>{allFolded ? t('itineraryForm.unfoldAllDays') : t('itineraryForm.foldAllDays')}</Text>
        </TouchableOpacity>
      )}

      {days.map(day => {
        const dayPlaces = places.filter(p => p.dayNumber === day);
        const isFolded = foldedDays.has(day) && dayPlaces.length > 0;
        const preview = isFolded && dayPlacesPreview(dayPlaces.map(p => p.name));
        return (
          <View key={day} style={s.daySection}>
            <View style={s.dayHeader}>
              <TouchableOpacity
                style={s.dayToggle}
                onPress={() => toggleDay(day)}
                disabled={dayPlaces.length === 0}
                accessibilityRole="button"
                accessibilityState={dayPlaces.length > 0 ? { expanded: !isFolded } : undefined}
              >
                {dayPlaces.length > 0 && (
                  <Ionicons name={isFolded ? 'chevron-forward' : 'chevron-down'} size={16} color="#6b7280" />
                )}
                <Text style={s.dayTitle}>{t('itineraryForm.dayTitle', { day })}</Text>
                <Text style={s.dayCount}>{t('itineraryForm.placesInDay', { count: dayPlaces.length })}</Text>
              </TouchableOpacity>
              {days.length > 1 && (
                <TouchableOpacity onPress={() => removeDay(day)} style={s.removeDayBtn}>
                  <Text style={s.removeDayText}>{t('itineraryForm.removeDay')}</Text>
                </TouchableOpacity>
              )}
            </View>
            {isPublic && dayPlaces.length === 0 && (
              <Text style={s.dayWarning}>{t('itineraryForm.addPlaceWarning')}</Text>
            )}
            {isFolded ? (
              <TouchableOpacity onPress={() => toggleDay(day)}>
                <Text style={s.dayPreview} numberOfLines={1}>
                  {[preview.names.join(' · '), preview.moreCount > 0 && t('itineraryForm.dayMorePlaces', { count: preview.moreCount })]
                    .filter(Boolean).join(' ')}
                </Text>
              </TouchableOpacity>
            ) : (
              <>
                {dayPlaces.map((place, idx) => (
                  <PlaceCard
                    key={place._key}
                    place={place}
                    days={days}
                    currentDay={day}
                    onMoveToDay={newDay => moveToDay(place._key, newDay)}
                    onMoveUp={() => moveUp(place._key, dayPlaces)}
                    onMoveDown={() => moveDown(place._key, dayPlaces)}
                    isFirst={idx === 0}
                    isLast={idx === dayPlaces.length - 1}
                    onUpdate={(field, val) => updatePlace(place._key, field, val)}
                    onRemove={() => removePlace(place._key)}
                  />
                ))}
                <TouchableOpacity style={s.addPlaceBtn} onPress={() => addPlace(day)}>
                  <Text style={s.addPlaceBtnText}>{t('itineraryForm.addPlaceToDay', { day })}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        );
      })}
      {places.length > 0 && (
        <TouchableOpacity style={s.addDayBtn} onPress={addDay}>
          <Text style={s.addDayBtnText}>{t('itineraryForm.addDay', { day: Math.max(...days) + 1 })}</Text>
        </TouchableOpacity>
      )}
    </Card>
  );
};

// ─── Shared styles ───────────────────────────────────────────────────────────
export const s = StyleSheet.create({
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16,
    ...shadow(2, 0.06, 8, 2),
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 8 },
  cardTitle: { fontSize: 13, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, flex: 1 },
  cardBadge: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#16a34a', alignItems: 'center', justifyContent: 'center' },
  cardBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  field: {},
  fieldLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151' },
  fieldHint: { fontSize: 11, color: '#6b7280' },
  fieldHintWarn: { color: '#f59e0b' },
  fieldError: { fontSize: 12, color: '#dc2626', marginTop: 4 },

  input: {
    borderWidth: 1.5, borderColor: '#dde3ec', borderRadius: 10,
    backgroundColor: '#f7f9fc', paddingVertical: 11, paddingHorizontal: 13,
    fontSize: 15, color: '#111827',
  },
  inputError: { borderColor: '#dc2626' },
  textarea: { minHeight: 80, textAlignVertical: 'top' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },

  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingVertical: 7, paddingHorizontal: 12, marginRight: 8,
    borderRadius: 999, borderWidth: 1.5, borderColor: '#e5e7eb', backgroundColor: '#f9fafb',
  },
  chipSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.bgLight },
  chipEmoji: { fontSize: 14 },
  chipLabel: { fontSize: 13, color: '#6b7280', fontWeight: '500' },
  chipLabelSelected: { color: COLORS.primary, fontWeight: '600' },

  presetsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  presetsHint: { fontSize: 12, color: '#6b7280', marginBottom: 8 },
  saveToProfile: { marginTop: 8 },
  inlineLink: { color: COLORS.primary, fontWeight: '600', textDecorationLine: 'underline', paddingVertical: 6 },
  // The row's gap already spaces it; the chip's own margin is for the scrolling rows.
  chipInWrappedRow: { marginRight: 0 },
  presetChip: {
    paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999,
    backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e5e7eb',
  },
  presetChipText: { fontSize: 13, color: '#374151', fontWeight: '500' },

  durationBadge: {
    alignSelf: 'flex-start', marginTop: 8,
    backgroundColor: COLORS.bgLight, borderRadius: 999,
    paddingVertical: 3, paddingHorizontal: 12, borderWidth: 1, borderColor: COLORS.primary + '50',
  },
  durationText: { fontSize: 13, color: COLORS.primaryDark, fontWeight: '600' },

  currencyBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  currencyBtnText: { fontSize: 14, color: '#111827' },
  currencyChevron: { fontSize: 12, color: '#6b7280' },
  perPerson: { fontSize: 13, color: '#6b7280', marginTop: 6 },

  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepperBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb',
    alignItems: 'center', justifyContent: 'center',
  },
  stepperBtnDisabled: { opacity: 0.4 },
  stepperBtnText: { fontSize: 20, color: '#374151', lineHeight: 22 },
  stepperValue: { fontSize: 20, fontWeight: '700', color: '#111827', minWidth: 28, textAlign: 'center' },
  stepperLabel: { fontSize: 14, color: '#6b7280', flex: 1 },

  visibilityRow: { flexDirection: 'row', gap: 10 },
  visibilityOption: {
    flex: 1, borderRadius: 12, padding: 14, borderWidth: 1.5,
    borderColor: '#e5e7eb', alignItems: 'center', backgroundColor: '#f9fafb',
  },
  visibilitySelected: { borderColor: COLORS.primary, backgroundColor: COLORS.bgLight },
  visibilityIcon: { fontSize: 22, marginBottom: 4 },
  visibilityLabel: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 2 },
  visibilityDesc: { fontSize: 11, color: '#6b7280', textAlign: 'center' },

  daySection: { marginBottom: 16 },
  dayHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  dayToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  dayTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  dayCount: { fontSize: 13, color: '#6b7280' },
  dayPreview: { fontSize: 13, color: '#6b7280', paddingLeft: 22 },
  foldAllBtn: { alignSelf: 'flex-end', paddingVertical: 4, paddingHorizontal: 4, marginBottom: 8 },
  foldAllText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
  removeDayBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  removeDayText: { fontSize: 12, color: '#dc2626' },
  dayWarning: { fontSize: 12, color: '#f59e0b', marginBottom: 8 },

  placeCard: {
    backgroundColor: '#f8fafc', borderRadius: 10, padding: 12,
    marginBottom: 8, borderWidth: 1, borderColor: '#e5e7eb',
  },
  placeCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  placeNameInput: {
    flex: 1, fontSize: 14, color: '#111827', fontWeight: '500',
    borderBottomWidth: 1, borderBottomColor: '#e5e7eb', paddingBottom: 4,
  },
  placeRemoveBtn: { padding: 4 },
  placeRemoveText: { color: '#6b7280', fontSize: 14 },
  placeCatRow: { marginBottom: 10 },
  placeCatContent: { gap: 6, paddingVertical: 2 },
  placeCatChip: {
    width: 34, height: 34, borderRadius: 8, marginRight: 6,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb',
  },
  typeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingVertical: 6, paddingHorizontal: 11,
    borderRadius: 999, borderWidth: 1.5, borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  typeChipLabel: { fontSize: 12, color: '#6B7280', fontWeight: '500' },
  typeChipLabelSelected: { color: '#fff', fontWeight: '600' },
  // (kept for compatibility, replaced by typeChip below)
  placeCatChipSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.bgLight },
  placeCatEmoji: { fontSize: 16 },
  placeDescInput: { minHeight: 60, textAlignVertical: 'top', marginTop: 4 },
  // Place reorder + move-to-day
  placeOrderBtns: { flexDirection: 'column', gap: 2, marginRight: 6 },
  orderBtn: {
    width: 22, height: 22, borderRadius: 4,
    backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb',
    alignItems: 'center', justifyContent: 'center',
  },
  orderBtnDisabled: { opacity: 0.3 },
  orderBtnText: { fontSize: 11, color: '#374151', lineHeight: 13 },
  moveDayRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  moveDayLabel: { fontSize: 11, color: '#6b7280', fontWeight: '500' },
  moveDayBtn: {
    paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999,
    backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0',
  },
  moveDayBtnText: { fontSize: 11, color: '#374151', fontWeight: '500' },

  // AI generation
  aiRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  aiBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#7c3aed', borderRadius: 999,
    paddingVertical: 8, paddingHorizontal: 16,
    minWidth: 48, justifyContent: 'center',
  },
  aiBtnDisabled: { opacity: 0.45 },
  aiBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  aiHint: { fontSize: 12, color: '#6b7280', flex: 1 },
  paceRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  paceChip: {
    flex: 1, alignItems: 'center', borderRadius: 12, paddingVertical: 6, paddingHorizontal: 8,
    backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0',
  },
  paceChipOn: { backgroundColor: '#ede9fe', borderColor: '#7c3aed' },
  paceChipText: { fontSize: 12, color: '#6b7280', fontWeight: '500' },
  paceChipTextOn: { color: '#7c3aed', fontWeight: '700' },
  paceChipDesc: { fontSize: 10, color: '#6b7280', marginTop: 1 },

  // Days sync nudge
  syncHint: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#fffbeb', borderRadius: 8, padding: 10,
    marginBottom: 12, borderWidth: 1, borderColor: '#fde68a',
  },
  syncHintText: { fontSize: 12, color: '#92400e', flex: 1 },
  syncBtn: {
    paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999,
    backgroundColor: '#f59e0b',
  },
  syncBtnText: { fontSize: 12, color: '#fff', fontWeight: '600' },

  addDescLink: { fontSize: 13, color: COLORS.primary, marginTop: 4 },
  addPlaceBtn: {
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: COLORS.primary + '60',
    borderRadius: 8, paddingVertical: 8, alignItems: 'center', backgroundColor: COLORS.bgLight,
  },
  addPlaceBtnText: { color: COLORS.primary, fontSize: 13, fontWeight: '500' },
  addDayBtn: {
    borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: 10,
    paddingVertical: 11, alignItems: 'center', backgroundColor: COLORS.bgLight, marginTop: 4,
  },
  addDayBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, ...shadow(-8, 0.15, 24, 20),
  },
  modalHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 12 },
  currencyItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  currencyItemSelected: { backgroundColor: COLORS.bgLight },
  currencyItemText: { fontSize: 14, color: '#374151' },
  currencyItemTextSelected: { color: COLORS.primary, fontWeight: '600' },
  currencyCheck: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },

  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoWrapper: { width: 76, height: 76, borderRadius: 10, overflow: 'visible' },
  photo: { width: 76, height: 76, borderRadius: 10, backgroundColor: '#f3f4f6' },
  photoRemove: {
    position: 'absolute', top: -6, right: -6,
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center',
  },
  photoAdd: {
    width: 76, height: 76, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#dde3ec', borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#f7f9fc',
  },
  photoAddText: { fontSize: 11, color: '#6b7280', marginTop: 2, textAlign: 'center' },
});
