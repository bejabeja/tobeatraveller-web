import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, FlatList, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import {
  aiPaceOptions, currencyOptions, getCurrencySymbol, isNetworkError, NO_TRIP_CATEGORY, placeCategoriesToPick, formatBudgetAmount,
  TRIP_BUDGET_PRESETS, TRIP_QUICK_DURATIONS, itineraryCategories, VEHICLE_TYPES,
  localCalendarDay, stepNameHintKey, tripEndDate, parseDecimalInput,
} from '@tobeatraveller/shared';
import DateField from '../../components/DateField';
import AppButton from '../../components/AppButton';
import VehicleTypeIcon from '../../components/VehicleTypeIcon';
import { COLORS, FIELD_BOX, RADIUS, shadow, TEXT, THEME, TOUCH_SIZE } from '../../utils/styles';
import { getStepConfig } from '../../utils/stepConfig';
import { TRIP_CATEGORY_ICONS } from '../../utils/tripCategoryIcons';

// ─── Card ────────────────────────────────────────────────────────────────────
export const Card = ({ title, badge, children }) => (
  <View style={s.card}>
    <View style={s.cardTitleRow}>
      <Text style={s.cardTitle} accessibilityRole="header">{title}</Text>
      {badge && <Ionicons name="checkmark" size={20} color={COLORS.accent} />}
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
const PHOTO_REMOVE_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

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
            <TouchableOpacity style={s.photoRemove} hitSlop={PHOTO_REMOVE_HIT_SLOP} accessibilityRole="button" accessibilityLabel={t('common.delete')} onPress={() => onRemoveExisting(img.id)}>
              <Ionicons name="close" size={13} color="#fff" />
            </TouchableOpacity>
          </View>
        ))}
        {newPhotos.map(photo => (
          <View key={photo.uri} style={s.photoWrapper}>
            <Image source={{ uri: photo.uri }} style={s.photo} resizeMode="cover" />
            <TouchableOpacity style={s.photoRemove} hitSlop={PHOTO_REMOVE_HIT_SLOP} accessibilityRole="button" accessibilityLabel={t('common.delete')} onPress={() => onRemoveNew(photo.uri)}>
              <Ionicons name="close" size={13} color="#fff" />
            </TouchableOpacity>
          </View>
        ))}
        {total < MAX_GALLERY_IMAGES && (
          <TouchableOpacity style={s.photoAdd} onPress={onPickPhotos}>
            <Ionicons name="add" size={22} color={THEME.paragraph} />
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
      <View style={s.placeCardHeader}>
        <TextInput
          style={[s.input, s.placeNameInput]}
          value={place.name}
          onChangeText={v => onUpdate('name', v)}
          placeholder={t('itineraryForm.placeName')}
          placeholderTextColor={THEME.secondary}
        />
        <TouchableOpacity onPress={onRemove} style={s.iconBtn} accessibilityRole="button" accessibilityLabel={t('itineraryForm.deletePlace')}>
          <Ionicons name="trash-outline" size={20} color={THEME.secondary} />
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
              style={[s.chip, selected && s.chipSelected]}
              onPress={() => onUpdate('category', cat.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Ionicons name={cfg.icon} size={16} color={selected ? '#fff' : THEME.paragraph} />
              <Text style={[s.chipLabel, selected && s.chipLabelSelected]}>{t(`placeCategories.${cat.value}`)}</Text>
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
          placeholderTextColor={THEME.secondary}
          multiline maxLength={500}
        />
      ) : (
        <AppButton kind="link" label={t('itineraryForm.addDescription')} onPress={() => setShowDesc(true)} />
      )}

      <View style={s.moveRow}>
        <TouchableOpacity
          style={[s.iconBtn, isFirst && s.stepperBtnDisabled]}
          onPress={onMoveUp} disabled={isFirst}
          accessibilityRole="button" accessibilityLabel={t('itineraryForm.movePlaceUp')}
        >
          <Ionicons name="arrow-up" size={20} color={THEME.paragraph} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.iconBtn, isLast && s.stepperBtnDisabled]}
          onPress={onMoveDown} disabled={isLast}
          accessibilityRole="button" accessibilityLabel={t('itineraryForm.movePlaceDown')}
        >
          <Ionicons name="arrow-down" size={20} color={THEME.paragraph} />
        </TouchableOpacity>
        {otherDays.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.moveDays}>
            <Text style={s.moveDayLabel}>{t('itineraryForm.moveTo')}</Text>
            {otherDays.map(d => (
              <TouchableOpacity key={d} style={s.chip} onPress={() => onMoveToDay?.(d)} accessibilityRole="button">
                <Text style={s.chipLabel}>{t('itineraryForm.moveToDay', { day: d })}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );
};

// ─── CategorySection ─────────────────────────────────────────────────────────
export const CategorySection = ({ value, onChange, complete }) => {
  const { t } = useTranslation();
  return (
    <Card title={t('itineraryForm.tripCategory')} badge={complete}>
      <View style={s.chipsRow}>
        {itineraryCategories.map(cat => (
          <TouchableOpacity
            key={cat.value}
            style={[s.chip, value === cat.value && s.chipSelected]}
            onPress={() => onChange(value === cat.value ? NO_TRIP_CATEGORY : cat.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: value === cat.value }}
          >
            <Ionicons name={TRIP_CATEGORY_ICONS[cat.value]} size={16} color={value === cat.value ? '#fff' : THEME.paragraph} />
            <Text style={[s.chipLabel, value === cat.value && s.chipLabelSelected]}>{t(`tripCategories.${cat.value}`)}</Text>
          </TouchableOpacity>
        ))}
      </View>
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
      <View style={s.chipsRow}>
        {TRIP_QUICK_DURATIONS.map(({ key, days }) => (
          <TouchableOpacity key={key} style={s.chip} onPress={() => applyPreset(days)} accessibilityRole="button">
            <Text style={s.chipLabel}>{t(`itineraryForm.${key}`)}</Text>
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
      <Text style={s.hint}>{t('itineraryForm.budgetPresetsHint')}</Text>
      <View style={s.chipsRow}>
        {TRIP_BUDGET_PRESETS.map(({ key, dailyRate }) => (
          <TouchableOpacity
            key={key}
            style={s.chip}
            onPress={() => { setBudget(String(dailyRate * (tripDays || 1))); if (!currency) setCurrency('EUR'); }}
            accessibilityRole="button"
          >
            <Text style={s.chipLabel}>{t(`itineraryForm.${key}`)}</Text>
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
            placeholderTextColor={THEME.secondary}
            keyboardType="decimal-pad"
          />
        </Field>
        <View style={{ width: 12 }} />
        <Field label={t('itineraryForm.currency')} style={{ flex: 1 }}>
          <TouchableOpacity style={[s.input, s.currencyBtn]} onPress={() => setShowPicker(true)}>
            <Text style={s.currencyBtnText}>{currency || t('itineraryForm.currencySelect')} {symbol ? `(${symbol})` : ''}</Text>
            <Ionicons name="chevron-down" size={16} color={THEME.secondary} />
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
                  style={s.currencyItem}
                  onPress={() => { setCurrency(item.value); setShowPicker(false); }}
                >
                  <Text style={[s.currencyItemText, currency === item.value && s.currencyItemTextSelected]}>
                    {item.label}
                  </Text>
                  {currency === item.value && <Ionicons name="checkmark" size={18} color={COLORS.accent} />}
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

// ─── Stepper ─────────────────────────────────────────────────────────────────
export const Stepper = ({ value, max, onChange }) => {
  const { t } = useTranslation();
  return (
    <View style={s.stepperBox}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t('common.decrease')}
        style={[s.stepperBtn, value <= 1 && s.stepperBtnDisabled]}
        onPress={() => onChange(value - 1)}
        disabled={value <= 1}
      >
        <Ionicons name="remove" size={20} color={THEME.text} />
      </TouchableOpacity>
      <Text style={s.stepperValue}>{value}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t('common.increase')}
        style={[s.stepperBtn, value >= max && s.stepperBtnDisabled]}
        onPress={() => onChange(value + 1)}
        disabled={value >= max}
      >
        <Ionicons name="add" size={20} color={THEME.text} />
      </TouchableOpacity>
    </View>
  );
};

// ─── PacePicker ──────────────────────────────────────────────────────────────
export const PacePicker = ({ value, onChange }) => {
  const { t } = useTranslation();
  const chosen = aiPaceOptions.find((option) => option.value === value);
  return (
    <>
      <View style={s.paceRow}>
        {aiPaceOptions.map((option) => (
          <TouchableOpacity
            key={option.value}
            style={[s.paceOption, value === option.value && s.paceOptionOn]}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: value === option.value }}
          >
            <Text style={[s.paceText, value === option.value && s.paceTextOn]}>{t(`itineraryForm.${option.labelKey}`)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {chosen && <Text style={s.hint}>{t(`itineraryForm.${chosen.descKey}`)}</Text>}
    </>
  );
};

// ─── TravellersSection ───────────────────────────────────────────────────────
export const TravellersSection = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
    <Card title={t('itineraryForm.travellers')}>
      <View style={s.stepperRow}>
        <View style={s.travellersStepper}><Stepper value={value} max={20} onChange={onChange} /></View>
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
          { val: true,  icon: 'earth-outline', labelKey: 'itineraryForm.visibilityPublic',  descKey: 'itineraryForm.visibilityPublicDesc' },
          { val: false, icon: 'lock-closed-outline', labelKey: 'itineraryForm.visibilityPrivate', descKey: 'itineraryForm.visibilityPrivateDesc' },
        ].map(opt => (
          <TouchableOpacity
            key={String(opt.val)}
            style={[s.visibilityOption, value === opt.val && s.visibilitySelected]}
            onPress={() => onChange(opt.val)}
            accessibilityRole="button"
            accessibilityState={{ selected: value === opt.val }}
          >
            <Ionicons name={opt.icon} size={20} color={value === opt.val ? '#fff' : THEME.paragraph} />
            <Text style={[s.visibilityLabel, value === opt.val && s.visibilityTextSelected]}>{t(opt.labelKey)}</Text>
            <Text style={[s.visibilityDesc, value === opt.val && s.visibilityTextSelected]}>{t(opt.descKey)}</Text>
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
      <Text style={s.hint}>{t(fromProfile ? 'itineraryForm.vehicleTypeFromProfile' : 'itineraryForm.vehicleTypeHint')}</Text>
      <View style={s.chipsRow}>
        {VEHICLE_TYPES.map(type => (
          <TouchableOpacity
            key={type}
            style={[s.chip, value === type && s.chipSelected]}
            onPress={() => onChange(value === type ? null : type)}
            accessibilityRole="button"
            accessibilityState={{ selected: value === type }}
          >
            <VehicleTypeIcon type={type} color={value === type ? '#fff' : THEME.paragraph} />
            <Text style={[s.chipLabel, value === type && s.chipLabelSelected]}>{t(`vehicle.types.${type}`)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {onSaveToProfile && value && (
        <View style={s.saveToProfile}>
          <Text style={s.hint}>{t('itineraryForm.saveVehicleToProfileHint')}</Text>
          <AppButton kind="link" label={t('itineraryForm.saveVehicleToProfile')} onPress={saveToProfile} disabled={saving} />
        </View>
      )}
      {savedType && savedType === value && <Text style={s.hint}>{t('itineraryForm.vehicleSavedToProfile')}</Text>}
      {saveError && <Text style={s.fieldError}>{t(saveError)}</Text>}
    </Card>
  );
};

// ─── Shared styles ───────────────────────────────────────────────────────────
const CHIP = {
  flexDirection: 'row', alignItems: 'center', gap: 6,
  minHeight: TOUCH_SIZE, paddingHorizontal: 14,
  borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: THEME.control, backgroundColor: THEME.surface,
};
const PHOTO_SIZE = 76;

export const s = StyleSheet.create({
  card: { padding: 16, borderRadius: RADIUS.card, backgroundColor: THEME.surface },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 },
  cardTitle: { flex: 1, fontSize: TEXT.card, fontWeight: '600', color: THEME.text },

  field: { marginBottom: 14 },
  fieldLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  fieldLabel: { fontSize: TEXT.small, fontWeight: '600', color: THEME.text },
  fieldHint: { fontSize: TEXT.label, color: THEME.secondary },
  fieldHintWarn: { color: THEME.warning },
  fieldError: { fontSize: TEXT.small, color: THEME.error, marginTop: 4 },
  hint: { fontSize: TEXT.small, lineHeight: 20, color: THEME.secondary, marginBottom: 10 },

  input: { ...FIELD_BOX, justifyContent: 'center' },
  inputError: { borderColor: THEME.error },
  textarea: { minHeight: 100, lineHeight: 21, paddingVertical: 13, textAlignVertical: 'top' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },

  chip: CHIP,
  chipSelected: { borderColor: COLORS.accent, backgroundColor: COLORS.accent },
  chipLabel: { fontSize: TEXT.small, color: THEME.text },
  chipLabelSelected: { color: '#fff', fontWeight: '600' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  saveToProfile: { marginTop: 4 },

  durationBadge: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 12, borderRadius: RADIUS.pill, backgroundColor: THEME.accentLight },
  durationText: { fontSize: TEXT.small, fontWeight: '600', color: COLORS.accent },

  currencyBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  currencyBtnText: { fontSize: FIELD_BOX.fontSize, color: FIELD_BOX.color },
  perPerson: { fontSize: TEXT.small, color: THEME.secondary },

  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepperBox: { ...FIELD_BOX, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 0 },
  travellersStepper: { width: 160 },
  stepperBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  stepperBtnDisabled: { opacity: 0.35 },
  stepperValue: { minWidth: 28, fontSize: FIELD_BOX.fontSize, fontWeight: '600', color: THEME.text, textAlign: 'center' },
  stepperLabel: { flex: 1, fontSize: TEXT.small, color: THEME.secondary },

  visibilityRow: { flexDirection: 'row', gap: 12 },
  visibilityOption: {
    flex: 1, gap: 2, padding: 14, borderRadius: RADIUS.control,
    borderWidth: 1.5, borderColor: THEME.control, backgroundColor: THEME.surface,
  },
  visibilitySelected: { borderColor: COLORS.accent, backgroundColor: COLORS.accent },
  visibilityLabel: { marginTop: 4, fontSize: TEXT.body, fontWeight: '600', color: THEME.text },
  visibilityDesc: { fontSize: TEXT.label, color: THEME.secondary },
  visibilityTextSelected: { color: '#fff' },

  daySection: { paddingVertical: 6, borderTopWidth: 1, borderTopColor: THEME.line },
  dayHeader: { flexDirection: 'row', alignItems: 'center' },
  dayToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: TOUCH_SIZE },
  dayTitle: { fontSize: TEXT.body, fontWeight: '600', color: COLORS.accent },
  dayCount: { fontSize: TEXT.small, color: THEME.secondary },
  dayPreview: { paddingLeft: 22, paddingBottom: 8, fontSize: TEXT.small, color: THEME.secondary },
  dayWarning: { marginBottom: 8, fontSize: TEXT.small, color: THEME.warning },
  foldAllBtn: { alignSelf: 'flex-end' },
  iconBtn: { width: TOUCH_SIZE, height: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },

  // A stop, parted from the next by a line: a card inside the card of the places would be one too many.
  placeCard: { paddingTop: 8, paddingBottom: 4, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: THEME.line },
  placeCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 10 },
  placeNameInput: { flex: 1, minWidth: 0 },
  placeCatRow: { marginBottom: 10 },
  placeCatContent: { gap: 8 },
  placeDescInput: { minHeight: 72, lineHeight: 21, paddingVertical: 13, textAlignVertical: 'top' },
  moveRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  moveDays: { alignItems: 'center', gap: 8, paddingLeft: 8 },
  moveDayLabel: { fontSize: TEXT.small, color: THEME.secondary },

  // AI generation
  paceRow: { flexDirection: 'row', padding: 4, marginBottom: 8, borderRadius: RADIUS.control, backgroundColor: THEME.surfaceMuted },
  paceOption: { flex: 1, minHeight: TOUCH_SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  paceOptionOn: { backgroundColor: THEME.surface },
  paceText: { fontSize: TEXT.small, color: THEME.paragraph },
  paceTextOn: { fontWeight: '600', color: THEME.text },
  aiBtn: { marginBottom: 12 },

  // Days sync nudge
  syncHint: { paddingTop: 12, paddingHorizontal: 14, marginBottom: 12, borderRadius: RADIUS.control, backgroundColor: THEME.warningLight },
  syncHintText: { fontSize: TEXT.small, lineHeight: 20, color: THEME.warningText },

  addPlaceBtn: { marginTop: 4, marginBottom: 10, borderColor: THEME.control },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    padding: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    backgroundColor: THEME.surface, ...shadow(-8, 0.15, 24, 20),
  },
  modalHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: THEME.control, alignSelf: 'center', marginBottom: 16 },
  modalTitle: { marginBottom: 12, fontSize: TEXT.card, fontWeight: '600', color: THEME.text },
  currencyItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: 48, borderBottomWidth: 1, borderBottomColor: THEME.line,
  },
  currencyItemText: { fontSize: TEXT.body, color: THEME.paragraph },
  currencyItemTextSelected: { color: COLORS.accent, fontWeight: '600' },

  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoWrapper: { width: PHOTO_SIZE, height: PHOTO_SIZE },
  photo: { width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: RADIUS.control, backgroundColor: THEME.surfaceMuted },
  photoRemove: {
    position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12,
    backgroundColor: THEME.text, alignItems: 'center', justifyContent: 'center',
  },
  photoAdd: {
    width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: RADIUS.control,
    borderWidth: 1.5, borderColor: THEME.control, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center',
  },
  photoAddText: { marginTop: 2, fontSize: TEXT.label, color: THEME.secondary, textAlign: 'center' },
});
